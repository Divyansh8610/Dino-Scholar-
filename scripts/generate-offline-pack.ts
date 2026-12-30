import fs from 'node:fs';
import path from 'node:path';
import { getAllClassesAndChapters, getSubjectsForClass } from '../src/data/cbseCurriculum';
import { generateOfflineQuestionsForChapter } from '../src/lib/offlineQuestionGenerator';
import type { AcademicYear, QuestionItem, StudentClass } from '../src/types';

const ACADEMIC_YEAR: AcademicYear = '2026-27';
const PER_CHAPTER_TARGET = Number(process.env.OFFLINE_PACK_PER_CHAPTER || 250);
const OUT_DIR = path.resolve(process.cwd(), 'public', 'offline-pack');

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const allRows = getAllClassesAndChapters();
  const byClass: Record<StudentClass, QuestionItem[]> = {
    '9': [],
    '10': [],
    '11': [],
    '12': [],
  };
  const chaptersByClass: Record<StudentClass, number> = {
    '9': 0,
    '10': 0,
    '11': 0,
    '12': 0,
  };

  for (const row of allRows) {
    const subjects = getSubjectsForClass(row.studentClass, row.stream);
    const subj = subjects.find((s) => s.id === row.subjectId);
    const chapterDef = subj?.chapters.find((c) => c.id === row.chapterId);

    const batch = generateOfflineQuestionsForChapter(
      {
        studentClass: row.studentClass,
        stream: row.stream,
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        chapterId: row.chapterId,
        chapterTitle: row.chapterTitle,
        chapterDef,
        academicYear: ACADEMIC_YEAR,
      },
      PER_CHAPTER_TARGET
    );

    byClass[row.studentClass].push(...batch);
    chaptersByClass[row.studentClass] += 1;
  }

  let totalQuestions = 0;
  const classesManifest: Record<string, { file: string; questions: number; chapters: number; bytes: number }> = {};

  (['9', '10', '11', '12'] as StudentClass[]).forEach((cls) => {
    const file = `class-${cls}.json`;
    const filePath = path.join(OUT_DIR, file);
    const payload = JSON.stringify(byClass[cls]);
    fs.writeFileSync(filePath, payload, 'utf8');
    const bytes = Buffer.byteLength(payload, 'utf8');
    totalQuestions += byClass[cls].length;
    classesManifest[cls] = {
      file,
      questions: byClass[cls].length,
      chapters: chaptersByClass[cls],
      bytes,
    };
    console.log(`Generated ${file}: ${byClass[cls].length} questions across ${chaptersByClass[cls]} chapters (${(bytes / 1024).toFixed(1)} KB)`);
  });

  if (totalQuestions < 100) {
    throw new Error(`Refusing to emit tiny offline pack (${totalQuestions} questions).`);
  }

  const manifest = {
    version: `${ACADEMIC_YEAR}-p${PER_CHAPTER_TARGET}-v1`,
    academicYear: ACADEMIC_YEAR,
    perChapterTarget: PER_CHAPTER_TARGET,
    totalChapters: allRows.length,
    totalQuestions,
    generatedAt: new Date().toISOString(),
    classes: classesManifest,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Wrote public/offline-pack/manifest.json (${totalQuestions} total questions, ${allRows.length} chapters).`);
}

main();
