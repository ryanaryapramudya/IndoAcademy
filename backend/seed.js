const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

function getDatabaseUrl() {
  try {
    const envPath = path.resolve(__dirname, './.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/m);
      if (match && match[1]) {
        return match[1];
      }
    }
  } catch (e) { }
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  console.error('ERROR: DATABASE_URL is not set. Define it in backend/.env or as an environment variable before running the seed script.');
  process.exit(1);
}

const pool = new Pool({ connectionString: getDatabaseUrl() });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  // Seed password for demo accounts: prefer ADMIN_SEED_PASSWORD env, otherwise
  // generate a random one and print it ONCE (server log only — never commit it).
  const seedPassword = process.env.ADMIN_SEED_PASSWORD || crypto.randomBytes(16).toString('hex');
  if (!process.env.ADMIN_SEED_PASSWORD) {
    console.log('Generated random seed password for demo accounts (shown once, store it safely):', seedPassword);
  }
  const password = await bcrypt.hash(seedPassword, 12);

  // 1. Create Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'code-academy' },
    update: {},
    create: {
      name: 'Code Academy',
      slug: 'code-academy',
      customColors: { primary: '#4f46e5', secondary: '#7c3aed' },
      featuresEnabled: ["live_class", "certificate", "assignment", "mentoring", "learning_path"],
      status: 'active',
    },
  });
  console.log(`Tenant seeded: ${tenant.name}`);

  // 2. Create Users
  // Super Admin
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@eduflow.com' },
    update: {},
    create: {
      email: 'superadmin@eduflow.com',
      password,
      name: 'Rian (Super Admin)',
      role: 'super_admin',
      tenantId: null,
      status: 'active',
    },
  });

  // Tenant Admin
  const tenantAdmin = await prisma.user.upsert({
    where: { email: 'admin@codeacademy.com' },
    update: { tenantId: tenant.id },
    create: {
      email: 'admin@codeacademy.com',
      password,
      name: 'Sarah (Admin Mitra)',
      role: 'tenant_admin',
      tenantId: tenant.id,
      status: 'active',
    },
  });

  // Instructor/Mentor
  const mentor = await prisma.user.upsert({
    where: { email: 'mentor@codeacademy.com' },
    update: { tenantId: tenant.id },
    create: {
      email: 'mentor@codeacademy.com',
      password,
      name: 'Budi (Mentor Expert)',
      role: 'instructor',
      tenantId: tenant.id,
      status: 'active',
      expertise: 'Next.js, NestJS, Cloud Architecture',
      bio: 'Ex-Senior Backend Engineer di startup unicorn. Berpengalaman melatih ribuan developer.',
    },
  });

  // Student (Active)
  const student = await prisma.user.upsert({
    where: { email: 'student@codeacademy.com' },
    update: { tenantId: tenant.id },
    create: {
      email: 'student@codeacademy.com',
      password,
      name: 'Andi (Student)',
      role: 'learner',
      tenantId: tenant.id,
      status: 'active',
    },
  });

  // Student (Pending)
  const pendingStudent = await prisma.user.upsert({
    where: { email: 'budi.pending@email.com' },
    update: { tenantId: tenant.id },
    create: {
      email: 'budi.pending@email.com',
      password,
      name: 'Budi (Siswa Pending)',
      role: 'learner',
      tenantId: tenant.id,
      status: 'pending',
    },
  });

  console.log('Demo accounts seeded successfully!');

  // 3. Create Course Categories
  const catWeb = await prisma.courseCategory.upsert({
    where: {
      tenantId_slug: {
        tenantId: tenant.id,
        slug: 'web-development',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Web Development',
      slug: 'web-development',
    },
  });

  const catMobile = await prisma.courseCategory.upsert({
    where: {
      tenantId_slug: {
        tenantId: tenant.id,
        slug: 'mobile-development',
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Mobile Development',
      slug: 'mobile-development',
    },
  });

  // 4. Create Course 1
  let course1 = await prisma.course.findFirst({
    where: { tenantId: tenant.id, slug: 'bootcamp-nextjs-nestjs' }
  });
  if (!course1) {
    course1 = await prisma.course.create({
      data: {
        tenantId: tenant.id,
        categoryId: catWeb.id,
        title: 'Bootcamp Full-Stack Next.js & NestJS Developer',
        slug: 'bootcamp-nextjs-nestjs',
        description: 'Program akselerasi karir intensif untuk menguasai pembuatan aplikasi enterprise decoupled menggunakan arsitektur modern Next.js & NestJS.',
        level: 'intermediate',
        estimatedDuration: 2400, // 40 jam
        learningObjectives: [
          'Membangun REST API modular menggunakan NestJS & Prisma',
          'Menguasai State Management & JWT Authentication di Next.js',
          'Implementasi Drip Content, Realtime Features, & Redis Caching',
          'Deploy aplikasi decoupled ke server production aaPanel'
        ],
        prerequisites: [
          'Memahami dasar Javascript & ES6',
          'Paham HTML & CSS modern'
        ],
        visibility: 'public',
      },
    });
  }

  // Course 1 Sections & Lessons
  let section1 = await prisma.courseSection.findFirst({
    where: { courseId: course1.id, title: 'Modul 1: Landasan Arsitektur Decoupled' }
  });
  if (!section1) {
    section1 = await prisma.courseSection.create({
      data: {
        courseId: course1.id,
        title: 'Modul 1: Landasan Arsitektur Decoupled',
        order: 1,
      },
    });
  }

  let lesson1_1 = await prisma.lesson.findFirst({
    where: { sectionId: section1.id, slug: 'pengenalan-monolith-vs-decoupled' }
  });
  if (!lesson1_1) {
    await prisma.lesson.create({
      data: {
        sectionId: section1.id,
        title: '1.1 Pengenalan Konsep Monolith vs Decoupled',
        slug: 'pengenalan-monolith-vs-decoupled',
        type: 'video',
        videoYoutubeId: 'dQw4w9WgXcQ',
        duration: 600,
        order: 1,
        isPreview: true,
        releaseType: 'immediate',
      },
    });
  }

  let lesson1_2 = await prisma.lesson.findFirst({
    where: { sectionId: section1.id, slug: 'setup-env-project' }
  });
  if (!lesson1_2) {
    await prisma.lesson.create({
      data: {
        sectionId: section1.id,
        title: '1.2 Setup Environment Project Next.js & NestJS',
        slug: 'setup-env-project',
        type: 'video',
        videoYoutubeId: 'dQw4w9WgXcQ',
        duration: 1200,
        order: 2,
        releaseType: 'immediate',
      },
    });
  }

  // 5. Create Course 2
  let course2 = await prisma.course.findFirst({
    where: { tenantId: tenant.id, slug: 'kuasai-next-js-15' }
  });
  if (!course2) {
    course2 = await prisma.course.create({
      data: {
        tenantId: tenant.id,
        categoryId: catWeb.id,
        title: 'Kuasai Next.js (React Framework) Versi 15',
        slug: 'kuasai-next-js-15',
        description: 'Pelajari framework React terpopuler untuk membangun aplikasi web super cepat dengan Server Actions, App Router, dan SEO optimization.',
        level: 'beginner',
        estimatedDuration: 1080, // 18 jam
        learningObjectives: [
          'Memahami App Router & Server Components',
          'Menggunakan Server Actions untuk mutasi data',
          'Optimasi performa & SEO Next.js'
        ],
        prerequisites: [
          'Memahami dasar React JS'
        ],
        visibility: 'public',
      },
    });
  }

  let section2_1 = await prisma.courseSection.findFirst({
    where: { courseId: course2.id, title: 'Modul 1: Pengenalan Next.js 15' }
  });
  if (!section2_1) {
    section2_1 = await prisma.courseSection.create({
      data: {
        courseId: course2.id,
        title: 'Modul 1: Pengenalan Next.js 15',
        order: 1,
      },
    });
  }

  let lesson2_1_1 = await prisma.lesson.findFirst({
    where: { sectionId: section2_1.id, slug: 'instalasi-nextjs-15' }
  });
  if (!lesson2_1_1) {
    await prisma.lesson.create({
      data: {
        sectionId: section2_1.id,
        title: '1.1 Instalasi dan Struktur Direktori App Router',
        slug: 'instalasi-nextjs-15',
        type: 'video',
        videoYoutubeId: 'dQw4w9WgXcQ',
        duration: 900,
        order: 1,
        isPreview: true,
        releaseType: 'immediate',
      },
    });
  }

  // 6. Enroll Student to Courses
  await prisma.courseEnrollment.upsert({
    where: { userId_courseId: { userId: student.id, courseId: course1.id } },
    update: {},
    create: {
      userId: student.id,
      courseId: course1.id,
      tenantId: tenant.id,
      status: 'active',
    },
  });

  await prisma.courseEnrollment.upsert({
    where: { userId_courseId: { userId: student.id, courseId: course2.id } },
    update: {},
    create: {
      userId: student.id,
      courseId: course2.id,
      tenantId: tenant.id,
      status: 'active',
    },
  });

  // 7. Create Quiz for Course 1
  let quiz = await prisma.quiz.findFirst({
    where: { courseId: course1.id, title: 'Kuis 1: Pengenalan Arsitektur NestJS & CLI' }
  });
  if (!quiz) {
    quiz = await prisma.quiz.create({
      data: {
        courseId: course1.id,
        title: 'Kuis 1: Pengenalan Arsitektur NestJS & CLI',
        timer: 15,
        passingGrade: 75,
        maxAttempts: 3,
      },
    });

    const q1 = await prisma.quizQuestion.create({
      data: {
        quizId: quiz.id,
        questionText: 'Manakah dari berikut ini yang merupakan CLI command untuk membuat controller baru di NestJS?',
        questionType: 'multiple_choice',
        points: 50,
        order: 1,
      },
    });

    await prisma.quizAnswer.createMany({
      data: [
        { questionId: q1.id, answerText: 'nest generate controller user', isCorrect: true },
        { questionId: q1.id, answerText: 'nest new controller user', isCorrect: false },
        { questionId: q1.id, answerText: 'nest make controller user', isCorrect: false },
        { questionId: q1.id, answerText: 'nest create controller user', isCorrect: false },
      ],
    });

    const q2 = await prisma.quizQuestion.create({
      data: {
        quizId: quiz.id,
        questionText: 'Secara default, NestJS menggunakan HTTP server library apa?',
        questionType: 'multiple_choice',
        points: 50,
        order: 2,
      },
    });

    await prisma.quizAnswer.createMany({
      data: [
        { questionId: q2.id, answerText: 'Express', isCorrect: true },
        { questionId: q2.id, answerText: 'Fastify', isCorrect: false },
        { questionId: q2.id, answerText: 'Koa', isCorrect: false },
        { questionId: q2.id, answerText: 'Hapi', isCorrect: false },
      ],
    });
  }

  // 8. Create Assignments
  let assign1 = await prisma.assignment.findFirst({
    where: { courseId: course1.id, title: 'Tugas 1: REST API Modular Pertama dengan NestJS' }
  });
  if (!assign1) {
    assign1 = await prisma.assignment.create({
      data: {
        courseId: course1.id,
        title: 'Tugas 1: REST API Modular Pertama dengan NestJS',
        instruction: 'Buatlah modul REST API lengkap untuk entitas Product. Harus mencakup: ProductController, ProductService, DTO validation, dan Prisma Client integration.',
        dueDate: new Date(Date.now() + 86400000 * 5), // 5 hari lagi
        maxGrade: 100,
        submissionType: 'any',
      },
    });
  }

  // 9. Create Student Assignment Submissions (Pending grading)
  const existingSub = await prisma.assignmentSubmission.findFirst({
    where: { assignmentId: assign1.id, userId: student.id }
  });
  if (!existingSub) {
    await prisma.assignmentSubmission.create({
      data: {
        assignmentId: assign1.id,
        userId: student.id,
        textAnswer: 'Saya telah menyelesaikan implementasi Product Module dengan NestJS. Skema Prisma mencakup Model Product dengan relasi ke Category.',
        linkUrl: 'https://github.com/student-codeacademy/nestjs-product-api',
        status: 'pending',
      },
    });
  }

  // 10. Create Batch (multi-course via batchCourses)
  let batch1 = await prisma.batch.findFirst({
    where: { tenantId: tenant.id, name: 'Batch 1 - Intensive Bootcamp' }
  });
  if (!batch1) {
    batch1 = await prisma.batch.create({
      data: {
        tenantId: tenant.id,
        name: 'Batch 1 - Intensive Bootcamp',
        groupChatUrl: 'https://chat.whatsapp.com/sample-eduflow-batch-1',
        startDate: new Date(),
        endDate: new Date(Date.now() + 86400000 * 90), // 3 bulan
        batchCourses: {
          create: [{ courseId: course1.id }],
        },
      },
    });
  }

  // Update enrollment to link batch
  await prisma.courseEnrollment.updateMany({
    where: { userId: student.id, courseId: course1.id },
    data: { batchId: batch1.id },
  });

  // 11. Create Announcement for Course 1
  const existingAnnouncement = await prisma.announcement.findFirst({
    where: { courseId: course1.id, title: 'Selamat Datang di Bootcamp Full-Stack!' }
  });
  if (!existingAnnouncement) {
    await prisma.announcement.create({
      data: {
        courseId: course1.id,
        userId: mentor.id,
        title: 'Selamat Datang di Bootcamp Full-Stack!',
        content: 'Halo teman-teman! Selamat bergabung di program bootcamp. Pastikan Anda telah bergabung ke grup diskusi batch dan mempersiapkan environment lokal sebelum modul pertama dimulai.',
      },
    });
  }

  // 12. Create Discussion Topic & Reply for Course 1
  let topic1 = await prisma.discussionTopic.findFirst({
    where: { courseId: course1.id, title: 'Tanya: Best Practice Folder Structure di NestJS' }
  });
  if (!topic1) {
    topic1 = await prisma.discussionTopic.create({
      data: {
        courseId: course1.id,
        userId: student.id,
        title: 'Tanya: Best Practice Folder Structure di NestJS',
        content: 'Halo Mentor dan teman-teman, apakah sebaiknya DTO dan Entity diletakkan dalam satu folder sub-modul atau dipisahkan ke shared module jika dipakai di beberapa controller?',
      },
    });

    await prisma.discussionReply.create({
      data: {
        topicId: topic1.id,
        userId: mentor.id,
        content: 'Halo Andi! Rekomendasi terbaik adalah meletakkan DTO spesifik request dalam modul masing-masing (misal: users/dto). Jika ada interface umum atau entity basis data, bisa ditaruh di core/common atau shared module.',
      },
    });
  }

  console.log('Demo courses, quizzes, assignments, submissions, batches, announcements, and discussions seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
