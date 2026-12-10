// src/lib/task-engine.ts
// Background Processing Engine with chunk queue, throttling, and persistence

import {
  DocumentRecord,
  DocumentChunk,
  getDocument,
  getChunks,
  saveChunk,
  updateDocument,
  updateChunkStatus,
  DocumentStatus,
  ChunkStatus,
} from './document-store';
import { ProcessOptions, processArabicText } from './gemini';

export interface TaskProgressEvent {
  documentId: string;
  status: DocumentStatus;
  currentChunkIndex: number;
  totalChunks: number;
  completedChunks: number;
  percent: number;
  currentStatusText: string;
  activeChunkOutput?: string;
  error?: string;
}

export type TaskListener = (event: TaskProgressEvent) => void;

interface ActiveTask {
  documentId: string;
  options: ProcessOptions;
  status: DocumentStatus;
  abortController: AbortController | null;
  listeners: Set<TaskListener>;
  currentStatusText: string;
  activeChunkOutput: string;
}

class TaskEngine {
  private activeTasks = new Map<string, ActiveTask>();

  public subscribe(documentId: string, listener: TaskListener): () => void {
    let task = this.activeTasks.get(documentId);
    if (!task) {
      task = {
        documentId,
        options: {} as any,
        status: 'draft',
        abortController: null,
        listeners: new Set(),
        currentStatusText: '',
        activeChunkOutput: '',
      };
      this.activeTasks.set(documentId, task);
    }
    task.listeners.add(listener);

    // Immediate state push if exists
    this.pushState(documentId);

    return () => {
      task?.listeners.delete(listener);
    };
  }

  public getTaskState(documentId: string): ActiveTask | undefined {
    return this.activeTasks.get(documentId);
  }

  public isDocumentProcessing(documentId: string): boolean {
    const task = this.activeTasks.get(documentId);
    return task?.status === 'processing';
  }

