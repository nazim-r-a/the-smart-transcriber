// src/lib/document-store.ts
// Robust IndexedDB storage layer for large virtualized documents and chunks

export type DocumentType = 'transcription' | 'correction' | 'analysis';
export type DocumentStatus = 'draft' | 'queued' | 'processing' | 'completed' | 'failed' | 'paused';
export type ChunkStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface DocumentRecord {
  id: string;
  title: string;
  type: DocumentType;
  projectId?: string;
  lessonId?: string;
  draftId?: string;
  templateId?: string;
  status: DocumentStatus;
  totalChunks: number;
  completedChunks: number;
  wordCount: number;
  charCount: number;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, any>;
}

export interface DocumentChunk {
  id: string; // `${documentId}_chunk_${index}`
  documentId: string;
  chunkIndex: number;
  sourceText: string;
  outputText: string;
  status: ChunkStatus;
  progress: number;
  wordCount: number;
  charCount: number;
  error?: string;
  retryCount?: number;
  updatedAt: number;
}

const DB_NAME = 'almufarrigh_doc_store_v1';
const DB_VERSION = 1;

const STORE_DOCUMENTS = 'documents';
const STORE_CHUNKS = 'chunks';

let dbPromise: Promise<IDBDatabase> | null = null;

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // Documents store
      if (!db.objectStoreNames.contains(STORE_DOCUMENTS)) {
        const docStore = db.createObjectStore(STORE_DOCUMENTS, { keyPath: 'id' });
        docStore.createIndex('by_updatedAt', 'updatedAt', { unique: false });
        docStore.createIndex('by_projectId', 'projectId', { unique: false });
        docStore.createIndex('by_type', 'type', { unique: false });
      }

      // Chunks store
      if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
        const chunkStore = db.createObjectStore(STORE_CHUNKS, { keyPath: 'id' });
        chunkStore.createIndex('by_doc_index', ['documentId', 'chunkIndex'], { unique: true });
        chunkStore.createIndex('by_docId', 'documentId', { unique: false });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
}

// In-memory fallback if IndexedDB is blocked (e.g., incognito privacy edge case)
const memoryDocs = new Map<string, DocumentRecord>();
const memoryChunks = new Map<string, DocumentChunk>();

export async function createDocument(data: Partial<DocumentRecord> & { id: string }): Promise<DocumentRecord> {
  const now = Date.now();
  const doc: DocumentRecord = {
    id: data.id,
    title: data.title || 'مستند جديد',
    type: data.type || 'correction',
    projectId: data.projectId,
    lessonId: data.lessonId,
    draftId: data.draftId,
    templateId: data.templateId || 'scholarly',
    status: data.status || 'draft',
    totalChunks: data.totalChunks || 0,
    completedChunks: data.completedChunks || 0,
    wordCount: data.wordCount || 0,
    charCount: data.charCount || 0,
    createdAt: data.createdAt || now,
    updatedAt: now,
    metadata: data.metadata || {},
  };

  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOCUMENTS, 'readwrite');
      tx.objectStore(STORE_DOCUMENTS).put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[DocStore] Falling back to in-memory store for createDocument:', err);
    memoryDocs.set(doc.id, doc);
  }

  return doc;
}

export async function getDocument(id: string): Promise<DocumentRecord | undefined> {
  if (!id) return undefined;
  try {
    const db = await getDB();
    return await new Promise<DocumentRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_DOCUMENTS, 'readonly');
      const req = tx.objectStore(STORE_DOCUMENTS).get(id);
      req.onsuccess = () => resolve(req.result || memoryDocs.get(id));
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    return memoryDocs.get(id);
  }
}

export async function updateDocument(id: string, updates: Partial<DocumentRecord>): Promise<void> {
  if (!id) return;
  const now = Date.now();
  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DOCUMENTS, 'readwrite');
      const store = tx.objectStore(STORE_DOCUMENTS);
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        const existing = getReq.result || memoryDocs.get(id);
        if (existing) {
          const updated = { ...existing, ...updates, updatedAt: now };
          store.put(updated);
          memoryDocs.set(id, updated);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    const existing = memoryDocs.get(id);
    if (existing) {
      memoryDocs.set(id, { ...existing, ...updates, updatedAt: now });
    }
  }
}

