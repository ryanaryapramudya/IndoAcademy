'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatCourseLevel } from '@/lib/formatLevel';
import {
  Star, ChevronDown, Play, Clock, Users, Award, Check,
  RefreshCw, MonitorPlay, FileText, HelpCircle,
  Bell, Search, BookOpen, Loader2,
} from 'lucide-react';

/* ================= interfaces ================= */
interface DetailLesson {
  id: string; title: string; slug: string; type: string;
  duration: number; isPreview: boolean;
}
interface DetailSection { id: string; title: string; lessons: DetailLesson[]; }
interface DetailInstructor {
  id: string; name: string; avatarPath: string | null;
  bio: string | null; expertise: string | null;
}
interface OtherCourse {
  id: string; title: string; slug: string; thumbnailPath: string | null;
  enrollmentCount: number; reviewCount: number; avgRating: number;
}
export interface DetailCourseData {
  id: string; title: string; description: string | null;
  thumbnailPath: string | null; trailerYoutubeId: string | null;
  level: string; hasCertificate: boolean;
  learningObjectives: string[] | null;
  category: { id: string; name: string; slug: string } | null;
  instructor: DetailInstructor | null;
  instructorStats: { courseCount: number; studentCount: number } | null;
  otherCourses: OtherCourse[];
  sections: DetailSection[];
  enrollmentCount: number; isEnrolled: boolean;
  createdAt: string; updatedAt: string; estimatedDuration: number;
}
export interface DetailReview {
  id: string; rating: number; comment: string | null;
  createdAt: string; user: { name: string };
}

