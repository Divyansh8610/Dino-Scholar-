import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared standard v1 client for text / JSON Interactions API calls
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

// Lightweight per-IP rate limiter for AI endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 30;
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (entry.count >= maxRequests) {
    res.status(429).json({
      error: 'Too many requests. Please wait a moment before trying again.',
    });
    return;
  }
  entry.count += 1;
  return next();
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key permission error or invalid key. Check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. A billing-enabled key may be required for this model in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: 'Requested AI model endpoint was not found.',
    };
  }
  return {
    status: 500,
    message: raw.length > 300 ? `${raw.slice(0, 300)}...` : raw,
  };
}

const TutorRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(16)
    .optional(),
  studentClass: z.enum(['9', '10', '11', '12']).default('10'),
  academicYear: z.enum(['2026-27', '2027-28']).default('2026-27'),
  language: z.enum(['en', 'hi', 'hinglish']).default('en'),
  subject: z.string().max(80).optional(),
  chapter: z.string().max(160).optional(),
});

const QuestionsRequestSchema = z.object({
  studentClass: z.enum(['9', '10', '11', '12']).default('10'),
  stream: z.enum(['Science', 'Commerce', 'Humanities']).optional(),
  academicYear: z.enum(['2026-27', '2027-28']).default('2026-27'),
  subject: z.string().min(1).max(80),
  chapter: z.string().min(1).max(160),
  topic: z.string().max(160).optional(),
  subtopic: z.string().max(160).optional(),
  difficulty: z
    .enum([
      'Very Easy',
      'Easy',
      'Moderate',
      'Medium',
      'Hard',
      'Very Hard',
      'Board Level',
      'Advanced',
    ])
    .default('Moderate'),
  format: z
    .enum([
      'MCQ',
      'Multiple-Select MCQ',
      'Assertion and Reason',
      'True or False',
      'Very Short Answer',
      'Short Answer',
      'Long Answer',
      'Case-Based',
      'Competency-Based',
      'HOTS',
      'Numerical',
      'Diagram-Based',
      'Map-Based',
      'Source-Based',
      'Language / Extract-Based',
      'Practical / Experimental',
      'Programming / SQL',
      'Accountancy / Economics',
    ])
    .default('MCQ'),
  marks: z.number().min(0.5).max(10).optional(),
  count: z.number().int().min(1).max(10).default(5),
  weakTopics: z.array(z.string().max(120)).max(5).optional(),
  existingPrompts: z.array(z.string().max(240)).max(15).optional(),
});

const StudyPlanRequestSchema = z.object({
  studentClass: z.enum(['9', '10', '11', '12']).default('10'),
  academicYear: z.enum(['2026-27', '2027-28']).default('2026-27'),
  dailyTargetMinutes: z.number().int().min(15).max(360).default(90),
  examDate: z.string().max(32).optional(),
  weakChapters: z
    .array(
      z.object({
        subjectId: z.string().max(64),
        subjectName: z.string().max(80),
        chapterId: z.string().max(128),
        chapterTitle: z.string().max(160),
        masteryPercent: z.number().min(0).max(100),
      })
    )
    .max(12)
    .optional(),
  subjects: z.array(z.string().max(64)).max(8).optional(),
});

const LayeredSvgRequestSchema = z.object({
  prompt: z.string().min(4).max(400),
  subjectId: z.string().max(64).default('science'),
  aspectRatio: z.enum(['1:1', '4:3', '16:9']).default('4:3'),
});

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Health endpoint (never exposes secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    service: 'dino-scholar-api',
  });
});

function isValidApkFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 102400) return false;
    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(4);
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    return header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
  } catch {
    return false;
  }
}

function resolveGodApkPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'src', 'god.apk'),
    path.resolve(process.cwd(), 'dist', 'god.apk'),
  ];
  return candidates.find((p) => fs.existsSync(p) && isValidApkFile(p)) ?? null;
}

