'use client';
import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import PlatformRatingPrompt from '@/components/PlatformRatingPrompt';
import api from '@/lib/api';
import Link from 'next/link';
import {
  Users,
  CheckCircle2,
  Clock,
  Award,
  ArrowRight,
  GraduationCap,
  Layers,
  Plus,
  ExternalLink,
  RefreshCw,
  MessageCircle,
  Calendar,
  UserCheck,
  Palette,
  Star,
  BookOpen,
  Globe,
  Download,
  UserPlus,
  TrendingUp,
  Activity,
  BarChart3,
  Sparkles,
  ChevronRight,
  AlertCircle,
  Zap,
} from 'lucide-react';
import {
  IconLearnersGradient,
  IconBookGradient,
  IconLayersGradient,
  IconClipboardReview,
  IconSparkleRadiant,
} from '@/components/PremiumIcons';

interface Batch {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  groupChatUrl?: string | null;
  courses: Array<{
    id: string;
    title: string;
  }>;
  _count: {
    courseEnrollments: number;
  };
}

interface Instructor {
  id: string;
  name: string;
  email: string;
  expertise?: string | null;
  status: string;
}

interface AdminStatsResponse {
  tenant: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    contactEmail?: string;
    contactPhone?: string;
    logoLightPath?: string;
    customColors?: {
      primary?: string;
      secondary?: string;
    } | null;
  } | null;
  stats: {
    totalStudents: number;
    pendingStudents: number;
    totalMentors: number;
    totalBatches: number;
    totalCourses: number;
    totalCertificates: number;
    averageRating: number | null;
    totalReviews: number;
  };
  recentPending: Array<{
    id: string;
    name: string;
    email: string;
    createdAt: string;
    batchName: string;
  }>;
}

interface OpsSummaryResponse {
  gradingBacklog: Array<{
    courseId: string;
    courseTitle: string;
    pendingCount: number;
  }>;
  batchProgress: Array<{
    batchId: string;
    batchName: string;
    learnerCount: number;
    avgProgress: number;
  }>;
}

