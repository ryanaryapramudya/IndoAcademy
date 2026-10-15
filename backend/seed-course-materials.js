/**
 * seed-course-materials.js
 *
 * Mengisi course yang masih kosong (belum punya section sama sekali) dengan
 * materi yang valid dan siap dipakai:
 *   - CourseSection + Lesson (video YouTube via videoYoutubeId, dan text)
 *   - Quiz + QuizQuestion + QuizAnswer (pilihan ganda + pembahasan)
 *
 * Topik materi ditebak dari judul course (nextjs / nestjs / javascript).
 * Idempotent: course yang sudah punya section akan dilewati.
 *
 * Cara pakai (di MacBook):
 *   cd /Users/ryanaryapramudya/Downloads/DashboardLead/eduflow/backend
 *   node seed-course-materials.js
 *
 * Butuh DATABASE_URL (dibaca dari backend/.env bila ada).
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

// Muat .env sederhana tanpa dependency tambahan
(function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
})();

// Prisma 7: wajib pakai driver adapter (pola sama seperti PrismaService backend)
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL tidak ditemukan di environment maupun backend/.env');
  process.exit(1);
}
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const slugify = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'materi';

// ID video YouTube terverifikasi (hanya ID-nya, sesuai kolom videoYoutubeId)
const YT = {
  NEXTJS_CRASH: 'Y6KDk5iyrYE', // Traversy Media — Next.js 13 Crash Course (±82 mnt)
  NEXTJS_ORIG: 'mTz0GXj8NN0',  // Traversy Media — Next.js Crash Course (original)
  NEST_CRASH: 'xzu3QXwo1BU',   // Anson the Developer — NestJS Crash Course
  NEST_1HOUR: '_iZSC-XEZ6o',   // NestJS REST API 1 jam (Prisma + PostgreSQL)
  JS_CRASH: 'hdI2bqOjy3c',     // Traversy Media — JavaScript Crash Course
  JS_FULL: 'jS4aFq5-91M',      // freeCodeCamp — JavaScript Full Course (±8 jam)
};

const CURRICULA = [
  {
    id: 'nextjs',
    keywords: ['next'],
    sections: [
      {
        title: 'Pengenalan Next.js',
        lessons: [
          {
            type: 'video', title: 'Crash Course Next.js: App Router & Server Components',
            youtube: YT.NEXTJS_CRASH, duration: 4965, isPreview: true,
            description: 'Video crash course ±82 menit dari Traversy Media: setup project, App Router, routing, layout, Server vs Client Components, data fetching, dan API routes.',
          },
          {
            type: 'text', title: 'Instalasi & Struktur Folder App Router', duration: 600,
            description: 'Membuat project Next.js baru dan memahami struktur folder App Router.',
            content: `## Membuat project baru

\`\`\`bash
npx create-next-app@latest kelas-nextjs
# pilih: TypeScript Yes, App Router Yes
\`\`\`

## Struktur penting

\`\`\`
app/
  layout.tsx    # layout global (wajib ada)
  page.tsx      # route "/"
  globals.css   # style global
\`\`\`

## Menjalankan

\`\`\`bash
npm run dev   # buka http://localhost:3000
\`\`\`

Setiap folder di dalam \`app/\` yang berisi \`page.tsx\` otomatis menjadi sebuah route.`,
          },
        ],
      },
      {
        title: 'Routing & Rendering',
        lessons: [
          {
            type: 'video', title: 'Routing, Layout & Data Fetching di Next.js',
            youtube: YT.NEXTJS_ORIG, duration: 4200,
            description: 'Melanjutkan crash course: nested routes, layouts, metadata, dynamic routes, dan fetching data.',
          },
          {
            type: 'text', title: 'Server Component vs Client Component', duration: 900,
            description: 'Memahami model rendering React Server Components di Next.js.',
            content: `## Aturan main

- Semua component di folder \`app/\` adalah **Server Component** secara default.
- Server Component: boleh \`async\`, boleh akses database langsung, TAPI **tidak boleh** pakai \`useState\`, \`useEffect\`, atau event handler.
- Butuh interaktivitas? Tambahkan \`'use client'\` di baris pertama file → menjadi Client Component.

## Contoh Server Component

\`\`\`tsx
// app/produk/page.tsx
export default async function ProdukPage() {
  const res = await fetch('https://api.example.com/produk');
  const data = await res.json();
  return <ListProduk data={data} />;
}
\`\`\`

## Contoh Client Component

\`\`\`tsx
'use client';
import { useState } from 'react';

export default function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>Klik: {n}</button>;
}
\`\`\``,
          },
        ],
      },
    ],
    quiz: {
      title: 'Kuis: Dasar Next.js',
      questions: [
        {
          text: 'File apa yang menjadi entry untuk route "/" pada App Router?',
          explanation: 'Pada App Router, file page.tsx di dalam sebuah folder menentukan route. Folder app/ → "/", app/dashboard/ → "/dashboard".',
          answers: [
            { text: 'app/index.tsx', correct: false },
            { text: 'app/page.tsx', correct: true },
            { text: 'pages/index.tsx', correct: false },
            { text: 'app/root.tsx', correct: false },
          ],
        },
        {
          text: 'Apa fungsi file loading.tsx di dalam sebuah folder route?',
          explanation: 'Next.js otomatis membungkus route dengan Suspense dan memakai loading.tsx sebagai UI fallback selama konten dimuat.',
          answers: [
            { text: 'Mengganti layout halaman', correct: false },
            { text: 'Menampilkan UI loading otomatis saat route dimuat', correct: true },
            { text: 'Menangani error runtime', correct: false },
            { text: 'Menyimpan konfigurasi metadata', correct: false },
          ],
        },
        {
          text: 'Kapan kamu perlu menulis directive \'use client\'?',
          explanation: 'Directive \'use client\' menandai batas client: component yang butuh state, effect, atau event handler harus menjadi Client Component.',
          answers: [
            { text: 'Di setiap file agar cepat', correct: false },
            { text: 'Saat component butuh useState/useEffect/event handler', correct: true },
            { text: 'Saat component melakukan fetch data', correct: false },
            { text: 'Tidak pernah, Next.js otomatis', correct: false },
          ],
        },
        {
          text: 'Bagaimana cara membuat dynamic route untuk URL /blog/[slug]?',
          explanation: 'Tanda kurung siku pada nama folder menandakan segmen dinamis; nilainya dibaca lewat params di page.tsx.',
          answers: [
            { text: 'app/blog/[slug]/page.tsx', correct: true },
            { text: 'app/blog/slug.tsx', correct: false },
            { text: 'app/blog/[slug].tsx', correct: false },
            { text: 'app/routes/blog.js', correct: false },
          ],
        },
        {
          text: 'Apa itu Server Action?',
          explanation: 'Server Action adalah fungsi async yang berjalan di server namun bisa dipanggil langsung dari Client Component — ideal untuk form/mutasi tanpa API route manual.',
          answers: [
            { text: 'Nama lain dari API Route', correct: false },
            { text: 'Fungsi async di server yang bisa dipanggil dari Client Component', correct: true },
            { text: 'Sebuah middleware Next.js', correct: false },
            { text: 'Plugin untuk mempercepat build', correct: false },
          ],
        },
      ],
    },
  },
  {
    id: 'nestjs',
    keywords: ['nest'],
    sections: [
      {
        title: 'Fondasi NestJS',
        lessons: [
          {
            type: 'video', title: 'NestJS Crash Course: Module, Controller & Service',
            youtube: YT.NEST_CRASH, duration: 7200, isPreview: true,
            description: 'Crash course ±2 jam dari Anson the Developer: Nest CLI, module, controller, routing, DTO & validasi, service, middleware, pipe, dan guard.',
          },
          {
            type: 'text', title: 'Arsitektur: Module, Controller, Service', duration: 900,
            description: 'Memahami alur request dan tiga building block utama NestJS.',
            content: `## Alur request

\`\`\`
Request → Controller → Service → (Database) → Response
\`\`\`

## Membuat resource CRUD

\`\`\`bash
nest g resource tasks
# pilih: REST API, Yes untuk CRUD entry points
\`\`\`

## Contoh controller

\`\`\`ts
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  findAll() {
    return this.tasksService.findAll();
  }

  @Post()
  create(@Body() dto: CreateTaskDto) {
    return this.tasksService.create(dto);
  }
}
\`\`\`

Controller hanya mengurus HTTP (routing, status code). Semua business logic tinggal di Service yang di-inject lewat constructor (Dependency Injection).`,
          },
        ],
      },
      {
        title: 'Validasi & Database',
        lessons: [
          {
            type: 'video', title: 'Bangun REST API 1 Jam: NestJS + Prisma + PostgreSQL',
            youtube: YT.NEST_1HOUR, duration: 3600,
            description: 'Praktik membangun Task Management REST API lengkap: modul, DTO & validasi, integrasi Prisma + PostgreSQL, error handling, dan dokumentasi Swagger.',
          },
          {
            type: 'text', title: 'DTO & ValidationPipe', duration: 600,
            description: 'Validasi input request secara deklaratif memakai class-validator.',
            content: `## DTO (Data Transfer Object)

\`\`\`ts
import { IsString, IsNotEmpty } from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  description?: string;
}
\`\`\`

## Aktifkan secara global di main.ts

\`\`\`ts
app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
\`\`\`

Opsi \`whitelist: true\` otomatis membuang properti yang tidak ada di DTO — request nakal tidak bisa menyuntikkan field asing ke database.`,
          },
        ],
      },
    ],
    quiz: {
      title: 'Kuis: Dasar NestJS',
      questions: [
        {
          text: 'Decorator apa yang menandai sebuah class sebagai controller dengan prefix route "tasks"?',
          explanation: '@Controller(\'tasks\') membuat semua route di class tersebut berprefix /tasks. @Module untuk modul, @Injectable untuk provider.',
          answers: [
            { text: "@Module('tasks')", correct: false },
            { text: "@Controller('tasks')", correct: true },
            { text: "@Injectable('tasks')", correct: false },
            { text: "@Service('tasks')", correct: false },
          ],
        },
        {
          text: 'Apa peran utama Service (Provider) di NestJS?',
          explanation: 'Controller menangani HTTP; Service menangani business logic dan di-inject ke controller melalui Dependency Injection.',
          answers: [
            { text: 'Mengatur routing URL', correct: false },
            { text: 'Menangani business logic dan di-inject via Dependency Injection', correct: true },
            { text: 'Me-render halaman HTML', correct: false },
            { text: 'Menyimpan konfigurasi environment', correct: false },
          ],
        },
        {
          text: 'Pipe bawaan NestJS yang dipakai untuk validasi DTO adalah…',
          explanation: 'ValidationPipe bekerja sama dengan class-validator untuk menolak request yang tidak sesuai DTO (400 Bad Request otomatis).',
          answers: [
            { text: 'ValidationPipe', correct: true },
            { text: 'ParsePipe', correct: false },
            { text: 'AuthPipe', correct: false },
            { text: 'LoggerPipe', correct: false },
          ],
        },
        {
          text: 'Perintah Nest CLI untuk men-generate satu set CRUD resource (module+controller+service) adalah…',
          explanation: 'nest g resource <nama> adalah generator paling produktif di NestJS: satu perintah menghasilkan module, controller, service, DTO, dan test.',
          answers: [
            { text: 'nest make resource', correct: false },
            { text: 'nest g resource', correct: true },
            { text: 'nest new resource', correct: false },
            { text: 'npm run resource', correct: false },
          ],
        },
        {
          text: 'Decorator @Body() pada parameter controller berfungsi untuk…',
          explanation: '@Body() mengambil request body, @Param() mengambil route param, @Query() mengambil query string.',
          answers: [
            { text: 'Mengambil query parameter', correct: false },
            { text: 'Mengambil body dari request', correct: true },
            { text: 'Mengambil HTTP header', correct: false },
            { text: 'Mengambil route parameter', correct: false },
          ],
        },
      ],
    },
  },
  {
    id: 'javascript',
    keywords: ['javascript', 'js', 'node', 'pemrograman'],
    sections: [
      {
        title: 'JavaScript Modern (ES6+)',
        lessons: [
          {
            type: 'video', title: 'JavaScript Crash Course untuk Pemula',
            youtube: YT.JS_CRASH, duration: 5640, isPreview: true,
            description: 'Crash course ±94 menit dari Traversy Media: variabel, tipe data, array, object, loop, function, DOM, dan event.',
          },
          {
            type: 'text', title: 'let/const, Arrow Function & Destructuring', duration: 900,
            description: 'Tiga fitur ES6 yang dipakai setiap hari di codebase modern.',
            content: `## let vs const

\`\`\`js
let skor = 0;
skor = 10;              // boleh assign ulang

const NAMA = 'Eduflow';
// NAMA = 'X';          // ERROR: tidak boleh assign ulang
// Catatan: isi object/array const masih boleh diubah!
\`\`\`

## Arrow function

\`\`\`js
const tambah = (a, b) => a + b;
const sapa = nama => \`Halo, \${nama}!\`;
\`\`\`

## Destructuring

\`\`\`js
const { title } = course;          // ambil properti object
const [pertama, ...sisa] = lessons; // ambil elemen array
\`\`\``,
          },
        ],
      },
      {
        title: 'Async JavaScript',
        lessons: [
          {
            type: 'video', title: 'JavaScript Full Course (Referensi Pendalaman)',
            youtube: YT.JS_FULL, duration: 27840, isPreview: false,
            description: 'Kursus lengkap ±8 jam dari freeCodeCamp — jadikan referensi pendalaman di luar jam kelas.',
          },
          {
            type: 'text', title: 'Promise & Async/Await', duration: 900,
            description: 'Menangani operasi asynchronous dengan gaya modern yang mudah dibaca.',
            content: `## Promise (gaya then/catch)

\`\`\`js
fetch('/api/courses')
  .then(res => res.json())
  .then(data => console.log(data))
  .catch(err => console.error(err));
\`\`\`

## Async/await (lebih rapi)

\`\`\`js
async function muatKelas() {
  try {
    const res = await fetch('/api/courses');
    const data = await res.json();
    return data;
  } catch (err) {
    console.error('Gagal memuat:', err);
  }
}
\`\`\`

Aturan: \`await\` hanya boleh dipakai di dalam \`async function\` (atau top-level module). Selalu bungkus dengan try/catch untuk error handling.`,
          },
        ],
      },
    ],
    quiz: {
      title: 'Kuis: Dasar JavaScript',
      questions: [
        {
          text: 'Apa hasil dari typeof null di JavaScript?',
          explanation: 'Ini quirk legendaris sejak 1995: null terbaca sebagai "object". Salah satu pertanyaan interview paling klasik.',
          answers: [
            { text: '"null"', correct: false },
            { text: '"object"', correct: true },
            { text: '"undefined"', correct: false },
            { text: '"boolean"', correct: false },
          ],
        },
        {
          text: 'Method array mana yang mengembalikan array BARU tanpa mengubah array asli?',
          explanation: 'map() mengembalikan array baru. forEach() hanya iterasi (return undefined), sedangkan push()/splice() memutasi array asli.',
          answers: [
            { text: 'map', correct: true },
            { text: 'forEach', correct: false },
            { text: 'push', correct: false },
            { text: 'splice', correct: false },
          ],
        },
        {
          text: 'Di mana keyword await boleh dipakai?',
          explanation: 'await menunggu Promise selesai dan hanya valid di dalam async function (atau top-level pada ES module).',
          answers: [
            { text: 'Di mana saja', correct: false },
            { text: 'Di dalam async function', correct: true },
            { text: 'Hanya di dalam loop', correct: false },
            { text: 'Tidak pernah, sudah deprecated', correct: false },
          ],
        },
        {
          text: 'Apa itu closure dalam JavaScript?',
          explanation: 'Closure membuat "private variable" ala JS: fungsi mengingat variabel dari scope tempat ia didefinisikan meski scope itu sudah selesai dieksekusi.',
          answers: [
            { text: "Fungsi yang 'mengingat' variabel dari scope tempat ia dibuat", correct: true },
            { text: 'Cara menutup tab browser', correct: false },
            { text: 'Sebuah tipe error', correct: false },
            { text: 'Sebuah tipe data primitif', correct: false },
          ],
        },
        {
          text: 'Apa hasil dari [1, 2, 3].filter(n => n > 1)?',
          explanation: 'filter() mengembalikan array baru berisi elemen yang lolos kondisi n > 1, yaitu [2, 3].',
          answers: [
            { text: '[2, 3]', correct: true },
            { text: '[1, 2, 3]', correct: false },
            { text: '2', correct: false },
            { text: 'true', correct: false },
          ],
        },
      ],
    },
  },
];
function detectBucket(title) {
  const t = (title || '').toLowerCase();
  for (const c of CURRICULA) {
    if (c.keywords.some((k) => t.includes(k))) return c;
  }
  return CURRICULA.find((c) => c.id === 'javascript');
}

async function main() {
  const courses = await prisma.course.findMany({
    where: { sections: { none: {} } },
    select: { id: true, title: true },
  });

  if (courses.length === 0) {
    console.log('Tidak ada course kosong — semua course sudah punya section. Tidak ada yang diubah.');
    return;
  }

  console.log(`Menemukan ${courses.length} course kosong. Mengisi materi...\n`);

  for (const course of courses) {
    const bucket = detectBucket(course.title);
    const tag = course.id.slice(0, 8);

    // Sections + lessons
    let lessonCount = 0;
    for (let si = 0; si < bucket.sections.length; si++) {
      const sec = bucket.sections[si];
      await prisma.courseSection.create({
        data: {
          courseId: course.id,
          title: sec.title,
          order: si + 1,
          lessons: {
            create: sec.lessons.map((l, li) => ({
              title: l.title,
              slug: `${tag}-${slugify(l.title)}`,
              description: l.description || null,
              type: l.type,
              content: l.type === 'text' ? l.content : null,
              videoYoutubeId: l.youtube || null,
              duration: l.duration,
              isPreview: !!l.isPreview,
              isPublished: true,
              order: li + 1,
            })),
          },
        },
      });
      lessonCount += sec.lessons.length;
    }

    // Quiz + questions + answers
    const q = bucket.quiz;
    await prisma.quiz.create({
      data: {
        courseId: course.id,
        title: q.title,
        passingGrade: 75,
        maxAttempts: 3,
        questions: {
          create: q.questions.map((qq, qi) => ({
            questionText: qq.text,
            questionType: 'multiple_choice',
            points: 20,
            explanation: qq.explanation,
            order: qi + 1,
            answers: {
              create: qq.answers.map((a) => ({
                answerText: a.text,
                isCorrect: !!a.correct,
              })),
            },
          })),
        },
      },
    });

    console.log(`  [${bucket.id}] "${course.title}" -> ${bucket.sections.length} section, ${lessonCount} lesson, 1 kuis (${q.questions.length} soal)`);
  }

  console.log('\nSelesai. Silakan cek di aplikasi sebagai learner/instructor.');
}

main()
  .catch((e) => {
    console.error('Gagal:', e.message || e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });


