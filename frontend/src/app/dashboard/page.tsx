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
            <Link href="/jelajah" className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 transition-all">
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
      value: `${stats.enrolledCount}`,
      sub: 'Kelas terdaftar aktif',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white flex items-center justify-center relative shadow-md shadow-blue-500/25">
          <BookOpen size={24} />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} />
          </div>
        </div>
      ),
    },
    {
      label: 'Materi Selesai',
      value: `${stats.totalCompletedLessons}`,
      sub: 'Modul video & materi',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-sky-500 to-cyan-400 text-white flex items-center justify-center relative shadow-md shadow-sky-500/25">
          <CheckCircle2 size={24} />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} />
          </div>
        </div>
      ),
    },
    {
      label: 'Waktu Belajar (Menit)',
      value: `${stats.totalCompletedLessons * 25}`,
      sub: 'Total akumulasi durasi belajar',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-indigo-600 via-blue-600 to-sky-400 text-white flex items-center justify-center relative shadow-md shadow-indigo-500/25">
          <Clock size={24} />
          <div className="w-4 h-4 rounded-full bg-amber-400 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <Sparkles size={11} className="text-amber-900" />
          </div>
        </div>
      ),
    },
    {
      label: 'Sertifikat Kelulusan',
      value: `${stats.certificatesCount}`,
      sub: 'Sertifikat resmi terbit',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-700 to-indigo-600 text-white flex items-center justify-center relative shadow-md shadow-blue-600/25">
          <Award size={24} />
          <div className="w-4 h-4 rounded-full bg-amber-400 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <Award size={11} className="text-amber-900" />
          </div>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-16">
        {/* 1. PAGE HEADER */}
        <div>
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
              className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group"
            >
              <div className="flex-shrink-0 group-hover:scale-105 transition-transform">{stat.icon}</div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight tracking-tight">{stat.value}</div>
                <div className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 3. SECTION: KURSUS SAYA (WITH TAB FILTERS) */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Kursus Sedang Dipelajari
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">Kurikulum kelas yang sedang Anda tempuh</p>
            </div>

            {/* Filter Tabs (Responsive Segmented Pills) */}
            <div className="flex items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/70 overflow-x-auto max-w-full">
              <button
                onClick={() => setActiveTab('all')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  activeTab === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Semua ({courses.length})
              </button>
              <button
                onClick={() => setActiveTab('in_progress')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  activeTab === 'in_progress' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Berjalan ({courses.filter((c) => c.progressPercent < 100).length})
              </button>
              <button
                onClick={() => setActiveTab('completed')}
                className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  activeTab === 'completed' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Selesai ({courses.filter((c) => c.progressPercent >= 100).length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 sm:gap-6">
            {filteredCourses.map((course) => (
              <DashboardCourseCard key={course.id} course={course} onClaimed={fetchDashboard} />
            ))}
          </div>
        </div>
      </div>
      <PlatformRatingPrompt />
    </DashboardLayout>
  );
}
