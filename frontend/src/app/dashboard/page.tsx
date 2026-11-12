'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import DashboardCourseCard from '@/components/DashboardCourseCard';
import PlatformRatingPrompt from '@/components/PlatformRatingPrompt';
import { 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  Award, 
  ArrowRight, 
  Sparkles, 
  GraduationCap,
  Layers
} from 'lucide-react';

// Komponen count-up animasi angka dari 0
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

interface LearnerDashboardData {
  courses: Array<{
    id: string;
    title: string;
    description: string;
    category: string;
    level: string;
    progressPercent: number;
    completedLessons: number;
    totalLessons: number;
    nextLessonTitle: string;
    nextLessonId?: string;
    nextLessonType?: string;
    batchName: string;
    thumbnail: string | null;
    hasCertificate: boolean;
    certificateId: string | null;
    tenantName?: string | null;
    previewYoutubeId?: string | null;
    studentCount?: number;
  }>;
  stats: {
    enrolledCount: number;
    completedCount: number;
    certificatesCount: number;
    totalCompletedLessons: number;
  };
}

export default function LearnerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<LearnerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [trailer, setTrailer] = useState<{ title: string; yt: string } | null>(null);
  const [visibleCount, setVisibleCount] = useState(6);
  const PAGE_SIZE = 6;
  // Sliding indicator untuk tab filter
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [slider, setSlider] = React.useState({ left: 0, width: 0 });
  const moveSlider = React.useCallback(() => {
    const el = tabRefs.current[activeTab];
    if (el) setSlider({ left: el.offsetLeft, width: el.offsetWidth });
  }, [activeTab]);
  React.useEffect(() => {
    moveSlider();
    window.addEventListener('resize', moveSlider);
    return () => window.removeEventListener('resize', moveSlider);
  }, [moveSlider, data]);

  const fetchDashboard = async () => {
    try {
      const res = await api.get('/courses/student/dashboard');
      setData(res.data);
    } catch (err: any) {
      console.error('Gagal mengambil data dashboard learner:', err);
      setError(err.response?.data?.message || 'Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-blue-600/20 border-t-blue-600 animate-spin" />
          <span className="text-slate-700 text-sm font-bold">Memuat Dashboard Belajar...</span>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout>
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-6 rounded-3xl text-sm font-bold shadow-sm">
          {error || 'Gagal memuat data pembelajaran Anda.'}
        </div>
      </DashboardLayout>
    );
  }

  const { courses, stats } = data;

  if (courses.length === 0) {
    return (
      <DashboardLayout>
        <div className="space-y-8 pb-16">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Dashboard</h2>
            <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">Pantau kemajuan belajar dan aktivitas kursus Anda</p>
          </div>
          <div className="bg-white rounded-3xl p-10 sm:p-14 border border-blue-100/70 shadow-sm text-center space-y-5 max-w-2xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <GraduationCap size={30} />
            </div>
            <h3 className="text-xl font-black text-slate-900">Kamu belum mengikuti kelas apapun.</h3>
            <p className="text-slate-600 text-sm font-medium max-w-md mx-auto">Jelajahi katalog kelas umum yang terbuka untuk semua orang, atau hubungi admin institusimu untuk didaftarkan ke kelas sekolah.</p>
            <Link href="/kelas-terbuka" className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 transition-all">
              Jelajahi Kelas Publik <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const filteredCourses = courses.filter((c) => {
    if (activeTab === 'in_progress') return c.progressPercent < 100;
    if (activeTab === 'completed') return c.progressPercent >= 100;
    return true;
  });

  // 4 Bento Stat Cards with Professional Indonesian Copywriting & Lucide SVGs
  const bentoStats = [
    {
      label: 'Kursus Saya',
      value: stats.enrolledCount,
      sub: 'Kelas terdaftar aktif',
      icon: (
        <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white flex items-center justify-center shadow-md shadow-blue-500/25">
          <BookOpen size={24} />
        </div>
      ),
    },
    {
      label: 'Materi Selesai',
      value: stats.totalCompletedLessons,
      sub: 'Modul video & materi',
      icon: (
        <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-sky-500 to-cyan-400 text-white flex items-center justify-center shadow-md shadow-sky-500/25">
          <CheckCircle2 size={24} />
        </div>
      ),
    },
    {
      label: 'Waktu Belajar (Menit)',
      value: stats.totalCompletedLessons * 25,
      sub: 'Total akumulasi durasi belajar',
      icon: (
        <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-blue-600 to-sky-400 text-white flex items-center justify-center shadow-md shadow-indigo-500/25">
          <Clock size={24} />
        </div>
      ),
    },
    {
      label: 'Sertifikat Kelulusan',
      value: stats.certificatesCount,
      sub: 'Sertifikat resmi terbit',
      icon: (
        <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-600/25">
          <Award size={24} />
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-16">
        {/* 1. PAGE HEADER */}
        <div className="animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Dashboard</h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            Pantau kemajuan belajar dan aktivitas kursus Anda
          </p>
        </div>

        {/* 2. 4 BENTO STAT CARDS */}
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

        {/* 3. SECTION: KURSUS SAYA (WITH TAB FILTERS) */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]" style={{ animationDelay: '.4s' }}>
              <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight">
                Kursus Sedang Dipelajari
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">Kurikulum kelas yang sedang Anda tempuh</p>
            </div>

            {/* Filter Tabs — sliding indicator */}
            <div className="relative inline-flex bg-[#eef1f6] border border-slate-200/70 rounded-full p-1.5 max-w-full overflow-x-auto animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both] shrink-0" style={{ animationDelay: '.5s' }}>
              <div
                className="absolute top-1.5 bottom-1.5 bg-[#0f172a] rounded-full shadow-[0_6px_16px_rgba(15,23,42,0.3)] transition-all duration-300 pointer-events-none"
                style={{
                  left: slider.left,
                  width: slider.width,
                  transitionTimingFunction: 'cubic-bezier(.21,.9,.35,1)',
                }}
              />
              <button
                ref={(el) => { tabRefs.current['all'] = el; }}
                onClick={() => { setActiveTab('all'); setVisibleCount(6); }}
                className={`relative z-10 whitespace-nowrap px-6 py-[11px] rounded-full text-[14.5px] font-extrabold transition-colors duration-300 cursor-pointer ${
                  activeTab === 'all' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({courses.length})
              </button>
              <button
                ref={(el) => { tabRefs.current['in_progress'] = el; }}
                onClick={() => { setActiveTab('in_progress'); setVisibleCount(6); }}
                className={`relative z-10 whitespace-nowrap px-6 py-[11px] rounded-full text-[14.5px] font-extrabold transition-colors duration-300 cursor-pointer ${
                  activeTab === 'in_progress' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Berjalan ({courses.filter((c) => c.progressPercent < 100).length})
              </button>
              <button
                ref={(el) => { tabRefs.current['completed'] = el; }}
                onClick={() => { setActiveTab('completed'); setVisibleCount(6); }}
                className={`relative z-10 whitespace-nowrap px-6 py-[11px] rounded-full text-[14.5px] font-extrabold transition-colors duration-300 cursor-pointer ${
                  activeTab === 'completed' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Selesai ({courses.filter((c) => c.progressPercent >= 100).length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
            {filteredCourses.slice(0, visibleCount).map((course, i) => (
              <div
                key={course.id}
                className="animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]"
                style={{ animationDelay: `${0.6 + i * 0.08}s` }}
              >
                <DashboardCourseCard
                  course={course}
                  onClaimed={fetchDashboard}
                  onTrailer={(c) => {
                    if (c.previewYoutubeId)
                      setTrailer({ title: c.title, yt: c.previewYoutubeId });
                  }}
                />
              </div>
            ))}
          </div>

          {/* Muat lebih banyak — ikut gaya /kelas-terbuka */}
          {filteredCourses.length > PAGE_SIZE && (
            <div className="text-center pt-2">
              <button
                onClick={() => setVisibleCount((v) => v + PAGE_SIZE)}
                disabled={visibleCount >= filteredCourses.length}
                className="border border-slate-300 bg-white text-[#0B2447] rounded-full px-10 py-3.5 text-sm font-extrabold shadow-[0_6px_18px_rgba(15,35,80,0.07)] hover:border-blue-600 hover:text-blue-600 transition-all disabled:opacity-60 disabled:hover:border-slate-300 disabled:hover:text-[#0B2447] cursor-pointer disabled:cursor-default"
              >
                {visibleCount >= filteredCourses.length
                  ? 'Semua kursus sudah ditampilkan'
                  : 'Muat lebih banyak'}
              </button>
            </div>
          )}
        </div>
      </div>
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
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer transition-colors"
                aria-label="Tutup"
              >
                ✕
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