/* ================= helpers ================= */
function thumbUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
function fmtLessonDuration(sec: number): string {
  const m = Math.round((sec || 0) / 60);
  return m < 1 ? '<1 mnt' : `${m} mnt`;
}
function fmtHours(min: number): string {
  if (!min || min <= 0) return '0 mnt';
  if (min < 60) return `${Math.round(min)} mnt`;
  const str = (min / 60).toFixed(1).replace('.', ',');
  return `${str.replace(',0', '')} jam`;
}
function fmtNum(n: number): string {
  return (n || 0).toLocaleString('id-ID');
}
function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return ''; }
}
function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[2px]">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}
        />
      ))}
    </span>
  );
}
function lessonIcon(type: string) {
  if (type === 'quiz') return <HelpCircle size={22} />;
  if (type === 'text' || type === 'assignment') return <FileText size={22} />;
  return <Play size={22} />;
}
function lessonTypeLabel(type: string): string {
  if (type === 'quiz') return 'Kuis';
  if (type === 'assignment') return 'Tugas';
  if (type === 'text') return 'Teks';
  return 'Video';
}
/* ================= main component ================= */
export default function CourseDetailView({
  course,
  reviews,
  reviewsLoading,
  onEnrolled,
}: {
  course: DetailCourseData;
  reviews: DetailReview[];
  reviewsLoading: boolean;
  onEnrolled: () => void;
}) {
  const { user } = useAuth();
  const [joining, setJoining] = useState(false);
  const [openSectionId, setOpenSectionId] = useState<string | null>(
    (course.sections || [])[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState('tentang');
  const [ratingFilter, setRatingFilter] = useState(0);
  const [visibleCount, setVisibleCount] = useState(4);

  const sections = course.sections || [];
  const otherCourses = course.otherCourses || [];
  const enrollmentCount = course.enrollmentCount || 0;
  const allLessons = sections.flatMap((s) => s.lessons || []);
  const totalLessons = allLessons.length;
  const totalMinutes = Math.round(allLessons.reduce((a, l) => a + (l.duration || 0), 0) / 60);
  const firstLessons = allLessons.slice(0, 4);

  const avgRating = reviews.length
    ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length
    : 0;
  const dist = [5, 4, 3, 2, 1].map((s) => ({
    star: s,
    count: reviews.filter((r) => r.rating === s).length,
  }));
  const filtered = ratingFilter === 0 ? reviews : reviews.filter((r) => r.rating === ratingFilter);
  const visible = filtered.slice(0, visibleCount);

  const thumb = thumbUrl(course.thumbnailPath);
  const instructorAvatar = thumbUrl(course.instructor?.avatarPath || null);
  const instructorExpertise = (course.instructor?.expertise || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 4);

  /* scroll-spy untuk tab */
  useEffect(() => {
    const ids = ['tentang', 'kurikulum', 'instruktur', 'ulasan'];
    const tabs = Array.from(document.querySelectorAll('[data-dtab]')) as HTMLElement[];
    const strip = document.querySelector('[data-dtabstrip]') as HTMLElement | null;
    let cur = 0;
    const activate = (idx: number) => {
      if (idx === cur) return;
      cur = idx;
      tabs.forEach((t) => t.classList.remove('dtab-active'));
      tabs[idx]?.classList.add('dtab-active');
      if (strip && strip.scrollWidth > strip.clientWidth && tabs[idx]) {
        const p = tabs[idx];
        strip.scrollTo({ left: p.offsetLeft - strip.clientWidth / 2 + p.clientWidth / 2, behavior: 'smooth' });
      }
    };
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const idx = ids.indexOf((e.target as HTMLElement).dataset.secid || '');
            if (idx >= 0) { activate(idx); setActiveTab(ids[idx]); }
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    ids.forEach((id) => {
      const el = document.querySelector(`[data-secid="${id}"]`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  const goTab = (id: string) => {
    setActiveTab(id);
    document.querySelector(`[data-secid="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const scrollToEnroll = () => {
    document.getElementById('btnIkutiKelas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const handleJoin = async () => {
    if (joining) return;
    setJoining(true);
    try {
      await api.post(`/courses/${course.id}/self-enroll`);
      onEnrolled();
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Gagal mengikuti kelas. Silakan coba lagi.');
    } finally {
      setJoining(false);
    }
  };

  const firstName = user?.name?.split(' ')[0] || 'Siswa';
  const userAvatar = thumbUrl(user?.avatarPath || null);

  const Chip = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
    <span className="inline-flex items-center gap-[7px] bg-[#f8fafc] border border-[#eef2f7] text-[12.5px] font-bold text-slate-600 px-3.5 py-2 rounded-full">
      <span className="text-blue-600 inline-flex">{icon}</span>
      {children}
    </span>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-[#f8fafc] to-[#eff6ff] text-slate-900">
      <style>{`
        .dtab-active { background: #2563eb !important; color: #fff !important; box-shadow: 0 4px 12px rgba(37,99,235,.3); }
        .dacc-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .38s cubic-bezier(.4,0,.2,1); }
        .dacc.open .dacc-body { grid-template-rows: 1fr; }
        .dacc-inner { overflow: hidden; min-height: 0; }
        .dacc-lesson { opacity: 0; transform: translateY(-8px); transition: background .15s, opacity .32s ease, transform .32s cubic-bezier(.22,.9,.3,1.12); }
        .dacc.open .dacc-lesson { opacity: 1; transform: none; }
        .dacc.open .dacc-lesson:nth-child(1) { transition-delay: 0s, .05s, .05s; }
        .dacc.open .dacc-lesson:nth-child(2) { transition-delay: 0s, .10s, .10s; }
        .dacc.open .dacc-lesson:nth-child(3) { transition-delay: 0s, .15s, .15s; }
        .dacc.open .dacc-lesson:nth-child(4) { transition-delay: 0s, .20s, .20s; }
        .dacc.open .dacc-lesson:nth-child(5) { transition-delay: 0s, .25s, .25s; }
        .dacc.open .dacc-lesson:nth-child(6) { transition-delay: 0s, .30s, .30s; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { scrollbar-width: none; }
      `}</style>

      {/* ===== NAVBAR ===== */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-blue-100/80 sticky top-0 z-40 shadow-[0_4px_25px_rgba(37,99,235,0.03)]">
        <div className="max-w-[1120px] mx-auto px-6 h-[72px] flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-[14px] bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center font-black text-white text-[22px] shadow-md shadow-blue-500/25">E</div>
            <div>
              <h1 className="text-[22px] font-black text-slate-900 leading-tight tracking-tight">EduFlow</h1>
              <p className="hidden sm:block text-[11px] font-bold text-blue-600">Upgrade Your Tech Skills</p>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            <button className="w-10 h-10 rounded-full bg-blue-50/80 hover:bg-blue-100 text-blue-600 hidden sm:flex items-center justify-center relative border border-blue-100" aria-label="Notifikasi">
              <Bell size={18} />
              <span className="w-2 h-2 rounded-full bg-blue-600 absolute top-2 right-2 ring-2 ring-white" />
            </button>
            <button className="w-10 h-10 rounded-full bg-blue-50/80 hover:bg-blue-100 text-blue-600 hidden sm:flex items-center justify-center border border-blue-100" aria-label="Pencarian">
              <Search size={18} />
            </button>
            <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
              <span className="hidden md:inline text-sm font-black text-slate-800">Halo, <span className="text-blue-600">{firstName}</span></span>
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white font-black text-sm flex items-center justify-center shadow-md shadow-blue-500/30 ring-2 ring-blue-100 overflow-hidden">
                {userAvatar ? <img src={userAvatar} alt="" className="w-full h-full object-cover" /> : (user?.name ? user.name.charAt(0).toUpperCase() : 'S')}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ===== HERO ===== */}
      <div className="bg-white border-b border-[#eef2f7]">
        <div className="max-w-[1120px] mx-auto px-6 py-9">
          <div className="text-[12.5px] text-slate-400 font-semibold mb-3">
            <Link href="/kelas-terbuka" className="hover:text-blue-600">Kelas Terbuka</Link>
            {course.category && (<> / <span className="text-blue-600 font-bold">{course.category.name}</span></>)}
          </div>
          <h1 className="text-[30px] font-extrabold tracking-tight leading-tight">{course.title}</h1>

          <div className="flex gap-2.5 flex-wrap mt-4 mb-[22px]">
            <Chip icon={<Star size={14} className="fill-amber-400 text-amber-400" />}>
              <b>{avgRating ? avgRating.toFixed(1).replace('.', ',') : '-'}</b>&nbsp;({fmtNum(reviews.length)} ulasan)
            </Chip>
            <Chip icon={<Users size={14} />}>{fmtNum(enrollmentCount)} siswa</Chip>
            <Chip icon={<Clock size={14} />}>{fmtHours(totalMinutes)} · {totalLessons} modul</Chip>
            <Chip icon={<BookOpen size={14} />}>{formatCourseLevel(course.level)}</Chip>
            {course.hasCertificate && <Chip icon={<Award size={14} />}>Sertifikat</Chip>}
            <Chip icon={<RefreshCw size={14} />}>Diperbarui {fmtDate(course.updatedAt)}</Chip>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-[22px]">
            <div className="relative rounded-[20px] overflow-hidden bg-gradient-to-br from-[#1e3a8a] via-[#3b82f6] to-[#60a5fa] aspect-video">
              {course.trailerYoutubeId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${course.trailerYoutubeId}`}
                  title="Trailer kelas"
                  className="absolute inset-0 w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : thumb ? (
                <img src={thumb} alt={course.title} className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-white/90 font-black tracking-[0.3em] text-sm border border-white/30 rounded-full px-5 py-2 bg-white/10 backdrop-blur-sm">EDUFLOW</span>
                </div>
              )}
              {course.trailerYoutubeId && (
                <span className="absolute top-3.5 left-3.5 bg-black/60 text-white text-[11.5px] font-extrabold tracking-wide px-3.5 py-[7px] rounded-full backdrop-blur-sm pointer-events-none">TRAILER KELAS</span>
              )}
            </div>

            <div className="bg-white border border-[#eef2f7] rounded-[20px] p-[22px] shadow-[0_4px_18px_rgba(0,0,0,0.06)] flex flex-col">
              <h3 className="text-[15px] font-extrabold mb-3.5">{totalLessons} modul · {fmtHours(totalMinutes)}</h3>
              {firstLessons.map((l, i) => (
                <div key={l.id} className="flex items-center gap-2.5 bg-[#f8fafc] rounded-xl px-3.5 py-2.5 text-[13px] font-bold mb-2">
                  <span className="w-[26px] h-[26px] rounded-lg bg-[#dbeafe] text-[#1d4ed8] text-[11px] font-extrabold flex items-center justify-center shrink-0">{i + 1}</span>
                  <span className="truncate">{l.title}</span>
                  <span className="ml-auto text-[11.5px] text-slate-400 font-semibold shrink-0">{fmtLessonDuration(l.duration)}</span>
                </div>
              ))}
              {totalLessons > 4 && (
                <div className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] font-bold text-slate-400 mb-2">
                  <span className="w-[26px] h-[26px] rounded-lg bg-slate-100 text-slate-400 text-[11px] font-extrabold flex items-center justify-center shrink-0">+</span>
                  <span>{totalLessons - 4} modul lainnya</span>
                </div>
              )}
              <button
                id="btnIkutiKelas"
                onClick={handleJoin}
                disabled={joining}
                className="w-full mt-auto pt-0 cursor-pointer"
              >
                <span className="flex w-full items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[15px] font-extrabold py-3.5 rounded-full shadow-[0_6px_18px_rgba(37,99,235,0.28)] transition-all mt-3">
                  {joining && <Loader2 size={18} className="animate-spin" />}
                  {joining ? 'Memproses...' : 'Ikuti Kelas'}
                </span>
              </button>
              <p className="text-center text-[12px] text-slate-400 font-semibold mt-3">Gratis · tanpa batas waktu</p>
              <div className="flex mt-4 border-t border-slate-100 pt-4">
                <div className="flex-1 text-center">
                  <div className="text-base font-extrabold">{avgRating ? avgRating.toFixed(1).replace('.', ',') : '-'}</div>
                  <div className="text-[11.5px] text-slate-400 font-semibold mt-0.5">Rating</div>
                </div>
                <div className="flex-1 text-center border-l border-slate-100">
                  <div className="text-base font-extrabold">{fmtNum(enrollmentCount)}</div>
                  <div className="text-[11.5px] text-slate-400 font-semibold mt-0.5">Siswa</div>
                </div>
                <div className="flex-1 text-center border-l border-slate-100">
                  <div className="text-base font-extrabold">{totalLessons}</div>
                  <div className="text-[11.5px] text-slate-400 font-semibold mt-0.5">Modul</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* ===== TAB STICKY ===== */}
      <div className="sticky top-[72px] z-30 pointer-events-none pt-[30px] pb-[14px]">
        <div className="max-w-[1120px] mx-auto px-6 pointer-events-none">
          <div data-dtabstrip className="no-scrollbar pointer-events-auto mx-auto flex gap-2 bg-white/95 backdrop-blur-md border border-[#eef2f7] rounded-full p-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.07)] w-fit max-w-full overflow-x-auto sm:mx-auto">
            {[
              { id: 'tentang', label: 'Tentang' },
              { id: 'kurikulum', label: 'Kurikulum' },
              { id: 'instruktur', label: 'Instruktur' },
              { id: 'ulasan', label: 'Ulasan' },
            ].map((t) => (
              <button
                key={t.id}
                data-dtab={t.id}
                onClick={() => goTab(t.id)}
                className={`border-0 bg-transparent font-extrabold text-slate-500 px-8 py-3.5 rounded-full cursor-pointer transition-all text-[15.5px] whitespace-nowrap shrink-0 hover:text-blue-600 max-sm:text-[13.5px] max-sm:px-[22px] max-sm:py-2.5 ${activeTab === t.id ? 'dtab-active' : ''}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1120px] mx-auto px-6 pb-16">
        {/* ===== TENTANG ===== */}
        <section data-secid="tentang" className="pt-9 scroll-mt-[150px]">
          <div className="bg-white rounded-[20px] p-7 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <h2 className="text-[18px] font-extrabold mb-4 flex items-center gap-2.5">
              <BookOpen size={18} className="text-blue-600" /> Tentang Kelas
            </h2>
            {course.description ? (
              <p className="text-sm text-slate-600 leading-[1.8] whitespace-pre-line">{course.description}</p>
            ) : (
              <p className="text-sm text-slate-400">Deskripsi kelas belum tersedia.</p>
            )}
            {course.learningObjectives && course.learningObjectives.length > 0 && (
              <>
                <h3 className="text-[15px] font-extrabold mt-6 mb-3">Yang Akan Kamu Kuasai</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[18px] gap-y-2.5">
                  {course.learningObjectives.map((obj, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-[13.5px] font-semibold text-slate-700">
                      <span className="w-[22px] h-[22px] rounded-full bg-[#eff6ff] text-blue-600 flex items-center justify-center shrink-0">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      {obj}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        {/* ===== KURIKULUM ===== */}
        <section data-secid="kurikulum" className="pt-9 scroll-mt-[150px]">
          <div className="bg-white rounded-[20px] p-7 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <h2 className="text-[18px] font-extrabold mb-1 flex items-center gap-2.5">
              <MonitorPlay size={18} className="text-blue-600" /> Kurikulum
            </h2>
            <p className="text-[14.5px] text-slate-500 font-semibold mb-5">
              {sections.length} section · {totalLessons} modul · {fmtHours(totalMinutes)} total materi
            </p>
            {sections.map((sec, si) => {
              const open = openSectionId === sec.id;
              return (
                <div key={sec.id} className={`dacc border rounded-2xl mb-3 overflow-hidden bg-white transition-all ${open ? 'border-blue-200 shadow-[0_6px_20px_rgba(37,99,235,0.08)]' : 'border-[#eef2f7]'} ${open ? 'open' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setOpenSectionId(open ? null : sec.id)}
                    className="w-full bg-white border-0 flex items-center gap-3.5 px-5 py-[18px] cursor-pointer text-left hover:bg-slate-50 transition-colors"
                  >
                    <span className={`w-10 h-10 rounded-xl font-extrabold text-[15px] flex items-center justify-center shrink-0 transition-colors ${open ? 'bg-blue-600 text-white' : 'bg-[#eff6ff] text-blue-600'}`}>
                      {si + 1}
                    </span>
                    <span className="text-[17px] font-extrabold flex-1">{sec.title}</span>
                    <span className="text-[13px] text-slate-500 font-bold bg-slate-100 px-[15px] py-[7px] rounded-full whitespace-nowrap">
                      {sec.lessons.length} modul
                    </span>
                    <span className={`w-9 h-9 p-2 rounded-full shrink-0 transition-all duration-300 ${open ? 'bg-blue-600 text-white rotate-180' : 'bg-slate-100 text-slate-500'}`}>
                      <ChevronDown size={20} />
                    </span>
                  </button>
                  <div className="dacc-body">
                    <div className="dacc-inner border-t border-slate-100 px-3 py-2.5">
                      {sec.lessons.map((l) => (
                        <div
                          key={l.id}
                          onClick={scrollToEnroll}
                          title="Ikuti kelas untuk membuka materi ini"
                          className="dacc-lesson flex items-center gap-3.5 px-3.5 py-3 text-[15px] font-semibold text-slate-700 rounded-xl cursor-pointer hover:bg-[#eff6ff]"
                        >
                          <span className="w-[46px] h-[46px] p-3 bg-[#eff6ff] text-blue-600 rounded-xl shrink-0 flex items-center justify-center">
                            {lessonIcon(l.type)}
                          </span>
                          <span className="truncate">{l.title}</span>
                          <span className="ml-auto text-[12.5px] text-slate-500 font-bold bg-slate-100 px-3.5 py-1.5 rounded-full whitespace-nowrap">
                            {l.type === 'video' || l.type === 'youtube' ? fmtLessonDuration(l.duration) : lessonTypeLabel(l.type)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===== INSTRUKTUR ===== */}
        <section data-secid="instruktur" className="pt-9 scroll-mt-[150px]">
          <div className="bg-white rounded-[20px] p-7 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <h2 className="text-[18px] font-extrabold mb-4 flex items-center gap-2.5">
              <Users size={18} className="text-blue-600" /> Instruktur
            </h2>
            {course.instructor ? (
              <div className="grid grid-cols-1 md:grid-cols-[1.55fr_1fr] gap-7 items-start">
                <div className="flex gap-5 items-start">
                  <div className="w-[76px] h-[76px] rounded-full bg-gradient-to-br from-[#dbeafe] to-[#bfdbfe] text-[#1d4ed8] text-[28px] font-extrabold flex items-center justify-center shrink-0 overflow-hidden">
                    {instructorAvatar ? (
                      <img src={instructorAvatar} alt={course.instructor.name} className="w-full h-full object-cover" />
                    ) : (
                      course.instructor.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-base font-extrabold">{course.instructor.name}</div>
                    <div className="text-[13px] text-slate-500 font-semibold mt-0.5">Instruktur EduFlow</div>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      {course.instructorStats && (
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-extrabold bg-[#fffbeb] border border-[#fde68a] text-[#b45309] px-3 py-[5px] rounded-full">
                          <Star size={13} className="fill-amber-400 text-amber-400" />
                          {fmtNum(course.instructorStats.courseCount)} kelas
                        </span>
                      )}
                      {instructorExpertise.map((t, i) => (
                        <span key={i} className="text-[12px] font-bold text-[#1d4ed8] bg-[#eff6ff] px-3 py-[5px] rounded-full">{t}</span>
                      ))}
                    </div>
                    {course.instructor.bio && (
                      <p className="text-sm text-slate-600 leading-[1.75] mt-3.5 max-w-[660px]">{course.instructor.bio}</p>
                    )}
                    {course.instructorStats && (
                      <div className="flex gap-8 flex-wrap mt-[18px]">
                        <div><div className="text-[19px] font-extrabold tracking-tight">{fmtNum(course.instructorStats.courseCount)}</div><div className="text-[12px] text-slate-400 font-semibold">Kelas</div></div>
                        <div><div className="text-[19px] font-extrabold tracking-tight">{fmtNum(course.instructorStats.studentCount)}</div><div className="text-[12px] text-slate-400 font-semibold">Siswa dibimbing</div></div>
                      </div>
                    )}
                  </div>
                </div>
                {otherCourses.length > 0 && (
                  <div className="bg-[#f8fafc] border border-slate-100 rounded-2xl p-5">
                    <h4 className="text-sm font-extrabold mb-3">Kelas lain oleh {course.instructor.name.split(' ')[0]}</h4>
                    {otherCourses.map((c) => (
                      <Link key={c.id} href={`/courses/${c.id}`} className="flex gap-3 items-center p-2.5 rounded-xl hover:bg-white hover:shadow-[0_2px_8px_rgba(0,0,0,0.05)] transition-all">
                        <div className="w-[66px] h-[42px] rounded-[9px] shrink-0 bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] overflow-hidden">
                          {thumbUrl(c.thumbnailPath) && <img src={thumbUrl(c.thumbnailPath)!} alt="" className="w-full h-full object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-slate-900 leading-snug truncate">{c.title}</div>
                          <div className="text-[11.5px] text-slate-400 font-semibold mt-[3px]">
                            {c.avgRating > 0 ? `★ ${String(c.avgRating).replace('.', ',')} · ` : ''}{fmtNum(c.enrollmentCount)} siswa
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Instruktur belum ditetapkan untuk kelas ini.</p>
            )}
          </div>
        </section>

        {/* ===== ULASAN ===== */}
        <section data-secid="ulasan" className="pt-9 scroll-mt-[150px]">
          <div className="bg-white rounded-[20px] p-7 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
            <div className="flex items-start justify-between gap-3.5 mb-[18px]">
              <h2 className="text-[18px] font-extrabold flex items-center gap-2.5 m-0">
                <Star size={18} className="fill-amber-400 text-amber-400" /> Ulasan Siswa
              </h2>
            </div>

            {reviewsLoading ? (
              <div className="py-10 text-center text-slate-400 text-sm font-medium">Memuat ulasan...</div>
            ) : reviews.length === 0 ? (
              <div className="p-10 rounded-3xl border border-slate-200/80 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-2">
                  <Star size={22} />
                </div>
                <h4 className="text-sm font-bold">Belum ada ulasan</h4>
                <p className="text-xs text-slate-500 font-medium mt-1">Ulasan dari siswa yang telah menyelesaikan kelas akan tampil di sini.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-5 bg-[#f8fafc] border border-slate-100 rounded-2xl px-[22px] py-[18px] mb-[18px] flex-wrap">
                  <div>
                    <div className="text-[40px] font-extrabold leading-none">{avgRating.toFixed(1).replace('.', ',')}</div>
                    <div className="my-1.5"><Stars value={avgRating} size={17} /></div>
                    <div className="text-[12.5px] text-slate-500 font-semibold">{fmtNum(reviews.length)} ulasan terverifikasi</div>
                  </div>
                  <div className="flex-1 min-w-[200px] flex flex-col gap-1.5">
                    {dist.map((d) => (
                      <div key={d.star} className="flex items-center gap-2.5 text-[12px] font-bold text-slate-500">
                        <span className="w-[14px]">★{d.star}</span>
                        <div className="flex-1 h-2 bg-[#e9eef5] rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full" style={{ width: `${reviews.length ? Math.round((d.count / reviews.length) * 100) : 0}%` }} />
                        </div>
                        <span className="w-[30px] text-right">{d.count}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap mb-[18px]">
                  {[0, 5, 4, 3, 2, 1].map((s) => {
                    const count = s === 0 ? reviews.length : reviews.filter((r) => r.rating === s).length;
                    const label = s === 0 ? 'Semua' : `★ ${s}`;
                    return (
                      <button
                        key={s}
                        onClick={() => { setRatingFilter(s); setVisibleCount(4); }}
                        className={`border-[1.5px] font-extrabold text-[12.5px] px-4 py-2 rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-all ${ratingFilter === s ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:border-blue-600 hover:text-blue-600'}`}
                      >
                        {label} <span className="text-[11px] font-bold opacity-65">{count}</span>
                      </button>
                    );
                  })}
                </div>

                {filtered.length === 0 ? (
                  <div className="text-center py-9 text-slate-400 text-[13.5px] font-semibold">Belum ada ulasan dengan rating ini.</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {visible.map((r) => (
                      <div key={r.id} className="bg-[#f8fafc] border border-slate-100 rounded-2xl p-5 flex flex-col gap-2.5">
                        <div className="flex items-center gap-[11px]">
                          <div className="w-10 h-10 rounded-full bg-[#dbeafe] text-[#1d4ed8] font-extrabold text-[15px] flex items-center justify-center shrink-0">
                            {(r.user?.name || 'S').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-[13.5px] font-extrabold">{r.user?.name || 'Siswa'}</div>
                            <div className="text-[11px] text-slate-400 font-semibold">{fmtDate(r.createdAt)}</div>
                          </div>
                        </div>
                        {r.comment && <div className="text-[13px] text-slate-600 leading-[1.7] flex-1">{r.comment}</div>}
                        <div className="flex items-center justify-between">
                          <Stars value={r.rating} />
                          <span className="text-[11px] text-slate-400 font-bold">Terverifikasi ✓</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {visibleCount < filtered.length && (
                  <div className="text-center mt-5">
                    <button
                      onClick={() => setVisibleCount((c) => c + 4)}
                      className="bg-white border-[1.5px] border-slate-200 text-slate-700 text-[13.5px] font-extrabold px-7 py-3 rounded-full cursor-pointer hover:border-blue-600 hover:text-blue-600 transition-all"
                    >
                      Muat Ulasan Lainnya
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* ===== CTA ===== */}
        <div className="bg-white border border-[#eef2f7] rounded-[20px] px-8 py-9 text-center shadow-[0_1px_3px_rgba(0,0,0,0.05)] mt-10">
          <h2 className="text-[22px] font-extrabold mb-2">Siap mulai belajar?</h2>
          <p className="text-sm text-slate-500 mb-[22px]">
            Bergabung dengan {fmtNum(enrollmentCount)} siswa lainnya. Gratis, sertifikat terverifikasi.
          </p>
          <button
            onClick={handleJoin}
            disabled={joining}
            className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[15px] font-extrabold px-10 py-[15px] rounded-full shadow-[0_6px_18px_rgba(37,99,235,0.28)] transition-all cursor-pointer"
          >
            {joining && <Loader2 size={18} className="animate-spin" />}
            {joining ? 'Memproses...' : 'Ikuti Kelas Sekarang'}
          </button>
        </div>
      </div>

      <div className="text-center px-6 pb-8 text-[12.5px] text-slate-400 font-semibold">
        EduFlow · {course.title}
      </div>
    </div>
  );
}






