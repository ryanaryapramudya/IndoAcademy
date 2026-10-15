/**
 * Cek kesehatan DB (Postgres) dan Redis lokal untuk eduflow.
 * CARA PAKAI: cd backend && node check-local.js
 * Paste outputnya ke chat biar bisa dibaca bareng.
 */
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

function getEnv(key, fallback) {
  try {
    const envPath = path.resolve(__dirname, './.env');
    if (fs.existsSync(envPath)) {
      const m = fs.readFileSync(envPath, 'utf-8').match(new RegExp('^' + key + '\\s*=\\s*["\']?([^"\'\\r\\n]+)["\']?', 'm'));
      if (m && m[1]) return m[1].trim();
    }
  } catch (e) {}
  return process.env[key] || fallback;
}

async function checkPostgres() {
  console.log('== PostgreSQL ==');
  const url = getEnv('DATABASE_URL', null);
  if (!url) { console.log('  DATABASE_URL tidak ketemu di backend/.env'); return false; }
  console.log('  target:', url.replace(/:[^:@/]+@/, ':***@'));
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    const v = await pool.query('SELECT version()');
    console.log('  OK konek:', v.rows[0].version.split(' ').slice(0, 2).join(' '));
    const t = await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");
    const names = t.rows.map(r => r.tablename);
    console.log('  total tabel:', names.length);
    for (const name of ['batch_courses', 'courses', 'batches', 'users', 'course_enrollments']) {
      console.log('  - tabel ' + name + ':', names.includes(name) ? 'ADA' : 'TIDAK ADA');
    }
    const c = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name='courses' AND column_name='instructorId'");
    console.log('  - kolom courses.instructorId:', c.rows.length ? 'ADA' : 'TIDAK ADA');
    try {
      const bc = await pool.query('SELECT COUNT(*)::int AS c FROM batch_courses');
      console.log('  - isi batch_courses:', bc.rows[0].c, 'baris');
    } catch (e) { console.log('  - isi batch_courses: (tabel belum ada)'); }
    return true;
  } catch (e) {
    console.log('  GAGAL:', e.message);
    return false;
  } finally { await pool.end(); }
}

async function checkRedis() {
  console.log('== Redis ==');
  let Redis;
  try { Redis = require('ioredis'); }
  catch (e) { console.log('  ioredis tidak tersedia di node_modules, skip'); return false; }
  const redis = new Redis({
    host: getEnv('REDIS_HOST', '127.0.0.1'),
    port: Number(getEnv('REDIS_PORT', '6379')),
    password: getEnv('REDIS_PASSWORD', undefined),
    connectTimeout: 5000,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  try {
    const pong = await redis.ping();
    console.log('  OK konek, PING -> ' + pong);
    return true;
  } catch (e) {
    console.log('  GAGAL:', e.message);
    console.log('  -> jalanin: docker run -d --name eduflow-redis -p 6379:6379 redis:7-alpine');
    return false;
  } finally { redis.disconnect(); }
}

(async () => {
  const pg = await checkPostgres();
  const rd = await checkRedis();
  console.log('\nRingkasan:', pg ? 'DB OK' : 'DB BERMASALAH', '|', rd ? 'Redis OK' : 'Redis BERMASALAH');
  process.exit(pg && rd ? 0 : 1);
})();
