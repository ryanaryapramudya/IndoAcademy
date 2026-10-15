/**
 * inspect-courses.js — dump struktur course -> section -> lesson (ringkas).
 * Baca saja, tidak mengubah apa pun.
 *   cd backend && node inspect-courses.js
 */
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
(function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
})();
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL tidak ada'); process.exit(1); }
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const courses = await prisma.course.findMany({
    select: {
      id: true, title: true,
      sections: {
        orderBy: { order: 'asc' },
        select: {
          title: true,
          lessons: {
            orderBy: { order: 'asc' },
            select: { title: true, type: true, videoYoutubeId: true, content: true, duration: true },
          },
        },
      },
      _count: { select: { quizzes: true } },
    },
    orderBy: { title: 'asc' },
  });
  for (const c of courses) {
    console.log(`\n== ${c.title} (${c.sections.length} section, ${c._count.quizzes} kuis)`);
    for (const s of c.sections) {
      console.log(`   [S] ${s.title} (${s.lessons.length} lesson)`);
      for (const l of s.lessons) {
        const vid = l.videoYoutubeId ? `YT:${l.videoYoutubeId}` : 'no-YT';
        const clen = l.content ? `${l.content.length} char` : 'no-content';
        console.log(`     - (${l.type}) ${l.title} | ${vid} | ${clen} | ${l.duration}s`);
      }
    }
  }
  if (!courses.length) console.log('(tidak ada course)');
}
main().catch(e => { console.error(e.message); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
