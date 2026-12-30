import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { difficultyLabelToNumber } from './questionQuality';
import type {
  AcademicYear,
  AuditLog,
  BookmarkItem,
  ChapterProgress,
  DifficultyLevel,
  DifficultyNumber,
  LayeredDiagram,
  MistakeEntry,
  QuestionAttempt,
  QuestionFormat,
  QuestionItem,
  QuestionSourceType,
  StreamType,
  StudyPlanTask,
  SyllabusStatus,
  TestResult,
  TutorMessage,
  UserProfile,
  VerificationStatus,
} from '../types';

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

export function formatFirestoreDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  const ts = val as Timestamp;
  if (typeof ts.toDate === 'function') {
    return ts.toDate().toISOString().slice(0, 10);
  }
  return '';
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfile(profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), {
      uid: profile.uid,
      email: profile.email.slice(0, 200),
      displayName: (profile.displayName || 'Student').slice(0, 120),
      ...(profile.photoURL ? { photoURL: profile.photoURL.slice(0, 500) } : {}),
      studentClass: profile.studentClass,
      ...(profile.stream ? { stream: profile.stream } : {}),
      academicYear: profile.academicYear,
      preferredLanguage: profile.preferredLanguage,
      selectedSubjects: profile.selectedSubjects.slice(0, 8),
      dailyTargetMinutes: Math.min(600, Math.max(10, profile.dailyTargetMinutes)),
      ...(profile.examDate ? { examDate: profile.examDate.slice(0, 32) } : {}),
      onboardingCompleted: profile.onboardingCompleted,
      totalPoints: Math.max(0, profile.totalPoints),
      streakDays: Math.max(0, profile.streakDays),
      ...(profile.lastStudyDate ? { lastStudyDate: profile.lastStudyDate.slice(0, 32) } : {}),
      theme: profile.theme,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'photoURL'
      | 'studentClass'
      | 'stream'
      | 'academicYear'
      | 'preferredLanguage'
      | 'selectedSubjects'
      | 'dailyTargetMinutes'
      | 'examDate'
      | 'onboardingCompleted'
      | 'totalPoints'
      | 'streakDays'
      | 'lastStudyDate'
      | 'theme'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) clean.displayName = updates.displayName.slice(0, 120);
    if (updates.photoURL !== undefined) clean.photoURL = updates.photoURL.slice(0, 500);
    if (updates.studentClass !== undefined) clean.studentClass = updates.studentClass;
    if (updates.stream !== undefined) clean.stream = updates.stream;
    if (updates.academicYear !== undefined) clean.academicYear = updates.academicYear;
    if (updates.preferredLanguage !== undefined) clean.preferredLanguage = updates.preferredLanguage;
    if (updates.selectedSubjects !== undefined) clean.selectedSubjects = updates.selectedSubjects.slice(0, 8);
    if (updates.dailyTargetMinutes !== undefined) {
      clean.dailyTargetMinutes = Math.min(600, Math.max(10, updates.dailyTargetMinutes));
    }
    if (updates.examDate !== undefined) clean.examDate = updates.examDate.slice(0, 32);
    if (updates.onboardingCompleted !== undefined) clean.onboardingCompleted = updates.onboardingCompleted;
    if (updates.totalPoints !== undefined) clean.totalPoints = Math.max(0, Math.round(updates.totalPoints));
    if (updates.streakDays !== undefined) clean.streakDays = Math.max(0, Math.round(updates.streakDays));
    if (updates.lastStudyDate !== undefined) clean.lastStudyDate = updates.lastStudyDate.slice(0, 32);
    if (updates.theme !== undefined) clean.theme = updates.theme;
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordQuestionAttempt(
  uid: string,
  attempt: Omit<QuestionAttempt, 'userId' | 'createdAt' | 'id'>
): Promise<string> {
  const attemptId = `att_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const path = `users/${uid}/attempts/${attemptId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'attempts', attemptId), {
      userId: uid,
      questionId: sanitizeId(attempt.questionId),
      subjectId: attempt.subjectId.slice(0, 64),
      chapterId: attempt.chapterId.slice(0, 128),
      academicYear: attempt.academicYear,
      difficulty: attempt.difficulty,
      ...(attempt.sourceType ? { sourceType: attempt.sourceType.slice(0, 64) } : {}),
      isCorrect: attempt.isCorrect,
      ...(attempt.selectedAnswer ? { selectedAnswer: attempt.selectedAnswer.slice(0, 500) } : {}),
      timeSpentSeconds: Math.min(7200, Math.max(0, Math.round(attempt.timeSpentSeconds))),
      createdAt: serverTimestamp(),
    });
    return attemptId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listAttempts(uid: string): Promise<QuestionAttempt[]> {
  const path = `users/${uid}/attempts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'attempts'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionAttempt, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertMistake(
  uid: string,
  entry: {
    questionId: string;
    subjectId: string;
    chapterId: string;
    topic?: string;
    academicYear: AcademicYear;
    questionText: string;
    userAnswer?: string;
    correctAnswer: string;
    explanation?: string;
  }
): Promise<void> {
  const mistakeId = sanitizeId(`m_${entry.questionId}`);
  const path = `users/${uid}/mistakes/${mistakeId}`;
  try {
    const ref = doc(db, 'users', uid, 'mistakes', mistakeId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const prev = existingSnap.data() as MistakeEntry;
      await updateDoc(ref, {
        failedAttempts: Math.min(1000, (prev.failedAttempts || 1) + 1),
        status: 'unresolved',
        userAnswer: (entry.userAnswer || '').slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        questionId: sanitizeId(entry.questionId),
        subjectId: entry.subjectId.slice(0, 64),
        chapterId: entry.chapterId.slice(0, 128),
        topic: (entry.topic || '').slice(0, 160),
        academicYear: entry.academicYear,
        questionText: entry.questionText.slice(0, 1200),
        userAnswer: (entry.userAnswer || '').slice(0, 400),
        correctAnswer: entry.correctAnswer.slice(0, 400),
        explanation: (entry.explanation || '').slice(0, 2000),
        failedAttempts: 1,
        status: 'unresolved',
        bookmarked: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateMistake(
  uid: string,
  mistakeId: string,
  updates: Partial<Pick<MistakeEntry, 'status' | 'bookmarked' | 'failedAttempts' | 'userAnswer'>>
): Promise<void> {
  const path = `users/${uid}/mistakes/${mistakeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'mistakes', mistakeId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listMistakes(uid: string): Promise<MistakeEntry[]> {
  const path = `users/${uid}/mistakes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'mistakes'),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MistakeEntry, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleBookmark(
  uid: string,
  item: Omit<BookmarkItem, 'id' | 'userId' | 'createdAt'>,
  currentlySaved: boolean
): Promise<boolean> {
  const bookmarkId = sanitizeId(`bm_${item.itemType}_${item.itemId}`);
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  try {
    const ref = doc(db, 'users', uid, 'bookmarks', bookmarkId);
    if (currentlySaved) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      userId: uid,
      itemType: item.itemType,
      itemId: sanitizeId(item.itemId),
      subjectId: item.subjectId.slice(0, 64),
      ...(item.chapterId ? { chapterId: item.chapterId.slice(0, 128) } : {}),
      title: item.title.slice(0, 240),
      ...(item.snippet ? { snippet: item.snippet.slice(0, 500) } : {}),
      academicYear: item.academicYear,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listBookmarks(uid: string): Promise<BookmarkItem[]> {
  const path = `users/${uid}/bookmarks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'bookmarks'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookmarkItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertChapterProgress(
  uid: string,
  params: {
    academicYear: AcademicYear;
    subjectId: string;
    chapterId: string;
    notesRead?: boolean;
    incrementAttempted?: number;
    incrementCorrect?: number;
  }
): Promise<ChapterProgress> {
  const progressId = sanitizeId(`${params.academicYear}_${params.subjectId}_${params.chapterId}`);
  const path = `users/${uid}/chapterProgress/${progressId}`;
  try {
    const ref = doc(db, 'users', uid, 'chapterProgress', progressId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prev = snap.data() as ChapterProgress;
      const notesRead = params.notesRead ?? prev.notesRead;
      const questionsAttempted = prev.questionsAttempted + (params.incrementAttempted || 0);
      const questionsCorrect = prev.questionsCorrect + (params.incrementCorrect || 0);
      const accuracyPart = questionsAttempted > 0 ? (questionsCorrect / questionsAttempted) * 70 : 0;
      const notesPart = notesRead ? 30 : 0;
      const masteryPercent = Math.min(100, Math.round(notesPart + accuracyPart));

      await updateDoc(ref, {
        notesRead,
        questionsAttempted,
        questionsCorrect,
        masteryPercent,
        updatedAt: serverTimestamp(),
      });
      return {
        id: progressId,
        userId: uid,
        academicYear: params.academicYear,
        subjectId: params.subjectId,
        chapterId: params.chapterId,
        notesRead,
        questionsAttempted,
        questionsCorrect,
        masteryPercent,
      };
    }

    const notesRead = Boolean(params.notesRead);
    const questionsAttempted = params.incrementAttempted || 0;
    const questionsCorrect = params.incrementCorrect || 0;
    const accuracyPart = questionsAttempted > 0 ? (questionsCorrect / questionsAttempted) * 70 : 0;
    const masteryPercent = Math.min(100, Math.round((notesRead ? 30 : 0) + accuracyPart));

    await setDoc(ref, {
      userId: uid,
      academicYear: params.academicYear,
      subjectId: params.subjectId.slice(0, 64),
      chapterId: params.chapterId.slice(0, 128),
      notesRead,
      questionsAttempted,
      questionsCorrect,
      masteryPercent,
      updatedAt: serverTimestamp(),
    });
    return {
      id: progressId,
      userId: uid,
      academicYear: params.academicYear,
      subjectId: params.subjectId,
      chapterId: params.chapterId,
      notesRead,
      questionsAttempted,
      questionsCorrect,
      masteryPercent,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listChapterProgress(uid: string): Promise<ChapterProgress[]> {
  const path = `users/${uid}/chapterProgress`;
  try {
    const q = query(
      collection(db, 'users', uid, 'chapterProgress'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChapterProgress, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveTestResult(
  uid: string,
  result: Omit<TestResult, 'id' | 'userId' | 'createdAt'>
): Promise<string> {
  const resultId = `tr_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const path = `users/${uid}/testResults/${resultId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'testResults', resultId), {
      userId: uid,
      testId: sanitizeId(result.testId),
      testTitle: result.testTitle.slice(0, 200),
      testType: (result.testType || 'chapter').slice(0, 64),
      subjectId: result.subjectId.slice(0, 64),
      ...(result.chapterId ? { chapterId: result.chapterId.slice(0, 128) } : {}),
      academicYear: result.academicYear,
      totalMarks: Math.max(1, result.totalMarks),
      scoredMarks: Math.max(0, result.scoredMarks),
      correctCount: Math.max(0, result.correctCount),
      incorrectCount: Math.max(0, result.incorrectCount),
      unattemptedCount: Math.max(0, result.unattemptedCount),
      accuracyPercent: Math.min(100, Math.max(0, Math.round(result.accuracyPercent))),
      timeSpentSeconds: Math.min(21600, Math.max(0, Math.round(result.timeSpentSeconds))),
      createdAt: serverTimestamp(),
    });
    return resultId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listTestResults(uid: string): Promise<TestResult[]> {
  const path = `users/${uid}/testResults`;
  try {
    const q = query(
      collection(db, 'users', uid, 'testResults'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TestResult, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveStudyPlanTask(
  uid: string,
  task: Omit<StudyPlanTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const planId = `sp_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const path = `users/${uid}/studyPlans/${planId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'studyPlans', planId), {
      userId: uid,
      academicYear: task.academicYear,
      title: task.title.slice(0, 200),
      subjectId: task.subjectId.slice(0, 64),
      ...(task.chapterId ? { chapterId: task.chapterId.slice(0, 128) } : {}),
      targetMinutes: Math.min(360, Math.max(5, Math.round(task.targetMinutes))),
      scheduledDate: task.scheduledDate.slice(0, 32),
      completed: task.completed,
      source: task.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return planId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleStudyPlanTask(uid: string, planId: string, completed: boolean): Promise<void> {
  const path = `users/${uid}/studyPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studyPlans', planId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteStudyPlanTask(uid: string, planId: string): Promise<void> {
  const path = `users/${uid}/studyPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studyPlans', planId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listStudyPlanTasks(uid: string): Promise<StudyPlanTask[]> {
  const path = `users/${uid}/studyPlans`;
  try {
    const q = query(
      collection(db, 'users', uid, 'studyPlans'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyPlanTask, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveTutorMessage(
  uid: string,
  msg: Omit<TutorMessage, 'id' | 'userId' | 'createdAt' | 'followUps' | 'conceptTag'>
): Promise<string> {
  const messageId = `tm_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const path = `users/${uid}/tutorMessages/${messageId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tutorMessages', messageId), {
      userId: uid,
      role: msg.role,
      content: msg.content.slice(0, 6000),
      language: msg.language,
      ...(msg.subjectId ? { subjectId: msg.subjectId.slice(0, 64) } : {}),
      ...(msg.chapterId ? { chapterId: msg.chapterId.slice(0, 128) } : {}),
      academicYear: msg.academicYear,
      ...(msg.reaction ? { reaction: msg.reaction.slice(0, 40) } : {}),
      createdAt: serverTimestamp(),
    });
    return messageId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listTutorMessages(uid: string): Promise<TutorMessage[]> {
  const path = `users/${uid}/tutorMessages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'tutorMessages'),
      where('userId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TutorMessage, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveLayeredDiagram(
  uid: string,
  diagram: Omit<LayeredDiagram, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const diagramId = diagram.id ? sanitizeId(diagram.id) : `dg_${Date.now()}`;
  const path = `users/${uid}/diagrams/${diagramId}`;
  try {
    const ref = doc(db, 'users', uid, 'diagrams', diagramId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        title: diagram.title.slice(0, 160),
        svgMarkup: diagram.svgMarkup.slice(0, 195000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        title: diagram.title.slice(0, 160),
        prompt: diagram.prompt.slice(0, 500),
        subjectId: diagram.subjectId.slice(0, 64),
        svgMarkup: diagram.svgMarkup.slice(0, 195000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return diagramId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listLayeredDiagrams(uid: string): Promise<LayeredDiagram[]> {
  const path = `users/${uid}/diagrams`;
  try {
    const q = query(
      collection(db, 'users', uid, 'diagrams'),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LayeredDiagram, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteLayeredDiagram(uid: string, diagramId: string): Promise<void> {
  const path = `users/${uid}/diagrams/${diagramId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'diagrams', diagramId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Curated Question Bank operations (with full CBSE Classes 9–12 metadata)
export interface CuratedQuestionInput {
  subjectId: string;
  chapterId: string;
  topic?: string;
  subtopic?: string;
  studentClass: '9' | '10' | '11' | '12';
  stream?: StreamType | null;
  academicYear: AcademicYear;
  format: QuestionFormat | string;
  difficulty: DifficultyLevel;
  difficultyLevel?: DifficultyNumber;
  difficultyReason?: string;
  cognitiveSkill?: string;
  marks?: number;
  estimatedTimeSeconds?: number;
  sourceType: QuestionSourceType | string;
  sourceTitle?: string;
  sourceYear?: number | null;
  paperCode?: string | null;
  questionNumber?: string | null;
  sourceReference?: string | null;
  verificationStatus: VerificationStatus;
  syllabusStatus?: SyllabusStatus;
  prompt: string;
  passage?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  solutionSteps?: string[];
  commonMistake?: string;
  learningTip?: string;
  tags?: string[];
  isActive?: boolean;
}

function buildCuratedPayload(actorUid: string, q: CuratedQuestionInput) {
  const diffLevel = q.difficultyLevel || difficultyLabelToNumber(q.difficulty);
  return {
    subjectId: q.subjectId.slice(0, 64),
    chapterId: q.chapterId.slice(0, 128),
    topic: (q.topic || '').slice(0, 160),
    ...(q.subtopic ? { subtopic: q.subtopic.slice(0, 160) } : {}),
    studentClass: q.studentClass,
    ...(q.stream ? { stream: q.stream } : {}),
    academicYear: q.academicYear,
    format: String(q.format).slice(0, 64),
    difficulty: q.difficulty,
    difficultyLevel: Math.min(5, Math.max(1, diffLevel)),
    ...(q.difficultyReason ? { difficultyReason: q.difficultyReason.slice(0, 320) } : {}),
    ...(q.cognitiveSkill ? { cognitiveSkill: q.cognitiveSkill.slice(0, 80) } : {}),
    marks: typeof q.marks === 'number' ? Math.min(20, Math.max(0.5, q.marks)) : 1,
    estimatedTimeSeconds:
      typeof q.estimatedTimeSeconds === 'number'
        ? Math.min(3600, Math.max(10, Math.round(q.estimatedTimeSeconds)))
        : 60,
    sourceType: String(q.sourceType).slice(0, 64),
    ...(q.sourceTitle ? { sourceTitle: q.sourceTitle.slice(0, 200) } : {}),
    sourceYear: typeof q.sourceYear === 'number' ? q.sourceYear : null,
    ...(q.paperCode ? { paperCode: q.paperCode.slice(0, 64) } : {}),
    ...(q.questionNumber ? { questionNumber: q.questionNumber.slice(0, 32) } : {}),
    ...(q.sourceReference ? { sourceReference: q.sourceReference.slice(0, 300) } : {}),
    verificationStatus: q.verificationStatus,
    syllabusStatus: q.syllabusStatus || 'current',
    prompt: q.prompt.slice(0, 2000),
    ...(q.passage ? { passage: q.passage.slice(0, 3000) } : {}),
    options: (q.options || []).slice(0, 6).map((o) => String(o).slice(0, 300)),
    correctAnswer: q.correctAnswer.slice(0, 600),
    explanation: q.explanation.slice(0, 3000),
    ...(Array.isArray(q.solutionSteps) && q.solutionSteps.length > 0
      ? { solutionSteps: q.solutionSteps.slice(0, 12).map((s) => String(s).slice(0, 400)) }
      : {}),
    ...(q.commonMistake ? { commonMistake: q.commonMistake.slice(0, 500) } : {}),
    ...(q.learningTip ? { learningTip: q.learningTip.slice(0, 500) } : {}),
    ...(Array.isArray(q.tags) && q.tags.length > 0
      ? { tags: q.tags.slice(0, 10).map((t) => String(t).slice(0, 40)) }
      : {}),
    isActive: q.isActive !== false,
    createdBy: actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function listCuratedQuestions(adminMode: boolean): Promise<QuestionItem[]> {
  const path = 'curatedQuestions';
  try {
    const q = adminMode
      ? query(collection(db, 'curatedQuestions'), orderBy('updatedAt', 'desc'), limit(500))
      : query(
          collection(db, 'curatedQuestions'),
          where('verificationStatus', 'in', ['verified', 'approved']),
          limit(300)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        studentClass: data.studentClass,
        stream: data.stream || null,
        academicYear: data.academicYear,
        subjectId: data.subjectId,
        subject: data.subjectId,
        chapterId: data.chapterId,
        chapter: data.chapterId,
        topic: data.topic || '',
        subtopic: data.subtopic || '',
        format: (data.format || 'MCQ') as QuestionFormat,
        difficulty: (data.difficulty || 'Moderate') as DifficultyLevel,
        difficultyLevel: (data.difficultyLevel || difficultyLabelToNumber(data.difficulty || 'Moderate')) as DifficultyNumber,
        difficultyReason: data.difficultyReason || '',
        cognitiveSkill: data.cognitiveSkill || '',
        marks: typeof data.marks === 'number' ? data.marks : 1,
        estimatedTimeSeconds: typeof data.estimatedTimeSeconds === 'number' ? data.estimatedTimeSeconds : 60,
        sourceType: (data.sourceType || 'CBSE Curated') as QuestionSourceType,
        sourceTitle: data.sourceTitle || '',
        sourceYear: typeof data.sourceYear === 'number' ? data.sourceYear : null,
        paperCode: data.paperCode || null,
        questionNumber: data.questionNumber || null,
        sourceReference: data.sourceReference || null,
        verificationStatus: (data.verificationStatus || 'pending') as VerificationStatus,
        syllabusStatus: (data.syllabusStatus || 'current') as SyllabusStatus,
        prompt: data.prompt,
        passage: data.passage || '',
        options: Array.isArray(data.options) ? data.options : [],
        correctAnswer: data.correctAnswer,
        explanation: data.explanation,
        solutionSteps: Array.isArray(data.solutionSteps) ? data.solutionSteps : [],
        commonMistake: data.commonMistake || '',
        learningTip: data.learningTip || '',
        tags: Array.isArray(data.tags) ? data.tags : [],
        isActive: data.isActive !== false,
        createdBy: data.createdBy,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCuratedQuestion(
  actorUid: string,
  actorEmail: string,
  q: CuratedQuestionInput
): Promise<string> {
  const id = `cq_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const path = `curatedQuestions/${id}`;
  try {
    await setDoc(doc(db, 'curatedQuestions', id), buildCuratedPayload(actorUid, q));
    await writeAuditLog(
      actorUid,
      actorEmail,
      'CREATE_QUESTION',
      path,
      `Added ${q.sourceType} question in Class ${q.studentClass} ${q.subjectId}/${q.chapterId}`
    );
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function batchCreateCuratedQuestions(
  actorUid: string,
  actorEmail: string,
  items: CuratedQuestionInput[]
): Promise<string[]> {
  if (items.length === 0) return [];
  const createdIds: string[] = [];
  // Firestore writeBatch limit is 500; chunk safely at 20
  for (let i = 0; i < items.length; i += 20) {
    const chunk = items.slice(i, i + 20);
    const batch = writeBatch(db);
    for (let j = 0; j < chunk.length; j += 1) {
      const id = `cq_${Date.now()}_${i + j}_${Math.floor(Math.random() * 10000)}`;
      const ref = doc(db, 'curatedQuestions', id);
      batch.set(ref, buildCuratedPayload(actorUid, chunk[j]));
      createdIds.push(id);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'curatedQuestions');
    }
  }
  const first = items[0];
  await writeAuditLog(
    actorUid,
    actorEmail,
    'BATCH_CREATE_QUESTIONS',
    'curatedQuestions',
    `Batch saved ${createdIds.length} questions for Class ${first.studentClass} ${first.subjectId}/${first.chapterId}`
  );
  return createdIds;
}

export async function updateCuratedQuestionStatus(
  actorUid: string,
  actorEmail: string,
  questionId: string,
  verificationStatus: VerificationStatus
): Promise<void> {
  const path = `curatedQuestions/${questionId}`;
  try {
    await updateDoc(doc(db, 'curatedQuestions', questionId), {
      verificationStatus,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(actorUid, actorEmail, 'VERIFY_QUESTION', path, `Set status to ${verificationStatus}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCuratedQuestionContent(
  actorUid: string,
  actorEmail: string,
  questionId: string,
  updates: Partial<
    Pick<
      CuratedQuestionInput,
      | 'topic'
      | 'subtopic'
      | 'difficulty'
      | 'difficultyLevel'
      | 'format'
      | 'sourceType'
      | 'sourceTitle'
      | 'sourceYear'
      | 'paperCode'
      | 'questionNumber'
      | 'sourceReference'
      | 'verificationStatus'
      | 'syllabusStatus'
      | 'prompt'
      | 'options'
      | 'correctAnswer'
      | 'explanation'
      | 'solutionSteps'
      | 'marks'
      | 'estimatedTimeSeconds'
    >
  >
): Promise<void> {
  const path = `curatedQuestions/${questionId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    Object.entries(updates).forEach(([k, v]) => {
      if (v !== undefined) clean[k] = v;
    });
    await updateDoc(doc(db, 'curatedQuestions', questionId), clean);
    await writeAuditLog(actorUid, actorEmail, 'EDIT_QUESTION', path, `Updated fields on ${questionId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCuratedQuestion(
  actorUid: string,
  actorEmail: string,
  questionId: string
): Promise<void> {
  const path = `curatedQuestions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'curatedQuestions', questionId));
    await writeAuditLog(actorUid, actorEmail, 'DELETE_QUESTION', path, `Deleted question ${questionId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function writeAuditLog(
  actorUid: string,
  actorEmail: string,
  action: string,
  targetPath: string,
  summary: string
): Promise<void> {
  const id = `log_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      actorUid,
      actorEmail: actorEmail.slice(0, 200),
      action: action.slice(0, 120),
      targetPath: targetPath.slice(0, 240),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${id}`);
  }
}

export async function listAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function listAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}
