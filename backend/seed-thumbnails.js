/**
 * seed-thumbnails.js
 *
 * Membuat cover thumbnail (SVG 800x450) untuk course yang thumbnailPath-nya
 * masih kosong, lalu mengisi thumbnailPath ke /uploads/thumbnails/<id>.svg
 * (disajikan backend via prefix /uploads/).
 *
 * Desain: gradient + judul course + watermark — selaras dengan fallback
 * gradient di kartu frontend.
 *
 * Idempotent: course yang sudah punya thumbnail dilewati.
 *   cd backend && node seed-thumbnails.js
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

const PALETTE = [
  ['#2563eb', '#7c3aed'],
  ['#0d9488', '#0f766e'],
  ['#7c3aed', '#db2777'],
  ['#ea580c', '#f59e0b'],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrapTitle(title, maxChars = 20, maxLines = 3) {
  const words = title.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) { lines.push(cur.trim()); cur = w; }
    else cur += ' ' + w;
    if (lines.length === maxLines) break;
  }
  if (cur.trim() && lines.length < maxLines) lines.push(cur.trim());
  return lines.slice(0, maxLines);
}

function coverSvg(courseId) {
  let h = 0;
  for (const ch of courseId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [c1, c2] = PALETTE[h % PALETTE.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/>
      <stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="450" fill="url(#g)"/>
  <circle cx="700" cy="70" r="130" fill="#ffffff" opacity="0.08"/>
  <circle cx="90" cy="410" r="100" fill="#ffffff" opacity="0.06"/>
  <ellipse cx="400" cy="480" rx="420" ry="170" fill="#ffffff" opacity="0.05"/>
  <g transform="translate(330,140) scale(2.6)" opacity="0.16">
    <path d="M20 4h40a8 8 0 0 1 8 8v96a12 12 0 0 0-12-12H20z" fill="none" stroke="#fff" stroke-width="7"/>
    <path d="M100 4H60a8 8 0 0 0-8 8v96a12 12 0 0 1 12-12h36z" fill="none" stroke="#fff" stroke-width="7"/>
  </g>
  <text x="60" y="72" font-family="Inter, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="19" font-weight="700" fill="#ffffff" opacity="0.75" letter-spacing="6">EDUFLOW</text>
</svg>
`;
}

async function main() {
  const courses = await prisma.course.findMany({
    select: { id: true, title: true, thumbnailPath: true },
  });
  if (!courses.length) {
    console.log('Tidak ada course.');
    return;
  }
  const dir = path.join(process.cwd(), 'uploads', 'thumbnails');
  fs.mkdirSync(dir, { recursive: true });
  for (const c of courses) {
    // Hapus file thumbnail lama (jpg picsum / svg ber-judul)
    if (c.thumbnailPath && c.thumbnailPath.startsWith('/uploads/thumbnails/')) {
      const oldFile = path.join(process.cwd(), c.thumbnailPath.replace(/^\//, ''));
      try { if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile); } catch (e) { /* abaikan */ }
    }
    const filename = `${c.id}.svg`;
    fs.writeFileSync(path.join(dir, filename), coverSvg(c.id), 'utf8');
    const rel = `/uploads/thumbnails/${filename}`;
    await prisma.course.update({ where: { id: c.id }, data: { thumbnailPath: rel } });
    console.log(`  "${c.title}" -> ${rel}`);
  }
  console.log(`\nSelesai: ${courses.length} thumbnail dibuat ulang (tanpa teks judul).`);
}

main()
  .catch((e) => { console.error('Gagal:', e.message || e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