function getConfiguredApkUrl(): string | null {
  const raw = (process.env.APK_DOWNLOAD_URL || '').trim();
  if (!raw) {
    return 'https://github.com/Divyansh8610/Dino-Scholar-/releases/latest/download/god.apk';
  }
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

app.get('/api/apk-status', (_req, res) => {
  const apkPath = resolveGodApkPath();
  if (apkPath) {
    const stat = fs.statSync(apkPath);
    res.json({
      available: true,
      source: 'local',
      url: '/god.apk',
      filename: 'god.apk',
      sizeBytes: stat.size,
    });
    return;
  }
  const externalUrl = getConfiguredApkUrl();
  if (externalUrl) {
    res.json({
      available: true,
      source: 'remote',
      url: externalUrl,
      filename: 'god.apk',
    });
    return;
  }
  res.json({ available: false, filename: 'god.apk' });
});

app.get('/god.apk', (_req, res) => {
  const apkPath = resolveGodApkPath();
  if (apkPath) {
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="god.apk"');
    res.sendFile(apkPath);
    return;
  }
  const externalUrl = getConfiguredApkUrl();
  if (externalUrl) {
    res.redirect(302, externalUrl);
    return;
  }
  res.status(404).json({
    error: 'No verified god.apk has been published yet. Run the GitHub Actions workflow (.github/workflows/android-apk.yml) or npm run android:build-apk locally.',
  });
});

// 1. AI Dino Tutor endpoint (server-side gemini-helium)
app.post('/api/ai/tutor', checkRateLimit, async (req, res) => {
  const parsed = TutorRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid tutor request payload.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add it in Settings > Secrets.',
    });
    return;
  }

  const { message, history = [], studentClass, academicYear, language, subject, chapter } = parsed.data;
  const languageGuide =
    language === 'hi'
      ? 'Respond clearly in simple Hindi (Devanagari script). Keep technical symbols/formulas in standard Latin notation.'
      : language === 'hinglish'
        ? 'Respond in friendly, clear Hinglish (Hindi written in Roman script mixed naturally with English academic terms).'
        : 'Respond in clear, concise, student-friendly English.';

  const contextSummary = [
    `CBSE Class ${studentClass}`,
    `Academic Session ${academicYear}`,
    subject ? `Subject: ${subject}` : null,
    chapter ? `Chapter: ${chapter}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const systemInstruction = `You are Dino Tutor, the calm, encouraging AI mentor inside DINO SCHOLAR — a completely free CBSE study platform.
Academic context: ${contextSummary}.
Language instruction: ${languageGuide}
Rules:
1. Follow the official NCERT / CBSE curriculum accurately. Do not fabricate previous-year board question numbers or promise board exam scores.
2. Distinguish clearly when you are uncertain about any session-specific syllabus update.
3. Explain step-by-step for numericals, formulas, or literary themes. Use clear headings and bullet points where helpful.
4. Keep answers focused, accurate, and encouraging without childish exaggeration.
5. Never ask for or mention payments, subscriptions, or upgrades — DINO SCHOLAR is completely free.`;

  const priorTranscript = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Dino Tutor'}: ${m.content}`)
    .join('\n\n');

  const promptInput = priorTranscript
    ? `Previous conversation:\n${priorTranscript}\n\nStudent's new question:\n${message}`
    : message;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'The clear, structured tutor explanation in the requested language.',
            },
            reaction: {
              type: 'string',
              enum: ['explaining', 'encouraging', 'celebrating', 'thinking'],
            },
            followUps: {
              type: 'array',
              items: { type: 'string' },
              description: 'Two to three concise follow-up study questions.',
            },
            conceptTag: {
              type: 'string',
              description: 'Short label for the key CBSE concept covered.',
            },
          },
          required: ['reply', 'reaction', 'followUps', 'conceptTag'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The AI tutor returned an empty response.' });
      return;
    }

    const result = JSON.parse(rawText);
    res.json({
      reply: String(result.reply || ''),
      reaction: result.reaction || 'explaining',
      followUps: Array.isArray(result.followUps) ? result.followUps.slice(0, 3) : [],
      conceptTag: String(result.conceptTag || 'CBSE Concept'),
      sourceLabel: 'AI-Generated Explanation',
    });
  } catch (err) {
    const { status, message: errMsg } = extractErrorMessage(err);
    res.status(status).json({ error: errMsg });
  }
});

