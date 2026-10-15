'use client';
import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import PlatformRatingPrompt from '@/components/PlatformRatingPrompt';
import InstructorQuizManager from '@/components/InstructorQuizManager';
import api from '@/lib/api';
import Link from 'next/link';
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
  FolderOpen
} from 'lucide-react';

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
  const [courses, setCourses] = useState<Course[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'published' | 'draft'>('all');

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

  const filteredCourses = courses.filter((c) => {
    const isPublished = (c.visibility || 'public') !== 'private';
    if (activeTab === 'published') return isPublished;
    if (activeTab === 'draft') return !isPublished;
    return true;
  });

  const handleOpenGradeModal = (sub: Submission) => {
    setGradingSub(sub);
    setGradeScore(90);
    setGradeFeedback('Implementasi logika sangat baik dan sudah sesuai kriteria silabus!');
  };

  const handleCloseGradeModal = () => {
    setGradingSub(null);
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

  // 4 Bento Stat Cards with Custom Crisp Vector SVG Icons
  const bentoStats = [
    {
      label: 'Kelas Diampu',
      value: `${courses.length}`,
      sub: 'Kelas kurikulum aktif',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center relative shadow-lg shadow-blue-500/25 ring-4 ring-blue-50">
          <IconBookGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
          </div>
        </div>
      ),
    },
    {
      label: 'Total Siswa Aktif',
      value: `${courses.reduce((acc, c) => acc + (c._count?.courseEnrollments || c._count?.enrollments || 0), 0)}`,
      sub: 'Siswa terdaftar belajar',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-sky-500 via-blue-500 to-cyan-400 text-white flex items-center justify-center relative shadow-lg shadow-sky-500/25 ring-4 ring-sky-50">
          <IconLearnersGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
          </div>
        </div>
      ),
    },
    {
      label: 'Total Modul Silabus',
      value: `${totalLessonsCount}`,
      sub: 'Materi video, teks & kuis',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-400 text-white flex items-center justify-center relative shadow-lg shadow-indigo-500/25 ring-4 ring-indigo-50">
          <IconLayersGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-amber-400 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <IconSparkleRadiant size={11} className="text-amber-950" />
          </div>
        </div>
      ),
    },
    {
      label: 'Tugas Butuh Review',
      value: `${submissions.length}`,
      sub: 'Menunggu penilaian mentor',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-400 text-white flex items-center justify-center relative shadow-lg shadow-amber-500/25 ring-4 ring-amber-50">
          <IconClipboardReview size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-amber-400 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <Clock size={11} strokeWidth={3} className="text-amber-950" />
          </div>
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Dashboard Instruktur
            </h2>
            <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
              Pantau progres kelas, kelola kurikulum silabus, dan evaluasi tugas siswa Anda
            </p>
          </div>

          <Link
            href="/instructor/courses"
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 inline-flex items-center gap-2 transition-all transform hover:scale-[1.02] cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Kelola Materi Kelas</span>
          </Link>
        </div>

        {/* 2. 4 BENTO STAT CARDS (Identical to Learner Dashboard Style) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {bentoStats.map((stat, i) => (
            <div
              key={i}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group"
            >
              <div className="flex-shrink-0 group-hover:scale-105 transition-transform">{stat.icon}</div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight tracking-tight">
                  {stat.value}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 3. SECTION: KELAS YANG DIAMPU (WITH TAB FILTERS) */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Kursus yang Anda Ampu
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                Daftar kurikulum kelas pelatihan yang berada di bawah bimbingan Anda
              </p>
            </div>

            {/* Filter Tabs (Responsive Segmented Pills) */}
            <div className="flex items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/70 overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveTab('all')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${activeTab === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                  }`}
              >
                Semua ({courses.length})
              </button>
              <button
                onClick={() => setActiveTab('published')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${activeTab === 'published' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                  }`}
              >
                Dipublish ({courses.filter((c) => (c.visibility || 'public') !== 'private').length})
              </button>
              <button
                onClick={() => setActiveTab('draft')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${activeTab === 'draft' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                  }`}
              >
                Draft ({courses.filter((c) => (c.visibility || 'public') === 'private').length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {filteredCourses.map((course) => {
              const lessonCount = course.sections?.reduce((acc, s) => acc + (s.lessons?.length || 0), 0) || 12;
              const sectionCount = course.sections?.length || 3;

              return (
                <div
                  key={course.id}
                  className="bg-white rounded-3xl p-6 sm:p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:border-blue-200 hover:shadow-md transition-all flex flex-col justify-between space-y-6 group"
                >
                  {/* Header: Category & Level */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-3.5 py-1 rounded-full bg-blue-50 text-blue-700 font-extrabold text-xs border border-blue-100 uppercase tracking-wide">
                        {course.category?.name || 'Umum'}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-600">
                        &bull; {formatCourseLevel(course.level)}
                      </span>
                    </div>

                    <h4 className="text-lg sm:text-xl font-black text-slate-900 leading-snug group-hover:text-blue-600 transition-colors pt-1">
                      {course.title}
                    </h4>
                    <p className="text-slate-700 text-xs sm:text-sm font-medium line-clamp-2 leading-relaxed">
                      {course.description
                        ? course.description.replace(/<[^>]*>?/gm, '')
                        : 'Kurikulum materi terstruktur untuk menguasai pembelajaran secara bertahap.'}
                    </p>
                  </div>

                  {/* Meta Info & Progress / Status */}
                  <div className="space-y-4 pt-2">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-700 font-semibold truncate max-w-[75%]">
                        Kurikulum: <strong className="text-blue-600 font-bold">{sectionCount} Bab &bull; {lessonCount} Modul</strong>
                      </span>
                      <span className="text-slate-950 font-black text-xs sm:text-sm">
                        {course._count?.courseEnrollments || course._count?.enrollments || 0} Siswa Terdaftar
                      </span>
                    </div>

                    {/* Progress Bar (Kelengkapan Silabus) */}
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `100%` }}
                      />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-3 pt-2">
                      <Link
                        href={`/kelas/${course.id}`}
                        className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5"
                        title="Pratinjau Materi Kelas"
                      >
                        <ExternalLink size={15} />
                        <span>Pratinjau</span>
                      </Link>
                      <Link
                        href="/instructor/courses"
                        className="flex-1 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20"
                      >
                        <span>Kelola Kelas</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredCourses.length === 0 && (
            <div className="bg-white rounded-3xl p-10 sm:p-14 border border-dashed border-blue-200 text-center">
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
                <FolderOpen size={28} className="text-blue-400" />
              </div>
              <h4 className="text-base sm:text-lg font-black text-slate-900">Belum ada kelas di tab ini</h4>
              <p className="text-sm text-slate-600 font-medium mt-1 mb-5">
                Buat kelas baru atau ubah visibilitas kelas yang sudah ada.
              </p>
              <Link
                href="/instructor/courses"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-sm font-bold shadow-md shadow-blue-500/20 transition-all"
              >
                <Plus size={16} strokeWidth={2.5} />
                <span>Buat Kelas Baru</span>
              </Link>
            </div>
          )}
        </div>

        {/* 4. SECTION: TUGAS MENUNGGU PENILAIAN */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Tugas Menunggu Penilaian
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                Beri nilai dan umpan balik untuk tugas yang dikumpulkan siswa
              </p>
            </div>
            <Link
              href="/instructor/submissions"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors self-start sm:self-auto"
            >
              <span>Lihat Semua</span>
              <ChevronRight size={16} />
            </Link>
          </div>

          {submissions.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 sm:p-10 border border-blue-100/70 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 size={26} className="text-emerald-500" />
              </div>
              <h4 className="font-black text-slate-900">Semua tugas sudah dinilai</h4>
              <p className="text-sm text-slate-600 font-medium mt-1">
                Tidak ada pengumpulan tugas yang menunggu penilaian saat ini.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {submissions.slice(0, 4).map((sub) => (
                <div
                  key={sub.id}
                  className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:border-blue-200 hover:shadow-md transition-all"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                      {sub.user.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 text-sm truncate">{sub.user.name}</div>
                      <div className="text-xs text-slate-500 font-medium truncate">{sub.assignment.title}</div>
                      <div className="text-[11px] text-slate-400 font-medium mt-0.5 flex items-center gap-1">
                        <Clock size={11} />
                        {formatTimeAgo(sub.submittedAt)}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold whitespace-nowrap">
                      Menunggu
                    </span>
                  </div>
                  <button
                    onClick={() => handleOpenGradeModal(sub)}
                    className="mt-4 w-full px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer"
                  >
                    <FileCheck2 size={15} />
                    <span>Beri Nilai</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. SECTION: MANAJEMEN KUIS */}
        <div className="space-y-5">
          <div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Manajemen Kuis
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
              Buat dan kelola bank soal kuis untuk kelas Anda
            </p>
          </div>
          <InstructorQuizManager />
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
                <textarea
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="Tulis apresiasi dan saran perbaikan..."
                />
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
    </DashboardLayout>
  );
}
