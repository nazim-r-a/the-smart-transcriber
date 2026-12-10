// src/lib/worker-client.ts
// Client interface to the Text Processor Web Worker with fallback to main thread

import { splitIntoSmartChunks, countArabicWords, countArabicChars, ChunkOptions, SplitChunkResult } from './smart-chunker';
import { diffParagraphs, DiffParagraph } from './diff';

let workerInstance: Worker | null = null;
const pendingRequests = new Map<string, { resolve: (val: any) => void; reject: (err: any) => void }>();

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new Worker(
        new URL('../workers/text-processor.worker.ts', import.meta.url),
        { type: 'module' }
      );

      workerInstance.onmessage = (event: MessageEvent<any>) => {
        const { type, payload } = event.data || {};
        if (!payload || !payload.id) return;

        const pending = pendingRequests.get(payload.id);
        if (!pending) return;

        pendingRequests.delete(payload.id);

        if (type === 'ERROR') {
          pending.reject(new Error(payload.error));
        } else if (type === 'CHUNK_TEXT_RESULT') {
          pending.resolve(payload.chunks);
        } else if (type === 'DIFF_TEXT_RESULT') {
          pending.resolve(payload.diffs);
        } else if (type === 'COUNT_STATS_RESULT') {
          pending.resolve(payload);
        } else {
          pending.resolve(payload);
        }
      };

      workerInstance.onerror = (err) => {
        console.warn('[TextWorker] Worker runtime error, falling back to main thread:', err);
        // Clear pending requests with fallback
        for (const [id, req] of pendingRequests.entries()) {
          req.reject(new Error('Worker error'));
          pendingRequests.delete(id);
        }
        workerInstance = null;
      };
    } catch (e) {
      console.warn('[TextWorker] Could not instantiate Web Worker:', e);
      workerInstance = null;
    }
  }
  return workerInstance;
}

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export async function chunkTextAsync(
  text: string,
  options?: ChunkOptions
): Promise<SplitChunkResult[]> {
  if (!text || !text.trim()) return [];

  const worker = getWorker();
  if (worker) {
    const id = generateRequestId();
    return new Promise((resolve, reject) => {
      pendingRequests.set(id, { resolve, reject });
      worker.postMessage({
        type: 'CHUNK_TEXT',
        payload: { text, options, id },
      });
      // Safety timeout for worker response
      setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          // Fallback to sync chunker
          resolve(splitIntoSmartChunks(text, options));
        }
      }, 5000);
    });
  }

  // Fallback to main thread
  return splitIntoSmartChunks(text, options);
}

export async function diffParagraphsAsync(
  oldText: string,
  newText: string
): Promise<DiffParagraph[]> {
  if (!oldText && !newText) return [];

  const worker = getWorker();
  if (worker) {
    const id = generateRequestId();
    return new Promise((resolve, reject) => {
      pendingRequests.set(id, { resolve, reject });
      worker.postMessage({
        type: 'DIFF_TEXT',
        payload: { oldText, newText, id },
      });
      setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          resolve(diffParagraphs(oldText, newText));
        }
      }, 8000);
    });
  }

  return diffParagraphs(oldText, newText);
}

export async function countStatsAsync(
  text: string
): Promise<{ words: number; chars: number; paragraphs: number }> {
  if (!text) return { words: 0, chars: 0, paragraphs: 0 };

  const worker = getWorker();
  if (worker) {
    const id = generateRequestId();
    return new Promise((resolve, reject) => {
      pendingRequests.set(id, { resolve, reject });
      worker.postMessage({
        type: 'COUNT_STATS',
        payload: { text, id },
      });
      setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          resolve({
            words: countArabicWords(text),
            chars: countArabicChars(text),
            paragraphs: text.split(/\n\s*\n/).filter(Boolean).length,
          });
        }
      }, 3000);
    });
  }

  return {
    words: countArabicWords(text),
    chars: countArabicChars(text),
    paragraphs: text.split(/\n\s*\n/).filter(Boolean).length,
  };
}
