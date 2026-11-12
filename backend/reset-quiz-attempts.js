/**
 * Reset SEMENTARA untuk tes: hapus attempt in_progress (belum dikumpulkan)
 * milik satu user + satu kuis, agar dropdown & tombol kembali ke kondisi fresh.
 * HANYA menghapus status in_progress — attempt completed (ada skor) TIDAK disentuh.
 *
 * Dijalankan dari folder backend ATAU root project (dotenv dibaca dari
 * backend/.env via __dirname, jadi aman dari mana saja):
 *   node backend/reset-quiz-attempts.js            (DRY-RUN: hanya melapor)
 *   node backend/reset-quiz-attempts.js --apply    (menghapus)
 *
 * Target default: lesson uhuhuh + user bernama Andi.
 * Ubah via argumen: --lesson <lessonId> --user <nama-atau-email>
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const APPLY = process.argv.includes('--apply');
function argVal(name, def) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const LESSON_ID = argVal('--lesson', '9cd88183-91a2-4ca7-8b99-8130909c18a8');
const USER_KEY = argVal('--user', 'Andi');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const lesson = await prisma.lesson.findUnique({ where: { id: LESSON_ID }, select: { id: true, title: true } });
  if (!lesson) {
    console.log('Lesson tidak ditemukan:', LESSON_ID);
    return;
  }
  const quiz = await prisma.quiz.findFirst({ where: { lessonId: LESSON_ID, deletedAt: null }, select: { id: true, title: true } });
  if (!quiz) {
    console.log('Kuis tidak ditemukan untuk lesson:', lesson.title);
    return;
  }
  const users = await prisma.user.findMany({
    where: { OR: [{ name: { contains: USER_KEY, mode: 'insensitive' } }, { email: { contains: USER_KEY, mode: 'insensitive' } }] },
    select: { id: true, name: true, email: true },
  });
  if (users.length !== 1) {
    console.log(`User '${USER_KEY}' tidak unik/ditemukan (${users.length}):`, users.map((u) => `${u.name} <${u.email}>`).join(' | ') || '-');
    console.log('Pakai --user <nama/email lebih spesifik>.');
    return;
  }
  const user = users[0];
  const targets = await prisma.quizAttempt.findMany({
    where: { userId: user.id, quizId: quiz.id, status: 'in_progress' },
    select: { id: true, attemptNumber: true, createdAt: true },
    orderBy: { attemptNumber: 'asc' },
  });
  console.log(`Lesson: ${lesson.title} | Kuis: ${quiz.title} | User: ${user.name} <${user.email}>`);
  console.log(`Ditemukan ${targets.length} attempt in_progress:`);
  for (const t of targets) {
    console.log(`  - Percobaan ${t.attemptNumber} | ${t.createdAt.toISOString()} | ${t.id}`);
  }
  if (targets.length === 0) {
    console.log('Tidak ada yang dihapus.');
    return;
  }
  if (!APPLY) {
    console.log('DRY-RUN: tambah --apply untuk menghapus.');
    return;
  }
  const res = await prisma.quizAttempt.deleteMany({ where: { userId: user.id, quizId: quiz.id, status: 'in_progress' } });
  const remaining = await prisma.quizAttempt.count({ where: { userId: user.id, quizId: quiz.id } });
  console.log(`DIHAPUS: ${res.count} attempt in_progress. Sisa attempt user+kuis ini: ${remaining}.`);
}

main()
  .catch((e) => {
    console.error('GAGAL:', e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
