import type { OfflinePack, PendingSyncItem } from '../types';

const PACKS_KEY = 'dino_scholar_offline_packs_v1';
const QUEUE_KEY = 'dino_scholar_sync_queue_v1';

export function getOfflinePacks(): OfflinePack[] {
  try {
    const raw = localStorage.getItem(PACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflinePack(pack: OfflinePack): OfflinePack[] {
  const existing = getOfflinePacks().filter((p) => p.key !== pack.key);
  const next = [pack, ...existing].slice(0, 40);
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(next));
  } catch {
    // storage quota reached
  }
  return next;
}

export function removeOfflinePack(key: string): OfflinePack[] {
  const next = getOfflinePacks().filter((p) => p.key !== key);
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getSyncQueue(): PendingSyncItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueSyncItem(item: Omit<PendingSyncItem, 'id' | 'createdAt'>): PendingSyncItem[] {
  const queue = getSyncQueue();
  const next: PendingSyncItem[] = [
    ...queue,
    {
      ...item,
      id: `sq_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    },
  ].slice(-100);
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearSyncQueue(): void {
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    // ignore
  }
}

export function estimateOfflineStorageKB(): number {
  try {
    const p = localStorage.getItem(PACKS_KEY) || '';
    const q = localStorage.getItem(QUEUE_KEY) || '';
    return Math.round(((p.length + q.length) * 2) / 1024);
  } catch {
    return 0;
  }
}