// 2. Adaptive & Batch CBSE Question Generator (server-side gemini-helium)
app.post('/api/ai/questions', checkRateLimit, async (req, res) => {
  const parsed = QuestionsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question generation parameters.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add it in Settings > Secrets.',
    });
    return;
  }

  const {
    studentClass,
    stream,
    academicYear,
    subject,
    chapter,
    topic,
    subtopic,
    difficulty,
    format,
    marks,
    count,
    weakTopics = [],
    existingPrompts = [],
  } = parsed.data;

  const difficultyMap: Record<string, { level: number; defaultSec: number }> = {
    'Very Easy': { level: 1, defaultSec: 30 },
    Easy: { level: 2, defaultSec: 45 },
    Moderate: { level: 3, defaultSec: 60 },
    Medium: { level: 3, defaultSec: 60 },
    Hard: { level: 4, defaultSec: 90 },
    'Board Level': { level: 4, defaultSec: 90 },
    'Very Hard': { level: 5, defaultSec: 120 },
    Advanced: { level: 5, defaultSec: 120 },
  };
  const diffInfo = difficultyMap[difficulty] || { level: 3, defaultSec: 60 };

  const systemInstruction = `You are a senior CBSE curriculum question author creating original practice questions for DINO SCHOLAR.
Generate EXACTLY ${count} UNIQUE, factually accurate, syllabus-aligned questions.
STRICT ACADEMIC INTEGRITY:
- Never label these as official CBSE Previous-Year Questions (PYQs), Board Papers, or Sample Papers.
- Never fabricate exam years, paper codes, or official question numbers.
- Do NOT repeat or paraphrase any prompt listed in the avoided questions section.
- Every question MUST include an accurate correctAnswer (matching one option exactly for MCQ/Assertion and Reason/True or False), clear explanation, step-by-step solutionSteps, commonMistake, learningTip, difficultyReason, cognitiveSkill, marks, and estimatedTimeSeconds.`;

  const formatHints: Record<string, string> = {
    MCQ: 'Provide exactly 4 distinct options.',
    'Multiple-Select MCQ': 'Provide 4 distinct options; list all correct option texts separated by "; " in correctAnswer.',
    'Assertion and Reason':
      'Start prompt with "Assertion (A): ..." and "Reason (R): ..." and provide the 4 standard CBSE options.',
    'True or False': 'Provide ["True", "False"].',
    'Case-Based': 'Put the short real-world context scenario in "passage", and the question in "prompt". Provide 4 options or empty array for short answer.',
    'Source-Based': 'Put the short historical/text source extract in "passage" and the analytical question in "prompt".',
    'Language / Extract-Based': 'Put the literary extract in "passage" and comprehension question in "prompt".',
    Numerical: 'Provide clear SI units/values. Provide 4 plausible numeric options or empty array if open numerical.',
    'Very Short Answer': 'Leave options empty [] and give a crisp 1-2 line model correctAnswer.',
    'Short Answer': 'Leave options empty [] and give a concise 2-3 sentence model correctAnswer.',
    'Long Answer': 'Leave options empty [] and provide structured key points in correctAnswer and detailed solutionSteps.',
    'Diagram-Based': 'Describe the diagram scenario clearly in prompt and ask a labeling/interpretation question.',
    'Map-Based': 'Ask a CBSE India or World map identification question describing the feature or event.',
    'Programming / SQL': 'Include clean code/table context in passage or prompt with exact expected output or SQL query.',
    'Accountancy / Economics': 'Provide balanced figures/schedule in passage or prompt and verify arithmetic carefully.',
  };

  const prompt = `Create ${count} original CBSE Class ${studentClass}${stream ? ` (${stream} Stream)` : ''} — Session ${academicYear} questions:
Subject: ${subject}
Chapter: ${chapter}
${topic ? `Topic: ${topic}` : ''}
${subtopic ? `Subtopic: ${subtopic}` : ''}
Format: ${format}
Difficulty: ${difficulty} (Level ${diffInfo.level} of 5)
${marks ? `Target Marks: ${marks}` : ''}
${weakTopics.length > 0 ? `Strengthen weak topics: ${weakTopics.join(', ')}` : ''}
Formatting rule: ${formatHints[format] || 'Use 4 clear options for objective questions, or [] for open-ended questions.'}
${
  existingPrompts.length > 0
    ? `\nAVOID duplicating or paraphrasing these existing questions:\n${existingPrompts.map((p, i) => `${i + 1}. ${p}`).join('\n')}`
    : ''
}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              prompt: { type: 'string' },
              passage: { type: 'string' },
              topic: { type: 'string' },
              subtopic: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
              solutionSteps: { type: 'array', items: { type: 'string' } },
              commonMistake: { type: 'string' },
              learningTip: { type: 'string' },
              difficultyReason: { type: 'string' },
              cognitiveSkill: { type: 'string' },
              marks: { type: 'number' },
              estimatedTimeSeconds: { type: 'integer' },
            },
            required: [
              'prompt',
              'topic',
              'options',
              'correctAnswer',
              'explanation',
              'solutionSteps',
              'commonMistake',
              'learningTip',
              'difficultyReason',
              'cognitiveSkill',
              'marks',
              'estimatedTimeSeconds',
            ],
          },
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '[]';
    const items = JSON.parse(rawText);
    const questions = (Array.isArray(items) ? items : []).map((q, idx) => ({
      id: `ai_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`,
      studentClass,
      stream: stream || null,
      academicYear,
      subject,
      chapter,
      topic: String(q.topic || topic || chapter),
      subtopic: q.subtopic ? String(q.subtopic) : subtopic || '',
      format,
      difficulty,
      difficultyLevel: diffInfo.level,
      difficultyReason: String(q.difficultyReason || ''),
      cognitiveSkill: String(q.cognitiveSkill || 'Understanding'),
      marks: Number(q.marks) || marks || 1,
      estimatedTimeSeconds: Math.min(1800, Math.max(15, Number(q.estimatedTimeSeconds) || diffInfo.defaultSec)),
      sourceType: 'AI_GENERATED',
      sourceTitle: 'DINO SCHOLAR AI Question Generator',
      sourceYear: null,
      paperCode: null,
      questionNumber: null,
      verificationStatus: 'pending',
      syllabusStatus: 'current',
      prompt: String(q.prompt || ''),
      passage: q.passage ? String(q.passage) : '',
      options: Array.isArray(q.options) ? q.options.map(String).slice(0, 6) : [],
      correctAnswer: String(q.correctAnswer || ''),
      explanation: String(q.explanation || ''),
      solutionSteps: Array.isArray(q.solutionSteps) ? q.solutionSteps.map(String).slice(0, 12) : [],
      commonMistake: String(q.commonMistake || ''),
      learningTip: String(q.learningTip || ''),
    }));

    res.json({ questions });
  } catch (err) {
    const { status, message: errMsg } = extractErrorMessage(err);
    res.status(status).json({ error: errMsg });
  }
});

// 3. Personalised Study Plan Generator
app.post('/api/ai/study-plan', checkRateLimit, async (req, res) => {
  const parsed = StudyPlanRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid study plan parameters.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add it in Settings > Secrets.',
    });
    return;
  }

  const { studentClass, academicYear, dailyTargetMinutes, examDate, weakChapters = [], subjects = [] } = parsed.data;
  const prompt = `Build a realistic, balanced 4-task daily CBSE study plan for a Class ${studentClass} student (Session ${academicYear}).
