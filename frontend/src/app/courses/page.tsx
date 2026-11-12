'use client';

import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import DashboardCourseCard, { DashboardCourse } from '@/components/DashboardCourseCard';

const PAGE_SIZE = 6;

export default function LearnerCourses() {
  const [courses, setCourses] = useState<DashboardCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'run' | 'done'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [trailer, setTrailer] = useState<{ title: string; yt: string } | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [slider, setSlider] = React.useState({ left: 6, width: 120 });
  const moveSlider = React.useCallback(() => {
    const el = tabRefs.current[statusFilter];
    if (el) setSlider({ left: el.offsetLeft, width: el.offsetWidth });
  }, [statusFilter]);
  React.useEffect(() => {
    moveSlider();
    window.addEventListener('resize', moveSlider);
    const t = setTimeout(moveSlider, 300);
    return () => { window.removeEventListener('resize', moveSlider); clearTimeout(t); };
  }, [moveSlider, courses]);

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

  const visibleCourses = filtered.slice(0, visibleCount);

  const applyFilter = (f: 'all' | 'run' | 'done') => {
    setStatusFilter(f);
    setVisibleCount(PAGE_SIZE);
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
        <div className="animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Kelas Saya</h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            Lanjutkan kelas yang kamu ikuti dan selesaikan semua modulnya
          </p>
        </div>

        {/* Search + filter — satu baris */}
        <div className="flex flex-col lg:flex-row gap-4 lg:items-center">
        {/* Search — live search */}
        <div className="relative flex-1 animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]" style={{ animationDelay: '.1s' }}>
          <svg className="absolute left-5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input
            type="text"
            placeholder="Cari kelas..."
            value={query}
            onChange={(e) => { setQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
            className="w-full bg-[#eef1f6] border-2 border-transparent rounded-full pl-[46px] pr-5 py-3 text-[15px] font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition-all"
          />
        </div>

        {/* Filter tabs — sliding pill */}
        <div className="relative inline-flex bg-[#eef1f6] border border-slate-200/70 rounded-full p-1.5 max-w-full overflow-x-auto animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both] shrink-0" style={{ animationDelay: '.2s' }}>
          <div
            className="absolute top-1.5 bottom-1.5 rounded-full bg-[#0f172a] shadow-[0_6px_16px_rgba(15,23,42,0.3)] pointer-events-none transition-all duration-300"
            style={{ left: slider.left, width: slider.width, transitionTimingFunction: 'cubic-bezier(.21,.9,.35,1)' }}
          />
          {pills.map((p) => (
            <button
              key={p.key}
              ref={(el) => { tabRefs.current[p.key] = el; }}
              onClick={() => applyFilter(p.key)}
              className={`relative z-10 whitespace-nowrap px-6 py-[11px] rounded-full text-[14.5px] font-extrabold transition-colors duration-300 cursor-pointer ${
                statusFilter === p.key ? 'text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p.label} ({p.key === 'all' ? courses.length : p.key === 'done' ? courses.filter((cc) => cc.progressPercent >= 100).length : courses.filter((cc) => cc.progressPercent < 100).length})
            </button>
          ))}
        </div>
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
              {visibleCourses.map((course, i) => (
                <div
                  key={course.id}
                  className="animate-[statIn_.55s_cubic-bezier(.21,.9,.35,1)_both]"
                  style={{ animationDelay: `${0.3 + Math.min(i, 5) * 0.07}s` }}
                >
                  <DashboardCourseCard
                    course={course}
                    onClaimed={fetchCourses}
                    onTrailer={(cc) => {
                      if (cc.previewYoutubeId)
                        setTrailer({ title: cc.title, yt: cc.previewYoutubeId });
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Muat lebih banyak */}
            {filtered.length > PAGE_SIZE && (
              <div className="text-center pt-2">
                <button
                  onClick={() => setVisibleCount((v) => v + PAGE_SIZE)}
                  disabled={visibleCount >= filtered.length}
                  className="border border-slate-300 bg-white text-[#0B2447] rounded-full px-10 py-3.5 text-sm font-extrabold shadow-[0_6px_18px_rgba(15,35,80,0.07)] hover:border-blue-600 hover:text-blue-600 transition-all disabled:opacity-60 disabled:hover:border-slate-300 disabled:hover:text-[#0B2447] cursor-pointer disabled:cursor-default"
                >
                  {visibleCount >= filtered.length ? 'Semua kelas sudah ditampilkan' : 'Muat lebih banyak'}
                </button>
              </div>
            )}

            {/* Modal trailer */}
            {trailer && (
              <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-[#0B2447]/65 backdrop-blur-sm" onClick={() => setTrailer(null)} />
                <div className="relative w-full max-w-[860px] bg-white rounded-[20px] overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.4)]">
                  <div className="flex items-center gap-3 pl-[22px] pr-4 py-[15px]">
                    <b className="text-[15px] font-extrabold text-[#0B2447] flex-1 min-w-0 truncate">Trailer Kelas — {trailer.title}</b>
                    <button onClick={() => setTrailer(null)} className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer transition-colors" aria-label="Tutup">✕</button>
                  </div>
                  <div className="aspect-video bg-black">
                    <iframe src={`https://www.youtube.com/embed/${trailer.yt}?autoplay=1&rel=0`} title={trailer.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="w-full h-full" />
                  </div>
                </div>
              </div>
            )}
            <style>{`@keyframes statIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}`}</style>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
