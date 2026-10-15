/**
 * Reset password untuk akun demo/seed eduflow.
 *
 * CARA PAKAI (di MacBook, dari folder backend):
 *   DEMO_PASSWORD="isi-password-pilihanmu" node reset-demo-passwords.js
 *
 * Password dibaca dari env DEMO_PASSWORD supaya tidak tertulis di file/repo.
 * Akun yang di-reset:
 *   superadmin@eduflow.com (super_admin)
 *   admin@codeacademy.com (tenant_admin)
 *   mentor@codeacademy.com (instructor)
 *   student@codeacademy.com (learner)
 *   budi.pending@email.com (learner, pending)
 */
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');

const DEMO_EMAILS = [
  'superadmin@eduflow.com',
  'admin@codeacademy.com',
  'mentor@codeacademy.com',
  'student@codeacademy.com',
  'budi.pending@email.com',
];

function getDatabaseUrl() {
  try {
    const envPath = path.resolve(__dirname, './.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
      if (match && match[1]) return match[1];
    }
  } catch (e) {}
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  console.error('ERROR: DATABASE_URL is not set. Define it in backend/.env or as an environment variable.');
  process.exit(1);
}

async function main() {
  const plain = process.env.DEMO_PASSWORD;
  if (!plain || plain.length < 8) {
    console.error('Isi DEMO_PASSWORD dulu (min. 8 karakter). Contoh: DEMO_PASSWORD="demo12345" node reset-demo-passwords.js');
    process.exit(1);
  }
  const pool = new Pool({ connectionString: getDatabaseUrl() });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const hash = await bcrypt.hash(plain, 10);
    for (const email of DEMO_EMAILS) {
      const r = await prisma.user.updateMany({ where: { email }, data: { password: hash } });
      console.log(email + ': ' + (r.count ? 'password di-reset OK' : 'TIDAK DITEMUKAN di database'));
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
