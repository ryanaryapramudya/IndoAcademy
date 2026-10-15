// seed-dummy-course.js — Course dummy KOMPLIT & FAKTUAL: "Dasar Python untuk Pemula"
// Jalankan dari folder backend/:  node seed-dummy-course.js
// Membuat: kategori, instruktur dummy (bila belum ada), course visibility=public,
// 3 section + 10 lesson berisi materi faktual, thumbnail diunduh ke ./uploads/thumbnails/
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const https = require('https');
const fs = require('fs');
const path = require('path');

const THUMB_URL = 'https://muse.ai/files/1253467367860235/29065655989718638/3n438lmmg130d1dsb6pw2p1f/media-generation-python-course-thumbnail-0-5cf96c3f-8355-4099-a174-f6bda3b50146.jpg';

function getDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const m = fs.readFileSync(envPath, 'utf-8').match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
    if (m && m[1]) return m[1];
  }
  throw new Error('DATABASE_URL is not set (isi di backend/.env)');
}

const pool = new Pool({ connectionString: getDatabaseUrl() });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function download(url, dest) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) { try { fs.unlinkSync(dest); } catch {} return reject(new Error('HTTP ' + res.statusCode)); }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', (e) => { try { fs.unlinkSync(dest); } catch {} reject(e); });
  });
}

