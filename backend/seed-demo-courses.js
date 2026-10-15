/**
 * seed-demo-courses.js
 *
 * Membuat 8 course demo lintas jurusan (kuliah + SMA + umum), masing-masing
 * lengkap: sections + lessons (video YouTube terverifikasi + text) + quiz
 * (5 soal pilihan ganda + pembahasan) + thumbnail (download picsum).
 *
 * Idempotent: course dengan slug yang sama dilewati.
 *   cd backend && node seed-demo-courses.js
 */
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const https = require('https');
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

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'kelas';

const CATEGORIES = ['Teknologi', 'Matematika', 'Sains', 'Bahasa', 'Bisnis', 'Desain'];

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const get = (u) => https.get(u, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) return get(res.headers.location);
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      const ws = fs.createWriteStream(dest);
      res.pipe(ws);
      ws.on('finish', () => ws.close(resolve));
      ws.on('error', reject);
    }).on('error', reject);
    get(url);
  });
}

const COURSES = [
  {
    slug: 'html-css-dasar', title: 'HTML & CSS: Pondasi Web Modern',
    description: 'Fondasi wajib sebelum masuk JavaScript & framework: struktur HTML yang semantik dan styling CSS modern dengan Flexbox.',
    category: 'Teknologi', level: 'beginner', estimatedDuration: 180, picseed: 'eduflow-htmlcss',
    sections: [
      {
        title: 'HTML: Struktur Halaman',
        lessons: [
          { type: 'video', title: 'HTML & CSS Full Course (Referensi Lengkap)', youtube: 'mU6anWqZJcc', duration: 41400, isPreview: true,
            description: 'Kursus 11,5 jam dari John Smilga via freeCodeCamp — jadikan referensi pendalaman di luar jam kelas.' },
          { type: 'text', title: 'Anatomi Tag HTML', duration: 600,
            description: 'Kerangka dasar dokumen HTML dan aturan penulisan tag yang benar.',
            content: `## Kerangka dasar

\`\`\`html
<!DOCTYPE html>
<html>
<head><title>Judul Tab</title></head>
<body>
  <h1>Judul Utama</h1>
  <p>Paragraf dengan <a href="https://example.com">link</a>.</p>
  <img src="foto.jpg" alt="Deskripsi foto">
</body>
</html>
\`\`\`

## Aturan main

- Heading berurutan: \`h1\` cukup sekali per halaman, lanjutkan ke \`h2\`, \`h3\`.
- Atribut \`alt\` pada \`img\` wajib diisi — untuk aksesibilitas & SEO.
- Gunakan elemen semantik: \`header\`, \`nav\`, \`main\`, \`section\`, \`footer\`.` },
        ],
      },
      {
        title: 'CSS: Styling & Layout',
        lessons: [
          { type: 'text', title: 'Selector, Box Model & Flexbox', duration: 900,
            description: 'Tiga konsep CSS yang dipakai setiap hari: selector, box model, dan Flexbox.',
            content: `## Box model

Setiap elemen = content + padding + border + margin.

\`\`\`css
* { box-sizing: border-box; } /* padding & border masuk hitungan width */
\`\`\`

## Flexbox centering (pola paling sering dipakai)

\`\`\`css
.kartu {
  display: flex;
  align-items: center;     /* vertikal */
  justify-content: center; /* horizontal */
  gap: 12px;
}
\`\`\`

## Selector cepat

- \`.nama\` → class, \`#nama\` → id, \`div p\` → semua p di dalam div.` },
        ],
      },
    ],
    quiz: { title: 'Kuis: HTML & CSS Dasar', questions: [
      { text: 'Tag HTML untuk judul dengan ukuran terbesar adalah…',
        explanation: 'h1 = heading level 1 (terbesar). Tag title adalah judul tab browser, bukan heading.',
        answers: [{ text: '<h1>', correct: true }, { text: '<h6>', correct: false }, { text: '<header>', correct: false }, { text: '<title>', correct: false }] },
      { text: 'Atribut wajib pada <img> untuk aksesibilitas adalah…',
        explanation: 'alt dibaca screen reader dan tampil saat gambar gagal dimuat; juga membantu SEO.',
        answers: [{ text: 'alt', correct: true }, { text: 'src', correct: false }, { text: 'href', correct: false }, { text: 'style', correct: false }] },
      { text: 'Properti CSS untuk tata letak satu dimensi (baris/kolom) adalah…',
        explanation: 'display: flex mengaktifkan Flexbox: satu dimensi (row atau column). Grid untuk dua dimensi.',
        answers: [{ text: 'display: flex', correct: true }, { text: 'display: block', correct: false }, { text: 'position: static', correct: false }, { text: 'float: left', correct: false }] },
      { text: 'Apa efek dari box-sizing: border-box?',
        explanation: 'Dengan border-box, padding dan border ikut dihitung di dalam width — ukuran elemen jadi mudah diprediksi.',
        answers: [{ text: 'Padding & border masuk hitungan width', correct: true }, { text: 'Margin menjadi nol', correct: false }, { text: 'Elemen menjadi lingkaran', correct: false }, { text: 'Tidak ada efek', correct: false }] },
      { text: 'Selector CSS .kartu menargetkan elemen dengan…',
        explanation: 'Titik (.) = class, pagar (#) = id, tanpa prefix = nama tag.',
        answers: [{ text: 'class="kartu"', correct: true }, { text: 'id="kartu"', correct: false }, { text: '<kartu>', correct: false }, { text: 'atribut kartu', correct: false }] },
    ] },
  },
  {
    slug: 'sql-untuk-pemula', title: 'SQL untuk Pemula: Query Database',
    description: 'Bahasa wajib untuk mengambil dan mengolah data: SELECT, filter, agregasi, sampai JOIN antar tabel.',
    category: 'Teknologi', level: 'beginner', estimatedDuration: 150, picseed: 'eduflow-sql',
    sections: [
      {
        title: 'Query Dasar',
        lessons: [
          { type: 'video', title: 'SQL Basics Tutorial (±70 menit)', youtube: 'Hl4NZB1XR9c', duration: 4200, isPreview: true,
            description: 'Tutorial SQL dasar lengkap: query sederhana, operator, agregasi, dan JOIN beserta latihan soal.' },
          { type: 'text', title: 'SELECT, WHERE & ORDER BY', duration: 600,
            description: 'Mengambil data, memfilter baris, dan mengurutkan hasil.',
            content: `## Mengambil kolom tertentu

\`\`\`sql
SELECT nama, kota FROM siswa;
\`\`\`

## Filter + urutkan + batasi

\`\`\`sql
SELECT nama, nilai FROM siswa
WHERE nilai >= 75
ORDER BY nilai DESC
LIMIT 5;
\`\`\`

## Operator yang sering dipakai

- Perbandingan: \`=\`, \`>\`, \`<\`, \`>=\`, \`LIKE 'A%'\`
- Logika: \`AND\`, \`OR\`, \`NOT\`, \`BETWEEN\`, \`IN\`` },
        ],
      },
      {
        title: 'Agregasi & JOIN',
        lessons: [
          { type: 'text', title: 'GROUP BY & JOIN', duration: 900,
            description: 'Mengelompokkan data dan menggabungkan dua tabel.',
            content: `## Agregasi per kelompok

\`\`\`sql
SELECT kota, COUNT(*) AS jumlah, AVG(nilai) AS rata2
FROM siswa
GROUP BY kota
HAVING COUNT(*) > 3;
\`\`\`

## Gabung dua tabel

\`\`\`sql
SELECT s.nama, k.nama_kelas
FROM siswa s
JOIN kelas k ON s.kelas_id = k.id;
\`\`\`

Catatan: \`WHERE\` memfilter baris sebelum dikelompokkan, \`HAVING\` memfilter setelah \`GROUP BY\`.` },
        ],
      },
    ],
    quiz: { title: 'Kuis: SQL Dasar', questions: [
      { text: 'Klausa SQL untuk memfilter baris data adalah…',
        explanation: 'WHERE memfilter baris; ORDER BY mengurutkan; GROUP BY mengelompokkan.',
        answers: [{ text: 'WHERE', correct: true }, { text: 'ORDER BY', correct: false }, { text: 'GROUP BY', correct: false }, { text: 'SELECT', correct: false }] },
      { text: 'Fungsi agregat untuk menghitung jumlah baris adalah…',
        explanation: 'COUNT(*) menghitung baris; SUM menjumlahkan nilai; AVG merata-ratakan.',
        answers: [{ text: 'COUNT(*)', correct: true }, { text: 'SUM()', correct: false }, { text: 'TOTAL()', correct: false }, { text: 'ADD()', correct: false }] },
      { text: 'Perintah untuk menggabungkan dua tabel berdasarkan kolom relasi adalah…',
        explanation: 'JOIN … ON menghubungkan baris dari dua tabel yang kolom relasinya cocok.',
        answers: [{ text: 'JOIN', correct: true }, { text: 'MERGE', correct: false }, { text: 'UNION', correct: false }, { text: 'COMBINE', correct: false }] },
      { text: 'HAVING dipakai setelah klausa…',
        explanation: 'HAVING memfilter hasil agregasi setelah GROUP BY; WHERE tidak bisa dipakai untuk hasil agregat.',
        answers: [{ text: 'GROUP BY', correct: true }, { text: 'WHERE', correct: false }, { text: 'ORDER BY', correct: false }, { text: 'LIMIT', correct: false }] },
      { text: 'Cara mengurutkan nilai dari terbesar ke terkecil…',
        explanation: 'DESC = descending (menurun). ASC = ascending (menaik, default).',
        answers: [{ text: 'ORDER BY nilai DESC', correct: true }, { text: 'ORDER BY nilai ASC', correct: false }, { text: 'SORT BY nilai', correct: false }, { text: 'GROUP BY nilai DESC', correct: false }] },
    ] },
  },
  {
    slug: 'kalkulus-limit-fungsi', title: 'Kalkulus I: Limit Fungsi',
    description: 'Fondasi kalkulus: konsep limit, sifat-sifatnya, dan teknik menghitung limit fungsi aljabar.',
    category: 'Matematika', level: 'intermediate', estimatedDuration: 120, picseed: 'eduflow-kalkulus',
    sections: [
      {
        title: 'Konsep Limit',
        lessons: [
          { type: 'video', title: 'Konsep & Sifat Limit Fungsi', youtube: 'I4pzjYSG53c', duration: 1800, isPreview: true,
            description: 'Penjelasan mendalam konsep limit dalam kalkulus beserta sifat-sifat limit fungsi dan contoh soal.' },
          { type: 'text', title: 'Definisi & Sifat Limit', duration: 600,
            description: 'Pengertian intuitif limit dan sifat-sifat operasinya.',
            content: `## Pengertian intuitif

\`lim (x→a) f(x) = L\` artinya: nilai f(x) mendekati L ketika x mendekati a
(dari kiri maupun kanan) — tidak peduli nilai f(a) itu sendiri.

## Sifat-sifat limit

- \`lim [f(x) + g(x)] = lim f(x) + lim g(x)\`
- \`lim [f(x) × g(x)] = lim f(x) × lim g(x)\`
- \`lim [f(x) / g(x)] = lim f(x) / lim g(x)\`, asal penyebut ≠ 0
- \`lim k = k\` (limit konstanta = konstanta itu sendiri)

## Contoh cepat

\`lim (x→3) (2x + 1) = 2(3) + 1 = 7\` (substitusi langsung)` },
        ],
      },
      {
        title: 'Teknik Menghitung Limit',
        lessons: [
          { type: 'text', title: 'Substitusi, Faktorisasi & Kali Sekawan', duration: 900,
            description: 'Tiga teknik standar saat substitusi langsung menghasilkan bentuk tak tentu.',
            content: `## 1. Substitusi langsung

Coba dulu. Jika hasilnya bukan 0/0 atau ∞/∞, selesai.

## 2. Faktorisasi (untuk 0/0)

\`\`\`
lim (x→2) (x² − 4)/(x − 2)
= lim (x→2) (x − 2)(x + 2)/(x − 2)
= lim (x→2) (x + 2) = 4
\`\`\`

## 3. Kali sekawan (untuk bentuk akar)

Kalikan pembilang & penyebut dengan sekawan penyebut,
mis. untuk √(x) − 3 kalikan dengan (√(x) + 3).` },
        ],
      },
    ],
    quiz: { title: 'Kuis: Limit Fungsi', questions: [
      { text: 'Nilai dari lim (x→3) (2x + 1) adalah…',
        explanation: 'Substitusi langsung: 2(3) + 1 = 7.',
        answers: [{ text: '7', correct: true }, { text: '6', correct: false }, { text: '8', correct: false }, { text: '5', correct: false }] },
      { text: 'Nilai dari lim (x→2) (x² − 4)/(x − 2) adalah…',
        explanation: 'Faktorkan: (x−2)(x+2)/(x−2) = x+2 → substitusi x=2 menghasilkan 4.',
        answers: [{ text: '4', correct: true }, { text: '0', correct: false }, { text: '2', correct: false }, { text: 'Tidak ada', correct: false }] },
      { text: 'Menurut sifat limit, lim [f(x) + g(x)] sama dengan…',
        explanation: 'Limit jumlah = jumlah limit masing-masing fungsi.',
        answers: [{ text: 'lim f(x) + lim g(x)', correct: true }, { text: 'lim f(x) × lim g(x)', correct: false }, { text: 'lim f(x) − lim g(x)', correct: false }, { text: 'f(a) + g(a) selalu', correct: false }] },
      { text: 'Jika substitusi langsung menghasilkan 0/0, bentuk itu disebut…',
        explanation: '0/0 adalah bentuk tak tentu — perlu teknik lanjutan (faktorisasi, kali sekawan, dll).',
        answers: [{ text: 'Bentuk tak tentu', correct: true }, { text: 'Limit tak hingga', correct: false }, { text: 'Limit pasti', correct: false }, { text: 'Diskontinu', correct: false }] },
      { text: 'Nilai dari lim (x→∞) 1/x adalah…',
        explanation: 'Semakin besar x, 1/x semakin mendekati 0.',
        answers: [{ text: '0', correct: true }, { text: '1', correct: false }, { text: '∞', correct: false }, { text: 'Tidak ada', correct: false }] },
    ] },
  },
  {
    slug: 'pengantar-akuntansi', title: 'Pengantar Akuntansi',
    description: 'Bahasa bisnis: persamaan dasar akuntansi, penggolongan akun, dan siklus akuntansi perusahaan jasa.',
    category: 'Bisnis', level: 'beginner', estimatedDuration: 150, picseed: 'eduflow-akuntansi',
    sections: [
      {
        title: 'Persamaan Dasar Akuntansi',
        lessons: [
          { type: 'video', title: 'Tabel Persamaan Dasar Akuntansi Lengkap', youtube: 'cvchwuW_CXQ', duration: 1800, isPreview: true,
            description: 'Cara membuat tabel persamaan dasar akuntansi dengan menganalisis pengaruh setiap transaksi.' },
          { type: 'text', title: 'Harta = Utang + Modal', duration: 600,
            description: 'Persamaan yang tidak boleh tidak seimbang.',
            content: `## Persamaan dasar

**Harta = Utang + Modal**

Setiap transaksi selalu menjaga keseimbangan ini.

## Contoh transaksi

1. Pemilik menyetor kas Rp10.000.000 → Harta (kas) +10jt, Modal +10jt.
2. Beli peralatan Rp3.000.000 tunai → Kas −3jt, Peralatan +3jt (total harta tetap).
3. Pinjam bank Rp5.000.000 → Kas +5jt, Utang +5jt.

## Penggolongan akun

- **Harta**: kas, piutang, perlengkapan, peralatan
- **Utang**: utang usaha, utang bank
- **Modal**: modal pemilik, pendapatan (+), beban (−), prive (−)` },
        ],
      },
      {
        title: 'Siklus Akuntansi',
        lessons: [
          { type: 'text', title: 'Jurnal → Buku Besar → Neraca Saldo', duration: 900,
            description: 'Alur pencatatan dari transaksi sampai laporan keuangan.',
            content: `## Tahapan siklus akuntansi

1. **Jurnal umum**: catat setiap transaksi (debit & kredit).
2. **Buku besar**: posting tiap akun ke bukunya masing-masing.
3. **Neraca saldo**: daftar saldo semua akun — total debit harus = total kredit.
4. **Jurnal penyesuaian** → **Neraca lajur** → **Laporan keuangan**.

## Contoh jurnal umum

Terima pendapatan jasa Rp2.000.000 tunai:

| Akun | Debit | Kredit |
|---|---|---|
| Kas | 2.000.000 | |
| Pendapatan jasa | | 2.000.000 |` },
        ],
      },
    ],
    quiz: { title: 'Kuis: Akuntansi Dasar', questions: [
      { text: 'Persamaan dasar akuntansi adalah…',
        explanation: 'Harta = Utang + Modal. Setiap transaksi harus menjaga keseimbangan ini.',
        answers: [{ text: 'Harta = Utang + Modal', correct: true }, { text: 'Modal = Harta + Utang', correct: false }, { text: 'Utang = Harta + Modal', correct: false }, { text: 'Harta = Modal − Utang', correct: false }] },
      { text: 'Pendapatan akan menambah akun…',
        explanation: 'Pendapatan menambah modal pemilik (laba menambah ekuitas).',
        answers: [{ text: 'Modal', correct: true }, { text: 'Utang', correct: false }, { text: 'Harta tetap', correct: false }, { text: 'Beban', correct: false }] },
      { text: 'Prive (pengambilan pribadi pemilik) akan…',
        explanation: 'Prive mengurangi modal karena mengambil sumber daya perusahaan untuk keperluan pribadi.',
        answers: [{ text: 'Mengurangi modal', correct: true }, { text: 'Menambah modal', correct: false }, { text: 'Menambah utang', correct: false }, { text: 'Tidak berpengaruh', correct: false }] },
      { text: 'Kas termasuk dalam kelompok akun…',
        explanation: 'Kas adalah harta lancar — aset paling likuid.',
        answers: [{ text: 'Harta lancar', correct: true }, { text: 'Utang lancar', correct: false }, { text: 'Modal', correct: false }, { text: 'Pendapatan', correct: false }] },
      { text: 'Tahap pertama dalam siklus akuntansi adalah…',
        explanation: 'Semua transaksi pertama-tama dicatat kronologis di jurnal umum.',
        answers: [{ text: 'Pencatatan jurnal umum', correct: true }, { text: 'Penyusunan neraca saldo', correct: false }, { text: 'Pembuatan laporan keuangan', correct: false }, { text: 'Jurnal penutup', correct: false }] },
    ] },
  },
  {
    slug: 'fisika-gerak-lurus', title: 'Fisika SMA: Gerak Lurus',
    description: 'Kinematika gerak lurus: GLB & GLBB, rumus-rumusnya, dan pembahasan contoh soal.',
    category: 'Sains', level: 'beginner', estimatedDuration: 120, picseed: 'eduflow-fisika',
    sections: [
      {
        title: 'Gerak Lurus Beraturan (GLB)',
        lessons: [
          { type: 'video', title: 'Pembahasan Soal GLB & GLBB', youtube: 'omWx5TvVBBo', duration: 900, isPreview: true,
            description: 'Pembahasan contoh soal gerak lurus: analisis kecepatan, percepatan, dan jarak tempuh.' },
          { type: 'text', title: 'GLB: s = v × t', duration: 600,
            description: 'Ciri, rumus, dan contoh soal GLB.',
            content: `## Ciri GLB

- Lintasan lurus
- Kecepatan (v) **tetap** — percepatan a = 0
- Jarak sebanding dengan waktu

## Rumus

**s = v × t**

s = jarak (m), v = kecepatan (m/s), t = waktu (s)

## Contoh soal

Sebuah mobil menempuh 200 m dalam 5 s dengan kecepatan tetap.
v = s / t = 200 / 5 = **40 m/s**` },
        ],
      },
      {
        title: 'Gerak Lurus Berubah Beraturan (GLBB)',
        lessons: [
          { type: 'text', title: 'Rumus-Rumus GLBB', duration: 900,
            description: 'Tiga rumus utama GLBB dan cara memakainya.',
            content: `## Ciri GLBB

Kecepatan berubah **beraturan** — percepatan (a) tetap.

## Tiga rumus utama

1. **vt = vo + a·t**
2. **s = vo·t + ½·a·t²**
3. **vt² = vo² + 2·a·s**

vo = kecepatan awal, vt = kecepatan akhir, a = percepatan, s = jarak, t = waktu.

## Contoh soal

Mobil mula-mula diam (vo = 0), dipercepat 2 m/s² selama 5 s.
vt = 0 + 2 × 5 = **10 m/s**
s = 0 + ½ × 2 × 25 = **25 m**` },
        ],
      },
    ],
    quiz: { title: 'Kuis: Gerak Lurus', questions: [
      { text: 'Ciri utama Gerak Lurus Beraturan (GLB) adalah…',
        explanation: 'GLB: kecepatan tetap, percepatan nol. Kalau kecepatan berubah beraturan, itu GLBB.',
        answers: [{ text: 'Kecepatan tetap', correct: true }, { text: 'Percepatan tetap', correct: false }, { text: 'Kecepatan bertambah', correct: false }, { text: 'Lintasan melengkung', correct: false }] },
      { text: 'Benda menempuh 200 m dalam 5 s. Kecepatannya…',
        explanation: 'v = s/t = 200/5 = 40 m/s.',
        answers: [{ text: '40 m/s', correct: true }, { text: '20 m/s', correct: false }, { text: '1000 m/s', correct: false }, { text: '4 m/s', correct: false }] },
      { text: 'Rumus kecepatan akhir pada GLBB adalah…',
        explanation: 'vt = vo + a·t menghubungkan kecepatan akhir, awal, percepatan, dan waktu.',
        answers: [{ text: 'vt = vo + a·t', correct: true }, { text: 'vt = vo − s·t', correct: false }, { text: 'vt = s / t', correct: false }, { text: 'vt = a² · t', correct: false }] },
      { text: 'Satuan SI untuk percepatan adalah…',
        explanation: 'Percepatan = perubahan kecepatan per satuan waktu: (m/s)/s = m/s².',
        answers: [{ text: 'm/s²', correct: true }, { text: 'm/s', correct: false }, { text: 'm²/s', correct: false }, { text: 'N/kg', correct: false }] },
      { text: 'Benda jatuh bebas dari ketinggian termasuk…',
        explanation: 'Jatuh bebas dipercepat gravitasi (a = g tetap) → GLBB dipercepat.',
        answers: [{ text: 'GLBB dipercepat', correct: true }, { text: 'GLB', correct: false }, { text: 'GLBB diperlambat', correct: false }, { text: 'Gerak parabola', correct: false }] },
    ] },
  },
  {
    slug: 'kimia-stoikiometri', title: 'Kimia SMA: Stoikiometri',
    description: 'Perhitungan kimia: konsep mol, massa atom & molekul relatif, dan penyetaraan persamaan reaksi.',
    category: 'Sains', level: 'beginner', estimatedDuration: 120, picseed: 'eduflow-kimia',
    sections: [
      {
        title: 'Konsep Mol',
        lessons: [
          { type: 'video', title: 'Stoikiometri Part 1: Ar, Mr & Konsep Mol', youtube: 'O_5wPjOpRso', duration: 1800, isPreview: true,
            description: 'Materi stoikiometri kelas 10: massa atom relatif, massa molekul relatif, dan konsep mol.' },
          { type: 'text', title: 'Ar, Mr & Bilangan Avogadro', duration: 600,
            description: 'Tiga fondasi perhitungan kimia.',
            content: `## Tiga fondasi

- **Ar** (massa atom relatif): massa 1 atom dibanding 1/12 massa atom C-12.
- **Mr** (massa molekul relatif): jumlah Ar semua atom penyusun.
- **Mol**: satuan jumlah zat. 1 mol = **6,02 × 10²³** partikel (bilangan Avogadro).

## Rumus kunci

**n = m / Mr** — mol = massa (gram) / massa molekul relatif

## Contoh

Mr H₂O = 2(1) + 16 = 18.
Massa 2 mol H₂O = 2 × 18 = **36 gram**.` },
        ],
      },
      {
        title: 'Persamaan Reaksi',
        lessons: [
          { type: 'text', title: 'Menyetarakan Persamaan Reaksi', duration: 900,
            description: 'Hukum kekekalan massa: jumlah atom tiap unsur harus sama di kedua ruas.',
            content: `## Prinsip

Atom tidak diciptakan/dimusnahkan — jumlah atom tiap unsur di kiri
(reaktan) harus sama dengan di kanan (produk).

## Contoh: pembentukan air

Belum setara: H₂ + O₂ → H₂O

1. O di kanan 1, di kiri 2 → kalikan H₂O dengan 2: H₂ + O₂ → 2H₂O
2. H di kanan 4, di kiri 2 → kalikan H₂ dengan 2: **2H₂ + O₂ → 2H₂O**

## Pereaksi pembatas

Pereaksi yang habis lebih dulu dan menghentikan reaksi —
menentukan jumlah maksimum produk yang terbentuk.` },
        ],
      },
    ],
    quiz: { title: 'Kuis: Stoikiometri', questions: [
      { text: '1 mol zat mengandung partikel sebanyak…',
        explanation: 'Bilangan Avogadro: 6,02 × 10²³ partikel per mol.',
        answers: [{ text: '6,02 × 10²³', correct: true }, { text: '3,01 × 10²³', correct: false }, { text: '1,66 × 10⁻²⁴', correct: false }, { text: '22,4', correct: false }] },
      { text: 'Mr H₂O jika Ar H = 1 dan Ar O = 16 adalah…',
        explanation: 'Mr = 2(1) + 16 = 18.',
        answers: [{ text: '18', correct: true }, { text: '17', correct: false }, { text: '20', correct: false }, { text: '36', correct: false }] },
      { text: 'Pada reaksi setara 2H₂ + O₂ → 2H₂O, koefisien H₂ adalah…',
        explanation: 'Koefisien H₂ adalah 2 — artinya 2 molekul H₂ bereaksi dengan 1 molekul O₂.',
        answers: [{ text: '2', correct: true }, { text: '1', correct: false }, { text: '4', correct: false }, { text: '3', correct: false }] },
      { text: 'Massa dari 2 mol H₂O (Mr = 18) adalah…',
        explanation: 'm = n × Mr = 2 × 18 = 36 gram.',
        answers: [{ text: '36 gram', correct: true }, { text: '18 gram', correct: false }, { text: '9 gram', correct: false }, { text: '72 gram', correct: false }] },
      { text: 'Pereaksi pembatas adalah…',
        explanation: 'Pereaksi pembatas habis lebih dulu sehingga menentukan jumlah maksimum produk.',
        answers: [{ text: 'Pereaksi yang habis lebih dulu', correct: true }, { text: 'Pereaksi dengan massa terbesar', correct: false }, { text: 'Produk reaksi', correct: false }, { text: 'Katalis', correct: false }] },
    ] },
  },
  {
    slug: 'bahasa-inggris-tenses', title: 'Bahasa Inggris: 16 Tenses',
    description: 'Kuasai 16 tenses dengan pola 4×4 yang mudah dihafal: Simple, Continuous, Perfect, Perfect Continuous.',
    category: 'Bahasa', level: 'beginner', estimatedDuration: 150, picseed: 'eduflow-tenses',
    sections: [
      {
        title: 'Present Tenses',
        lessons: [
          { type: 'video', title: 'Cara Termudah Kuasai 16 Tenses', youtube: 'VHQo3iO2uy8', duration: 1800, isPreview: true,
            description: 'Penjelasan sederhana 16 tenses Bahasa Inggris yang terbagi dalam 4 kelompok: Present, Past, Future, Past Future.' },
          { type: 'text', title: 'Simple Present & Present Continuous', duration: 600,
            description: 'Dua tenses present yang paling sering dipakai.',
            content: `## Simple Present — kebiasaan & fakta

Rumus: **S + V1** (tambah -s/-es untuk he/she/it)

- She **goes** to school every day.
- Water **boils** at 100°C.

## Present Continuous — sedang berlangsung

Rumus: **S + am/is/are + V-ing**

- They **are playing** football now.
- I **am studying** at the moment.

## Kunci bedakan

Kebiasaan/rutin → Simple Present. Sedang terjadi sekarang → Present Continuous.` },
        ],
      },
      {
        title: 'Past Tenses',
        lessons: [
          { type: 'text', title: 'Simple Past & Past Continuous', duration: 900,
            description: 'Menceritakan kejadian di masa lampau.',
            content: `## Simple Past — sudah selesai di masa lalu

Rumus: **S + V2**

- I **saw** him yesterday.
- They **went** to Bali last week.

## Past Continuous — sedang berlangsung di masa lalu

Rumus: **S + was/were + V-ing**

- I **was cooking** when you called me.
- She **was sleeping** at 10 PM last night.

## Pasangan serasi

Simple Past + Past Continuous sering muncul bersama:
kejadian panjang (continuous) dipotong kejadian singkat (simple past).` },
        ],
      },
    ],
    quiz: { title: 'Kuis: Tenses Dasar', questions: [
      { text: 'She ___ to school every day.',
        explanation: 'Kebiasaan → Simple Present; subjek she → verb + s: goes.',
        answers: [{ text: 'goes', correct: true }, { text: 'go', correct: false }, { text: 'going', correct: false }, { text: 'gone', correct: false }] },
      { text: 'They ___ football now.',
        explanation: '"Now" = sedang berlangsung → Present Continuous: are playing.',
        answers: [{ text: 'are playing', correct: true }, { text: 'plays', correct: false }, { text: 'played', correct: false }, { text: 'play', correct: false }] },
      { text: 'I ___ him yesterday.',
        explanation: '"Yesterday" = masa lalu selesai → Simple Past: saw (V2 dari see).',
        answers: [{ text: 'saw', correct: true }, { text: 'see', correct: false }, { text: 'seen', correct: false }, { text: 'seeing', correct: false }] },
      { text: 'Rumus Present Perfect Tense adalah…',
        explanation: 'Present Perfect: S + have/has + V3 (mis. have eaten).',
        answers: [{ text: 'S + have/has + V3', correct: true }, { text: 'S + V2', correct: false }, { text: 'S + will + V1', correct: false }, { text: 'S + am/is/are + V-ing', correct: false }] },
      { text: 'I ___ you tomorrow.',
        explanation: 'Rencana masa depan → Simple Future: will + V1.',
        answers: [{ text: 'will help', correct: true }, { text: 'helped', correct: false }, { text: 'helps', correct: false }, { text: 'helping', correct: false }] },
    ] },
  },
  {
    slug: 'desain-ui-figma', title: 'Desain UI dengan Figma',
    description: 'Dari nol sampai bisa: frame, shape, text, auto layout, dan components untuk desain antarmuka modern.',
    category: 'Desain', level: 'beginner', estimatedDuration: 120, picseed: 'eduflow-figma',
    sections: [
      {
        title: 'Dasar-Dasar Figma',
        lessons: [
          { type: 'video', title: 'Figma Tutorial for Beginners', youtube: 'ezldKx-jPag', duration: 4380, isPreview: true,
            description: 'Tutorial Figma lengkap dari Kevin Stratvert: dari instalasi, frame, sampai prototyping dan share.' },
          { type: 'text', title: 'Frame, Shape & Text', duration: 600,
            description: 'Tiga building block setiap desain di Figma.',
            content: `## Shortcut wajib hafal

- **F** → Frame (kanvas kerja, mis. 1440×1024 desktop)
- **R** → Rectangle (kotak/shape)
- **T** → Text

## Alur kerja dasar

1. Buat Frame sebagai layar (F, pilih preset).
2. Tambah shape dengan R, atur fill & corner radius di panel kanan.
3. Tambah teks dengan T, atur font & ukuran.
4. Rapikan dengan Align (rata kiri/kanan/tengah) di toolbar atas.

## Tips

Beri nama layer yang jelas (bukan Rectangle 47) —
file rapi = file yang bisa dikerjakan tim.` },
        ],
      },
      {
        title: 'Auto Layout & Component',
        lessons: [
          { type: 'text', title: 'Auto Layout & Components', duration: 900,
            description: 'Dua fitur yang membedakan desainer cepat dan lambat.',
            content: `## Auto Layout (Shift + A)

Membuat frame yang mengatur isi otomatis: padding, gap, arah (horizontal/vertikal).
Ubah teks tombol → ukuran tombol menyesuaikan sendiri. Wajib untuk desain responsif.

## Components

Ubah elemen jadi component (Ctrl/Cmd + Alt + K) untuk dipakai ulang:

1. Buat master component (mis. tombol primer).
2. Duplicate jadi instance di banyak layar.
3. Ubah master → semua instance ikut berubah.

## Kapan pakai apa

- Auto Layout → list, kartu, navbar, form.
- Component → tombol, input, badge, ikon yang dipakai berulang.` },
        ],
      },
    ],
    quiz: { title: 'Kuis: Figma Dasar', questions: [
      { text: 'Shortcut keyboard untuk membuat Frame di Figma adalah…',
        explanation: 'F = Frame, R = Rectangle, T = Text.',
        answers: [{ text: 'F', correct: true }, { text: 'R', correct: false }, { text: 'T', correct: false }, { text: 'C', correct: false }] },
      { text: 'Fungsi utama Auto Layout adalah…',
        explanation: 'Auto Layout mengatur padding, gap, dan arah isi frame secara otomatis — fondasi desain responsif.',
        answers: [{ text: 'Layout responsif otomatis', correct: true }, { text: 'Export gambar', correct: false }, { text: 'Membuat animasi', correct: false }, { text: 'Mengganti font', correct: false }] },
      { text: 'Component di Figma dipakai untuk…',
        explanation: 'Component = elemen reusable. Ubah master, semua instance ikut berubah.',
        answers: [{ text: 'Elemen yang dipakai ulang', correct: true }, { text: 'Menyimpan file', correct: false }, { text: 'Menghapus layer', correct: false }, { text: 'Membuat halaman baru', correct: false }] },
      { text: 'Shortcut untuk menambahkan teks adalah…',
        explanation: 'T = Text tool.',
        answers: [{ text: 'T', correct: true }, { text: 'F', correct: false }, { text: 'R', correct: false }, { text: 'P', correct: false }] },
      { text: 'Fitur Prototype di Figma berfungsi untuk…',
        explanation: 'Tab Prototype menghubungkan antar frame menjadi alur interaksi yang bisa diklik/demo.',
        answers: [{ text: 'Membuat interaksi antar frame', correct: true }, { text: 'Menggambar shape', correct: false }, { text: 'Mengatur warna', correct: false }, { text: 'Menambah plugin', correct: false }] },
    ] },
  },
];

