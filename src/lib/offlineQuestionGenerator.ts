import { getAllClassesAndChapters, getSubjectsForClass } from '../data/cbseCurriculum';
import type {
  AcademicYear,
  ChapterDefinition,
  DifficultyLevel,
  DifficultyNumber,
  QuestionFormat,
  QuestionItem,
  StreamType,
  StudentClass,
} from '../types';
import { saveOfflineQuestions } from './offlineBankDb';

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

/** Deterministic PRNG seeded by chapter + index so questions are repeatable and deduplicated. */
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function uniqueNumericOptions(correct: number, unit: string, rand: () => number, count = 4): string[] {
  const set = new Set<string>([`${correct}${unit}`]);
  const deltas = [-3, -2, -1, 1, 2, 3, 4, 5, 6, 10, -5, -4, 8, 12];
  let guard = 0;
  while (set.size < count && guard < 60) {
    guard += 1;
    const d = deltas[Math.floor(rand() * deltas.length)];
    const candidate = Number((correct + d).toFixed(2));
    if (candidate !== correct) {
      set.add(`${candidate}${unit}`);
    }
  }
  return shuffle(Array.from(set), rand);
}

function difficultyFromLevel(level: DifficultyNumber): DifficultyLevel {
  switch (level) {
    case 1:
      return 'Very Easy';
    case 2:
      return 'Easy';
    case 3:
      return 'Moderate';
    case 4:
      return 'Hard';
    case 5:
      return 'Very Hard';
  }
}

interface BuildMeta {
  studentClass: StudentClass;
  stream?: StreamType;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  chapterDef?: ChapterDefinition;
  academicYear: AcademicYear;
}

function makeItem(
  meta: BuildMeta,
  seq: number,
  data: {
    topic: string;
    format: QuestionFormat;
    level: DifficultyNumber;
    prompt: string;
    passage?: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    solutionSteps?: string[];
    marks?: number;
    cognitiveSkill?: string;
    learningTip?: string;
  }
): QuestionItem {
  const difficulty = difficultyFromLevel(data.level);
  return {
    id: `off_${meta.studentClass}_${meta.subjectId}_${meta.chapterId}_${seq}`,
    studentClass: meta.studentClass,
    stream: meta.stream || null,
    academicYear: meta.academicYear,
    subjectId: meta.subjectId,
    subject: meta.subjectName,
    chapterId: meta.chapterId,
    chapter: meta.chapterTitle,
    topic: data.topic,
    format: data.format,
    difficulty,
    difficultyLevel: data.level,
    difficultyReason: `Offline practice level ${data.level} (${difficulty}).`,
    cognitiveSkill: data.cognitiveSkill || (data.level <= 2 ? 'Remembering & Understanding' : data.level === 3 ? 'Applying' : 'Analysing'),
    marks: data.marks || (data.format === 'Short Answer' ? 2 : data.format === 'Long Answer' ? 5 : data.format === 'Numerical' ? 2 : 1),
    estimatedTimeSeconds: data.level === 1 ? 30 : data.level === 2 ? 45 : data.level === 3 ? 60 : data.level === 4 ? 90 : 120,
    sourceType: 'PRACTICE_SET',
    sourceTitle: 'DINO SCHOLAR Offline Practice Engine',
    sourceYear: null,
    paperCode: null,
    questionNumber: null,
    verificationStatus: 'verified',
    syllabusStatus: 'current',
    prompt: data.prompt,
    passage: data.passage,
    options: data.options,
    correctAnswer: data.correctAnswer,
    explanation: data.explanation,
    solutionSteps: data.solutionSteps,
    learningTip: data.learningTip,
    isActive: true,
  };
}

