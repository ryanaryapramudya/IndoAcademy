import { Injectable, ForbiddenException, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Injectable()
export class CourseService {
  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
  ) {}

  async create(tenantId: string, dto: CreateCourseDto, user?: { id: string; role: string }) {
    // Kategori opsional; bila diisi, wajib kategori global yang valid.
    if (dto.categoryId) {
      const category = await this.prisma.courseCategory.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new BadRequestException('Kategori tidak ditemukan');
      }
    }
    return this.prisma.course.create({
      data: {
        ...dto,
        tenantId,
        // Pembuat berrole instructor otomatis jadi pengampu course ini
        instructorId: user?.role === 'instructor' ? user.id : undefined,
        estimatedDuration: dto.estimatedDuration ? Number(dto.estimatedDuration) : 0,
      },
    });
  }

  async findAll(tenantId: string, role: string, userId?: string) {
    const includeQuery = {
      category: true,
      _count: {
        select: { courseEnrollments: true },
      },
      sections: {
        orderBy: { order: 'asc' as const },
        include: {
          lessons: {
            where: { deletedAt: null },
            select: { id: true, title: true, type: true, duration: true, videoYoutubeId: true },
          },
        },
      },
    };

    // Jika super admin, dapat melihat semua kursus
    if (role === 'super_admin') {
      const courses: any[] = await this.prisma.course.findMany({
        where: { deletedAt: null },
        include: includeQuery,
        orderBy: { createdAt: 'desc' },
      });
      return this.withPreviewYoutubeId(courses);
    }

    // Jika learner, hanya tampilkan yang bisa di-discovery (semua public,
    // lintas tenant — konsisten dengan katalog publik) plus course yang
    // sudah di-enroll aktif (termasuk tenant/private)
    if (role === 'learner') {
      const enrollments = userId
        ? await this.prisma.courseEnrollment.findMany({
            where: { userId, status: { not: 'dropped' } },
            select: { courseId: true },
          })
        : [];
      const enrolledIds = enrollments.map((e) => e.courseId);
      const courses: any[] = await this.prisma.course.findMany({
        where: {
          deletedAt: null,
          OR: [
            { visibility: 'public' },
            { id: { in: enrolledIds } },
          ],
        },
        include: includeQuery,
        orderBy: { createdAt: 'desc' },
      });
      return this.withPreviewYoutubeId(courses);
    }

    // Jika instructor: hanya tampilkan kursus miliknya sendiri (1 course = 1 instructor)
    if (role === 'instructor') {
      const courses: any[] = await this.prisma.course.findMany({
        where: {
          tenantId,
          instructorId: userId,
          deletedAt: null,
        },
        include: includeQuery,
        orderBy: { createdAt: 'desc' },
      });
      return this.withPreviewYoutubeId(courses);
    }

    // Jika tenant admin, tampilkan semua yang se-tenant
    const courses: any[] = await this.prisma.course.findMany({
      where: {
        tenantId,
        deletedAt: null,
      },
      include: includeQuery,
      orderBy: { createdAt: 'desc' },
    });
    return this.withPreviewYoutubeId(courses);
  }

  private withPreviewYoutubeId(courses: any[]) {
    return courses.map((c: any) => ({
      ...c,
      previewYoutubeId:
        (c.sections || [])
          .flatMap((s: any) => (s.lessons || []).map((l: any) => l.videoYoutubeId))
          .find(Boolean) || null,
    }));
  }

  async findOne(id: string, tenantId: string, role: string, userId?: string) {
    const course: any = await this.prisma.course.findFirst({
      where: { OR: [{ id }, { slug: id }], deletedAt: null },
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: 'asc' },
              include: userId
                ? {
                  lessonProgresses: {
                    where: { userId },
                    select: { isCompleted: true, lastWatchedPosition: true, updatedAt: true },
                  },
                }
                : undefined,
            },
          },
        },
        instructor: { select: { id: true, name: true, avatarPath: true, bio: true, expertise: true, socialLinks: true } },
        category: { select: { id: true, name: true, slug: true } },
        _count: {
          select: {
            courseEnrollments: { where: { status: { not: 'dropped' } } },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    // Status enrollment peminta — menentukan tampilan detail vs player di frontend
    const enrollment = userId
      ? await this.prisma.courseEnrollment.findFirst({
          where: { userId, courseId: course.id, status: { not: 'dropped' } },
          select: { id: true },
        })
      : null;
    course.isEnrolled = !!enrollment;
    course.enrollmentCount = course._count?.courseEnrollments ?? 0;

    // Hak akses tenant isolation (kecuali super_admin)
    if (role !== 'super_admin') {
      if (role === 'learner') {
        // Learner: akses penuh bila ter-enroll aktif; tanpa enrollment semua
        // course PUBLIC boleh diintip (discovery) — konsisten dengan katalog
        // publik lintas tenant. Konten lesson tetap butuh enrollment.
        const discoverable = course.visibility === 'public';
        if (!enrollment && !discoverable) {
          throw new ForbiddenException('Anda tidak memiliki akses untuk kursus ini');
        }
      } else if (course.tenantId !== tenantId) {
        throw new ForbiddenException('Anda tidak memiliki akses untuk kursus ini');
      }
    }

    // Attach isCompleted directly to each lesson for seamless client sync
    if (userId && course.sections) {
      const allLessons = course.sections.flatMap((s: any) => s.lessons || []);
      const totalLessons = allLessons.length;
      let completedLessons = 0;

      course.sections = course.sections.map((section: any) => ({
        ...section,
        lessons: section.lessons.map((lesson: any) => {
          const isDone = Boolean(lesson.lessonProgresses?.[0]?.isCompleted);
          if (isDone) completedLessons++;
          return {
            ...lesson,
            isCompleted: isDone,
            lastWatchedPosition: lesson.lessonProgresses?.[0]?.lastWatchedPosition || 0,
          };
        }),
      }));

      const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
      course.progressPercent = progressPercent;
      course.completedLessons = completedLessons;
      course.totalLessons = totalLessons;

      // Certificate token bila sudah 100% dan course ada sertifikat
      if (progressPercent === 100 && course.hasCertificate) {
        const cert = await this.prisma.certificate.findFirst({
          where: { userId, courseId: course.id },
          select: { verificationToken: true },
        });
        course.certificateToken = cert?.verificationToken || null;
      } else {
        course.certificateToken = null;
      }
    }

    // Data tambahan untuk halaman detail: statistik instruktur & kelas lain
    if (course.instructorId) {
      const [instructorCourseCount, instructorStudentCount] = await Promise.all([
        this.prisma.course.count({
          where: { instructorId: course.instructorId, deletedAt: null },
        }),
        this.prisma.courseEnrollment.count({
          where: {
            course: { instructorId: course.instructorId, deletedAt: null },
            status: { not: 'dropped' },
          },
        }),
      ]);
      course.instructorStats = {
        courseCount: instructorCourseCount,
        studentCount: instructorStudentCount,
      };
    } else {
      course.instructorStats = null;
    }

    // Recommended: selalu jalan, tidak tergantung instructor
    const recCourses = await this.prisma.course.findMany({
      where: {
        categoryId: course.categoryId,
        deletedAt: null,
        visibility: 'public',
        id: { not: course.id },
      },
      take: 12,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailPath: true,
        estimatedDuration: true,
        tenant: { select: { name: true } },
        category: { select: { name: true } },
        sections: {
          select: {
            lessons: {
              where: { isPreview: true, deletedAt: null, videoYoutubeId: { not: null } },
              select: { videoYoutubeId: true },
              orderBy: { order: 'asc' },
              take: 1,
            },
          },
          orderBy: { order: 'asc' },
          take: 1,
        },
        _count: {
          select: { courseEnrollments: { where: { status: { not: 'dropped' } } } },
        },
        reviews: {
          where: { isApproved: true },
          select: { rating: true },
        },
      },
    });
    let finalRec = recCourses;
    // Isi sampai 4: prioritas se-kategori, sisanya dari kategori lain
    if (finalRec.length < 4) {
      const excludeIds = [course.id, ...finalRec.map((x: any) => x.id)];
      const filler = await this.prisma.course.findMany({
        where: {
          deletedAt: null,
          visibility: 'public',
          id: { notIn: excludeIds },
        },
        take: 12 - finalRec.length,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          thumbnailPath: true,
        estimatedDuration: true,
        tenant: { select: { name: true } },
        category: { select: { name: true } },
        sections: {
          select: {
            lessons: {
              where: { isPreview: true, deletedAt: null, videoYoutubeId: { not: null } },
              select: { videoYoutubeId: true },
              orderBy: { order: 'asc' },
              take: 1,
            },
          },
          orderBy: { order: 'asc' },
          take: 1,
        },
          _count: {
            select: { courseEnrollments: { where: { status: { not: 'dropped' } } } },
          },
          reviews: {
            where: { isApproved: true },
            select: { rating: true },
          },
        },
      });
      finalRec = [...finalRec, ...filler];

    }
    course.otherCourses = finalRec
      .map((c: any) => {
        const ratings = (c.reviews || []).map((r: any) => r.rating);
        const avgRating = ratings.length
          ? Math.round((ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length) * 10) / 10
          : 0;
        return {
          id: c.id,
          title: c.title,
          slug: c.slug,
          thumbnailPath: c.thumbnailPath,
          estimatedDuration: c.estimatedDuration,
          tenantName: c.tenant?.name || null,
          categoryName: c.category?.name || null,
          previewYoutubeId: (c.sections || []).flatMap((s: any) => (s.lessons || []).map((l: any) => l.videoYoutubeId)).find(Boolean) || null,
          enrollmentCount: c._count.courseEnrollments,
          reviewCount: ratings.length,
          avgRating,
        };
      })
      .sort((a: any, b: any) => b.avgRating - a.avgRating || b.enrollmentCount - a.enrollmentCount)
      .slice(0, 4);

    return course;
  }

  async update(id: string, tenantId: string, role: string, dto: UpdateCourseDto, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role !== 'super_admin') {
      if (course.tenantId !== tenantId) {
        throw new ForbiddenException('Bukan pemilik tenant');
      }
      // Instructor hanya boleh mengubah course yang dia ampu sendiri
      if (role === 'instructor' && course.instructorId !== userId) {
        throw new ForbiddenException('Anda bukan pengampu kursus ini');
      }
    }

    // Kategori opsional; null = kosongkan. Bila diisi string, wajib valid.
    if (dto.categoryId) {
      const category = await this.prisma.courseCategory.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new BadRequestException('Kategori tidak ditemukan');
      }
    }

    return this.prisma.course.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string, tenantId: string, role: string, userId?: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (role !== 'super_admin') {
      if (course.tenantId !== tenantId) {
        throw new ForbiddenException('Bukan pemilik tenant');
      }
      // Instructor hanya boleh menghapus course yang dia ampu sendiri
      if (role === 'instructor' && course.instructorId !== userId) {
        throw new ForbiddenException('Anda bukan pengampu kursus ini');
      }
    }

    // Soft delete
    return this.prisma.course.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // Public Landing Page & Katalog kursus per Tenant
  async getPublicCoursesByTenant(tenantSlug: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: tenantSlug },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant tidak ditemukan');
    }

    return this.prisma.course.findMany({
      where: {
        tenantId: tenant.id,
        visibility: 'public',
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailPath: true,
        description: true,
        level: true,
        estimatedDuration: true,
        category: {
          select: { name: true },
        },
      },
    });
  }

  async getPublicCourseDetail(tenantSlug: string, courseSlug: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: tenantSlug },
    });

    if (!tenant) {
      throw new NotFoundException('Institusi tidak ditemukan');
    }

    const course = await this.prisma.course.findFirst({
      where: {
        tenantId: tenant.id,
        slug: courseSlug,
        visibility: 'public',
        deletedAt: null,
      },
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: 'asc' },
              select: {
                id: true,
                title: true,
                slug: true,
                type: true,
                duration: true,
                isPreview: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    return course;
  }

  /**
   * Detail kursus publik by slug saja (tanpa tenant slug) — untuk URL SEO /kelas/:slug.
   * Tanpa auth, hanya kursus public yang belum dihapus.
   */
  async getPublicCourseBySlug(courseSlug: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        slug: courseSlug,
        visibility: 'public',
        deletedAt: null,
      },
      include: {
        tenant: { select: { name: true, slug: true } },
        category: { select: { id: true, name: true } },
        instructor: { select: { id: true, name: true, avatarPath: true, bio: true, expertise: true, socialLinks: true } },
        sections: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: 'asc' },
              select: {
                id: true,
                title: true,
                slug: true,
                type: true,
                duration: true,
                isPreview: true,
                videoYoutubeId: true,
              },
            },
          },
        },
        _count: { select: { courseEnrollments: true } },
      },
    });

    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    // previewYoutubeId dari lesson pertama yang punya video (untuk tombol trailer)
    const previewYoutubeId =
      course.sections
        .flatMap((s) => s.lessons.map((l) => l.videoYoutubeId))
        .find(Boolean) ?? null;

    // Recommended for You (Level 2): se-kategori dulu, sisanya dari kategori lain
    const courseId = (course as any).id;
    const courseCatId = (course as any).category?.id || (course as any).categoryId || null;

    const recCourses = await this.prisma.course.findMany({
      where: {
        ...(courseCatId ? { categoryId: courseCatId } : {}),
        deletedAt: null,
        visibility: 'public',
        id: { not: courseId },
      },
      take: 12,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailPath: true,
        estimatedDuration: true,
        tenant: { select: { name: true } },
        category: { select: { name: true } },
        sections: {
          select: {
            lessons: {
              where: { isPreview: true, deletedAt: null, videoYoutubeId: { not: null } },
              select: { videoYoutubeId: true },
              orderBy: { order: 'asc' },
              take: 1,
            },
          },
          orderBy: { order: 'asc' },
          take: 1,
        },
        _count: {
          select: { courseEnrollments: { where: { status: { not: 'dropped' } } } },
        },
        reviews: {
          where: { isApproved: true },
          select: { rating: true },
        },
      },
    });
    let finalRec: any[] = recCourses;
    if (finalRec.length < 4) {
      const excludeIds = [courseId, ...finalRec.map((x: any) => x.id)].filter(Boolean);
      const filler = await this.prisma.course.findMany({
        where: {
          deletedAt: null,
          visibility: 'public',
          id: { notIn: excludeIds },
        },
        take: 12 - finalRec.length,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          slug: true,
          thumbnailPath: true,
        estimatedDuration: true,
        tenant: { select: { name: true } },
        category: { select: { name: true } },
        sections: {
          select: {
            lessons: {
              where: { isPreview: true, deletedAt: null, videoYoutubeId: { not: null } },
              select: { videoYoutubeId: true },
              orderBy: { order: 'asc' },
              take: 1,
            },
          },
          orderBy: { order: 'asc' },
          take: 1,
        },
          _count: {
            select: { courseEnrollments: { where: { status: { not: 'dropped' } } } },
          },
          reviews: {
            where: { isApproved: true },
            select: { rating: true },
          },
        },
      });
      finalRec = [...finalRec, ...filler];
    }
    const otherCourses = finalRec
      .map((x: any) => {
        const ratings = (x.reviews || []).map((r: any) => r.rating);
        const avgRating = ratings.length
          ? Math.round((ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length) * 10) / 10
          : 0;
        return {
          id: x.id,
          title: x.title,
          slug: x.slug,
          thumbnailPath: x.thumbnailPath,
          estimatedDuration: x.estimatedDuration,
          tenantName: x.tenant?.name || null,
          categoryName: x.category?.name || null,
          previewYoutubeId: (x.sections || []).flatMap((s: any) => (s.lessons || []).map((l: any) => l.videoYoutubeId)).find(Boolean) || null,
          enrollmentCount: x._count.courseEnrollments,
          reviewCount: ratings.length,
          avgRating,
        };
      })
      .sort((a: any, b: any) => b.avgRating - a.avgRating || b.enrollmentCount - a.enrollmentCount)
      .slice(0, 4);

    const { sections, ...rest } = course as any;
    return { ...rest, sections, previewYoutubeId, otherCourses };
  }

  async getCategories() {
    // Kategori MASTER GLOBAL: satu daftar untuk seluruh platform (dikelola
    // super_admin). Semua role login melihat daftar yang sama.
    return this.prisma.courseCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { courses: true } } },
    });
  }

  /* ---------- Manajemen kategori (MASTER GLOBAL, dikelola super_admin) ---------- */

  private slugifyCategory(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private async findCategoryOrThrow(id: string) {
    const category = await this.prisma.courseCategory.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Kategori tidak ditemukan');
    }
    return category;
  }

  async createCategory(dto: { name: string }) {
    const name = dto.name.trim();
    const slug = this.slugifyCategory(name);
    if (!slug) {
      throw new BadRequestException('Nama kategori tidak valid');
    }
    const exists = await this.prisma.courseCategory.findUnique({
      where: { slug },
    });
    if (exists) {
      throw new ConflictException('Kategori dengan nama tersebut sudah ada');
    }
    return this.prisma.courseCategory.create({
      data: { name, slug },
    });
  }

  async renameCategory(id: string, name: string) {
    await this.findCategoryOrThrow(id);
    const newName = name.trim();
    const slug = this.slugifyCategory(newName);
    if (!slug) {
      throw new BadRequestException('Nama kategori tidak valid');
    }
    const clash = await this.prisma.courseCategory.findUnique({
      where: { slug },
    });
    if (clash && clash.id !== id) {
      throw new ConflictException('Kategori dengan nama tersebut sudah ada');
    }
    return this.prisma.courseCategory.update({
      where: { id },
      data: { name: newName, slug },
    });
  }

  async deleteCategory(id: string) {
    const category = await this.prisma.courseCategory.findUnique({
      where: { id },
      include: { _count: { select: { courses: true } } },
    });
    if (!category) {
      throw new NotFoundException('Kategori tidak ditemukan');
    }
    const inUse = category._count.courses;
    if (inUse > 0) {
      throw new BadRequestException(
        `Kategori masih dipakai ${inUse} kelas. Pindahkan kelas-kelas tersebut ke kategori lain terlebih dahulu.`,
      );
    }
    await this.prisma.courseCategory.delete({ where: { id } });
    return category;
  }

  /**
   * Enroll manual oleh tenant_admin/super_admin (bukan self-enroll learner).
   * Idempotent: user yang sudah ter-enroll dilewati (upsert).
   */
  async enrollAsAdmin(
    adminTenantId: string,
    adminRole: string,
    courseId: string,
    userId: string,
    batchId?: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }
    if (adminRole !== 'super_admin' && course.tenantId !== adminTenantId) {
      throw new ForbiddenException('Akses ditolak ke kursus ini');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user || user.deletedAt) {
      throw new NotFoundException('User tidak ditemukan');
    }
    if (adminRole !== 'super_admin' && user.tenantId !== adminTenantId) {
      throw new ForbiddenException('User bukan anggota institusi ini');
    }
    if (user.role !== 'learner') {
      throw new BadRequestException('Hanya learner yang bisa di-enroll ke kursus');
    }

    let enrollmentBatchId: string | null = null;
    if (batchId) {
      const batch = await this.prisma.batch.findFirst({
        where: { id: batchId, deletedAt: null },
        include: { batchCourses: { select: { courseId: true } } },
      });
      if (!batch || batch.tenantId !== course.tenantId) {
        throw new BadRequestException('Batch tidak valid untuk kursus ini');
      }
      if (!batch.batchCourses.some((bc) => bc.courseId === courseId)) {
        throw new BadRequestException('Kursus ini tidak termasuk dalam batch tersebut');
      }
      enrollmentBatchId = batch.id;
    }

    const existingEnrollment = await this.prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true },
    });

    const enrollment = await this.prisma.courseEnrollment.upsert({
      where: {
        userId_courseId: { userId, courseId },
      },
      // Re-enroll learner yang dropped: aktifkan kembali; batchId hanya
      // diperbarui bila admin mengirim batch (jangan timpa batch lama dengan null)
      update: {
        status: 'active',
        ...(enrollmentBatchId !== null ? { batchId: enrollmentBatchId } : {}),
      },
      create: {
        tenantId: course.tenantId,
        userId,
        courseId,
        batchId: enrollmentBatchId,
        progressPercent: 0,
        status: 'active',
      },
    });

    // Notifikasi: enrollment baru oleh admin (bukan re-enroll)
    if (!existingEnrollment) {
      try {
        await this.notificationService.notify({
          userId,
          type: 'enrollment_new',
          title: `Kamu terdaftar di "${course.title}"`,
          body: `Admin mendaftarkanmu ke kelas ${course.title}. Mulai belajar sekarang dan pantau progresmu di dashboard.`,
          actionUrl: `/kelas/${courseId}`,
          courseId,
          tenantId: course.tenantId,
          sourceId: enrollment.id,
        });
      } catch (notifyErr) {
        console.error('Gagal membuat notifikasi enrollment:', notifyErr);
      }
    }

    return enrollment;
  }

  /**
   * Self-enroll untuk kelas UMUM (visibility public) oleh learner — tanpa approval.
   * Enrollment jalur mandiri: batchId null. Jika learner sudah ter-enroll via batch,
   * enrollment batch dipertahankan (tidak di-downgrade ke jalur mandiri).
   */
  async selfEnroll(userId: string, courseId: string) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      select: { id: true, tenantId: true, visibility: true, title: true },
    });
    if (!course) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }
    if (course.visibility !== 'public') {
      throw new ForbiddenException('Kursus ini tidak terbuka untuk umum');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!user || user.status !== 'active') {
      throw new ForbiddenException('Akun tidak aktif');
    }

    const existing = await this.prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) {
      // Sudah ter-enroll (termasuk via batch) — jangan timpa/downgrade.
      // Bila pernah di-drop, aktifkan kembali tanpa me-reset progress.
      if (existing.status === 'dropped') {
        return this.prisma.courseEnrollment.update({
          where: { userId_courseId: { userId, courseId } },
          data: { status: 'active' },
        });
      }
      return existing;
    }

    const enrollment = await this.prisma.courseEnrollment.create({
      data: {
        tenantId: course.tenantId,
        userId,
        courseId,
        batchId: null,
        status: 'active',
        progressPercent: 0,
      },
    });

    // Notifikasi: enrollment baru jalur mandiri
    try {
      await this.notificationService.notify({
        userId,
        type: 'enrollment_new',
        title: `Kamu terdaftar di "${course.title}"`,
        body: `Selamat datang di kelas ${course.title}. Mulai belajar sekarang dan pantau progresmu di dashboard.`,
        actionUrl: `/kelas/${courseId}`,
        courseId,
        tenantId: course.tenantId,
        sourceId: enrollment.id,
      });
    } catch (notifyErr) {
      console.error('Gagal membuat notifikasi enrollment:', notifyErr);
    }

    return enrollment;
  }

  /**
   * Katalog publik lintas tenant: semua course visibility=public yang belum dihapus.
   * Tanpa guard — untuk halaman publik. Mendukung pagination + filter kategori.
   */
  async getPublicCatalog(q?: string, opts?: { page?: number; limit?: number; category?: string }) {
    const keyword = q?.trim() || undefined;
    const category = opts?.category?.trim() || undefined;
    const limit = Math.min(Math.max(opts?.limit || 12, 1), 50);
    const page = Math.max(opts?.page || 1, 1);
    const skip = (page - 1) * limit;
    const where: Prisma.CourseWhereInput = {
      visibility: 'public',
      deletedAt: null,
      ...(keyword ? { title: { contains: keyword, mode: 'insensitive' as const } } : {}),
      ...(category ? { category: { name: category } } : {}),
    };
    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        select: {
          id: true,
          title: true,
          slug: true,
          thumbnailPath: true,
          description: true,
          level: true,
          estimatedDuration: true,
          createdAt: true,
          tenant: { select: { name: true, slug: true } },
          category: { select: { name: true } },
          instructor: { select: { name: true } },
          _count: { select: { courseEnrollments: true } },
          sections: {
            select: {
              lessons: {
                where: { isPreview: true, deletedAt: null, videoYoutubeId: { not: null } },
                select: { videoYoutubeId: true },
                orderBy: { order: 'asc' },
                take: 1,
              },
            },
            orderBy: { order: 'asc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
      }),
      this.prisma.course.count({ where }),
    ]);
    // Flatten: ambil videoYoutubeId dari preview lesson pertama (untuk tombol trailer)
    const items = courses.map((c) => {
      const { sections, ...rest } = c;
      const previewYoutubeId =
        sections.flatMap((s) => s.lessons.map((l) => l.videoYoutubeId)).find(Boolean) ?? null;
      return { ...rest, previewYoutubeId };
    });
    return { items, total, page, limit, hasMore: skip + limit < total };
  }

  /**
   * Status progress + sertifikat user untuk batch course IDs.
   * Dipakai halaman katalog/landing agar tombol konsisten dengan dashboard.
   */
  async getMyCoursesStatus(userId: string, courseIds: string[]) {
    if (!courseIds.length) return {};
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: { userId, courseId: { in: courseIds }, status: { not: 'dropped' } },
      select: { courseId: true },
    });
    const enrolledIds = new Set(enrollments.map((e) => e.courseId));

    // Hitung progress per course
    const courses = await this.prisma.course.findMany({
      where: { id: { in: courseIds } },
      select: {
        id: true,
        hasCertificate: true,
        sections: {
          select: {
            lessons: {
              where: { deletedAt: null },
              select: {
                id: true,
                lessonProgresses: {
                  where: { userId, isCompleted: true },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    });

    const certificates = await this.prisma.certificate.findMany({
      where: { userId, courseId: { in: courseIds } },
      select: { courseId: true, verificationToken: true },
    });
    const certMap = new Map(certificates.map((c) => [c.courseId, c.verificationToken]));

    const result: Record<string, { enrolled: boolean; progressPercent: number; certificateToken: string | null }> = {};
    for (const course of courses) {
      const allLessons = course.sections.flatMap((s) => s.lessons);
      const total = allLessons.length;
      const done = allLessons.filter((l) => l.lessonProgresses.length > 0).length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      result[course.id] = {
        enrolled: enrolledIds.has(course.id),
        progressPercent: pct,
        certificateToken: pct === 100 && course.hasCertificate ? (certMap.get(course.id) || null) : null,
      };
    }
    // Course yang tidak ketemu tetap enrolled=false
    for (const cid of courseIds) {
      if (!result[cid]) {
        result[cid] = { enrolled: enrolledIds.has(cid), progressPercent: 0, certificateToken: null };
      }
    }
    return result;
  }

  /**
   * Daftar kategori yang memiliki kelas publik — untuk filter dropdown halaman jelajah.
   * Tanpa guard — untuk halaman publik.
   */
  async getPublicCategories() {
    const cats = await this.prisma.courseCategory.findMany({
      where: { courses: { some: { visibility: 'public', deletedAt: null } } },
      select: {
        name: true,
        _count: { select: { courses: { where: { visibility: 'public', deletedAt: null } } } },
      },
      orderBy: { name: 'asc' },
    });
    return cats.map((c) => ({ name: c.name, count: c._count.courses }));
  }

  /**
   * Kelas dari institusi yang diikuti user — untuk tab "Dari Lembaga" di search navbar.
   * Definisi "diikuti": User.tenantId = X ATAU enrollment aktif di course milik tenant X.
   * Hanya course visibility public/tenant yang belum dihapus.
   */
  async searchMyInstitutions(userId: string, q?: string) {
    const keyword = q?.trim() || undefined;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { tenantId: true },
    });
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: { userId, status: { not: 'dropped' }, course: { deletedAt: null } },
      select: { course: { select: { tenantId: true } } },
    });
    const tenantIds = Array.from(
      new Set(
        [user?.tenantId, ...enrollments.map((e) => e.course.tenantId)].filter(
          (t): t is string => !!t,
        ),
      ),
    );
    if (!tenantIds.length) return [];
    return this.prisma.course.findMany({
      where: {
        tenantId: { in: tenantIds },
        visibility: { in: ['public', 'tenant'] },
        deletedAt: null,
        ...(keyword ? { title: { contains: keyword, mode: 'insensitive' as const } } : {}),
      },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailPath: true,
        estimatedDuration: true,
        createdAt: true,
        tenant: { select: { name: true, slug: true } },
        _count: { select: { courseEnrollments: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async getLearnerDashboard(userId: string, tenantId: string) {
    // 1. Get user enrollments with courses, sections, lessons, category, and batches
    const enrollments: any = await this.prisma.courseEnrollment.findMany({
      where: {
        userId,
        status: { not: 'dropped' },
        // Jangan tampilkan course yang sudah di-soft-delete
        course: { deletedAt: null },
      },
      include: {
        batch: true,
        course: {
          include: {
            category: true,
            tenant: { select: { name: true } },
            _count: {
              select: { courseEnrollments: true },
            },
            sections: {
              orderBy: { order: 'asc' },
              include: {
                lessons: {
                  where: { deletedAt: null },
                  orderBy: { order: 'asc' },
                },
              },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    // 2. Fetch all lesson progresses for this learner
    const allProgresses = await this.prisma.lessonProgress.findMany({
      where: { userId },
      include: {
        lesson: {
          select: { id: true, title: true, type: true, sectionId: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const completedLessonIds = new Set(
      allProgresses.filter((p) => p.isCompleted).map((p) => p.lessonId),
    );

    // Sertifikat milik user per course (untuk tombol Lihat/Klaim Sertifikat di kartu)
    const userCertificates = await this.prisma.certificate.findMany({
      where: { userId },
      select: { id: true, courseId: true, verificationToken: true },
    });
    const certIdByCourse = new Map(userCertificates.map((c) => [c.courseId, c.id]));
    const certTokenByCourse = new Map(userCertificates.map((c) => [c.courseId, c.verificationToken]));

    // 3. Format enrolled courses list with dynamic calculated stats
    const coursesData = enrollments.map((enr) => {
      const allLessons = enr.course.sections.flatMap((s) => s.lessons);
      const totalLessonsCount = allLessons.length;
      const completedCount = allLessons.filter((l) => completedLessonIds.has(l.id)).length;
      const calculatedProgress = totalLessonsCount > 0 ? Math.round((completedCount / totalLessonsCount) * 100) : 0;

      // Find latest accessed lesson or first uncompleted lesson
      const courseLessonIds = new Set(allLessons.map((l) => l.id));
      const latestProgress = allProgresses.find((p) => courseLessonIds.has(p.lessonId));
      let nextLesson: any = null;

      if (latestProgress) {
        nextLesson = allLessons.find((l) => l.id === latestProgress.lessonId) || null;
      }
      if (!nextLesson) {
        nextLesson = allLessons.find((l) => !completedLessonIds.has(l.id)) || allLessons[0] || null;
      }

      // Sync enrollment record in DB if out of sync
      if (enr.progressPercent !== calculatedProgress) {
        this.prisma.courseEnrollment.update({
          where: { id: enr.id },
          data: {
            progressPercent: calculatedProgress,
            status: calculatedProgress === 100 ? 'completed' : 'active',
            completedAt: calculatedProgress === 100 ? new Date() : null,
          },
        }).catch(() => { });
      }

      return {
        id: enr.course.id,
        title: enr.course.title,
        slug: enr.course.slug,
        description: enr.course.description,
        level: enr.course.level,
        thumbnail: enr.course.thumbnailPath || null,
        hasCertificate: enr.course.hasCertificate ?? true,
        certificateId: certIdByCourse.get(enr.course.id) ?? null,
        certificateToken: certTokenByCourse.get(enr.course.id) ?? null,
        category: enr.course.category?.name || 'General',
        batchName: enr.batch?.name || 'Mandiri',
        tenantName: enr.course.tenant?.name || null,
        previewYoutubeId:
          enr.course.sections
            .flatMap((s: any) => s.lessons.map((l: any) => l.videoYoutubeId))
            .find(Boolean) ?? null,
        studentCount: enr.course._count?.courseEnrollments ?? 0,
        totalLessons: totalLessonsCount,
        completedLessons: completedCount,
        progressPercent: calculatedProgress,
        status: calculatedProgress === 100 ? 'completed' : 'active',
        nextLessonTitle: nextLesson?.title || 'Mulai Modul 1',
        nextLessonId: nextLesson?.id || null,
        nextLessonType: nextLesson?.type || 'video',
      };
    });

    // 4. Overall stats
    const totalCertificates = await this.prisma.certificate.count({
      where: { userId },
    });

    const quizAttempts = await this.prisma.quizAttempt.findMany({
      where: { userId },
      select: { score: true },
    });

    const averageQuizScore =
      quizAttempts.length > 0
        ? Math.round(
          (quizAttempts.reduce((acc, curr) => acc + Number(curr.score || 0), 0) / quizAttempts.length) * 10,
        ) / 10
        : 88.5;

    const completedCoursesCount = coursesData.filter((c) => c.progressPercent === 100).length;

    return {
      courses: coursesData,
      stats: {
        enrolledCount: coursesData.length,
        completedCount: completedCoursesCount,
        totalCompletedLessons: completedLessonIds.size,
        certificatesCount: completedCoursesCount,
        averageQuizScore: averageQuizScore,
      },
    };
  }
  // ---------- TAB SISWA KELOLA KELAS ----------

  private async loadCourseForManage(
    courseId: string,
    user: { id: string; role: string; tenantId?: string },
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Kursus tidak ditemukan');
    }

    if (user.role !== 'super_admin') {
      if (course.tenantId !== user.tenantId) {
        throw new ForbiddenException('Bukan pemilik tenant');
      }
      // Model ketat: 1 course = 1 mentor; instructor hanya course yang dia ampu
      if (user.role === 'instructor' && course.instructorId !== user.id) {
        throw new ForbiddenException('Anda bukan pengampu kursus ini');
      }
    }

    return course;
  }

  private deriveStudentStatus(
    progressPercent: number,
    lastActivityAt: Date | null,
  ): 'done' | 'active' | 'late' | 'idle' {
    if (progressPercent >= 100) return 'done';
    if (progressPercent <= 0) return 'idle';
    if (lastActivityAt) {
      const diffDays =
        (Date.now() - new Date(lastActivityAt).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays > 14) return 'late';
    }
    return 'active';
  }

  async getCourseStudents(
    courseId: string,
    user: { id: string; role: string; tenantId?: string },
    opts: { q?: string; status?: string; sort?: string; page?: number; limit?: number } = {},
  ) {
    await this.loadCourseForManage(courseId, user);

    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: { courseId, status: { not: 'dropped' } },
      include: {
        user: { select: { id: true, name: true, email: true, avatarPath: true } },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    // Aktivitas terakhir per siswa di course ini (LessonProgress.updatedAt terbaru)
    const lastActs = await this.prisma.lessonProgress.groupBy({
      by: ['userId'],
      where: { lesson: { section: { courseId } } },
      _max: { updatedAt: true },
    });
    const lastActMap = new Map<string, Date>();
    for (const row of lastActs as any[]) {
      if (row._max?.updatedAt) lastActMap.set(row.userId, row._max.updatedAt);
    }

    const all = enrollments.map((e: any) => {
      const lastActivityAt: Date | null = lastActMap.get(e.userId) ?? e.updatedAt ?? null;
      return {
        userId: e.userId,
        name: e.user?.name ?? '-',
        email: e.user?.email ?? '',
        avatarPath: e.user?.avatarPath ?? null,
        progressPercent: e.progressPercent,
        enrolledAt: e.enrolledAt,
        completedAt: e.completedAt,
        lastActivityAt,
        status: this.deriveStudentStatus(e.progressPercent, lastActivityAt),
      };
    });

    const summary = {
      total: all.length,
      done: all.filter((s) => s.status === 'done').length,
      active: all.filter((s) => s.status === 'active' || s.status === 'late').length,
      late: all.filter((s) => s.status === 'late').length,
      idle: all.filter((s) => s.status === 'idle').length,
    };

    let items = all;
    if (opts.q) {
      const q = opts.q.toLowerCase();
      items = items.filter(
        (s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q),
      );
    }
    if (opts.status && opts.status !== 'all') {
      items = items.filter((s) => s.status === opts.status);
    }

    switch (opts.sort) {
      case 'old':
        items = [...items].sort(
          (a, b) => new Date(a.enrolledAt).getTime() - new Date(b.enrolledAt).getTime(),
        );
        break;
      case 'name':
        items = [...items].sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'prog':
        items = [...items].sort((a, b) => b.progressPercent - a.progressPercent);
        break;
      default:
        items = [...items].sort(
          (a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime(),
        );
    }

    const total = items.length;
    const page = opts.page && opts.page > 0 ? opts.page : 1;
    const limit = opts.limit && opts.limit > 0 ? Math.min(opts.limit, 1000) : 500;
    const start = (page - 1) * limit;
    const paged = items.slice(start, start + limit);

    return {
      summary,
      total,
      page,
      limit,
      hasMore: start + limit < total,
      items: paged,
    };
  }

  async getStudentProgress(
    courseId: string,
    targetUserId: string,
    user: { id: string; role: string; tenantId?: string },
  ) {
    await this.loadCourseForManage(courseId, user);

    const course: any = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: 'asc' },
              select: { id: true, title: true },
            },
          },
        },
      },
    });

    const lessonIds: string[] = [];
    const lessonTitleMap = new Map<string, string>();
    for (const sec of course.sections ?? []) {
      for (const l of sec.lessons ?? []) {
        lessonIds.push(l.id);
        lessonTitleMap.set(l.id, l.title);
      }
    }

    const progresses: any[] = lessonIds.length
      ? await this.prisma.lessonProgress.findMany({
          where: { userId: targetUserId, lessonId: { in: lessonIds } },
        })
      : [];
    const progressMap = new Map<string, any>(progresses.map((p: any) => [p.lessonId, p]));

    let completedLessons = 0;
    const sections = (course.sections ?? []).map((sec: any) => {
      const total = (sec.lessons ?? []).length;
      const done = (sec.lessons ?? []).filter(
        (l: any) => progressMap.get(l.id)?.isCompleted,
      ).length;
      completedLessons += done;
      return {
        id: sec.id,
        title: sec.title,
        totalLessons: total,
        completedLessons: done,
        progressPercent: total > 0 ? Math.round((done / total) * 100) : 0,
      };
    });

    const totalLessons = lessonIds.length;
    const enrollment: any = await this.prisma.courseEnrollment.findUnique({
      where: { userId_courseId: { userId: targetUserId, courseId } },
    });
    const progressPercent =
      enrollment?.progressPercent ??
      (totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0);

    // --- Kuis: attempt selesai terakhir per kuis di course ini ---
    const attempts: any[] = await this.prisma.quizAttempt.findMany({
      where: {
        userId: targetUserId,
        status: 'completed',
        quiz: { courseId, deletedAt: null },
      },
      include: {
        quiz: { select: { id: true, title: true } },
        details: { select: { isCorrect: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });
    const latestByQuiz = new Map<string, any>();
    for (const a of attempts) {
      if (!latestByQuiz.has(a.quizId)) latestByQuiz.set(a.quizId, a);
    }
    const quizzes = [...latestByQuiz.values()].map((a: any) => ({
      quizId: a.quizId,
      title: a.quiz?.title ?? 'Kuis',
      score: Number(a.score),
      correctCount: (a.details ?? []).filter((d: any) => d.isCorrect).length,
      totalQuestions: (a.details ?? []).length,
      submittedAt: a.submittedAt,
      isLate: a.isLate ?? false,
    }));
    const avgQuizScore = quizzes.length
      ? Math.round((quizzes.reduce((s, q) => s + q.score, 0) / quizzes.length) * 10) / 10
      : null;

    // --- Tugas: submission siswa di course ini ---
    const submissions: any[] = await this.prisma.assignmentSubmission.findMany({
      where: {
        userId: targetUserId,
        assignment: { courseId, deletedAt: null },
      },
      include: {
        assignment: { select: { id: true, title: true, maxGrade: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });
    const assignments = submissions.map((s: any) => ({
      assignmentId: s.assignmentId,
      title: s.assignment?.title ?? 'Tugas',
      status: s.grade !== null && s.grade !== undefined ? 'graded' : 'pending',
      score: s.grade,
      maxGrade: s.assignment?.maxGrade ?? 100,
      submittedAt: s.submittedAt,
    }));

    // --- Aktivitas terakhir (gabungan, 5 terbaru) ---
    const acts: { text: string; at: Date }[] = [];
    for (const p of progresses) {
      if (p.isCompleted) {
        acts.push({
          text: `Menyelesaikan materi ${lessonTitleMap.get(p.lessonId) ?? ''}`,
          at: p.completedAt ?? p.updatedAt,
        });
      }
    }
    for (const a of attempts) {
      const score10 = parseFloat((Number(a.score) / 10).toFixed(1));
      acts.push({
        text: `Menyelesaikan kuis "${a.quiz?.title ?? 'Kuis'}" (nilai ${score10}/10)`,
        at: a.submittedAt ?? a.updatedAt,
      });
    }
    for (const s of submissions) {
      acts.push({
        text: `Mengumpulkan tugas "${s.assignment?.title ?? 'Tugas'}"`,
        at: s.submittedAt,
      });
    }
    acts.sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime());
    const activities = acts.slice(0, 5);

    return {
      userId: targetUserId,
      progressPercent,
      completedLessons,
      totalLessons,
      avgQuizScore,
      sections,
      quizzes,
      assignments,
      activities,
    };
  }
}