Daily time budget: ${dailyTargetMinutes} minutes total (sum of targetMinutes should fit within this budget).
${examDate ? `Target Exam Date: ${examDate}` : ''}
${subjects.length > 0 ? `Selected subjects: ${subjects.join(', ')}` : ''}
${
  weakChapters.length > 0
    ? `Weakest chapters needing priority: ${weakChapters
        .map((c) => `${c.subjectName} — ${c.chapterTitle} (${c.masteryPercent}% mastery, id:${c.chapterId}, subjectId:${c.subjectId})`)
        .join('; ')}`
    : 'No prior weak chapter data yet — recommend balanced foundational chapters across Mathematics, Science, and Social Science.'
}
Return 4 concrete, actionable tasks.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You create practical, healthy CBSE study plans. Keep tasks concise (under 70 characters), realistic, and avoid burnout.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  subjectId: { type: 'string' },
                  chapterId: { type: 'string' },
                  targetMinutes: { type: 'integer' },
                },
                required: ['title', 'subjectId', 'chapterId', 'targetMinutes'],
              },
            },
          },
          required: ['summary', 'tasks'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const data = JSON.parse(rawText);
    res.json({
      summary: String(data.summary || ''),
      tasks: Array.isArray(data.tasks) ? data.tasks.slice(0, 6) : [],
      note: 'Estimated recommendation based on your current study goals.',
    });
  } catch (err) {
    const { status, message: errMsg } = extractErrorMessage(err);
    res.status(status).json({ error: errMsg });
  }
});

