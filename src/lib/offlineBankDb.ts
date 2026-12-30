import type { QuestionItem } from '../types';

const DB_NAME = 'dino_scholar_offline_bank_v1';
const DB_VERSION = 1;
const STORE_NAME = 'questions';

function openBankDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_chapter', ['studentClass', 'subjectId', 'chapterId'], { unique: false });
        store.createIndex('by_subject', ['studentClass', 'subjectId'], { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline question bank DB.'));
  });
}

export async function saveOfflineQuestions(questions: QuestionItem[]): Promise<number> {
  if (questions.length === 0) return 0;
  const db = await openBankDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const q of questions) {
      store.put(q);
    }
    tx.oncomplete = () => {
      db.close();
      resolve(questions.length);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save offline questions.'));
    };
  });
}

export async function loadAllOfflineQuestions(): Promise<QuestionItem[]> {
  try {
    const db = await openBankDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as QuestionItem[]) : []);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('Failed to load offline questions.'));
      };
    });
  } catch {
    return [];
  }
}

export async function loadOfflineQuestionsForChapter(
  studentClass: string,
  subjectId: string,
  chapterId: string
): Promise<QuestionItem[]> {
  try {
    const db = await openBankDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const idx = tx.objectStore(STORE_NAME).index('by_chapter');
      const req = idx.getAll([studentClass, subjectId, chapterId]);
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as QuestionItem[]) : []);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('Failed to query offline chapter questions.'));
      };
    });
  } catch {
    return [];
  }
}

export async function countOfflineQuestions(): Promise<number> {
  try {
    const db = await openBankDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).count();
      req.onsuccess = () => {
        db.close();
        resolve(Number(req.result) || 0);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('Failed to count offline questions.'));
      };
    });
  } catch {
    return 0;
  }
}

export async function getOfflineChapterCounts(): Promise<Record<string, number>> {
  const all = await loadAllOfflineQuestions();
  const counts: Record<string, number> = {};
  for (const q of all) {
    const key = `${q.studentClass}:${q.subjectId}:${q.chapterId}`;
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

export async function clearOfflineQuestions(): Promise<void> {
  const db = await openBankDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).clear();
    req.onsuccess = () => {
      db.close();
      resolve();
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to clear offline question bank.'));
    };
  });
}
