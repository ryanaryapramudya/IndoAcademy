/**
 * Seed learningObjectives untuk courses yang kosong.
 * Jalankan dari folder backend: node seed-objectives.js
 *
 * Menggunakan PrismaPg + Pool (pola Prisma 7).
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const DEFAULT_OBJECTIVES = [
  'Memahami konsep dasar dan fondasi materi secara menyeluruh',
  'Menguasai teknik dan metode yang diajarkan di setiap modul',
  'Mampu menerapkan ilmu dalam studi kasus dan latihan praktik',
  'Siap melanjutkan ke materi tingkat lanjutan dengan percaya diri',
];

const DEFAULT_TARGETS = [
  'Pemula yang ingin memulai belajar dari nol',
  'Pelajar dan mahasiswa yang membutuhkan materi tambahan',
  'Profesional yang ingin mengupgrade skill dan kompetensi',
  'Siapa saja yang tertarik mendalami bidang ini',
];

async function main() {
  // Cari courses yang learningObjectives kosong/null
  const courses = await prisma.course.findMany({
    where: {
      deletedAt: null,
      OR: [
        { learningObjectives: { equals: [] } },
        { learningObjectives: { equals: null } },
      ],
    },
    select: { id: true, title: true, learningObjectives: true },
  });

  console.log(`Ditemukan ${courses.length} course dengan learningObjectives kosong:`);
  for (const c of courses) {
    console.log(`  - ${c.title} (${c.id})`);
  }

  if (courses.length === 0) {
    console.log('Tidak ada yang perlu diisi.');
    return;
  }

  // Update satu per satu
  for (const c of courses) {
    await prisma.course.update({
      where: { id: c.id },
      data: { learningObjectives: DEFAULT_OBJECTIVES },
    });
    console.log(`✓ ${c.title} diisi.`);
  }

  console.log('\nSelesai! Catatan: targetAudience belum ada di schema — perlu migrasi dulu.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
