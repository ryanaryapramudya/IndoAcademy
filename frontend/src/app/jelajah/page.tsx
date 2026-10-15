'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import CatalogCourseCard from '@/components/CatalogCourseCard';

interface CatalogCourse {
  id: string;
  title: string;
  slug: string;
  thumbnailPath: string | null;
  description: string | null;
  level: string;
  estimatedDuration: number;
  tenant: { name: string; slug: string } | null;
  category: { name: string } | null;
  instructor: { name: string } | null;
}

export default function JelajahPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  // ID course yang sudah diikuti user (untuk tombol "Lanjut Belajar")
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        // Endpoint publik tanpa auth (boleh diakses pengunjung belum login)
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
        const res = await axios.get(`${apiUrl}/courses/public/catalog`);
        setCourses(res.data || []);
      } catch (err) {
        console.error('Gagal memuat katalog publik:', err);
        setError('Gagal memuat katalog kelas. Silakan coba lagi nanti.');
      } finally {
        setLoading(false);
      }
    };
    fetchCatalog();
  }, []);

  // Muat daftar enrollment user yang login — agar tombol jadi "Lanjut Belajar"
  // bila course sudah diikuti. Katalog publik tidak membawa info enrollment.
  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    const fetchEnrollments = async () => {
      try {
        const res = await api.get('/courses/student/dashboard');
        const ids = new Set<string>((res.data?.courses || []).map((c: any) => c.id));
        setEnrolledIds(ids);
      } catch (err) {
        console.error('Gagal memuat status enrollment:', err);
      }
    };
    fetchEnrollments();
  }, [isAuthenticated, authLoading]);

  const handleJoin = async (courseId: string) => {
    setJoinError(null);
    if (!isAuthenticated) {
      router.push(`/register?next=${encodeURIComponent('/jelajah')}`);
      return;
    }
    try {
      setJoiningId(courseId);
      await api.post(`/courses/${courseId}/self-enroll`);
      router.push('/dashboard');
    } catch (err: any) {
      const status = err.response?.status;
      if (status === 403) {
        setJoinError('Hanya akun learner yang bisa mengikuti kelas umum.');
      } else {
        setJoinError(err.response?.data?.message || 'Gagal mengikuti kelas. Silakan coba lagi.');
      }
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/60 h-16 flex items-center justify-between px-6 md:px-12">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shadow-md shadow-indigo-600/30">
            E
          </div>
          <span className="text-lg font-extrabold text-white tracking-tight">EduFlow</span>
        </Link>
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <Link href="/dashboard" className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-extrabold transition-all">
              Dashboard Saya
            </Link>
          ) : (
            <>
              <Link href="/login" className="px-5 py-2.5 text-slate-300 hover:text-white rounded-xl text-xs font-extrabold transition-all">
                Masuk
              </Link>
              <Link href="/register?next=%2Fjelajah" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold shadow-lg shadow-indigo-600/10 transition-all">
                Daftar Gratis
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-16 px-6 md:px-12 bg-slate-900/30 border-b border-slate-900">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
        <div className="max-w-4xl mx-auto text-center space-y-5 relative z-10">
          <span className="px-4 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-xs font-bold uppercase tracking-wider">
            Katalog Kelas Umum
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight leading-none">
            Jelajahi Kelas <span className="text-indigo-500">Terbuka</span>
          </h1>
          <p className="text-slate-400 text-base md:text-lg max-w-2xl mx-auto font-medium">
            Kelas-kelas terbuka dari berbagai institusi — daftar gratis, ikuti langsung, tanpa perlu persetujuan.
          </p>
        </div>
      </section>

      {/* Catalog */}
      <section className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
        {loading || authLoading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <svg className="animate-spin h-8 w-8 text-indigo-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-slate-400 text-sm font-bold">Memuat katalog kelas...</span>
          </div>
        ) : error ? (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-6 rounded-2xl text-sm font-bold text-center max-w-lg mx-auto">
            {error}
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-24 space-y-4">
            <p className="text-slate-400 font-bold">Belum ada kelas umum yang dipublikasikan.</p>
            <p className="text-slate-500 text-sm">Silakan kembali lagi nanti.</p>
          </div>
        ) : (
          <>
            {joinError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-4 rounded-2xl text-sm font-bold mb-8 max-w-2xl mx-auto text-center">
                {joinError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {courses.map((course) => (
                <CatalogCourseCard
                  key={course.id}
                  course={course}
                  enrolled={enrolledIds.has(course.id)}
                  joining={joiningId === course.id}
                  onJoin={handleJoin}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="border-t border-slate-900 py-10 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} EduFlow LMS. Kelas terbuka untuk semua.
      </footer>
    </div>
  );
}
