/**
 * Seed data kosong untuk courses: description, learningObjectives, targetAudience.
 * Jalankan dari folder backend: node seed-course-data.js
 *
 * PRASYARAT: jalankan dulu setelah tambah field targetAudience:
 *   npx prisma generate
 *   npx prisma db push
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

// Template deskripsi per kategori (dipakai bila description kosong)
const DESC_TEMPLATES = {
  default: (title) =>
    `${title} adalah kelas komprehensif yang dirancang untuk membantu kamu menguasai materi dari dasar hingga mahir. Dengan pendekatan yang sistematis dan banyak latihan praktik, kamu akan membangun pemahaman yang kuat dan siap menerapkannya dalam dunia nyata.`,
};

// Objectives default per kategori
const OBJECTIVES_DEFAULT = [
  'Memahami konsep dasar dan fondasi materi secara menyeluruh',
  'Menguasai teknik dan metode yang diajarkan di setiap modul',
  'Mampu menerapkan ilmu dalam studi kasus dan latihan praktik',
  'Siap melanjutkan ke materi tingkat lanjutan dengan percaya diri',
];

const TARGETS_DEFAULT = [
  'Pemula yang ingin memulai belajar dari nol',
  'Pelajar dan mahasiswa yang membutuhkan materi tambahan',
  'Profesional yang ingin mengupgrade skill dan kompetensi',
  'Siapa saja yang tertarik mendalami bidang ini',
];

function isEmptyJson(val) {
  if (val === null || val === undefined) return true;
  if (Array.isArray(val) && val.length === 0) return true;
  return false;
}

async function main() {
  const courses = await prisma.course.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      title: true,
      description: true,
      learningObjectives: true,
      targetAudience: true,
      category: { select: { name: true } },
    },
  });

  console.log(`Total courses: ${courses.length}\n`);

  let updated = 0;
  for (const c of courses) {
    const data = {};
    const changes = [];

    if (!c.description || c.description.trim() === '') {
      const catName = c.category?.name || 'default';
      const tpl = DESC_TEMPLATES[catName] || DESC_TEMPLATES.default;
      data.description = tpl(c.title);
      changes.push('description');
    }

    if (isEmptyJson(c.learningObjectives)) {
      data.learningObjectives = OBJECTIVES_DEFAULT;
      changes.push('learningObjectives');
    }

    if (isEmptyJson(c.targetAudience)) {
      data.targetAudience = TARGETS_DEFAULT;
      changes.push('targetAudience');
    }

    if (changes.length > 0) {
      await prisma.course.update({ where: { id: c.id }, data });
      console.log(`✓ ${c.title}`);
      console.log(`  → diisi: ${changes.join(', ')}`);
      updated++;
    }
  }

  console.log(`\nSelesai! ${updated} course di-update.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
