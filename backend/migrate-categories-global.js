/**
 * Migrasi kategori: per-tenant -> master global.
 *
 * Jalankan dari folder backend: node migrate-categories-global.js
 *
 * KAPAN: SEBELUM `npx prisma generate` & `npx prisma db push` untuk schema baru
 * (CourseCategory tanpa tenantId, slug @unique global, Course.categoryId nullable).
 * Script ini berjalan dengan Prisma client schema LAMA.
 *
 * Yang dilakukan:
 *  1. Mengelompokkan CourseCategory berdasarkan slug.
 *  2. Untuk grup berisi >1 kategori (duplikat antar-tenant): pilih master =
 *     kategori dengan jumlah course terbanyak (seri -> yang paling dulu dibuat).
 *  3. Semua course yang menunjuk kategori non-master dipindah ke master.
 *  4. Kategori non-master dihapus.
 * Script idempotent: aman dijalankan ulang (run kedua tidak mengubah apa pun).
 */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const categories = await prisma.courseCategory.findMany({
    orderBy: { createdAt: 'asc' },
  });

  console.log(`Kategori sebelum migrasi: ${categories.length}`);

  // Kelompokkan per slug
  const groups = new Map();
  for (const cat of categories) {
    if (!groups.has(cat.slug)) groups.set(cat.slug, []);
    groups.get(cat.slug).push(cat);
  }

  let remappedCourses = 0;
  let deletedCategories = 0;
  let mergedGroups = 0;

  for (const [slug, members] of groups) {
    if (members.length < 2) continue;
    mergedGroups++;

    // Hitung course per anggota grup
    const withCounts = [];
    for (const m of members) {
      const count = await prisma.course.count({ where: { categoryId: m.id } });
      withCounts.push({ cat: m, count });
    }
    // Master: course terbanyak; seri -> createdAt paling awal (array sudah asc, sort stabil)
    withCounts.sort((a, b) => b.count - a.count);
    const master = withCounts[0];
    const losers = withCounts.slice(1);

    console.log(
      `\nGrup slug "${slug}": master = "${master.cat.name}" (${master.cat.id}, ${master.count} course)`,
    );
    for (const l of losers) {
      const tenantInfo = l.cat.tenantId ? `, tenant ${l.cat.tenantId}` : '';
      console.log(
        `  - gabung "${l.cat.name}" (${l.cat.id}${tenantInfo}, ${l.count} course) -> master`,
      );
      if (l.count > 0) {
        const res = await prisma.course.updateMany({
          where: { categoryId: l.cat.id },
          data: { categoryId: master.cat.id },
        });
        remappedCourses += res.count;
      }
      await prisma.courseCategory.delete({ where: { id: l.cat.id } });
      deletedCategories++;
    }
  }

  const remaining = await prisma.courseCategory.count();
  console.log('\n=== Ringkasan migrasi kategori global ===');
  console.log(`Kategori sebelum : ${categories.length}`);
  console.log(`Kategori sesudah : ${remaining}`);
  console.log(`Grup digabung    : ${mergedGroups}`);
  console.log(`Kategori dihapus : ${deletedCategories}`);
  console.log(`Course di-remap  : ${remappedCourses}`);
  if (mergedGroups === 0) {
    console.log('Tidak ada duplikat slug - tidak ada perubahan (idempotent).');
  }
}

main()
  .catch((e) => {
    console.error('Migrasi gagal:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
