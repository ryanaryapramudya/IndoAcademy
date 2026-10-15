// activate-pending-users.js — Migrasi satu kali: ubah semua user berstatus
// 'pending' menjadi 'active'. Dijalankan SETELAH backend diupdate (register
// sudah tidak lagi membuat user pending).
// Cara pakai dari folder backend/:  node activate-pending-users.js
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

function getDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const m = fs.readFileSync(envPath, 'utf-8').match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
    if (m && m[1]) return m[1];
  }
  throw new Error('DATABASE_URL is not set (isi di backend/.env)');
}

async function main() {
  const pool = new Pool({ connectionString: getDatabaseUrl() });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const res = await prisma.user.updateMany({
      where: { status: 'pending', deletedAt: null },
      data: { status: 'active' },
    });
    console.log(`→ ${res.count} user pending diaktifkan.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