async function main() {
  // Tenant: yang punya course terbanyak
  let tenant = null;
  try {
    tenant = await prisma.tenant.findFirst({ orderBy: { courses: { _count: 'desc' } } });
  } catch (e) { /* abaikan */ }
  if (!tenant) tenant = await prisma.tenant.findFirst();
  if (!tenant) throw new Error('Tidak ada tenant di database.');
  console.log(`Tenant: ${tenant.name || tenant.id}`);

  // Instructor opsional
  let instructorId = null;
  try {
    const ins = await prisma.user.findFirst({
      where: { tenantId: tenant.id, role: { in: ['instructor', 'tenant_admin'] } },
      select: { id: true },
    });
    if (ins) instructorId = ins.id;
  } catch (e) { /* abaikan */ }

  // Kategori find-or-create
  const catMap = {};
  for (const name of CATEGORIES) {
    const slug = slugify(name);
    let cat = await prisma.courseCategory.findFirst({ where: { tenantId: tenant.id, slug } });
    if (!cat) {
      cat = await prisma.courseCategory.create({ data: { tenantId: tenant.id, name, slug } });
      console.log(`  kategori baru: ${name}`);
    }
    catMap[name] = cat.id;
  }

  const thumbDir = path.join(process.cwd(), 'uploads', 'thumbnails');
  fs.mkdirSync(thumbDir, { recursive: true });

  let created = 0, skipped = 0;
  for (const def of COURSES) {
    const exists = await prisma.course.findFirst({
      where: { tenantId: tenant.id, slug: def.slug },
      include: { sections: { include: { _count: { select: { lessons: true } } } } },
    });
    if (exists) {
      const lessonCount = exists.sections.reduce((n, s) => n + s._count.lessons, 0);
      if (lessonCount > 0) { console.log(`  skip "${def.title}" (sudah ada)`); skipped++; continue; }
      // Sisa run yang gagal (course tanpa lesson) -> hapus lalu buat ulang
      await prisma.courseSection.deleteMany({ where: { courseId: exists.id } });
      await prisma.quiz.deleteMany({ where: { courseId: exists.id } });
      await prisma.course.delete({ where: { id: exists.id } });
      console.log(`  hapus sisa gagal "${def.title}", buat ulang...`);
    }

    const course = await prisma.course.create({
      data: {
        tenantId: tenant.id, categoryId: catMap[def.category],
        title: def.title, slug: def.slug, description: def.description,
        level: def.level, visibility: 'public',
        estimatedDuration: def.estimatedDuration,
        instructorId, hasCertificate: true,
      },
    });

    // Sections + lessons (nested create, pola sama seperti seed-course-materials.js)
    const tag = course.id.slice(0, 8);
    for (let si = 0; si < def.sections.length; si++) {
      const sec = def.sections[si];
      await prisma.courseSection.create({
        data: {
          courseId: course.id,
          title: sec.title,
          order: si + 1,
          lessons: {
            create: sec.lessons.map((les, li) => ({
              title: les.title,
              slug: `${tag}-${slugify(les.title)}`,
              description: les.description || null,
              type: les.type,
              content: les.type === 'text' ? les.content : null,
              videoYoutubeId: les.youtube || null,
              duration: les.duration || 0,
              isPreview: !!les.isPreview,
              isPublished: true,
              order: li + 1,
            })),
          },
        },
      });
    }

    // Quiz + questions + answers (nested create)
    const dq = def.quiz;
    await prisma.quiz.create({
      data: {
        courseId: course.id,
        title: dq.title,
        passingGrade: 75,
        maxAttempts: 3,
        questions: {
          create: dq.questions.map((qq, qi) => ({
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

    // Thumbnail: download dari picsum
    const dest = path.join(thumbDir, `${def.slug}.jpg`);
    try {
      await downloadFile(`https://picsum.photos/seed/${def.picseed}/800/450`, dest);
      await prisma.course.update({
        where: { id: course.id },
        data: { thumbnailPath: `/uploads/thumbnails/${def.slug}.jpg` },
      });
      console.log(`  + "${def.title}" (+thumbnail)`);
    } catch (e) {
      console.log(`  + "${def.title}" (thumbnail gagal: ${e.message})`);
    }
    created++;
  }
  console.log(`\nSelesai: ${created} dibuat, ${skipped} dilewati.`);
}

main()
  .catch((e) => { console.error('Gagal:', e.message || e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