// 4. Editable Layered SVG Diagram Generator (standard gemini-helium model, no paid key required)
app.post('/api/ai/layered-svg', checkRateLimit, async (req, res) => {
  const parsed = LayeredSvgRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid diagram prompt.' });
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Add it in Settings > Secrets.',
    });
    return;
  }

  const { prompt, subjectId, aspectRatio } = parsed.data;
  const viewBox =
    aspectRatio === '1:1'
      ? '0 0 500 500'
      : aspectRatio === '16:9'
        ? '0 0 640 360'
        : '0 0 640 420';

  const systemInstruction = `You are a textbook SVG diagram illustrator for CBSE ${subjectId}.
Return a clean, self-contained, valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"> graphic.
Requirements:
- Organize the drawing into 3 to 5 logical top-level <g id="..." data-layer-name="..."> layers (for example: Canvas Background, Main Structure, Annotations/Arrows, Text Labels).
- Include crisp, readable <text> labels using font-family="Plus Jakarta Sans, sans-serif".
- Use palette: deep indigo #4F46E5, soft coral #F28B82, emerald #16865B, slate #171923, muted border #E7E9EF, white #FFFFFF background.
- Never include <script>, event handlers, external URLs, or <foreignObject>.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Draw an accurate, well-spaced labeled educational diagram for: ${prompt}`,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            svgMarkup: { type: 'string' },
          },
          required: ['title', 'svgMarkup'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The model returned an empty diagram response.' });
      return;
    }

    const data = JSON.parse(rawText);
    const svgMarkup = String(data.svgMarkup || '').trim();
    if (!svgMarkup.startsWith('<svg')) {
      res.status(502).json({ error: 'Generated output was not valid SVG markup. Try refining the prompt.' });
      return;
    }

    res.json({
      title: String(data.title || prompt.slice(0, 48)),
      svgMarkup,
      model: 'gemini-helium',
    });
  } catch (err) {
    const { status, message: errMsg } = extractErrorMessage(err);
    res.status(status).json({ error: errMsg });
  }
});

// Mount Vite in dev or static dist in production
async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DINO SCHOLAR server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DINO SCHOLAR server:', err);
  process.exit(1);
});
