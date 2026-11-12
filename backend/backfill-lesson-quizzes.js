/**
 * Backfill D2 kuis: lesson type quiz yang content JSON-nya masih berisi
 * soal -> buatkan Quiz row-nya, lalu bersihkan soal/kunci dari content
 * lesson (sisakan {instructions}) agar kunci tidak lagi bocor lewat payload.
 *
 * Jalankan dari folder backend SETELAH `npx prisma generate && npx prisma db push`
 * (schema baru: Quiz.lessonId @unique, Quiz.dueDate, Quiz.latePolicy,
 * QuizAttempt.isLate):
 *   node backfill-lesson-quizzes.js            (DRY-RUN: hanya melapor)
 *   node backfill-lesson-quizzes.js --apply    (menulis ke DB)
 *
 * Idempotent & aman di-run ulang:
 *  - Lesson yang sudah punya Quiz (lessonId) di-skip.
 *  - Bila Quiz sudah ada DAN urutan questionText-nya sama persis dengan
 *    soal di content (tanda migrasi sebelumnya sempat terpotong sebelum
 *    pembersihan), content tetap dibersihkan.
 *  - Bila Quiz sudah ada tapi soalnya BERBEDA dari content, content TIDAK
 *    disentuh dan lesson dilaporkan sebagai PERINGATAN (cek manual).
 *  - Lesson tanpa soal di content di-skip (bukan kandidat migrasi).
 *
 * Mapping soal sama persis dengan syncLessonQuiz di lesson.service.ts:
 *  options[i] -> answers, correctOptionIndex -> isCorrect, explanation,
 *  order = index, questionType = multiple_choice, points = 10,
 *  timer = timerMinutes, passingGrade (default 75), maxAttempts
 *  (default 0 = tanpa batas), dueDate, latePolicy.
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const APPLY = process.argv.includes('--apply');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function parseQuizContent(raw) {
  if (!raw) return null;
  try {
    const p = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!p || typeof p !== 'object') return null;
    if (!Array.isArray(p.questions) || p.questions.length === 0) return null;
    return p;
  } catch {
    return null;
  }
}

function buildQuizData(lesson, parsed) {
  return {
    title: lesson.title,
    courseId: lesson.section.courseId,
    lessonId: lesson.id,
    timer: parsed.timerMinutes != null ? Number(parsed.timerMinutes) : null,
    passingGrade: parsed.passingGrade != null ? Number(parsed.passingGrade) : 75,
    maxAttempts: parsed.maxAttempts != null ? Number(parsed.maxAttempts) : 0,
    dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
    latePolicy: parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked',
    questions: {
      create: parsed.questions.map((q, i) => ({
        questionText: q.questionText,
        questionType: 'multiple_choice',
        points: 10,
        explanation: q.explanation || null,
        order: i,
        answers: {
          create: (Array.isArray(q.options) ? q.options : []).map((opt, j) => ({
            answerText: opt,
            isCorrect: j === q.correctOptionIndex,
          })),
        },
      })),
    },
  };
}

async function main() {
  console.log(APPLY ? 'MODE: APPLY (menulis ke DB)' : 'MODE: DRY-RUN (tidak menulis apa pun — tambah --apply untuk eksekusi)');

  const lessons = await prisma.lesson.findMany({
    where: { type: 'quiz', deletedAt: null },
    include: { section: { select: { courseId: true } } },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`Lesson kuis ditemukan: ${lessons.length}`);

  let created = 0, cleanedAfterSkip = 0, skippedHasQuiz = 0, skippedNoQuestions = 0, warnings = 0;

  for (const lesson of lessons) {
    const parsed = parseQuizContent(lesson.content);
    if (!parsed) {
      skippedNoQuestions++;
      continue;
    }
    if (!lesson.section) {
      warnings++;
      console.log(`[PERINGATAN] lesson ${lesson.id} (${lesson.title}): tanpa section — dilewati, cek manual.`);
      continue;
    }

    const existing = await prisma.quiz.findFirst({
      where: { lessonId: lesson.id, deletedAt: null },
      include: { questions: { orderBy: { order: 'asc' }, select: { questionText: true } } },
    });

    if (existing) {
      // Sudah punya Quiz: bersihkan content HANYA bila soalnya cocok persis
      // (migrasi sebelumnya terpotong sebelum pembersihan).
      const existingTexts = existing.questions.map((q) => q.questionText);
      const contentTexts = parsed.questions.map((q) => q.questionText);
      const match = existingTexts.length === contentTexts.length &&
        existingTexts.every((t, i) => t === contentTexts[i]);
      if (match) {
        if (APPLY) {
          await prisma.lesson.update({
            where: { id: lesson.id },
            data: { content: JSON.stringify({ instructions: parsed.instructions || '' }) },
          });
        }
        cleanedAfterSkip++;
        console.log(`[BERSIHKAN] lesson ${lesson.id} (${lesson.title}): Quiz sudah ada + soal cocok -> content dibersihkan.`);
      } else {
        warnings++;
        console.log(`[PERINGATAN] lesson ${lesson.id} (${lesson.title}): sudah punya Quiz TAPI soal berbeda dari content — content TIDAK disentuh, cek manual.`);
      }
      skippedHasQuiz++;
      continue;
    }

    if (APPLY) {
      await prisma.$transaction([
        prisma.quiz.create({ data: buildQuizData(lesson, parsed) }),
        prisma.lesson.update({
          where: { id: lesson.id },
          data: { content: JSON.stringify({ instructions: parsed.instructions || '' }) },
        }),
      ]);
    }
    created++;
    console.log(`[MIGRASI] lesson ${lesson.id} (${lesson.title}): ${parsed.questions.length} soal -> Quiz baru, content dibersihkan.`);
  }

  console.log('--- RINGKASAN ---');
  console.log(`Dimigrasi (Quiz baru): ${created}`);
  console.log(`Dibersihkan (Quiz sudah ada, soal cocok): ${cleanedAfterSkip}`);
  console.log(`Dilewati (sudah punya Quiz): ${skippedHasQuiz}`);
  console.log(`Dilewati (content tanpa soal): ${skippedNoQuestions}`);
  console.log(`Peringatan (cek manual): ${warnings}`);
  if (!APPLY) console.log('Ini DRY-RUN: tidak ada yang ditulis. Jalankan dengan --apply untuk eksekusi.');
}

main()
  .catch((e) => {
    console.error('Backfill GAGAL:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
