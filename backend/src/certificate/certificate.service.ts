import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as QRCode from 'qrcode';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class CertificateService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
  ) {}

  async claimCertificate(userId: string, courseId: string) {
    // 1. Get user and course details
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { category: true },
    });

    if (!user || !course) {
      throw new NotFoundException('Siswa atau Kelas tidak ditemukan');
    }

    // 1b. Wajib ter-enroll aktif — tanpa ini sertifikat bisa diklaim
    // untuk course yang tidak pernah diikuti
    const enrollment = await this.prisma.courseEnrollment.findFirst({
      where: { userId, courseId, status: { not: 'dropped' } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException('Anda belum terdaftar di kelas ini');
    }

    // 2. Calculate progress completion
    const totalLessons = await this.prisma.lesson.count({
      where: { section: { courseId }, deletedAt: null },
    });

    if (totalLessons === 0) {
      throw new BadRequestException('Kelas ini belum memiliki materi.');
    }

    const completedLessons = await this.prisma.lessonProgress.count({
      where: {
        userId,
        isCompleted: true,
        lesson: { section: { courseId }, deletedAt: null },
      },
    });

    const isEligible = completedLessons >= totalLessons;

    if (!isEligible) {
      throw new BadRequestException(
        `Anda belum menyelesaikan semua materi kelas. Baru menyelesaikan ${completedLessons} dari ${totalLessons} materi.`
      );
    }

    // 3. Check if certificate already exists
    let certificate = await this.prisma.certificate.findFirst({
      where: { userId, courseId },
    });

    if (certificate) {
      return certificate;
    }

    // 4. Generate unique certificate number & token
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    const certificateNumber = `CERT-EDF-${dateStr}-${randStr}`;
    const verificationToken = `token-${Math.random().toString(36).substring(2, 15)}-${Math.random().toString(36).substring(2, 15)}`;

    // 5. Save to Database (Zero Disk Storage)
    certificate = await this.prisma.certificate.create({
      data: {
        tenantId: user.tenantId || course.tenantId || 'default',
        userId,
        courseId,
        certificateNumber,
        verificationToken,
        filePath: `certificates/${certificateNumber}`,
      },
    });

    // Notifikasi: sertifikat terbit (idempoten via sourceId = certificate.id)
    try {
      await this.notificationService.notify({
        userId,
        type: 'certificate_issued',
        title: `Sertifikat ${course.title} sudah terbit`,
        body: `Selamat! Kamu telah menyelesaikan kelas ${course.title}. Sertifikatmu sudah tersimpan di dompet sertifikat.`,
        actionUrl: '/certificates',
        courseId,
        tenantId: certificate.tenantId,
        sourceId: certificate.id,
      });
    } catch (notifyErr) {
      console.error('Gagal membuat notifikasi sertifikat:', notifyErr);
    }

    return certificate;
  }

  async createPdfBuffer(
    certificateNumber: string,
    verificationToken: string,
    learnerName: string,
    courseTitle: string,
    categoryName: string,
    courseLevel: string,
    issueDate: Date = new Date()
  ): Promise<Buffer> {
    // Create PDF page A4 landscape (842 x 595 pt)
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([842, 595]);

    // Fonts
    const fontTimesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    const fontTimesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
    const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // Colors
    const colorNavy = rgb(0.06, 0.13, 0.28); // #0f2147
    const colorRoyalBlue = rgb(0.09, 0.32, 0.74); // #1752bd
    const colorGold = rgb(0.83, 0.64, 0.15); // #d4a326
    const colorDarkGold = rgb(0.68, 0.51, 0.1); // #ad821a
    const colorLightGold = rgb(0.96, 0.92, 0.82);
    const colorSlate = rgb(0.38, 0.44, 0.52);
    const colorCharcoal = rgb(0.12, 0.16, 0.22);
    const colorLightBg = rgb(0.99, 0.99, 1.0);

    const pageWidth = 842;
    const pageHeight = 595;

    // Center Alignment Helper
    const drawCenteredText = (text: string, y: number, size: number, font: any, color: any) => {
      const width = font.widthOfTextAtSize(text, size);
      const x = (pageWidth - width) / 2;
      page.drawText(text, { x, y, size, font, color });
    };

    // 1. Soft Background Canvas
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
      color: colorLightBg,
    });

    // 2. Luxury Nested Frames
    // Outer Deep Navy Border
    page.drawRectangle({
      x: 22,
      y: 22,
      width: pageWidth - 44,
      height: pageHeight - 44,
      borderColor: colorNavy,
      borderWidth: 3,
    });

    // Middle Gold Inset Border
    page.drawRectangle({
      x: 29,
      y: 29,
      width: pageWidth - 58,
      height: pageHeight - 58,
      borderColor: colorGold,
      borderWidth: 1.5,
    });

    // Inner Hairline Border
    page.drawRectangle({
      x: 34,
      y: 34,
      width: pageWidth - 68,
      height: pageHeight - 68,
      borderColor: colorNavy,
      borderWidth: 0.5,
    });

    // 3. Four Corner Geometric Gold Accents
    const cornerSize = 14;
    const corners = [
      { x: 34, y: 34 },
      { x: pageWidth - 34 - cornerSize, y: 34 },
      { x: 34, y: pageHeight - 34 - cornerSize },
      { x: pageWidth - 34 - cornerSize, y: pageHeight - 34 - cornerSize },
    ];

    for (const c of corners) {
      page.drawRectangle({
        x: c.x,
        y: c.y,
        width: cornerSize,
        height: cornerSize,
        color: colorGold,
      });
      page.drawRectangle({
        x: c.x + 3,
        y: c.y + 3,
        width: cornerSize - 6,
        height: cornerSize - 6,
        color: colorNavy,
      });
    }

    // 4. Header: Academy & Subtitle
    drawCenteredText('E D U F L O W   A C A D E M Y', 510, 13, fontHelveticaBold, colorDarkGold);
    drawCenteredText('INSTITUTE OF TECHNOLOGY & ACCREDITED PROFESSIONAL LEARNING', 495, 7.5, fontHelvetica, colorSlate);

    // Decorative Top Divider
    page.drawLine({
      start: { x: 260, y: 483 },
      end: { x: 582, y: 483 },
      thickness: 0.75,
      color: colorGold,
    });

    // 5. Certificate Title
    drawCenteredText('SERTIFIKAT KELULUSAN', 440, 28, fontTimesBold, colorNavy);
    drawCenteredText('CERTIFICATE OF ACADEMIC & PROFESSIONAL COMPLETION', 423, 8.5, fontHelveticaBold, colorGold);

    // 6. Presentation Lead Text
    drawCenteredText('Diberikan dengan penuh kehormatan kepada / This is proudly presented to:', 382, 10.5, fontTimesItalic, colorSlate);

    // 7. Learner Name (Large & Majestic Center-Aligned)
    const cleanLearnerName = learnerName ? learnerName.trim() : 'Valued Learner';
    drawCenteredText(cleanLearnerName, 342, 26, fontTimesBold, colorRoyalBlue);

    // Name Underline with Center Gold Diamond
    page.drawLine({
      start: { x: 220, y: 330 },
      end: { x: 622, y: 330 },
      thickness: 1.2,
      color: colorGold,
    });
    page.drawRectangle({
      x: (pageWidth - 8) / 2,
      y: 326,
      width: 8,
      height: 8,
      color: colorNavy,
      borderColor: colorGold,
      borderWidth: 1,
    });

    // 8. Description & Course Achievement
    drawCenteredText(
      'Atas keberhasilan menuntaskan seluruh kurikulum materi, evaluasi kompetensi, dan proyek standar industri pada program:',
      298,
      10,
      fontHelvetica,
      colorCharcoal
    );

    // Course Title (Large, Bold & Crisp)
    drawCenteredText(`"${courseTitle}"`, 268, 17, fontTimesBold, colorNavy);

    // Format Level to Indonesian (Pemula, Menengah, Mahir)
    const levelLower = (courseLevel || '').toLowerCase();
    const formattedLevel =
      levelLower === 'beginner' || levelLower === 'pemula'
        ? 'Pemula'
        : levelLower === 'intermediate' || levelLower === 'menengah'
        ? 'Menengah'
        : levelLower === 'advanced' || levelLower === 'mahir'
        ? 'Mahir'
        : courseLevel;

    // Category & Level Badge text
    const metaTag = `Kategori: ${categoryName}   |   Tingkat: ${formattedLevel}   |   Status: Lulus Terverifikasi`;
    drawCenteredText(metaTag, 246, 8.5, fontHelveticaBold, colorSlate);

    // 9. Signatures Section & Official Gold Seal
    // Left Signature: Lead Academic Officer
    page.drawLine({
      start: { x: 100, y: 155 },
      end: { x: 270, y: 155 },
      thickness: 0.75,
      color: colorNavy,
    });
    page.drawText('Dr. Hendra Wijaya, M.Kom.', {
      x: 115,
      y: 140,
      size: 9.5,
      font: fontTimesBold,
      color: colorNavy,
    });
    page.drawText('Chief Academic Officer', {
      x: 130,
      y: 128,
      size: 8,
      font: fontHelveticaBold,
      color: colorSlate,
    });
    page.drawText('EduFlow Technology Council', {
      x: 120,
      y: 117,
      size: 7.5,
      font: fontHelvetica,
      color: colorSlate,
    });

    // Center Gold Seal (Vector concentric rings)
    const sealCenterX = 421;
    const sealCenterY = 160;
    page.drawCircle({
      x: sealCenterX,
      y: sealCenterY,
      size: 32,
      borderColor: colorGold,
      borderWidth: 2,
      color: colorLightGold,
    });
    page.drawCircle({
      x: sealCenterX,
      y: sealCenterY,
      size: 27,
      borderColor: colorDarkGold,
      borderWidth: 0.75,
    });
    page.drawText('OFFICIAL SEAL', {
      x: sealCenterX - 26,
      y: sealCenterY + 4,
      size: 7,
      font: fontHelveticaBold,
      color: colorNavy,
    });
    page.drawText('VERIFIED CREDENTIAL', {
      x: sealCenterX - 36,
      y: sealCenterY - 6,
      size: 6.5,
      font: fontHelveticaBold,
      color: colorDarkGold,
    });
    page.drawText('EDUFLOW ACADEMY', {
      x: sealCenterX - 32,
      y: sealCenterY - 16,
      size: 6,
      font: fontHelvetica,
      color: colorSlate,
    });

    // Right Signature: Executive Director
    page.drawLine({
      start: { x: 572, y: 155 },
      end: { x: 742, y: 155 },
      thickness: 0.75,
      color: colorNavy,
    });
    page.drawText('Arya Pratama, B.Eng, MBA', {
      x: 588,
      y: 140,
      size: 9.5,
      font: fontTimesBold,
      color: colorNavy,
    });
    page.drawText('Executive Program Director', {
      x: 596,
      y: 128,
      size: 8,
      font: fontHelveticaBold,
      color: colorSlate,
    });
    page.drawText('Board of Professional Mentors', {
      x: 588,
      y: 117,
      size: 7.5,
      font: fontHelvetica,
      color: colorSlate,
    });

    // 10. Bottom Verification Ribbon & Real Scannable QR Code
    page.drawRectangle({
      x: 45,
      y: 44,
      width: pageWidth - 90,
      height: 48,
      color: rgb(0.96, 0.97, 0.99),
      borderColor: rgb(0.88, 0.91, 0.95),
      borderWidth: 0.75,
    });

    // Left Footer Text
    const formattedDate = new Date(issueDate).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    page.drawText('KREDENSIAL RESMI EDUFLOW', {
      x: 60,
      y: 74,
      size: 7.5,
      font: fontHelveticaBold,
      color: colorDarkGold,
    });
    page.drawText(`No. Seri Sertifikat : ${certificateNumber}`, {
      x: 60,
      y: 62,
      size: 7.5,
      font: fontHelveticaBold,
      color: colorNavy,
    });
    page.drawText(`Tanggal Diterbitkan : ${formattedDate}`, {
      x: 60,
      y: 50,
      size: 7.5,
      font: fontHelvetica,
      color: colorSlate,
    });

    // Right QR Code & Online Verification Link
    const frontendBaseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const verifyUrl = `${frontendBaseUrl}/wallet/${verificationToken}`;

    try {
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
        margin: 1,
        width: 120,
        color: { dark: '#0f2147', light: '#f5f8fc' },
      });
      const qrImageBytes = Buffer.from(qrDataUrl.split(',')[1], 'base64');
      const qrImage = await pdfDoc.embedPng(qrImageBytes);

      // Draw QR Code
      page.drawImage(qrImage, {
        x: 520,
        y: 48,
        width: 40,
        height: 40,
      });
    } catch (e) {
      console.warn('QR Code generation skipped:', e);
    }

    page.drawText('Scan QR / Kunjungi Tautan untuk Verifikasi:', {
      x: 570,
      y: 72,
      size: 7,
      font: fontHelveticaBold,
      color: colorSlate,
    });
    page.drawText(verifyUrl, {
      x: 570,
      y: 58,
      size: 7,
      font: fontHelveticaBold,
      color: colorRoyalBlue,
    });
    page.drawText('Terdaftar dan diotentikasi secara publik oleh EduFlow Verification Engine', {
      x: 570,
      y: 48,
      size: 6.5,
      font: fontHelvetica,
      color: colorSlate,
    });

    // Save and return in-memory buffer (No Disk I/O)
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }

  async getCertificate(id: string) {
    const cert = await this.prisma.certificate.findUnique({
      where: { id },
      include: {
        user: { select: { name: true } },
        course: { select: { title: true, level: true, category: { select: { name: true } } } },
      },
    });
    if (!cert) {
      throw new NotFoundException('Sertifikat tidak ditemukan');
    }
    return cert;
  }

  async getCertificatePdfBuffer(
    idOrToken: string,
    requester: { id: string; role: string; tenantId: string | null },
  ) {
    const cert = await this.prisma.certificate.findFirst({
      where: {
        OR: [
          { id: idOrToken },
          { verificationToken: idOrToken },
          { certificateNumber: idOrToken },
        ],
      },
      include: {
        user: { select: { name: true } },
        course: { select: { title: true, level: true, category: { select: { name: true } } } },
      },
    });
    if (!cert) {
      throw new NotFoundException('Sertifikat tidak ditemukan');
    }

    // Access control: pemilik sertifikat, atau peran admin dalam tenant yang sama
    // (super_admin melewati cek tenant karena tenantId-nya null)
    const isOwner = cert.userId === requester.id;
    const adminRoles = ['super_admin', 'tenant_admin', 'instructor'];
    const sameTenant =
      requester.role === 'super_admin' ||
      (requester.tenantId != null && cert.tenantId === requester.tenantId);
    if (!isOwner && !(adminRoles.includes(requester.role) && sameTenant)) {
      throw new ForbiddenException('Anda tidak memiliki akses ke sertifikat ini');
    }

    const buffer = await this.createPdfBuffer(
      cert.certificateNumber,
      cert.verificationToken,
      cert.user.name,
      cert.course.title,
      cert.course.category?.name || 'Software Engineering',
      cert.course.level || 'Intermediate',
      cert.issuedAt
    );

    return { buffer, certificateNumber: cert.certificateNumber };
  }

  async verifyCertificate(token: string) {
    const cert = await this.prisma.certificate.findUnique({
      where: { verificationToken: token },
      include: {
        user: { select: { name: true } },
        course: {
          select: {
            title: true,
            description: true,
            level: true,
            tenant: { select: { name: true } },
          },
        },
      },
    });
    if (!cert) {
      throw new NotFoundException('Sertifikat tidak valid atau tidak terdaftar');
    }
    return cert;
  }

  async findUserCertificates(userId: string) {
    const eligibleCourseIds = new Set<string>();

    try {
      // 1. Ambil seluruh data progres materi siswa & kelas
      const enrollments = await this.prisma.courseEnrollment.findMany({
        where: {
          userId,
          status: { not: 'dropped' },
        },
        include: {
          course: {
            include: {
              sections: {
                include: {
                  lessons: {
                    where: { deletedAt: null },
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      });

      const userProgresses = await this.prisma.lessonProgress.findMany({
        where: { userId, isCompleted: true },
        select: { lessonId: true },
      });
      const completedLessonIds = new Set(userProgresses.map((p) => p.lessonId));

      for (const enr of enrollments) {
        if (!enr.course) continue;
        const allCourseLessonIds = enr.course.sections.flatMap((s) => s.lessons.map((l) => l.id));
        const total = allCourseLessonIds.length;
        const completed = allCourseLessonIds.filter((id) => completedLessonIds.has(id)).length;
        
        // SYARAT MUTLAK: Seluruh modul materi (100%) harus benar-benar selesai
        const isComplete = total > 0 && completed >= total;

        if (isComplete) {
          eligibleCourseIds.add(enr.courseId);

          // Terbitkan sertifikat resmi jika belum ada
          const existing = await this.prisma.certificate.findFirst({
            where: { userId, courseId: enr.courseId },
          });

          if (!existing) {
            const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const randStr = Math.random().toString(36).substring(2, 6).toUpperCase();
            const certificateNumber = `CERT-EDF-${dateStr}-${randStr}`;
            const verificationToken = `token-${Math.random().toString(36).substring(2, 15)}-${Math.random().toString(36).substring(2, 15)}`;

            await this.prisma.certificate.create({
              data: {
                tenantId: enr.tenantId || enr.course.tenantId || 'default',
                userId,
                courseId: enr.courseId,
                certificateNumber,
                verificationToken,
                filePath: `certificates/${certificateNumber}`,
              },
            });
          }
        }
      }

      // Hapus SEMUA sertifikat prematur/lama untuk kursus yang BELUM selesai 100%
      await this.prisma.certificate.deleteMany({
        where: {
          userId,
          courseId: { notIn: Array.from(eligibleCourseIds) },
        },
      }).catch((err) => {
        console.error('Failed to delete invalid certificates:', err);
      });
    } catch (err) {
      console.error('Error validating user certificates:', err);
    }

    // 2. Kembalikan HANYA sertifikat dari kursus yang sudah selesai 100%
    if (eligibleCourseIds.size === 0) {
      return [];
    }

    return this.prisma.certificate.findMany({
      where: {
        userId,
        courseId: { in: Array.from(eligibleCourseIds) },
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            description: true,
            category: { select: { name: true } },
          },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }
}
