// src/workers/text-processor.worker.ts
// Background Web Worker for heavy linguistic text calculations, diffs, and chunking

import { splitIntoSmartChunks, countArabicWords, countArabicChars, ChunkOptions } from '../lib/smart-chunker';
import { diffParagraphs, DiffParagraph } from '../lib/diff';

export type WorkerAction =
  | { type: 'CHUNK_TEXT'; payload: { text: string; options?: ChunkOptions; id: string } }
  | { type: 'DIFF_TEXT'; payload: { oldText: string; newText: string; id: string } }
  | { type: 'COUNT_STATS'; payload: { text: string; id: string } };

export type WorkerResponse =
  | { type: 'CHUNK_TEXT_RESULT'; payload: { id: string; chunks: any[] } }
  | { type: 'DIFF_TEXT_RESULT'; payload: { id: string; diffs: DiffParagraph[] } }
  | { type: 'COUNT_STATS_RESULT'; payload: { id: string; words: number; chars: number; paragraphs: number } }
  | { type: 'ERROR'; payload: { id: string; error: string } };

self.addEventListener('message', (event: MessageEvent<WorkerAction>) => {
  const data = event.data;
  if (!data || !data.type) return;

  try {
    switch (data.type) {
      case 'CHUNK_TEXT': {
        const { text, options, id } = data.payload;
        const chunks = splitIntoSmartChunks(text, options);
        self.postMessage({
          type: 'CHUNK_TEXT_RESULT',
          payload: { id, chunks },
        });
        break;
      }

      case 'DIFF_TEXT': {
        const { oldText, newText, id } = data.payload;
        const diffs = diffParagraphs(oldText, newText);
        self.postMessage({
          type: 'DIFF_TEXT_RESULT',
          payload: { id, diffs },
        });
        break;
      }

      case 'COUNT_STATS': {
        const { text, id } = data.payload;
        const words = countArabicWords(text);
        const chars = countArabicChars(text);
        const paragraphs = text ? text.split(/\n\s*\n/).filter(Boolean).length : 0;
        self.postMessage({
          type: 'COUNT_STATS_RESULT',
          payload: { id, words, chars, paragraphs },
        });
        break;
      }

      default:
        break;
    }
  } catch (err: any) {
    self.postMessage({
      type: 'ERROR',
      payload: { id: (data.payload as any)?.id || 'unknown', error: err?.message || 'Worker processing error' },
    });
  }
});