const SECTIONS = [
  {
    title: 'Pengenalan Python',
    lessons: [
      {
        title: 'Apa itu Python?',
        duration: 300,
        content: `Python adalah bahasa pemrograman tingkat tinggi yang bersifat interpreted — artinya kode dijalankan baris per baris oleh interpreter tanpa tahap kompilasi terpisah.

Python dibuat oleh Guido van Rossum dan pertama kali dirilis pada tahun 1991 (versi 0.9.0). Nama "Python" sendiri bukan dari hewan ular, melainkan dari grup komedi Inggris "Monty Python's Flying Circus" yang digemari sang pencipta.

Filosofi desain Python menekankan keterbacaan kode. Tidak seperti banyak bahasa lain yang memakai kurung kurawal untuk blok kode, Python memakai indentasi (lekukan). Aturan gaya penulisannya didokumentasikan dalam PEP 8.`,
      },
      {
        title: 'Kenapa Python Populer?',
        duration: 300,
        content: `Python konsisten menempati peringkat teratas indeks popularitas bahasa pemrograman seperti TIOBE dan PYPL selama bertahun-tahun. Alasan utamanya: sintaks yang mudah dibaca, kurva belajar landai, dan ekosistem library yang sangat besar.

Di pengembangan web ada Django dan Flask; di data science ada pandas dan NumPy; di machine learning ada TensorFlow dan PyTorch. Satu bahasa bisa dipakai untuk banyak bidang — dari automasi skrip kecil sampai sistem AI skala besar.

Python juga menjadi bahasa pengantar pemrograman di banyak universitas dunia, termasuk MIT, Stanford, dan kampus-kampus di Indonesia.`,
      },
      {
        title: 'Instalasi Python & Peralatan',
        duration: 420,
        content: `Unduh installer resmi hanya dari python.org (jangan dari situs lain untuk menghindari malware). Saat ini gunakan Python 3 — Python 2 sudah resmi dihentikan dukungannya pada 1 Januari 2020 dan tidak menerima pembaruan keamanan lagi.

Saat instalasi di Windows, centang opsi "Add python.exe to PATH" agar perintah python bisa dijalankan dari terminal mana saja. Verifikasi instalasi dengan perintah:

python --version

Untuk menulis kode, editor yang populer di kalangan pemula adalah Visual Studio Code (gratis) dengan ekstensi Python resmi dari Microsoft, yang memberi pewarnaan sintaks, auto-complete, dan debugging.`,
      },
    ],
  },
  {
    title: 'Sintaks Dasar',
    lessons: [
      {
        title: 'Program Pertama: print()',
        duration: 360,
        content: `Fungsi print() menampilkan teks atau nilai ke layar. Program "Halo, Dunia!" dalam Python hanya satu baris:

print("Halo, Dunia!")

Python juga punya mode interaktif (REPL — Read, Eval, Print, Loop). Ketik "python" di terminal tanpa argumen, lalu kamu bisa mengetik perintah dan langsung melihat hasilnya — sangat berguna untuk bereksperimen.

Perhatikan: teks (string) harus diapit tanda kutip — bisa kutip tunggal ('...') atau kutip ganda ("..."), asal konsisten dalam satu string.`,
      },
      {
        title: 'Variabel & Tipe Data',
        duration: 480,
        content: `Variabel di Python dibuat cukup dengan memberi nama lalu mengisinya — tidak perlu deklarasi tipe seperti di Java atau C:

nama = "Budi"
umur = 20
tinggi = 170.5
lulus = True

Python memakai dynamic typing: tipe data ditentukan saat program berjalan, bukan saat ditulis. Fungsi type() bisa dipakai untuk memeriksa tipe sebuah nilai, misalnya type(umur) menghasilkan <class 'int'>.

Empat tipe dasar yang wajib dikenal: int (bilangan bulat), float (desimal), str (teks), dan bool (True/False — perhatikan huruf kapitalnya, ini ciri khas Python).`,
      },
      {
        title: 'Input & String',
        duration: 420,
        content: `Fungsi input() membaca teks yang diketik pengguna dan SELALU mengembalikannya sebagai string, walau yang diketik angka:

nama = input("Siapa namamu? ")

Untuk menggabungkan teks dan variabel, cara modern adalah f-string (tersedia sejak Python 3.6) — cukup awali string dengan huruf f lalu tulis variabel di dalam kurung kurawal:

umur = 20
print(f"Tahun depan umurmu {umur + 1}")

F-string dievaluasi saat runtime, jadi ekspresi di dalamnya (seperti umur + 1) ikut dihitung. Ini jauh lebih rapi dibanding concatenation manual dengan tanda plus.`,
      },
    ],
  },
  {
    title: 'Logika & Fungsi',
    lessons: [
      {
        title: 'Percabangan: if / elif / else',
        duration: 480,
        content: `Struktur kendali paling dasar adalah percabangan. Ciri khas Python: blok kode ditandai dengan indentasi (umumnya 4 spasi), bukan kurung kurawal:

nilai = 75
if nilai >= 90:
    print("A")
elif nilai >= 70:
    print("B")
else:
    print("C")

Kata kunci elif adalah singkatan dari "else if". Kondisi dievaluasi dari atas ke bawah; blok pertama yang kondisinya True dijalankan, sisanya dilewati.

Operator perbandingan yang tersedia: == (sama dengan), != (tidak sama), > < >= <=. Hati-hati: satu tanda = untuk assignment, dua tanda == untuk perbandingan — salah satu sumber bug paling umum di pemula.`,
      },
      {
        title: 'Perulangan: for & while',
        duration: 540,
        content: `Perulangan for di Python mengiterasi isi sebuah sequence. Fungsi range() membangkitkan deretan angka — range(5) menghasilkan 0 sampai 4 (angka akhir tidak termasuk):

for i in range(5):
    print(i)

Perulangan while berjalan selama kondisinya True, cocok bila jumlah iterasi belum diketahui di awal:

n = 3
while n > 0:
    print(n)
    n = n - 1

Dua perintah kendali penting: break menghentikan loop sepenuhnya, sedangkan continue melompat ke iterasi berikutnya. Keduanya dipakai di dalam for maupun while.`,
      },
      {
        title: 'Fungsi dengan def',
        duration: 480,
        content: `Fungsi mendefinisikan blok kode yang bisa dipakai ulang. Didefinisikan dengan kata kunci def, nama, parameter dalam kurung, dan diakhiri titik dua:

def sapa(nama):
    return f"Halo, {nama}!"

pesan = sapa("Budi")

Parameter adalah nilai yang masuk ke fungsi; return mengirim nilai keluar. Fungsi tanpa return eksplisit mengembalikan None (tipe khusus Python untuk "tidak ada nilai").

Aturan praktis: satu fungsi sebaiknya mengerjakan satu hal. Fungsi yang pendek dan bernama jelas membuat program jauh lebih mudah dibaca dan di-debug dibanding kode yang ditulis berderet panjang.`,
      },
      {
        title: 'List & Dictionary',
        duration: 540,
        content: `List menyimpan kumpulan nilai berurutan dan bisa diubah (mutable). Indeks dimulai dari 0, dan indeks negatif menghitung dari belakang:

buah = ["apel", "mangga", "jeruk"]
print(buah[0])    # apel
print(buah[-1])   # jeruk
buah.append("duku")  # tambah di akhir

Dictionary menyimpan pasangan kunci-nilai, ideal untuk data berlabel:

siswa = {"nama": "Budi", "umur": 20}
print(siswa["nama"])

Perbedaan intinya: list diakses lewat posisi (indeks angka), dictionary lewat kunci (biasanya string). Memilih struktur data yang tepat adalah separuh dari menyelesaikan masalah pemrograman.`,
      },
    ],
  },
];