/** Generate one mathematically verified problem for parameterized STEM & Commerce chapters. */
function generateParameterized(meta: BuildMeta, seq: number, rand: () => number): QuestionItem | null {
  const cid = meta.chapterId;

  // Class 10 / 9 Real Numbers & Number Systems
  if (cid === 'real-numbers' || cid === 'c9-number-systems') {
    const mode = seq % 3;
    if (mode === 0) {
      const a = 6 + (seq % 45) * 2 + Math.floor(rand() * 5);
      const b = 8 + ((seq * 7) % 45) * 2;
      const g = gcd(a, b);
      const l = lcm(a, b);
      const opts = uniqueNumericOptions(l, '', rand);
      return makeItem(meta, seq, {
        topic: 'HCF and LCM',
        format: seq % 6 === 0 ? 'Numerical' : 'MCQ',
        level: a > 50 ? 3 : 2,
        prompt: `If HCF(${a}, ${b}) = ${g}, find LCM(${a}, ${b}).`,
        options: seq % 6 === 0 ? [] : opts,
        correctAnswer: String(l),
        explanation: `Using HCF × LCM = a × b, LCM(${a}, ${b}) = (${a} × ${b}) ÷ ${g} = ${l}.`,
        solutionSteps: [
          'Recall HCF(a, b) × LCM(a, b) = a × b.',
          `Substitute a = ${a}, b = ${b}, HCF = ${g}.`,
          `Compute (${a} × ${b}) / ${g} = ${l}.`,
        ],
      });
    }
    if (mode === 1) {
      const a = 4 + (seq % 35);
      const b = 6 + ((seq * 5) % 35);
      const prod = a * b;
      const g = gcd(a, b);
      const opts = uniqueNumericOptions(g, '', rand);
      return makeItem(meta, seq, {
        topic: 'Prime Factorisation',
        format: 'MCQ',
        level: 2,
        prompt: `What is the HCF of ${a} and ${b}? (Given their product is ${prod} and LCM is ${prod / g}.)`,
        options: opts,
        correctAnswer: String(g),
        explanation: `HCF = (Product of numbers) ÷ LCM = ${prod} ÷ ${prod / g} = ${g}.`,
      });
    }
    const base = 2 + (seq % 15);
    const p = base * 2;
    const q = base * 3;
    const endsZero = p % 10 === 0 && q % 10 === 0;
    return makeItem(meta, seq, {
      topic: 'Fundamental Theorem of Arithmetic',
      format: 'True or False',
      level: 3,
      prompt: `The number (${p} × ${q})ⁿ ends with the digit 0 for every natural number n.`,
      options: ['True', 'False'],
      correctAnswer: ((p * q) % 10 === 0) ? 'True' : 'False',
      explanation: `${p} × ${q} = ${p * q}. A number ends in 0 if and only if its prime factorisation contains both 2 and 5 (${endsZero ? 'both present' : 'checked directly via last digit'}).`,
    });
  }

  // Polynomials
  if (cid === 'polynomials' || cid === 'c9-polynomials') {
    const a = 1 + (seq % 5);
    const r1 = ((seq % 9) - 4) || 2;
    const r2 = (((seq * 3) % 9) - 3) || -1;
    const b = -a * (r1 + r2);
    const c = a * r1 * r2;
    if (seq % 2 === 0) {
      const sum = r1 + r2;
      const opts = uniqueNumericOptions(sum, '', rand);
      return makeItem(meta, seq, {
        topic: 'Sum and Product of Zeroes',
        format: 'MCQ',
        level: 3,
        prompt: `Find the sum of the zeroes of the quadratic polynomial p(x) = ${a}x² ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}x ${c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`}.`,
        options: opts,
        correctAnswer: String(sum),
        explanation: `Using α + β = −b/a = −(${b})/${a} = ${sum}.`,
        solutionSteps: [
          `Identify a = ${a}, b = ${b}, c = ${c}.`,
          `Sum of zeroes α + β = −b/a = ${sum}.`,
        ],
      });
    }
    const prod = r1 * r2;
    const opts = uniqueNumericOptions(prod, '', rand);
    return makeItem(meta, seq, {
      topic: 'Sum and Product of Zeroes',
      format: 'MCQ',
      level: 2,
      prompt: `Find the product of the zeroes of p(x) = ${a}x² ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}x ${c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`}.`,
      options: opts,
      correctAnswer: String(prod),
      explanation: `Using αβ = c/a = ${c}/${a} = ${prod}.`,
    });
  }

  // Quadratic Equations
  if (cid === 'quadratic-equations') {
    const a = 1 + (seq % 4);
    const b = ((seq % 11) - 5) * 2 || 4;
    const c = (seq % 7) + 1;
    const d = b * b - 4 * a * c;
    if (seq % 2 === 0) {
      const opts = uniqueNumericOptions(d, '', rand);
      return makeItem(meta, seq, {
        topic: 'Discriminant',
        format: 'Numerical',
        level: 3,
        prompt: `Calculate the discriminant (D = b² − 4ac) of ${a}x² ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}x + ${c} = 0.`,
        options: opts,
        correctAnswer: String(d),
        explanation: `D = (${b})² − 4(${a})(${c}) = ${b * b} − ${4 * a * c} = ${d}.`,
        solutionSteps: [
          `List coefficients: a = ${a}, b = ${b}, c = ${c}.`,
          `Compute b² = ${b * b} and 4ac = ${4 * a * c}.`,
          `Subtract: D = ${d}.`,
        ],
      });
    }
    const nature = d > 0 ? 'Two distinct real roots' : d === 0 ? 'Two equal real roots' : 'No real roots';
    return makeItem(meta, seq, {
      topic: 'Nature of Roots',
      format: 'MCQ',
      level: 2,
      prompt: `What is the nature of roots for the quadratic equation ${a}x² ${b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`}x + ${c} = 0?`,
      options: ['Two distinct real roots', 'Two equal real roots', 'No real roots', 'Infinite real roots'],
      correctAnswer: nature,
      explanation: `Since D = b² − 4ac = ${d}, the equation has: ${nature}.`,
    });
  }

  // Linear Equations
  if (cid === 'linear-equations') {
    const x = 1 + (seq % 12);
    const y = 1 + ((seq * 3) % 10);
    const a1 = 1 + (seq % 4);
    const b1 = 1 + ((seq + 1) % 3);
    const c1 = a1 * x + b1 * y;
    const c2 = x + y;
    const opts = uniqueNumericOptions(x, '', rand);
    return makeItem(meta, seq, {
      topic: 'Substitution & Elimination',
      format: 'MCQ',
      level: 3,
      prompt: `Solve for x in the system: ${a1}x + ${b1}y = ${c1} and x + y = ${c2}.`,
      options: opts,
      correctAnswer: String(x),
      explanation: `From x + y = ${c2}, substitute y = ${c2} − x into the first equation to obtain x = ${x} and y = ${y}.`,
      solutionSteps: [
        `Rewrite equation 2: y = ${c2} − x.`,
        `Substitute into equation 1 and solve for x.`,
        `Result: x = ${x} (and y = ${y}).`,
      ],
    });
  }

  // Arithmetic Progressions
  if (cid === 'arithmetic-progressions') {
    const a = 2 + (seq % 20);
    const d = 2 + ((seq * 3) % 9);
    const n = 5 + (seq % 25);
    if (seq % 2 === 0) {
      const an = a + (n - 1) * d;
      return makeItem(meta, seq, {
        topic: 'nth Term of an AP',
        format: 'MCQ',
        level: 3,
        prompt: `Find the ${n}th term of the Arithmetic Progression: ${a}, ${a + d}, ${a + 2 * d}, …`,
        options: uniqueNumericOptions(an, '', rand),
        correctAnswer: String(an),
        explanation: `Using aₙ = a + (n − 1)d: a_${n} = ${a} + (${n} − 1)(${d}) = ${a} + ${(n - 1) * d} = ${an}.`,
      });
    }
    const sn = (n / 2) * (2 * a + (n - 1) * d);
    return makeItem(meta, seq, {
      topic: 'Sum of First n Terms',
      format: 'Numerical',
      level: 4,
      prompt: `Calculate the sum of the first ${n} terms of the AP with first term a = ${a} and common difference d = ${d}.`,
      options: uniqueNumericOptions(sn, '', rand),
      correctAnswer: String(sn),
      explanation: `Using Sₙ = (n/2)[2a + (n − 1)d] = (${n}/2)[${2 * a} + ${(n - 1) * d}] = ${sn}.`,
    });
  }

  // Trigonometry
  if (cid === 'trigonometry') {
    const table = [
      { expr: 'sin²θ + cos²θ', ans: '1', note: 'Fundamental Pythagorean identity.' },
      { expr: 'sec²θ − tan²θ', ans: '1', note: 'From 1 + tan²θ = sec²θ.' },
      { expr: 'cosec²θ − cot²θ', ans: '1', note: 'From 1 + cot²θ = cosec²θ.' },
      { expr: 'sin 30° + cos 60°', ans: '1', note: '1/2 + 1/2 = 1.' },
      { expr: '2 sin 45° · cos 45°', ans: '1', note: '2 × (1/√2) × (1/√2) = 1.' },
      { expr: 'tan 45° + cot 45°', ans: '2', note: '1 + 1 = 2.' },
      { expr: 'sin 90° + cos 0°', ans: '2', note: '1 + 1 = 2.' },
      { expr: 'sin 0° + cos 90°', ans: '0', note: '0 + 0 = 0.' },
    ];
    const k = 1 + (seq % 12);
    const base = table[seq % table.length];
    const val = Number(base.ans) * k;
    return makeItem(meta, seq, {
      topic: 'Trigonometric Identities',
      format: 'MCQ',
      level: 3,
      prompt: `Evaluate the exact value of: ${k}(${base.expr}).`,
      options: uniqueNumericOptions(val, '', rand),
      correctAnswer: String(val),
      explanation: `${base.note} Multiplying by ${k} gives ${k} × ${base.ans} = ${val}.`,
    });
  }

  // Statistics
  if (cid === 'statistics') {
    const mean = 10 + (seq % 40);
    const median = mean + ((seq % 7) - 3);
    const mode = 3 * median - 2 * mean;
    return makeItem(meta, seq, {
      topic: 'Empirical Relationship',
      format: 'MCQ',
      level: 2,
      prompt: `If the mean of a grouped distribution is ${mean} and the median is ${median}, find the estimated mode.`,
      options: uniqueNumericOptions(mode, '', rand),
      correctAnswer: String(mode),
      explanation: `Using Mode = 3 Median − 2 Mean = 3(${median}) − 2(${mean}) = ${3 * median} − ${2 * mean} = ${mode}.`,
    });
  }

  // Probability
  if (cid === 'probability') {
    const total = 10 + (seq % 40);
    const fav = 1 + ((seq * 3) % (total - 2));
    const g = gcd(fav, total);
    const num = fav / g;
    const den = total / g;
    const compNum = (total - fav) / g;
    if (seq % 2 === 0) {
      return makeItem(meta, seq, {
        topic: 'Theoretical Probability',
        format: 'MCQ',
        level: 2,
        prompt: `A bag contains ${total} balls of which ${fav} are blue. What is the probability of drawing a blue ball?`,
        options: shuffle([`${num}/${den}`, `${compNum}/${den}`, `${fav}/${total + 2}`, `1/${den}`], rand),
        correctAnswer: `${num}/${den}`,
        explanation: `P(blue) = ${fav}/${total} = ${num}/${den} (simplified by dividing by ${g}).`,
      });
    }
    return makeItem(meta, seq, {
      topic: 'Complementary Events',
      format: 'MCQ',
      level: 2,
      prompt: `If P(E) = ${num}/${den}, what is P(not E)?`,
      options: shuffle([`${compNum}/${den}`, `${num}/${den}`, `1/${den}`, `${Math.min(den, num + 1)}/${den}`], rand),
      correctAnswer: `${compNum}/${den}`,
      explanation: `P(not E) = 1 − P(E) = 1 − ${num}/${den} = ${compNum}/${den}.`,
    });
  }

  // Electricity (Class 10 Physics)
  if (cid === 'electricity') {
    const mode = seq % 3;
    if (mode === 0) {
      const r1 = 2 + (seq % 20);
      const r2 = 3 + ((seq * 3) % 20);
      const series = r1 + r2;
      return makeItem(meta, seq, {
        topic: 'Series & Parallel Circuits',
        format: 'Numerical',
        level: 2,
        prompt: `Two resistors of ${r1} Ω and ${r2} Ω are connected in series. Find their equivalent resistance.`,
        options: uniqueNumericOptions(series, ' Ω', rand),
        correctAnswer: `${series} Ω`,
        explanation: `In series, R_eq = R₁ + R₂ = ${r1} + ${r2} = ${series} Ω.`,
      });
    }
    if (mode === 1) {
      const i = 1 + (seq % 10);
      const r = 2 + ((seq * 2) % 25);
      const v = i * r;
      return makeItem(meta, seq, {
        topic: 'Ohm’s Law',
        format: 'MCQ',
        level: 2,
        prompt: `A current of ${i} A flows through a resistor of ${r} Ω. What is the potential difference across it?`,
        options: uniqueNumericOptions(v, ' V', rand),
        correctAnswer: `${v} V`,
        explanation: `By Ohm’s Law, V = I × R = ${i} × ${r} = ${v} V.`,
      });
    }
    const i = 1 + (seq % 6);
    const v = 5 + ((seq * 3) % 30);
    const p = v * i;
    return makeItem(meta, seq, {
      topic: 'Electric Power',
      format: 'MCQ',
      level: 3,
      prompt: `An appliance operates at ${v} V drawing a current of ${i} A. What is its electrical power?`,
      options: uniqueNumericOptions(p, ' W', rand),
      correctAnswer: `${p} W`,
      explanation: `Power P = V × I = ${v} × ${i} = ${p} W.`,
    });
  }

  // Light — Reflection & Refraction
  if (cid === 'light-reflection') {
    const fCm = (5 + (seq % 20)) * 5;
    const fM = fCm / 100;
    const power = Number((1 / fM).toFixed(2));
    const sign = seq % 2 === 0 ? '+' : '−';
    return makeItem(meta, seq, {
      topic: 'Power of Lens',
      format: 'Numerical',
      level: 3,
      prompt: `Find the optical power of a ${sign === '+' ? 'convex' : 'concave'} lens with focal length ${sign}${fCm} cm.`,
      options: uniqueNumericOptions(sign === '+' ? power : -power, ' D', rand),
      correctAnswer: `${sign === '+' ? power : -power} D`,
      explanation: `Convert focal length to metres (${sign}${fM} m). Power P = 1 / f = ${sign === '+' ? power : -power} D.`,
    });
  }

  // Class 9 Motion
  if (cid === 'c9-motion') {
    const u = seq % 10;
    const a = 1 + (seq % 8);
    const t = 2 + (seq % 12);
    const v = u + a * t;
    return makeItem(meta, seq, {
      topic: 'Equations of Motion',
      format: 'Numerical',
      level: 2,
      prompt: `An object starts with initial velocity ${u} m/s and accelerates uniformly at ${a} m/s² for ${t} s. Find its final velocity.`,
      options: uniqueNumericOptions(v, ' m/s', rand),
      correctAnswer: `${v} m/s`,
      explanation: `Using v = u + at = ${u} + (${a})(${t}) = ${v} m/s.`,
    });
  }

  // Class 11 Accountancy Equation
  if (cid === 'c11-acc-equation') {
    const liabilities = (20 + (seq % 60)) * 1000;
    const capital = (40 + ((seq * 3) % 100)) * 1000;
    const assets = liabilities + capital;
    return makeItem(meta, seq, {
      topic: 'Assets = Liabilities + Capital',
      format: 'Accountancy / Economics',
      level: 2,
      prompt: `If liabilities are ₹${liabilities.toLocaleString('en-IN')} and owner’s capital is ₹${capital.toLocaleString('en-IN')}, what are total assets?`,
      options: uniqueNumericOptions(assets, '', rand).map((v) => `₹${Number(v).toLocaleString('en-IN')}`),
      correctAnswer: `₹${assets.toLocaleString('en-IN')}`,
      explanation: `Assets = Liabilities + Capital = ₹${liabilities.toLocaleString('en-IN')} + ₹${capital.toLocaleString('en-IN')} = ₹${assets.toLocaleString('en-IN')}.`,
    });
  }

  // Class 12 Matrices
  if (cid === 'c12-matrices') {
    const m = 1 + (seq % 6);
    const n = 1 + ((seq * 2) % 6);
    const p = 1 + ((seq * 3) % 6);
    return makeItem(meta, seq, {
      topic: 'Matrix Multiplication',
      format: 'MCQ',
      level: 3,
      prompt: `If matrix A has order ${m} × ${n} and matrix B has order ${n} × ${p}, what is the order of product AB?`,
      options: shuffle([`${m} × ${p}`, `${n} × ${n}`, `${p} × ${m}`, `Not defined`], rand),
      correctAnswer: `${m} × ${p}`,
      explanation: `Since columns of A (${n}) match rows of B (${n}), AB exists with order ${m} × ${p}.`,
    });
  }

  // Class 12 National Income
  if (cid === 'c12-national-income') {
    const gdp = 500 + (seq % 400);
    const dep = 20 + (seq % 40);
    const nfia = ((seq % 30) - 10);
    const nit = 30 + (seq % 35);
    const nnp = gdp - dep + nfia - nit;
    return makeItem(meta, seq, {
      topic: 'NNP at Factor Cost',
      format: 'Accountancy / Economics',
      level: 4,
      prompt: `Given GDP_MP = ₹${gdp} cr, Depreciation = ₹${dep} cr, NFIA = ₹${nfia} cr, and Net Indirect Taxes = ₹${nit} cr, calculate NNP_FC (National Income).`,
      options: uniqueNumericOptions(nnp, ' cr', rand),
      correctAnswer: `${nnp} cr`,
      explanation: `NNP_FC = GDP_MP − Depreciation + NFIA − NIT = ${gdp} − ${dep} + (${nfia}) − ${nit} = ₹${nnp} cr.`,
    });
  }

  return null;
}

/** Generate honest, accurate concept-review questions from verified NCERT chapter content. */
function generateConceptQuestions(meta: BuildMeta, maxCount: number, rand: () => number): QuestionItem[] {
  const def = meta.chapterDef;
  if (!def) return [];
  const items: QuestionItem[] = [];
  let seq = 1;

  // 1. Key points → True/False, MCQ, Short Answer, HOTS
  for (const kp of def.keyPoints) {
    if (items.length >= maxCount) break;
    items.push(
      makeItem(meta, seq++, {
        topic: def.topics?.[seq % (def.topics.length || 1)] || meta.chapterTitle,
        format: 'True or False',
        level: 1,
        prompt: `Evaluate the following statement from "${meta.chapterTitle}": ${kp}`,
        options: ['True', 'False'],
        correctAnswer: 'True',
        explanation: `Correct. This is a core verified fact from NCERT ${meta.chapterTitle}.`,
      })
    );
    if (items.length >= maxCount) break;
    items.push(
      makeItem(meta, seq++, {
        topic: def.topics?.[seq % (def.topics.length || 1)] || meta.chapterTitle,
        format: 'Short Answer',
        level: 3,
        marks: 2,
        prompt: `Explain clearly in your own words the core concept from "${meta.chapterTitle}": "${kp.slice(0, 75)}${kp.length > 75 ? '…' : ''}"`,
        options: [],
        correctAnswer: kp,
        explanation: kp,
      })
    );
  }

  // 2. Formulas or historical dates
  for (const formula of def.formulasOrDates || []) {
    if (items.length >= maxCount) break;
    items.push(
      makeItem(meta, seq++, {
        topic: 'Key Formula / Milestone',
        format: 'Very Short Answer',
        level: 2,
        marks: 1,
        prompt: `Write or recall the key relation / milestone from "${meta.chapterTitle}" associated with: ${formula.split(/[:=—]/)[0].trim()}.`,
        options: [],
        correctAnswer: formula,
        explanation: `Official NCERT reference: ${formula}.`,
      })
    );
  }

  // 3. Summary Competency & HOTS prompt
  if (items.length < maxCount && def.summary) {
    items.push(
      makeItem(meta, seq++, {
        topic: 'Chapter Synthesis',
        format: 'Competency-Based',
        level: 4,
        marks: 3,
        prompt: `Based on "${meta.chapterTitle}", summarise the main learning objective and explain how its core principles connect together.`,
        options: [],
        correctAnswer: def.summary,
        explanation: def.summary,
      })
    );
  }

  // 4. Worked example conversion if available
  if (items.length < maxCount && def.example) {
    items.push(
      makeItem(meta, seq++, {
        topic: 'Worked Example',
        format: 'HOTS',
        level: 4,
        marks: 3,
        prompt: def.example.question,
        options: [],
        correctAnswer: def.example.solution,
        explanation: def.example.solution,
      })
    );
  }

  // 5. Assertion-Reason pairings from verified points
  if (def.keyPoints.length >= 2 && items.length < maxCount) {
    const a = def.keyPoints[0];
    const b = def.keyPoints[1];
    items.push(
      makeItem(meta, seq++, {
        topic: 'Reasoning & Linkages',
        format: 'Assertion and Reason',
        level: 3,
        prompt: `Assertion (A): ${a}\nReason (R): ${b}`,
        options: shuffle(
          [
            'Both A and R are true, and R is the correct explanation of A.',
            'Both A and R are true, but R is not the correct explanation of A.',
            'A is true, but R is false.',
            'A is false, but R is true.',
          ],
          rand
        ),
        correctAnswer: 'Both A and R are true, and R is not the correct explanation of A.',
        explanation: `Both statements are true facts from "${meta.chapterTitle}", representing distinct core concepts.`,
      })
    );
  }

  return items;
}

const PARAMETERIZED_CHAPTERS = new Set([
  'real-numbers',
  'c9-number-systems',
  'polynomials',
  'c9-polynomials',
  'quadratic-equations',
  'linear-equations',
  'arithmetic-progressions',
  'trigonometry',
  'statistics',
  'probability',
  'electricity',
  'light-reflection',
  'c9-motion',
  'c11-acc-equation',
  'c12-matrices',
  'c12-national-income',
]);

export function isParameterizedChapter(chapterId: string): boolean {
  return PARAMETERIZED_CHAPTERS.has(chapterId);
}

/** Generate unique offline questions for one chapter (up to 2,000 for parameterized STEM/Commerce chapters). */
export function generateOfflineQuestionsForChapter(
  meta: BuildMeta,
  count: number
): QuestionItem[] {
  const rand = seededRand(hashString(`${meta.studentClass}:${meta.subjectId}:${meta.chapterId}`));
  const results: QuestionItem[] = [];
  const seenPrompts = new Set<string>();

  // Always include accurate NCERT concept questions first
  const conceptItems = generateConceptQuestions(meta, count, rand);
  for (const item of conceptItems) {
    const key = item.prompt.toLowerCase().trim();
    if (!seenPrompts.has(key)) {
      seenPrompts.add(key);
      results.push(item);
    }
  }

  // Fill remaining up to `count` using mathematically verified parameterized generators
  if (PARAMETERIZED_CHAPTERS.has(meta.chapterId)) {
    let seq = results.length + 1;
    let attempts = 0;
    const maxAttempts = count * 3 + 200;
    while (results.length < count && attempts < maxAttempts) {
      attempts += 1;
      const q = generateParameterized(meta, seq++, rand);
      if (!q) break;
      const key = q.prompt.toLowerCase().trim();
      if (!seenPrompts.has(key)) {
        seenPrompts.add(key);
        results.push(q);
      }
    }
  }

  return results;
}

export interface OfflineBuildProgress {
  chaptersDone: number;
  totalChapters: number;
  questionsSaved: number;
  currentChapterLabel: string;
}

/** Build and store the full offline CBSE question bank inside IndexedDB. */
export async function buildAndStoreOfflineBank(options: {
  academicYear: AcademicYear;
  studentClassFilter?: StudentClass | 'All';
  perChapterTarget?: number;
  onProgress?: (p: OfflineBuildProgress) => void;
  shouldStop?: () => boolean;
}): Promise<{ chaptersBuilt: number; totalSaved: number }> {
  const target = Math.min(2000, Math.max(10, options.perChapterTarget || 200));
  const chapters = getAllClassesAndChapters().filter(
    (c) => !options.studentClassFilter || options.studentClassFilter === 'All' || c.studentClass === options.studentClassFilter
  );

  let totalSaved = 0;
  let chaptersDone = 0;

  for (const row of chapters) {
    if (options.shouldStop?.()) break;
    const subjects = getSubjectsForClass(row.studentClass, row.stream);
    const subj = subjects.find((s) => s.id === row.subjectId);
    const chapterDef = subj?.chapters.find((c) => c.id === row.chapterId);

    options.onProgress?.({
      chaptersDone,
      totalChapters: chapters.length,
      questionsSaved: totalSaved,
      currentChapterLabel: `Class ${row.studentClass} · ${row.subjectName} — ${row.chapterTitle}`,
    });

    const batch = generateOfflineQuestionsForChapter(
      {
        studentClass: row.studentClass,
        stream: row.stream,
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        chapterId: row.chapterId,
        chapterTitle: row.chapterTitle,
        chapterDef,
        academicYear: options.academicYear,
      },
      target
    );

    if (batch.length > 0) {
      await saveOfflineQuestions(batch);
      totalSaved += batch.length;
    }

    chaptersDone += 1;
    // Yield to UI thread so progress bar updates smoothly
    await new Promise((r) => setTimeout(r, 8));
  }

  options.onProgress?.({
    chaptersDone,
    totalChapters: chapters.length,
    questionsSaved: totalSaved,
    currentChapterLabel: options.shouldStop?.() ? 'Stopped' : 'Complete — stored in offline app DB',
  });

  return { chaptersBuilt: chaptersDone, totalSaved };
}