export default function AdminDashboard() {
  const [statsData, setStatsData] = useState<AdminStatsResponse | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [opsSummary, setOpsSummary] = useState<OpsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeOpsTab, setActiveOpsTab] = useState<'grading' | 'progress'>('grading');

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsRes, batchesRes, instructorsRes, opsRes] = await Promise.all([
        api.get('/auth/admin/stats').catch(() => ({ data: null })),
        api.get('/batches').catch(() => ({ data: [] })),
        api.get('/auth/admin/mentors').catch(() => ({ data: [] })),
        api.get('/auth/admin/ops-summary').catch(() => ({ data: null })),
      ]);

      if (statsRes.data) setStatsData(statsRes.data);
      setBatches(batchesRes.data || []);
      setInstructors(instructorsRes.data || []);
      if (opsRes.data) setOpsSummary(opsRes.data);
    } catch (err: any) {
      console.error('Gagal mengambil data dashboard tenant:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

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

  const tenantName = statsData?.tenant?.name || 'Institusi';
  const tenantSlug = statsData?.tenant?.slug || 'code-academy';
  const primaryColor = statsData?.tenant?.customColors?.primary || '#2563eb';
  const secondaryColor = statsData?.tenant?.customColors?.secondary || '#0284c7';

  // Data operasional: antrean penilaian & progres batch
  const gradingBacklog = opsSummary?.gradingBacklog ?? [];
  const batchProgress = opsSummary?.batchProgress ?? [];
  const totalBacklog = gradingBacklog.reduce((sum, g) => sum + (g.pendingCount || 0), 0);

  // Premium Bento Stats
  const bentoStats = [
    {
      label: 'Siswa Aktif',
      value: statsData?.stats ? `${statsData.stats.totalStudents}` : '0',
      sub: `${statsData?.stats?.totalBatches ?? batches.length} Angkatan terdaftar`,
      href: '/admin/students',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center relative shadow-lg shadow-blue-500/25 ring-4 ring-blue-50">
          <IconLearnersGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
          </div>
        </div>
      ),
    },
    {
      label: 'Instruktur',
      value: statsData?.stats ? `${statsData.stats.totalMentors}` : `${instructors.length}`,
      sub: 'Pengajar kurikulum bootcamp',
      href: '/admin/instructors',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-400 text-white flex items-center justify-center relative shadow-lg shadow-indigo-500/25 ring-4 ring-indigo-50">
          <GraduationCap size={24} strokeWidth={2.5} />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
          </div>
        </div>
      ),
    },
    {
      label: 'Angkatan (Batch)',
      value: statsData?.stats ? `${statsData.stats.totalBatches}` : `${batches.length}`,
      sub: `${statsData?.stats?.totalCourses ?? 0} Program kelas aktif`,
      href: '/admin/batches',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-sky-500 via-blue-500 to-cyan-400 text-white flex items-center justify-center relative shadow-lg shadow-sky-500/25 ring-4 ring-sky-50">
          <IconLayersGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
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
          <span className="text-slate-700 text-sm font-bold">Memuat Dashboard Institusi...</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-16">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 font-bold text-sm">
            <CheckCircle2 size={20} />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* ── PAGE HEADER ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/70 mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-bold text-emerald-700">Institusi Mitra: {tenantName}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Dashboard Operasional
            </h2>
            <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
              Kelola admisi siswa, jadwal angkatan, instruktur pengajar, dan performa bootcamp
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              onClick={fetchDashboardData}
              title="Perbarui Data"
              className="p-2.5 rounded-xl bg-white border border-blue-100/70 text-blue-600 hover:bg-blue-50 transition-all cursor-pointer shadow-sm hover:shadow-md"
            >
              <RefreshCw size={16} strokeWidth={2.5} />
            </button>

            <Link
              href="/admin/settings"
              className="px-4 py-2.5 bg-white border border-blue-100/70 text-slate-700 rounded-xl text-sm font-bold hover:bg-blue-50 inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-sm hover:shadow-md"
            >
              <Palette size={15} />
              <span>Branding</span>
            </Link>

            <Link
              href="/admin/batches"
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-sm font-bold shadow-md shadow-blue-500/20 inline-flex items-center gap-2 transition-all transform hover:scale-[1.02] cursor-pointer"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>Rilis Batch Baru</span>
            </Link>
          </div>
        </div>

        {/* ── 4 BENTO STAT CARDS (Premium Style) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {bentoStats.map((stat, i) => (
            <Link
              key={i}
              href={stat.href}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group"
            >
              <div className="flex-shrink-0 group-hover:scale-105 transition-transform">{stat.icon}</div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight tracking-tight tabular-nums">
                    {stat.value}
                  </span>
                  {stat.badge && (
                    <span className="text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/70 px-2 py-0.5 rounded-full">
                      {stat.badge}
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">{stat.label}</div>
                <div className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">{stat.sub}</div>
              </div>
            </Link>
          ))}
        </div>

        {/* ── SECONDARY HIGHLIGHTS (Certificates, Rating, Courses) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group">
            <div className="flex-shrink-0 group-hover:scale-105 transition-transform">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-amber-400 via-yellow-400 to-orange-400 text-white flex items-center justify-center relative shadow-lg shadow-amber-400/25 ring-4 ring-amber-50">
                <Star size={24} strokeWidth={2.5} />
                <div className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
                  <IconSparkleRadiant size={11} className="text-amber-950" />
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Kepuasan Lulusan</div>
              <div className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 mt-0.5 tabular-nums">
                {statsData?.stats?.averageRating ? `${statsData.stats.averageRating} / 5.0` : '-'}
              </div>
              <span className="text-[11px] text-slate-500 font-medium">{statsData?.stats?.totalReviews ?? 0} Ulasan Terverifikasi</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group">
            <div className="flex-shrink-0 group-hover:scale-105 transition-transform">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-400 text-white flex items-center justify-center relative shadow-lg shadow-emerald-500/25 ring-4 ring-emerald-50">
                <Award size={24} strokeWidth={2.5} />
                <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
                  <CheckCircle2 size={11} strokeWidth={3} />
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Sertifikat Terbit</div>
              <div className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 mt-0.5 tabular-nums">
                {statsData?.stats?.totalCertificates ?? 0} Lulusan
              </div>
              <span className="text-[11px] text-slate-500 font-medium">Kredensial Digital Anti-Pemalsuan</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group">
            <div className="flex-shrink-0 group-hover:scale-105 transition-transform">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-500 text-white flex items-center justify-center relative shadow-lg shadow-blue-500/25 ring-4 ring-blue-50">
                <IconBookGradient size={26} className="text-white drop-shadow-sm" />
                <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
                  <CheckCircle2 size={11} strokeWidth={3} />
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400">Program Kurikulum</div>
              <div className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 mt-0.5 tabular-nums">
                {statsData?.stats?.totalCourses ?? 0} Kelas Aktif
              </div>
              <Link href="/admin/courses" className="text-[11px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5">
                Lihat Katalog Kursus <ChevronRight size={12} />
              </Link>
            </div>
          </div>
        </div>

        {/* ── OPERASIONAL: Antrean Penilaian & Progres Batch (Tabbed) ── */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Perlu Perhatian Operasional
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                Antrean penilaian yang menumpuk dan progres belajar tiap angkatan
              </p>
            </div>

            {/* Segmented Pill Tabs */}
            <div className="flex items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/70 overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveOpsTab('grading')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  activeOpsTab === 'grading' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Antrean Penilaian {totalBacklog > 0 && `(${totalBacklog})`}
              </button>
              <button
                onClick={() => setActiveOpsTab('progress')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  activeOpsTab === 'progress' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Progres Angkatan ({batchProgress.length})
              </button>
            </div>
          </div>

          {/* Tab Content */}
          {activeOpsTab === 'grading' && (
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-black text-slate-900 text-base sm:text-lg">
                  Antrean Penilaian Tugas
                </h4>
                {totalBacklog > 0 && (
                  <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold">
                    {totalBacklog} menunggu
                  </span>
                )}
              </div>

              {gradingBacklog.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 size={26} className="text-emerald-500" />
                  </div>
                  <p className="font-bold text-slate-900 text-sm">Tidak ada antrean penilaian</p>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Semua tugas siswa sudah dinilai oleh instruktur.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {gradingBacklog.map((g) => (
                    <div
                      key={g.courseId}
                      className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm truncate">{g.courseTitle}</div>
                        <div className="text-xs text-slate-500 font-medium mt-0.5">
                          {g.pendingCount} tugas menunggu dinilai
                        </div>
                      </div>
                      <Link
                        href="/instructor/submissions"
                        className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                      >
                        <span>Tinjau</span>
                        <ChevronRight size={14} />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeOpsTab === 'progress' && (
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-black text-slate-900 text-base sm:text-lg">
                  Progres Belajar per Angkatan
                </h4>
                <span className="text-xs font-bold text-slate-500">
                  {batchProgress.length} angkatan
                </span>
              </div>

              {batchProgress.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-3">
                    <BarChart3 size={26} className="text-blue-400" />
                  </div>
                  <p className="font-bold text-slate-900 text-sm">Belum ada data progres</p>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Data progres akan muncul setelah siswa mulai belajar.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {batchProgress.map((b) => (
                    <div key={b.batchId}>
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-bold text-slate-900 truncate">{b.batchName}</span>
                        <span className="text-xs font-bold text-slate-500 whitespace-nowrap ml-3">
                          {b.learnerCount} siswa &bull; {Math.round(b.avgProgress)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-blue-600 to-indigo-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, b.avgProgress))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── ANGKATAN BERJALAN ── */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Angkatan Berjalan
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                Kelola jadwal dan kepesertaan tiap angkatan
              </p>
            </div>
            <Link
              href="/admin/batches"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors self-start sm:self-auto"
            >
              <span>Kelola Semua</span>
              <ChevronRight size={16} />
            </Link>
          </div>

          {batches.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-dashed border-blue-200 text-center">
              <p className="font-bold text-slate-900 text-sm">Belum ada angkatan</p>
              <p className="text-xs text-slate-500 font-medium mt-1 mb-4">
                Buat angkatan pertama untuk mulai menerima siswa.
              </p>
              <Link
                href="/admin/batches"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-sm font-bold shadow-md shadow-blue-500/20 transition-all"
              >
                <Plus size={16} strokeWidth={2.5} />
                <span>Buat Angkatan</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {batches.slice(0, 4).map((batch) => (
                <div
                  key={batch.id}
                  className="bg-white rounded-3xl p-6 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:border-blue-200 hover:shadow-md transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-black text-slate-900 truncate">{batch.name}</h4>
                      <p className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-1.5">
                        <Calendar size={12} />
                        {new Date(batch.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {' — '}
                        {new Date(batch.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                    <span className="flex-shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-bold whitespace-nowrap">
                      {batch._count.courseEnrollments} siswa
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
                    <span className="text-xs text-slate-500 font-medium">
                      {batch.courses.length} kelas terhubung
                    </span>
                    <div className="flex items-center gap-2">
                      {batch.groupChatUrl && (
                        <a
                          href={batch.groupChatUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                          title="Grup Chat Angkatan"
                        >
                          <MessageCircle size={15} />
                        </a>
                      )}
                      <Link
                        href="/admin/batches"
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                      >
                        <span>Detail</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── INSTRUKTUR PENGAJAR ── */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Instruktur Pengajar
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                Tim pengajar kurikulum di institusi Anda
              </p>
            </div>
            <Link
              href="/admin/instructors"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors self-start sm:self-auto"
            >
              <span>Kelola Semua</span>
              <ChevronRight size={16} />
            </Link>
          </div>

          {instructors.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-dashed border-blue-200 text-center">
              <p className="font-bold text-slate-900 text-sm">Belum ada instruktur</p>
              <p className="text-xs text-slate-500 font-medium mt-1 mb-4">
                Tambahkan instruktur untuk mengampu kelas.
              </p>
              <Link
                href="/admin/instructors"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-sm font-bold shadow-md shadow-blue-500/20 transition-all"
              >
                <UserPlus size={16} />
                <span>Tambah Instruktur</span>
              </Link>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] divide-y divide-slate-100 overflow-hidden">
              {instructors.slice(0, 5).map((ins) => (
                <div key={ins.id} className="flex items-center gap-4 p-4 sm:p-5 hover:bg-blue-50/40 transition-colors">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-500 text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                    {ins.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900 text-sm truncate">{ins.name}</div>
                    <div className="text-xs text-slate-500 font-medium truncate">
                      {ins.expertise || ins.email}
                    </div>
                  </div>
                  <span className={`flex-shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    ins.status === 'active'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}>
                    {ins.status === 'active' ? 'Aktif' : ins.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── PENDAFTAR TERBARU ── */}
        {statsData && statsData.recentPending.length > 0 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  Pendaftar Terbaru
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                  Calon siswa yang baru mendaftar ke institusi
                </p>
              </div>
              <Link
                href="/admin/students"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 hover:text-blue-700 transition-colors self-start sm:self-auto"
              >
                <span>Lihat Semua Siswa</span>
                <ChevronRight size={16} />
              </Link>
            </div>

            <div className="bg-white rounded-3xl border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] divide-y divide-slate-100 overflow-hidden">
              {statsData.recentPending.slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center gap-4 p-4 sm:p-5 hover:bg-blue-50/40 transition-colors">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-sky-500 to-blue-500 text-white flex items-center justify-center font-black text-sm flex-shrink-0">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900 text-sm truncate">{p.name}</div>
                    <div className="text-xs text-slate-500 font-medium truncate">
                      {p.batchName} &bull; {formatTimeAgo(p.createdAt)}
                    </div>
                  </div>
                  <UserCheck size={16} className="text-slate-300 flex-shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <PlatformRatingPrompt />
    </DashboardLayout>
  );
}