async function main() {
  const tenant = await prisma.tenant.findFirst({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } });
  if (!tenant) throw new Error('Tidak ada tenant di DB. Buat tenant dulu lewat seed.js / admin.');

  let category = await prisma.courseCategory.findFirst({ where: { tenantId: tenant.id, slug: 'pemrograman' } });
  if (!category) {
    category = await prisma.courseCategory.create({ data: { tenantId: tenant.id, name: 'Pemrograman', slug: 'pemrograman' } });
    console.log('→ Kategori "Pemrograman" dibuat.');
  }

  let instructor = await prisma.user.findFirst({ where: { tenantId: tenant.id, role: 'instructor', deletedAt: null } });
  if (!instructor) {
    instructor = await prisma.user.create({
      data: {
        name: 'Instruktur Dummy', email: 'instruktur.dummy@eduflow.local',
        password: await bcrypt.hash('dummy12345', 10),
        role: 'instructor', status: 'active', tenantId: tenant.id,
      },
    });
    console.log('→ Instruktur dummy dibuat: instruktur.dummy@eduflow.local / dummy12345');
  }

  const slug = 'dasar-python-untuk-pemula';
  const existing = await prisma.course.findFirst({ where: { tenantId: tenant.id, slug } });
  if (existing) { console.log('→ Course "' + slug + '" sudah ada, lewati.'); return; }

  let thumbnailPath = null;
  try {
    const dest = path.join(process.cwd(), 'uploads', 'thumbnails', 'dummy-python-pemula.jpg');
    await download(THUMB_URL, dest);
    thumbnailPath = '/uploads/thumbnails/dummy-python-pemula.jpg';
    console.log('→ Thumbnail diunduh.');
  } catch (e) {
    console.log('→ Thumbnail gagal diunduh (' + e.message + '), lanjut tanpa thumbnail.');
  }

  const totalMinutes = Math.round(SECTIONS.flatMap((s) => s.lessons).reduce((a, l) => a + l.duration, 0) / 60);

  const course = await prisma.course.create({
    data: {
      tenantId: tenant.id,
      categoryId: category.id,
      title: 'Dasar Python untuk Pemula',
      slug,
      thumbnailPath,
      description: 'Kursus pengantar pemrograman Python untuk pemula absolut: dari sejarah dan instalasi Python, sintaks dasar (variabel, input, string), hingga logika percabangan, perulangan, fungsi, list, dan dictionary. Semua materi memakai fakta dan contoh nyata — tanpa lorem ipsum.',
      learningObjectives: [
        'Menjelaskan apa itu Python dan sejarah singkatnya',
        'Menjalankan program Python pertama dengan print()',
        'Menggunakan variabel, tipe data, input, dan f-string',
        'Menulis percabangan if/elif/else dan perulangan for/while',
        'Membuat fungsi sendiri serta memakai list dan dictionary',
      ],
      prerequisites: ['Bisa mengoperasikan komputer dasar', 'Tidak perlu pengalaman coding'],
      level: 'beginner',
      visibility: 'public',
      language: 'id',
      estimatedDuration: totalMinutes,
      instructorId: instructor.id,
    },
  });

  let sOrder = 1, n = 1;
  for (const s of SECTIONS) {
    const section = await prisma.courseSection.create({ data: { courseId: course.id, title: s.title, order: sOrder++ } });
    let lOrder = 1;
    for (const l of s.lessons) {
      await prisma.lesson.create({
        data: {
          sectionId: section.id,
          title: l.title,
          slug: slug + '-' + String(n++).padStart(2, '0'),
          type: 'text',
          content: l.content,
          duration: l.duration,
          isPublished: true,
          order: lOrder++,
        },
      });
    }
  }
  console.log('→ Selesai! Course "' + course.title + '" (' + totalMinutes + ' mnt, 10 lesson) — visibility: public');
}

main()
  .catch((e) => { console.error('GAGAL:', e.message); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
