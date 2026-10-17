'use client';

import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import MyCourseCard, { MyCourse } from '@/components/MyCourseCard';

const PER_PAGE = 9;

export default function LearnerCourses() {
  const [courses, setCourses] = useState<MyCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'run' | 'done'>('all');
  const [page, setPage] = useState(1);

  const fetchCourses = async () => {
    try {
      // "Kelas Saya" = kelas yang sudah diikuti (enrolled), bukan katalog
      const response = await api.get('/courses/student/dashboard');
      setCourses(response.data.courses || []);
    } catch (err: any) {
      console.error('Gagal mengambil daftar kelas:', err);
      setError(err.response?.data?.message || 'Gagal mengambil daftar kelas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((c) => {
      const matchQ = !q || c.title.toLowerCase().includes(q);
      const done = c.progressPercent >= 100;
      const matchS =
        statusFilter === 'all' || (statusFilter === 'done' ? done : !done);
      return matchQ && matchS;
    });
  }, [courses, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageCourses = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const applyFilter = (f: 'all' | 'run' | 'done') => {
    setStatusFilter(f);
    setPage(1);
  };
  const doReset = () => {
    setQuery('');
    setStatusFilter('all');
    setPage(1);
  };

  const pills: { key: 'all' | 'run' | 'done'; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'run', label: 'Berjalan' },
    { key: 'done', label: 'Selesai' },
  ];
  return (
    <DashboardLayout>
      <div className="space-y-6 pb-16">
        {/* Header */}
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Kelas Saya</h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            Lanjutkan kelas yang kamu ikuti dan selesaikan semua modulnya
          </p>
        </div>

        {/* Search row */}
        <div className="flex gap-2.5">
          <input
            type="text"
            placeholder="Cari kelas..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            className="flex-1 bg-[#eef1f6] border border-transparent rounded-full px-5 py-3 text-[18px] font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition-all"
          />
          <button
            onClick={() => setPage(1)}
            className="px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[18px] font-bold transition-all cursor-pointer"
          >
            Search
          </button>
          <button
            onClick={doReset}
            className="px-6 py-3 rounded-full bg-red-500 hover:bg-red-600 text-white text-[18px] font-bold transition-all cursor-pointer"
          >
            Reset
          </button>
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {pills.map((p) => (
            <button
              key={p.key}
              onClick={() => applyFilter(p.key)}
              className={`px-5 py-2.5 rounded-full text-[18px] font-semibold transition-all cursor-pointer ${
                statusFilter === p.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-[#e8ebf1] text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-sm font-bold">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-3">
            <div className="w-10 h-10 rounded-full border-[3px] border-blue-600/20 border-t-blue-600 animate-spin" />
            <span className="text-slate-700 text-sm font-bold">Memuat daftar kelas...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center space-y-3 max-w-md mx-auto">
            <h3 className="text-base font-extrabold text-slate-900">Belum Ada Kelas Ditemukan</h3>
            <p className="text-slate-500 text-sm font-medium leading-relaxed">
              Tidak ada kelas yang cocok dengan pencarian atau Anda belum terdaftar di kelas manapun.
            </p>
            <Link
              href="/kelas-terbuka"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-all"
            >
              Jelajahi Kelas Terbuka
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {pageCourses.map((course) => (
                <MyCourseCard key={course.id} course={course} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-2 pt-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    className={`w-11 h-11 rounded-full text-[18px] font-bold transition-all cursor-pointer ${
                      safePage === n
                        ? 'bg-blue-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-400'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                {totalPages > 5 && <span className="text-slate-400 font-bold">...</span>}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
