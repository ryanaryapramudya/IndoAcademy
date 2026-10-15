// rename-user.js — Ganti nama user langsung di DB.
// Cara pakai dari folder backend:
//   node rename-user.js "budi.pending@email.com" "Budi"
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
  const email = process.argv[2];
  const newName = process.argv[3];
  if (!email || !newName) {
    console.log('Pakai: node rename-user.js "<email>" "<nama baru>"');
    process.exit(1);
  }
  const pool = new Pool({ connectionString: getDatabaseUrl() });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const user = await prisma.user.update({
      where: { email },
      data: { name: newName },
      select: { id: true, name: true, email: true },
    });
    console.log(`→ OK: ${user.email} sekarang bernama "${user.name}"`);
  } catch (e) {
    console.error('GAGAL:', e.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
