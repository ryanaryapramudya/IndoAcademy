'use client';
import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import PlatformRatingPrompt from '@/components/PlatformRatingPrompt';
import LexkitEditor from '@/components/LexkitEditor';
import api from '@/lib/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { formatCourseLevel } from '@/lib/formatLevel';
import {
  IconBookGradient,
  IconLearnersGradient,
  IconLayersGradient,
  IconClipboardReview,
  IconSparkleRadiant,
  IconGlobePublish,
  IconFolderDraft,
} from '@/components/PremiumIcons';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Award,
  ArrowRight,
  Sparkles,
  GraduationCap,
  Layers,
  Users,
  FileCheck2,
  Plus,
  ExternalLink,
  Search,
  X,
  Send,
  SlidersHorizontal,
  ChevronRight,
  FolderOpen,
  Play,
  Pencil,
  Trash2,
  ClipboardList
} from 'lucide-react';

// Komponen count-up animasi angka dari 0 (ikut pola dashboard learner)
function CountUp({ target, duration = 1200, delay = 0 }: { target: number; duration?: number; delay?: number }) {
  const [val, setVal] = React.useState(0);
  React.useEffect(() => {
    let raf: number;
    const t0 = performance.now() + delay;
    const tick = (t: number) => {
      const p = Math.min(Math.max((t - t0) / duration, 0), 1);
      setVal(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return <>{val}</>;
}

const GRADIENTS = [
  'linear-gradient(135deg,#2563eb,#7c3aed)',
  'linear-gradient(135deg,#0d9488,#0f766e)',
  'linear-gradient(135deg,#7c3aed,#db2777)',
  'linear-gradient(135deg,#ea580c,#f59e0b)',
];

function gradientFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

function resolveThumb(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  category?: {
    name: string;
  };
  level: string;
  estimatedDuration: number;
  visibility?: string;
  thumbnailPath?: string | null;
  previewYoutubeId?: string | null;
  _count?: {
    courseEnrollments?: number;
    enrollments?: number;
  };
  sections?: {
    id: string;
    title: string;
    lessons: {
      id: string;
      title: string;
      type: string;
    }[];
  }[];
}

interface Submission {
  id: string;
  assignmentId: string;
  userId: string;
  textAnswer: string | null;
  linkUrl: string | null;
  filePath: string | null;
  submittedAt: string;
  assignment: {
    title: string;
  };
  user: {
    name: string;
    email: string;
    avatarPath?: string | null;
  };
}

export default function InstructorDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(6);
  const [trailer, setTrailer] = useState<{ title: string; yt: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Quick Grading Modal State
  const [gradingSub, setGradingSub] = useState<Submission | null>(null);
  const [gradeScore, setGradeScore] = useState<number>(90);
  const [gradeFeedback, setGradeFeedback] = useState<string>('Implementasi logika sangat baik dan sudah sesuai kriteria silabus!');
  const [submittingGrade, setSubmittingGrade] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const fetchInstructorDashboard = async () => {
      try {
        setLoading(true);
        // 1. Fetch Courses
        const courseRes = await api.get('/courses').catch(() => ({ data: [] }));
        setCourses(courseRes.data || []);

        // 2. Fetch Pending Submissions
        const subRes = await api.get('/assignments/submissions/pending').catch(() => ({ data: [] }));
        if (subRes.data && subRes.data.length > 0) {
          setSubmissions(subRes.data);
        } else {
          setSubmissions([]);
        }
      } catch (err: any) {
        console.error('Gagal memuat dashboard mentor:', err);
        setError(err.response?.data?.message || 'Gagal memuat data mentor');
        setSubmissions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchInstructorDashboard();
  }, []);

  const totalLessonsCount = courses.reduce((acc, c) => {
    const secLessons = c.sections?.reduce((sAcc, s) => sAcc + (s.lessons?.length || 0), 0) || 0;
    return acc + secLessons;
  }, 0);

  const PAGE_SIZE = 6;
  const visibleCourses = courses.slice(0, visibleCount);
  const publishedCount = courses.filter((c) => (c.visibility || 'public') !== 'private').length;
  const draftCount = courses.filter((c) => (c.visibility || 'public') === 'private').length;

  const handleOpenGradeModal = (sub: Submission) => {
    setGradingSub(sub);
    setGradeScore(90);
    setGradeFeedback('Implementasi logika sangat baik dan sudah sesuai kriteria silabus!');
  };

  const handleCloseGradeModal = () => {
    setGradingSub(null);
  };

  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus kelas "${courseTitle}"?`)) return;
    try {
      setDeletingId(courseId);
      await api.delete(`/courses/${courseId}`);
      setCourses((prev) => prev.filter((c) => c.id !== courseId));
      setToastMessage(`Kelas "${courseTitle}" berhasil dihapus.`);
    } catch (err: any) {
      const msg = err.response?.data?.message;
      const text = Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan';
      setToastMessage(`Gagal menghapus kelas: ${text}`);
    } finally {
      setDeletingId(null);
      setTimeout(() => {
        setToastMessage(null);
      }, 4000);
    }
  };

  const handleSubmitGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;

    try {
      setSubmittingGrade(true);
      // Payload harus cocok dengan GradeSubmissionDto: grade + mentorFeedback + status
      await api.put(`/assignments/submissions/${gradingSub.id}/grade`, {
        grade: gradeScore,
        mentorFeedback: gradeFeedback,
        status: 'graded',
      });

      setSubmissions((prev) => prev.filter((s) => s.id !== gradingSub.id));
      setToastMessage(`Nilai ${gradeScore} berhasil dikirim ke ${gradingSub.user.name}!`);
      setGradingSub(null);
    } catch (err: any) {
      console.error('Gagal mengirim nilai:', err);
      const msg = err.response?.data?.message;
      const text = Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan';
      setToastMessage(`Gagal mengirim nilai: ${text}`);
    } finally {
      setSubmittingGrade(false);
      setTimeout(() => {
        setToastMessage(null);
      }, 4000);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMins = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffMins < 60) return `${diffMins} menit lalu`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} hari lalu`;
  };

  // 4 Stat Cards — ikut pola dashboard learner (count-up + entrance stagger)
  const bentoStats = [
    {
      label: 'Kelas Diampu',
      value: courses.length,
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 ring-4 ring-blue-50">
          <IconBookGradient size={26} className="text-white drop-shadow-sm" />
        </div>
      ),
    },
    {
      label: 'Total Siswa Aktif',
      value: courses.reduce((acc, c) => acc + (c._count?.courseEnrollments || c._count?.enrollments || 0), 0),
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-sky-500 via-blue-500 to-cyan-400 text-white flex items-center justify-center shadow-lg shadow-sky-500/25 ring-4 ring-sky-50">
          <IconLearnersGradient size={26} className="text-white drop-shadow-sm" />
        </div>
      ),
    },
    {
      label: 'Total Modul Silabus',
      value: totalLessonsCount,
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-400 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 ring-4 ring-indigo-50">
          <IconLayersGradient size={26} className="text-white drop-shadow-sm" />
        </div>
      ),
    },
    {
      label: 'Tugas Butuh Review',
      value: submissions.length,
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-400 text-white flex items-center justify-center shadow-lg shadow-amber-500/25 ring-4 ring-amber-50">
          <IconClipboardReview size={26} className="text-white drop-shadow-sm" />
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-blue-600/20 border-t-blue-600 animate-spin" />
          <span className="text-slate-700 text-sm font-bold">Memuat Dashboard Instruktur...</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-16">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 font-bold text-sm">
            <CheckCircle2 size={20} />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* 1. PAGE HEADER */}
        <div className="animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Dashboard Instruktur
          </h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            Kelola kelas, pantau siswa, dan lihat performa mengajar Anda.
          </p>
        </div>

        {/* 2. 4 BENTO STAT CARDS (Identical to Learner Dashboard Style) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {bentoStats.map((stat, i) => (
            <div
              key={i}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-lg hover:-translate-y-1 hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]"
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              <div className="flex-shrink-0 group-hover:scale-110 group-hover:-rotate-6 transition-transform">{stat.icon}</div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight tracking-tight">
                  <CountUp target={stat.value} delay={i * 120} />
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 3. SECTION: KELAS YANG DIKELOLA */}
        <div className="space-y-5">
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]"
            style={{ animationDelay: '.4s' }}
          >
            <div>
              <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight">
                Kelas yang Dikelola
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                {publishedCount} kelas aktif &bull; {draftCount} draft
              </p>
            </div>
            <Link
              href="/instructor/courses?action=create"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white rounded-full px-6 py-3 text-sm font-bold shadow-[0_4px_14px_rgba(37,99,235,0.35)] transition-all cursor-pointer sm:self-auto"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>Buat Kelas Baru</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleCourses.map((course, idx) => {
              const lessonCount = course.sections?.reduce((acc, s) => acc + (s.lessons?.length || 0), 0) || 0;
              const studentCount = course._count?.courseEnrollments || course._count?.enrollments || 0;
              const isPublished = (course.visibility || 'public') !== 'private';
              const thumb = resolveThumb(course.thumbnailPath);

              return (
                <div
                  key={course.id}
                  onClick={() => router.push(`/kelas/${course.slug || course.id}`)}
                  className="bg-white rounded-[20px] overflow-hidden border border-[#E8EEF7] shadow-[0_8px_24px_rgba(15,35,80,0.06)] hover:shadow-[0_18px_44px_rgba(15,35,80,0.12)] hover:-translate-y-1 transition-all flex flex-col group cursor-pointer animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]"
                  style={{ animationDelay: `${0.5 + (idx % PAGE_SIZE) * 0.08}s` }}
                >
                  {/* Thumbnail */}
                  <div
                    className="relative h-[190px] overflow-hidden flex-shrink-0"
                    style={thumb ? undefined : { background: gradientFor(course.id) }}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={course.title}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <BookOpen
                        className="absolute -right-4 -bottom-5 w-32 h-32 text-white/20 rotate-[-8deg]"
                        strokeWidth={1.5}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 pointer-events-none" />
                    <span
                      className={`absolute top-3 left-3 text-[10.5px] font-extrabold px-3 py-1.5 rounded-full z-[2] ${
                        isPublished ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fef3c7] text-[#92400e]'
                      }`}
                    >
                      {isPublished ? 'Publik' : 'Draft'}
                    </span>
                    <span className="absolute top-3 right-3 bg-white/95 text-[#0B2447] text-[10.5px] font-extrabold px-3 py-1.5 rounded-full z-[2]">
                      {course.category?.name || 'Umum'}
                    </span>
                    {course.previewYoutubeId && (
                      <>
                        <div className="absolute inset-0 bg-[#0B2447]/0 group-hover:bg-[#0B2447]/25 transition-colors pointer-events-none" />
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setTrailer({ title: course.title, yt: course.previewYoutubeId as string });
                        }}
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-white flex items-center justify-center opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all z-[2] cursor-pointer shadow-[0_12px_30px_rgba(0,0,0,0.3)] hover:bg-[#eff6ff]"
                        aria-label="Putar trailer kelas"
                      >
                        <Play size={24} className="text-blue-600 fill-blue-600 ml-1" />
                      </button>
                      </>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-5 flex flex-col flex-1">
                    <h4 className="text-[19px] font-extrabold text-[#0B2447] leading-snug tracking-tight line-clamp-2 mb-3">
                      {course.title}
                    </h4>
                    <div className="flex items-center gap-3.5 text-sm text-slate-500 font-semibold mb-4 flex-wrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={15} className="text-slate-400" />
                        {studentCount} siswa
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen size={15} className="text-slate-400" />
                        {lessonCount} modul
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 mt-auto">
                      <Link
                        href={`/instructor/kelas/${course.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-5 py-3 rounded-[14px] transition-all shadow-[0_4px_14px_rgba(37,99,235,0.25)]"
                      >
                        <Layers size={16} />
                        <span>Kelola Kelas</span>
                        <ArrowRight size={16} />
                      </Link>
                      <div className="flex items-center gap-2">
                        <Link
                          href="/instructor/submissions"
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[13px] px-4 py-3 rounded-[14px] transition-all"
                        >
                          <ClipboardList size={15} />
                          <span>Tugas</span>
                        </Link>
                        <Link
                          href={`/instructor/courses?action=edit&editCourseId=${course.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#eff6ff] hover:bg-[#dbeafe] text-blue-700 font-bold text-[13px] px-4 py-3 rounded-[14px] transition-all"
                        >
                          <Pencil size={15} />
                          <span>Edit</span>
                        </Link>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCourse(course.id, course.title);
                          }}
                          disabled={deletingId === course.id}
                          className="w-[46px] h-[46px] rounded-[14px] bg-[#fef2f2] hover:bg-[#fee2e2] flex items-center justify-center transition-all flex-shrink-0 cursor-pointer disabled:opacity-60"
                          aria-label="Hapus kelas"
                          title="Hapus kelas"
                        >
                          {deletingId === course.id ? (
                            <span className="w-4 h-4 rounded-full border-2 border-red-300 border-t-red-500 animate-spin" />
                          ) : (
                            <Trash2 size={17} className="text-red-500" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {courses.length === 0 && (
            <div className="bg-white rounded-3xl p-10 sm:p-14 border border-dashed border-blue-200 text-center">
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
                <FolderOpen size={28} className="text-blue-400" />
              </div>
              <h4 className="text-base sm:text-lg font-black text-slate-900">Belum ada kelas</h4>
              <p className="text-sm text-slate-600 font-medium mt-1 mb-5">
                Buat kelas baru untuk mulai mengajar.
              </p>
              <Link
                href="/instructor/courses?action=create"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-sm font-bold shadow-md shadow-blue-500/20 transition-all"
              >
                <Plus size={16} strokeWidth={2.5} />
                <span>Buat Kelas Baru</span>
              </Link>
            </div>
          )}

          {courses.length > PAGE_SIZE && (
            <div className="text-center pt-2">
              <button
                onClick={() => setVisibleCount((v) => v + PAGE_SIZE)}
                disabled={visibleCount >= courses.length}
                className="border border-slate-300 bg-white text-[#0B2447] rounded-full px-10 py-3.5 text-sm font-extrabold shadow-[0_6px_18px_rgba(15,35,80,0.07)] hover:border-blue-600 hover:text-blue-600 transition-all disabled:opacity-60 disabled:hover:border-slate-300 disabled:hover:text-[#0B2447] cursor-pointer disabled:cursor-default"
              >
                {visibleCount >= courses.length ? 'Semua kelas sudah ditampilkan' : 'Muat lebih banyak'}
              </button>
            </div>
          )}
        </div>

      </div>

      {/* QUICK GRADING MODAL */}
      {gradingSub && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={handleCloseGradeModal}
          />
          <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg p-6 sm:p-8">
            <button
              onClick={handleCloseGradeModal}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors cursor-pointer"
              aria-label="Tutup"
            >
              <X size={18} />
            </button>

            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight pr-10">
              Penilaian Tugas
            </h3>
            <p className="text-sm text-slate-600 font-medium mt-1">
              {gradingSub.assignment.title} &bull; {gradingSub.user.name}
            </p>

            <form onSubmit={handleSubmitGrade} className="mt-6 space-y-5">
              <div>
                <label className="text-sm font-bold text-slate-700 block mb-2">
                  Nilai <span className="text-blue-600 font-black text-lg ml-1">{gradeScore}</span>
                  <span className="text-slate-400 font-semibold"> / 100</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={gradeScore}
                  onChange={(e) => setGradeScore(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <div className="flex items-center gap-3 mt-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradeScore}
                    onChange={(e) => setGradeScore(Math.min(100, Math.max(0, Number(e.target.value))))}
                    className="w-24 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700 block mb-2">
                  Umpan Balik untuk Siswa
                </label>
                <div className="rounded-2xl border border-slate-200 overflow-hidden focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30 transition-all bg-white">
                  <LexkitEditor
                    value={gradeFeedback}
                    onChange={(html) => setGradeFeedback(html)}
                    placeholder="Tulis apresiasi dan saran perbaikan..."
                    className="min-h-[120px] bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCloseGradeModal}
                  className="flex-1 px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-all cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingGrade}
                  className="flex-1 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  {submittingGrade ? (
                    <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  ) : (
                    <Send size={15} />
                  )}
                  <span>{submittingGrade ? 'Mengirim...' : 'Kirim Nilai'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PlatformRatingPrompt />

      {/* Modal trailer */}
      {trailer && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#0B2447]/65 backdrop-blur-sm"
            onClick={() => setTrailer(null)}
          />
          <div className="relative w-full max-w-[860px] bg-white rounded-[20px] overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.4)]">
            <div className="flex items-center gap-3 pl-[22px] pr-4 py-[15px]">
              <b className="text-[15px] font-extrabold text-[#0B2447] flex-1 min-w-0 truncate">
                Trailer Kelas — {trailer.title}
              </b>
              <button
                onClick={() => setTrailer(null)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${trailer.yt}?autoplay=1&rel=0`}
                title={trailer.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes statIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}`}</style>
    </DashboardLayout>
  );
}
