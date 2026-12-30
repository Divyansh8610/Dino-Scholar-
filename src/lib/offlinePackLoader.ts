import type { QuestionItem, StudentClass } from '../types';
import { countOfflineQuestions, saveOfflineQuestions } from './offlineBankDb';

const PACK_VERSION_KEY = 'dino_bundled_pack_version';

interface BundledPackManifest {
  version: string;
  academicYear: string;
  perChapterTarget: number;
  totalChapters: number;
  totalQuestions: number;
  classes: Record<string, { file: string; questions: number; chapters: number; bytes: number }>;
}

/**
 * Loads the pre-bundled offline question bank packaged inside public/offline-pack/
 * (and embedded inside the Android APK's assets/public/offline-pack/) into IndexedDB.
 * Uses manifest versioning so updates refresh cleanly without re-importing on every launch.
 */
export async function hydrateBundledOfflinePack(): Promise<{
  hydrated: boolean;
  totalQuestions: number;
}> {
  try {
    const res = await fetch('/offline-pack/manifest.json', { cache: 'force-cache' });
    if (!res.ok) {
      return { hydrated: false, totalQuestions: 0 };
    }
    const manifest = (await res.json()) as BundledPackManifest;
    if (!manifest || !manifest.version || !manifest.classes) {
      return { hydrated: false, totalQuestions: 0 };
    }

    const storedVersion = localStorage.getItem(PACK_VERSION_KEY);
    const existingCount = await countOfflineQuestions();
    if (storedVersion === manifest.version && existingCount >= Math.min(manifest.totalQuestions, 100)) {
      return { hydrated: false, totalQuestions: existingCount };
    }

    let imported = 0;
    const classKeys = (['9', '10', '11', '12'] as StudentClass[]).filter((k) => Boolean(manifest.classes[k]));

    for (const cls of classKeys) {
      const entry = manifest.classes[cls];
      const classRes = await fetch(`/offline-pack/${entry.file}`, { cache: 'force-cache' });
      if (!classRes.ok) continue;
      const items = (await classRes.json()) as QuestionItem[];
      if (Array.isArray(items) && items.length > 0) {
        await saveOfflineQuestions(items);
        imported += items.length;
      }
    }

    if (imported > 0) {
      try {
        localStorage.setItem(PACK_VERSION_KEY, manifest.version);
      } catch {
        // Ignore storage quota issues.
      }
      return { hydrated: true, totalQuestions: imported };
    }

    return { hydrated: false, totalQuestions: existingCount };
  } catch {
    return { hydrated: false, totalQuestions: 0 };
  }
}