export async function saveChunk(chunk: DocumentChunk): Promise<void> {
  const normalized: DocumentChunk = {
    ...chunk,
    id: chunk.id || `${chunk.documentId}_chunk_${chunk.chunkIndex}`,
    updatedAt: Date.now(),
  };

  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CHUNKS, 'readwrite');
      tx.objectStore(STORE_CHUNKS).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    memoryChunks.set(normalized.id, normalized);
  }
}

export async function saveChunksBatch(chunks: DocumentChunk[]): Promise<void> {
  if (chunks.length === 0) return;
  const now = Date.now();

  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CHUNKS, 'readwrite');
      const store = tx.objectStore(STORE_CHUNKS);
      for (const c of chunks) {
        const normalized: DocumentChunk = {
          ...c,
          id: c.id || `${c.documentId}_chunk_${c.chunkIndex}`,
          updatedAt: now,
        };
        store.put(normalized);
        memoryChunks.set(normalized.id, normalized);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    for (const c of chunks) {
      const normalized: DocumentChunk = {
        ...c,
        id: c.id || `${c.documentId}_chunk_${c.chunkIndex}`,
        updatedAt: now,
      };
      memoryChunks.set(normalized.id, normalized);
    }
  }
}

export async function getChunk(documentId: string, chunkIndex: number): Promise<DocumentChunk | undefined> {
  const chunkId = `${documentId}_chunk_${chunkIndex}`;
  try {
    const db = await getDB();
    return await new Promise<DocumentChunk | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_CHUNKS, 'readonly');
      const req = tx.objectStore(STORE_CHUNKS).get(chunkId);
      req.onsuccess = () => resolve(req.result || memoryChunks.get(chunkId));
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    return memoryChunks.get(chunkId);
  }
}

export async function getChunks(documentId: string): Promise<DocumentChunk[]> {
  if (!documentId) return [];
  try {
    const db = await getDB();
    return await new Promise<DocumentChunk[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CHUNKS, 'readonly');
      const index = tx.objectStore(STORE_CHUNKS).index('by_docId');
      const req = index.getAll(IDBKeyRange.only(documentId));

      req.onsuccess = () => {
        const results: DocumentChunk[] = req.result || [];
        // Sort in order of chunkIndex
        results.sort((a, b) => a.chunkIndex - b.chunkIndex);
        if (results.length === 0) {
          // Check memory fallback
          const memResults = Array.from(memoryChunks.values())
            .filter((c) => c.documentId === documentId)
            .sort((a, b) => a.chunkIndex - b.chunkIndex);
          resolve(memResults);
        } else {
          resolve(results);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    return Array.from(memoryChunks.values())
      .filter((c) => c.documentId === documentId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
  }
}

export async function getDocumentText(documentId: string, type: 'source' | 'output' = 'output'): Promise<string> {
  const chunks = await getChunks(documentId);
  if (chunks.length === 0) return '';
  return chunks
    .map((c) => (type === 'output' ? c.outputText || c.sourceText : c.sourceText))
    .join('\n\n');
}

export async function updateChunkStatus(
  documentId: string,
  chunkIndex: number,
  status: ChunkStatus,
  progress: number = 0,
  outputText?: string,
  error?: string
): Promise<void> {
  const chunk = await getChunk(documentId, chunkIndex);
  if (!chunk) return;

  const updated: DocumentChunk = {
    ...chunk,
    status,
    progress: status === 'completed' ? 100 : progress,
    outputText: outputText !== undefined ? outputText : chunk.outputText,
    error,
    updatedAt: Date.now(),
  };

  await saveChunk(updated);
}

export async function deleteDocument(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_DOCUMENTS, STORE_CHUNKS], 'readwrite');
      tx.objectStore(STORE_DOCUMENTS).delete(id);

      const chunkIndex = tx.objectStore(STORE_CHUNKS).index('by_docId');
      const getChunksReq = chunkIndex.getAllKeys(IDBKeyRange.only(id));

      getChunksReq.onsuccess = () => {
        const keys = getChunksReq.result;
        const chunkStore = tx.objectStore(STORE_CHUNKS);
        for (const k of keys) {
          chunkStore.delete(k);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[DocStore] deleteDocument error:', err);
  }

  memoryDocs.delete(id);
  for (const [k, v] of memoryChunks.entries()) {
    if (v.documentId === id) {
      memoryChunks.delete(k);
    }
  }
}