  private async pushState(documentId: string, extra?: Partial<TaskProgressEvent>) {
    const task = this.activeTasks.get(documentId);
    if (!task || task.listeners.size === 0) return;

    const doc = await getDocument(documentId);
    if (!doc) return;

    const total = Math.max(1, doc.totalChunks);
    const completed = doc.completedChunks || 0;
    const percent = Math.min(100, Math.round((completed / total) * 100));

    const event: TaskProgressEvent = {
      documentId,
      status: task.status,
      currentChunkIndex: completed < total ? completed : total - 1,
      totalChunks: total,
      completedChunks: completed,
      percent,
      currentStatusText: task.currentStatusText || (task.status === 'completed' ? 'اكتملت المعالجة بنجاح' : 'جارٍ المعالجة...'),
      activeChunkOutput: task.activeChunkOutput,
      ...extra,
    };

    for (const listener of task.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.error('[TaskEngine] Listener error:', err);
      }
    }
  }

  public async startProcessing(
    documentId: string,
    options: ProcessOptions
  ): Promise<void> {
    let task = this.activeTasks.get(documentId);
    if (!task) {
      task = {
        documentId,
        options,
        status: 'queued',
        abortController: new AbortController(),
        listeners: new Set(),
        currentStatusText: 'جارٍ تهيئة أجزاء المستند...',
        activeChunkOutput: '',
      };
      this.activeTasks.set(documentId, task);
    } else {
      task.options = options;
      task.status = 'queued';
      task.abortController = new AbortController();
    }

    await updateDocument(documentId, { status: 'processing' });
    task.status = 'processing';
    this.pushState(documentId);

    // Run queue and await it so caller waits for processing to complete
    await this.runQueue(documentId);
  }

  public async pauseProcessing(documentId: string): Promise<void> {
    const task = this.activeTasks.get(documentId);
    if (task) {
      task.abortController?.abort();
      task.status = 'paused';
      task.currentStatusText = 'تم إيقاف المعالجة مؤقتًا';
      await updateDocument(documentId, { status: 'paused' });
      this.pushState(documentId);
    }
  }

  public async cancelProcessing(documentId: string): Promise<void> {
    const task = this.activeTasks.get(documentId);
    if (task) {
      task.abortController?.abort();
      task.status = 'draft';
      task.currentStatusText = 'تم إلغاء المعالجة';
      await updateDocument(documentId, { status: 'draft' });
      this.pushState(documentId);
    }
  }

  private async runQueue(documentId: string): Promise<void> {
    const task = this.activeTasks.get(documentId);
    if (!task) return;

    try {
      const doc = await getDocument(documentId);
      if (!doc) {
        throw new Error(`المستند ${documentId} غير موجود.`);
      }

      const chunks = await getChunks(documentId);
      if (chunks.length === 0) {
        throw new Error('لم يتم العثور على أجزاء مجزأة للمستند.');
      }

      await updateDocument(documentId, { totalChunks: chunks.length });

      let completedCount = chunks.filter((c) => c.status === 'completed').length;

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];

        // Check if aborted/paused
        if (task.abortController?.signal.aborted || task.status === 'paused') {
          return;
        }

        // Skip already completed chunks
        if (chunk.status === 'completed' && chunk.outputText) {
          continue;
        }

        task.currentStatusText = `معالجة الجزء ${i + 1} من ${chunks.length}...`;
        task.activeChunkOutput = '';
        this.pushState(documentId, { currentChunkIndex: i });

        await updateChunkStatus(documentId, i, 'processing', 10);

        // Throttled stream accumulator
        let lastFlushTime = 0;
        let pendingChunkText = '';
        let streamAccumulator = '';

        const flushThrottled = (force = false) => {
          const now = performance.now();
          if (force || now - lastFlushTime >= 200) {
            lastFlushTime = now;
            task.activeChunkOutput = streamAccumulator;
            this.pushState(documentId, {
              currentChunkIndex: i,
              activeChunkOutput: streamAccumulator,
            });
          }
        };

        const maxRetries = 3;
        let success = false;
        let attempt = 0;
        let lastErrorMsg = '';

        while (attempt < maxRetries && !success) {
          if (task.abortController?.signal.aborted) return;
          attempt++;

          try {
            streamAccumulator = '';
            pendingChunkText = '';

            const result = await processArabicText(
              chunk.sourceText,
              task.options,
              (token) => {
                streamAccumulator += token;
                flushThrottled();
              },
              (status) => {
                task.currentStatusText = `[جزء ${i + 1}/${chunks.length}] ${status}`;
                this.pushState(documentId, { currentChunkIndex: i });
              }
            );

            flushThrottled(true);

            // Mark chunk as completed
            await updateChunkStatus(documentId, i, 'completed', 100, result);
            completedCount++;
            await updateDocument(documentId, { completedChunks: completedCount });

            success = true;
          } catch (err: any) {
            lastErrorMsg = err?.message || 'خطأ في معالجة الجزء';
            console.warn(`[TaskEngine] Chunk ${i} attempt ${attempt} failed:`, err);

            if (attempt < maxRetries) {
              const backoff = Math.pow(2, attempt) * 1000;
              task.currentStatusText = `فشلت محاولة الجزء ${i + 1}، إعادة المحاولة خلال ${Math.round(backoff / 1000)} ثانية...`;
              this.pushState(documentId);
              await new Promise((res) => setTimeout(res, backoff));
            }
          }
        }

        if (!success) {
          await updateChunkStatus(documentId, i, 'failed', 0, undefined, lastErrorMsg);
          // Instead of halting the whole document, we record failure on this chunk and proceed
          task.currentStatusText = `تعذرت معالجة الجزء ${i + 1}: ${lastErrorMsg}`;
          this.pushState(documentId, { error: lastErrorMsg });
        }
      }

      // Check final state
      const finalChunks = await getChunks(documentId);
      const allCompleted = finalChunks.every((c) => c.status === 'completed');
      const finalStatus: DocumentStatus = allCompleted ? 'completed' : 'failed';

      task.status = finalStatus;
      task.currentStatusText = allCompleted ? 'اكتملت معالجة جميع الأجزاء بنجاح' : 'اكتملت المعالجة مع بعض الأجزاء غير المكتملة';
      task.activeChunkOutput = '';

      await updateDocument(documentId, {
        status: finalStatus,
        completedChunks: finalChunks.filter((c) => c.status === 'completed').length,
      });

      this.pushState(documentId);
    } catch (error: any) {
      task.status = 'failed';
      task.currentStatusText = `فشلت المعالجة: ${error?.message || 'خطأ غير متوقع'}`;
      await updateDocument(documentId, { status: 'failed' });
      this.pushState(documentId, { error: error?.message });
    }
  }
}

export const taskEngine = new TaskEngine();
