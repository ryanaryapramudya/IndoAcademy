'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { formatCourseLevel } from '@/lib/formatLevel';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';

interface Course {
  id: string;
  title: string;
  slug: string;
  thumbnailPath: string | null;
  description: string | null;
  level: string;
  estimatedDuration: number;
  category: {
    name: string;
  };
}

export default function BootcampLandingPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  const handleJoin = async (courseId: string) => {
    if (!isAuthenticated) {
      router.push(`/register?next=${encodeURIComponent(`/b/${slug}`)}`);
      return;
    }
    try {
      setJoiningId(courseId);
      await api.post(`/courses/${courseId}/self-enroll`);
      router.push('/dashboard');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengikuti kelas.');
    } finally {
      setJoiningId(null);
    }
  };

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001';
        const response = await axios.get(`${apiUrl}/courses/public/tenant/${slug}`);
        setCourses(response.data);
      } catch (err) {
        console.error('Gagal memuat katalog kursus:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    if (slug) {
      fetchCourses();
    }
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <svg className="animate-spin h-8 w-8 text-indigo-500" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }

  if (error || courses.length === 0) {
    return (
      <main className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-3xl font-extrabold text-white mb-2">Bootcamp Tidak Ditemukan</h1>
        <p className="text-slate-400 mb-6 max-w-md">
          Halaman bootcamp yang Anda cari tidak tersedia atau belum mempublikasikan kelas apa pun.
        </p>
        <Link href="/login" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-bold text-sm transition-all shadow-lg shadow-indigo-600/20">
          Masuk ke Aplikasi
        </Link>
      </main>
    );
  }

  const bootcampName = slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/60 h-16 flex items-center justify-between px-6 md:px-12">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-md shadow-indigo-600/30">
            {bootcampName.charAt(0)}
          </div>
          <span className="text-lg font-extrabold text-white tracking-tight">{bootcampName}</span>
        </div>
        <Link href="/register" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold shadow-lg shadow-indigo-600/10 hover:shadow-indigo-600/20 transition-all">
          Daftar Student
        </Link>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 px-6 md:px-12 bg-slate-900/30 border-b border-slate-900">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
        <div className="max-w-4xl mx-auto text-center space-y-6 relative z-10">
          <span className="px-4 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-xs font-bold uppercase tracking-wider">
            Selamat Datang di {bootcampName}
          </span>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight leading-none">
            Akselerasi Karir Anda Bersama <span className="text-indigo-500">{bootcampName}</span>
          </h1>
          <p className="text-slate-400 text-base md:text-lg max-w-2xl mx-auto font-medium">
            Belajar langsung dari mentor berpengalaman dengan kurikulum berorientasi industri yang terstruktur dan teruji.
          </p>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="py-20 px-6 md:px-12 max-w-6xl mx-auto space-y-8">
        <div className="text-center md:text-left">
          <h2 className="text-2xl md:text-3xl font-extrabold text-white">Katalog Kelas Unggulan</h2>
          <p className="text-slate-400 text-sm mt-1 font-medium">Pilih jalur karir impian Anda dan mulai belajar hari ini.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {courses.map((course) => (
            <div key={course.id} className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden hover:border-slate-700 transition-all flex flex-col shadow-xl group">
              {/* Thumbnail Mock */}
              <div className="h-48 bg-slate-800 flex items-center justify-center relative overflow-hidden flex-shrink-0">
                <div className="absolute inset-0 bg-gradient-to-tr from-indigo-600/25 to-violet-600/10 group-hover:scale-105 transition-transform duration-300" />
                <span className="text-slate-600 font-extrabold text-xs tracking-widest uppercase relative z-10">
                  {course.category.name}
                </span>
              </div>

              {/* Body */}
              <div className="p-6 flex flex-col flex-1 justify-between gap-6">
                <div className="space-y-3">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 uppercase tracking-wide">
                    {formatCourseLevel(course.level)}
                  </span>
                  <h3 className="text-lg font-bold text-white group-hover:text-indigo-400 transition-colors line-clamp-2">
                    {course.title}
                  </h3>
                  <p className="text-slate-400 text-xs line-clamp-3 font-medium">
                    {course.description
                      ? course.description.replace(/<[^>]*>?/gm, '')
                      : 'Pelajari kurikulum materi secara terstruktur untuk menguasai kompetensi secara bertahap.'}
                  </p>
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-slate-800/80">
                  <span className="text-slate-500 text-xs font-bold">
                    ⏱️ {Math.round(course.estimatedDuration / 60)} Jam Belajar
                  </span>
                  <Link
                    href={`/b/${slug}/kelas/${course.slug}`}
                    className="text-xs font-extrabold text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1.5"
                  >
                    Detail Silabus
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>
                <button
                  onClick={() => handleJoin(course.id)}
                  disabled={joiningId === course.id}
                  className="mt-4 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white font-bold text-xs shadow-lg transition-all cursor-pointer"
                >
                  {joiningId === course.id ? 'Memproses...' : 'Ikuti Kelas'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-10 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} {bootcampName} Platform. Powered by EduFlow LMS.
      </footer>
    </div>
  );
}
