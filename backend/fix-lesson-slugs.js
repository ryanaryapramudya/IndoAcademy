/**
 * Bereskan slug lesson duplikat di dalam course yang sama.
 *
 * Jalankan dari folder backend:
 *   node fix-lesson-slugs.js          -> DRY-RUN (hanya print, tidak menulis)
 *   node fix-lesson-slugs.js --apply  -> benar-benar update database
 *
 * Aturan:
 *  - Slug harus unik per course (lesson -> section -> course).
 *  - Lesson paling awal dibuat mempertahankan slug aslinya.
 *  - Duplikat berikutnya diberi suffix -2, -3, ... (suffix dipilih agar
 *    tidak tabrakan dengan slug lain yang sudah ada di course itu).
 *  - Lesson yang sudah soft-delete (deletedAt terisi) diabaikan.
 * Script idempotent: aman dijalankan ulang.
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const APPLY = process.argv.includes('--apply');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  console.log(APPLY ? 'Mode: APPLY (database akan diubah)' : 'Mode: DRY-RUN (tidak ada perubahan ditulis)');
  console.log('');

  const courses = await prisma.course.findMany({
    where: { deletedAt: null },
    select: { id: true, title: true },
    orderBy: { createdAt: 'asc' },
  });

  let affectedCourses = 0;
  let changedLessons = 0;

  for (const course of courses) {
    const lessons = await prisma.lesson.findMany({
      where: { section: { courseId: course.id }, deletedAt: null },
      select: { id: true, title: true, slug: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    if (lessons.length === 0) continue;

    // Semua slug yang terpakai di course ini (termasuk yang tidak duplikat)
    const used = new Set(lessons.map((l) => l.slug));

    // Kelompokkan per slug, urutan createdAt asc (lesson pertama = pemilik asli)
    const groups = new Map();
    for (const l of lessons) {
      if (!groups.has(l.slug)) groups.set(l.slug, []);
      groups.get(l.slug).push(l);
    }

    const changes = [];
    for (const [slug, members] of groups) {
      if (members.length < 2) continue;
      for (const dup of members.slice(1)) {
        let n = 2;
        while (used.has(`${slug}-${n}`)) n++;
        const newSlug = `${slug}-${n}`;
        used.add(newSlug);
        changes.push({ lesson: dup, oldSlug: slug, newSlug });
      }
    }

    if (changes.length === 0) continue;
    affectedCourses++;

    console.log(`Course "${course.title}" (${course.id}): ${changes.length} lesson diubah`);
    for (const c of changes) {
      console.log(`  - "${c.lesson.title}" (${c.lesson.id}): "${c.oldSlug}" -> "${c.newSlug}"`);
      if (APPLY) {
        await prisma.lesson.update({
          where: { id: c.lesson.id },
          data: { slug: c.newSlug },
        });
      }
      changedLessons++;
    }
  }

  console.log('');
  console.log('=== Ringkasan ===');
  console.log(`Course terdampak : ${affectedCourses}`);
  console.log(`Lesson diubah    : ${changedLessons}`);
  if (!APPLY && changedLessons > 0) {
    console.log('Ini baru DRY-RUN. Jalankan ulang dengan --apply untuk menerapkan.');
  }
  if (changedLessons === 0) {
    console.log('Tidak ada slug duplikat - tidak ada perubahan (idempotent).');
  }
}

main()
  .catch((e) => {
    console.error('Script gagal:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
