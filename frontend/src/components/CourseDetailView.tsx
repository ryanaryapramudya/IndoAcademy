'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import PublicNavbar from '@/components/PublicNavbar';
import PublicFooter from '@/components/PublicFooter';
import { useAuth } from '@/context/AuthContext';
import { formatCourseLevel } from '@/lib/formatLevel';
import {
  Star, ChevronDown, Play, Clock, Users, Award, Check,
  RefreshCw, MonitorPlay, FileText, HelpCircle,
  Bell, Search, BookOpen, Loader2,
  Globe, History, PenTool, ArrowRight,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  Building2,
  Lock,} from 'lucide-react';

/* ================= interfaces ================= */
interface DetailLesson {
  id: string; title: string; slug: string; type: string;
  duration: number; isPreview: boolean; videoYoutubeId?: string | null;
}
interface DetailSection { id: string; title: string; lessons: DetailLesson[]; }
interface DetailInstructor {
  id: string; name: string; avatarPath: string | null;
  bio: string | null; expertise: string | null;
  socialLinks?: { username?: string } | null;
}
interface OtherCourse {
  id: string; title: string; slug: string; thumbnailPath: string | null;
  estimatedDuration?: number | null; tenantName?: string | null; categoryName?: string | null;
  previewYoutubeId?: string | null;
  enrollmentCount: number; reviewCount: number; avgRating: number;
}
export interface DetailCourseData {
  id: string; title: string; description: string | null;
  thumbnailPath: string | null;
  level: string; hasCertificate: boolean;
  learningObjectives: string[] | null;
  category: { id: string; name: string; slug: string } | null;
  instructor: DetailInstructor | null;
  instructorStats: { courseCount: number; studentCount: number } | null;
  otherCourses: OtherCourse[];
  sections: DetailSection[];
  enrollmentCount: number; isEnrolled: boolean;
  createdAt: string; updatedAt: string; estimatedDuration: number;
  progressPercent?: number; certificateToken?: string | null;
}
export interface DetailReview {
  id: string; rating: number; comment: string | null;
  createdAt: string; user: { name: string };
}

/* ================= helpers ================= */
function thumbUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001').replace(/\/$/, '');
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
function fmtDateEn(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  } catch { return '-'; }
}
const COVER_GRADIENTS = [
  'linear-gradient(135deg,#7c3aed,#db2777)',
  'linear-gradient(135deg,#0d9488,#0f766e)',
  'linear-gradient(135deg,#2563eb,#7c3aed)',
  'linear-gradient(135deg,#ea580c,#f59e0b)',
  'linear-gradient(135deg,#0891b2,#2563eb)',
  'linear-gradient(135deg,#db2777,#7c3aed)',
];
function gradientFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COVER_GRADIENTS[h % COVER_GRADIENTS.length];
}
function LessonTypeIcon({ type, size = 13 }: { type: string; size?: number }) {
  const t = (type || '').toLowerCase();
  if (t.includes('quiz')) return <HelpCircle size={size} />;
  if (t.includes('assign') || t.includes('tugas')) return <PenTool size={size} />;
  if (t.includes('text') || t.includes('article') || t.includes('bacaan')) return <FileText size={size} />;
  if (t.includes('video')) return <Play size={size} className="fill-current ml-0.5" />;
  return <BookOpen size={size} />;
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
function PremiumLock({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="lockBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="50%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="lockShackle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="50%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <path
        d="M7 10V7a5 5 0 0 1 10 0v3"
        stroke="url(#lockShackle)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" fill="url(#lockBody)" />
      <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" fill="black" fillOpacity="0.06" />
      <circle cx="12" cy="14.5" r="1.8" fill="#78350F" />
      <rect x="11.2" y="14.5" width="1.6" height="3.5" rx="0.8" fill="#78350F" />
      <rect x="6" y="11.5" width="3" height="7" rx="1.5" fill="white" fillOpacity="0.25" />
    </svg>
  );
}

function profileUrl(instructor: { id: string; name: string; socialLinks?: { username?: string } | null }): string {
  const custom = (instructor.socialLinks as any)?.username;
  if (custom) return `/u/${custom}`;
  const slug = instructor.name.toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').trim().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
  if (slug) return `/u/${slug}`;
  return `/u/${instructor.id}`;
}
function cleanName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, '').trim();
}
function PremiumStar({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#f59e0b">
      <path d="M12 2l2.9 6.26 6.6.57-5 4.36 1.5 6.45L12 16.9 5.99 19.64l1.5-6.45-5-4.36 6.6-.57L12 2z" />
    </svg>
  );
}

function lessonIcon(type: string, size = 14) {
  if (type === 'quiz') return <HelpCircle size={size} />;
  if (type === 'assignment') return <PenTool size={size} />;
  if (type === 'text' || type === 'article' || type === 'ebook') return <FileText size={size} />;
  return <Play size={size} />;
}
function lessonBadgeClass(type: string): string {
  if (type === 'quiz') return 'bg-[#fef3c7] text-[#d97706]';
  if (type === 'assignment') return 'bg-[#ede9fe] text-[#7c3aed]';
  if (type === 'text' || type === 'article' || type === 'ebook') return 'bg-[#f0fdf4] text-[#16a34a]';
  return 'bg-[#eff6ff] text-[#2563eb]';
}
function isVideoType(type: string): boolean {
  const t = (type || '').toLowerCase();
  return t === 'video' || t === 'youtube' || t === '';
}
function lessonTypeLabel(type: string): string {
  if (type === 'quiz') return 'Kuis';
  if (type === 'assignment') return 'Tugas';
  if (type === 'text' || type === 'article' || type === 'ebook') return 'Ebook';
  return 'Video';
}
function ReviewCard({ review }: { review: DetailReview }) {
  const [expanded, setExpanded] = useState(false);
  const r = review;
  const comment = r.comment || '';
  const isLong = comment.length > 120;
  const displayText = expanded || !isLong ? comment : comment.slice(0, 120) + '...';
  const avatarBg = ['bg-[#dbeafe] text-[#2563eb]', 'bg-[#dcfce7] text-[#15803d]', 'bg-[#fef3c7] text-[#b45309]', 'bg-[#ede9fe] text-[#7c3aed]'][(r.user?.name || 'S').charCodeAt(0) % 4];

  return (
    <div className="bg-white rounded-[20px] p-5 border border-[#eef2f7] flex flex-col">
      <div className="flex gap-3 items-center mb-3.5">
        <div className={`w-[68px] h-[68px] rounded-full ${avatarBg} text-[24px] font-extrabold flex items-center justify-center shrink-0`}>
          {(r.user?.name || 'S').charAt(0).toUpperCase()}
        </div>
        <div className="text-[16px] font-extrabold text-[#1e293b]">{r.user?.name || 'Siswa'}</div>
      </div>
      {comment && (
        <p className="text-[15.5px] leading-[1.7] mb-4 font-semibold text-[#1e293b]">
          {displayText}
          {isLong && !expanded && (
            <button
              onClick={() => setExpanded(true)}
              className="text-[#2563eb] font-medium bg-transparent border-0 cursor-pointer p-0 ml-1"
            >
              Selengkapnya
            </button>
          )}
        </p>
      )}
      <div className="flex justify-between items-center mt-auto pt-3">
        <span className="text-[13px] text-[#94a3b8] font-medium">{fmtDate(r.createdAt)}</span>
        <Stars value={r.rating} size={17} />
      </div>
    </div>
  );
}

/* ================= main component ================= */
export default function CourseDetailView({
  course,
  reviews,
  reviewsLoading,
  onEnrolled,
  onEnterPlayer,
}: {
  course: DetailCourseData;
  reviews: DetailReview[];
  reviewsLoading: boolean;
  onEnrolled: () => void;
  onEnterPlayer?: () => void;
}) {
  const { user } = useAuth();
  const [joining, setJoining] = useState(false);
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('tentang');
  const [ratingFilter, setRatingFilter] = useState(0);
  const [visibleCount, setVisibleCount] = useState(4);
  const [trailerCourse, setTrailerCourse] = useState<{ title: string; youtubeId: string } | null>(null);
  const [recStatus, setRecStatus] = useState<Record<string, { enrolled: boolean; progressPercent: number; certificateToken: string | null }>>({});
  const [recJoining, setRecJoining] = useState<Record<string, boolean>>({});

  const sections = course.sections || [];
  const otherCourses = course.otherCourses || [];

  const handleRecJoin = async (courseId: string, slug?: string) => {
    if (!user) {
      window.location.href = `/login?next=/kelas/${slug || courseId}`;
      return;
    }
    setRecJoining((p) => ({ ...p, [courseId]: true }));
    try {
      await api.post(`/courses/${courseId}/self-enroll`);
      setRecStatus((p) => ({ ...p, [courseId]: { enrolled: true, progressPercent: 0, certificateToken: null } }));
    } catch {}
    setRecJoining((p) => ({ ...p, [courseId]: false }));
  };

  useEffect(() => {
    if (!user || otherCourses.length === 0) return;
    const ids = otherCourses.map((oc) => oc.id);
    api.post('/courses/my-status', { courseIds: ids })
      .then((res) => setRecStatus(res.data || {}))
      .catch(() => {});
  }, [user, course.id]);
  const enrollmentCount = course.enrollmentCount || 0;
  const allLessons = sections.flatMap((s) => s.lessons || []);
  const totalLessons = allLessons.length;
  const totalMinutes = Math.round(allLessons.reduce((a, l) => a + (l.duration || 0), 0) / 60);
  const firstLessons = allLessons.slice(0, 4);
  const modul1Video = allLessons[0]?.videoYoutubeId || null;
  const defaultVideoId = modul1Video || null;
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const heroVideoId = activeVideoId || defaultVideoId;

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
  const galleryImages: string[] = [
    ...(thumb ? [thumb] : []),
    ...(((course as any).galleryImages || []).map((p: string) => thumbUrl(p)).filter(Boolean) as string[]),
  ].slice(0, 6);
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
    // Guest -> arahkan ke login dulu
    if (!user) {
      window.location.href = `/login?next=/kelas/${course.slug || course.id}`;
      return;
    }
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

  const MetaPill = ({ icon, gradient, children }: { icon: React.ReactNode; gradient: string; children: React.ReactNode }) => (
    <span className="inline-flex items-center gap-[10px] bg-white border-[1.5px] border-[#e2e8f0] text-[18px] font-bold text-slate-700 pl-[10px] pr-5 py-[10px] rounded-full shadow-[0_2px_8px_rgba(15,35,80,0.04)] transition-all duration-200 hover:border-blue-600 hover:shadow-[0_8px_20px_rgba(37,99,235,0.15)] hover:-translate-y-0.5 cursor-default">
      <span className="w-9 h-9 rounded-full inline-flex items-center justify-center text-white shrink-0" style={{ background: gradient }}>{icon}</span>
      {children}
    </span>
  );
  const MetaPillMobile = ({ icon, gradient, children }: { icon: React.ReactNode; gradient: string; children: React.ReactNode }) => (
    <div className="flex flex-col items-center gap-1.5 bg-white border-[1.5px] border-[#e2e8f0] rounded-2xl px-2 py-3 text-[12px] font-bold text-slate-700 text-center leading-tight">
      <span className="w-8 h-8 rounded-full inline-flex items-center justify-center text-white shrink-0" style={{ background: gradient }}>{icon}</span>
      <span>{children}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-[#f8fafc] to-[#eff6ff] text-slate-900">
      <style>{`
        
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

      <PublicNavbar variant="page" active="kelas" />

      {/* ===== HERO ===== */}
      <div className="bg-white border-b border-[#eef2f7] pt-[130px]">
        <div className="max-w-[1280px] mx-auto px-6 py-9">
          <h1 className="text-[48px] font-extrabold tracking-tight leading-tight text-center max-w-[800px] mx-auto">{course.title}</h1>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-8 mt-[50px] mb-[30px] text-[18px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-2">
              <Globe size={24} className="text-slate-700 shrink-0" />
              Released date {fmtDateEn(course.createdAt)}
            </span>
            <span className="inline-flex items-center gap-2">
              <History size={24} className="text-slate-700 shrink-0" />
              Last updated {fmtDateEn(course.updatedAt)}
            </span>
          </div>

          <div className="hidden sm:flex gap-3 flex-wrap justify-center mt-4 mb-[50px]">
            <MetaPill icon={<Star size={18} className="fill-white" />} gradient="linear-gradient(135deg,#f59e0b,#f97316)">
              <b>{avgRating ? avgRating.toFixed(1).replace('.', ',') : '-'}</b>&nbsp;({fmtNum(reviews.length)} ulasan)
            </MetaPill>
            <MetaPill icon={<Users size={18} />} gradient="linear-gradient(135deg,#3b82f6,#2563eb)">{fmtNum(enrollmentCount)} siswa</MetaPill>
            <MetaPill icon={<Clock size={18} />} gradient="linear-gradient(135deg,#8b5cf6,#6d28d9)">{fmtHours(totalMinutes)} · {totalLessons} modul</MetaPill>
            <MetaPill icon={<BookOpen size={18} />} gradient="linear-gradient(135deg,#06b6d4,#0891b2)">{formatCourseLevel(course.level)}</MetaPill>
            {course.hasCertificate && <MetaPill icon={<Award size={18} />} gradient="linear-gradient(135deg,#22c55e,#16a34a)">Sertifikat</MetaPill>}
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4 mb-[50px] sm:hidden">
            <MetaPillMobile icon={<Star size={16} className="fill-white" />} gradient="linear-gradient(135deg,#f59e0b,#f97316)"><b>{avgRating ? avgRating.toFixed(1).replace('.', ',') : '-'}</b>&nbsp;({fmtNum(reviews.length)} ulasan)</MetaPillMobile>
            <MetaPillMobile icon={<Users size={16} />} gradient="linear-gradient(135deg,#3b82f6,#2563eb)">{fmtNum(enrollmentCount)} siswa</MetaPillMobile>
            <MetaPillMobile icon={<Clock size={16} />} gradient="linear-gradient(135deg,#8b5cf6,#6d28d9)">{fmtHours(totalMinutes)} · {totalLessons} modul</MetaPillMobile>
            <MetaPillMobile icon={<BookOpen size={16} />} gradient="linear-gradient(135deg,#06b6d4,#0891b2)">{formatCourseLevel(course.level)}</MetaPillMobile>
            {course.hasCertificate && <MetaPillMobile icon={<Award size={16} />} gradient="linear-gradient(135deg,#22c55e,#16a34a)">Sertifikat</MetaPillMobile>}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[3fr_1fr] gap-[22px]">
            <div className="relative rounded-[20px] overflow-hidden bg-black aspect-video">
              {heroVideoId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${heroVideoId}`}
                  title={activeVideoId ? `${firstLessons[activeLessonIdx]?.title}` : (modul1Video ? `Modul 1: ${allLessons[0]?.title}` : "Trailer kelas")}
                  className="absolute inset-0 w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : galleryImages.length > 0 ? (
                <img src={galleryImages[0]} alt={course.title} className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <BookOpen className="w-24 h-24 text-white/30" strokeWidth={1.5} />
                </div>
              )}
            </div>

            <div className="bg-white border border-[#eef2f7] rounded-[20px] p-[22px] shadow-[0_4px_18px_rgba(0,0,0,0.06)] flex flex-col">
              <h3 className="text-[17px] font-extrabold mb-4">{totalLessons} lessons ({fmtHours(totalMinutes)})</h3>
              {firstLessons.map((l, i) => {
                const vid = (l as any).videoYoutubeId || null;
                const isVideo = (l.type || '').toLowerCase().includes('video');
                const clickable = isVideo && !!vid;
                const isActive = i === activeLessonIdx && !!activeVideoId;
                return (
                <button
                  key={l.id}
                  onClick={() => { if (clickable) { setActiveVideoId(vid); setActiveLessonIdx(i); } }}
                  disabled={!clickable}
                  className={`w-full flex items-center gap-3 rounded-full pl-4 pr-5 py-3 text-[14px] font-bold mb-2.5 transition-all ${isActive ? 'bg-blue-600 text-white shadow-[0_8px_20px_rgba(37,99,235,0.3)]' : 'bg-[#eef2f7] hover:bg-[#e2e8f0] cursor-pointer'} ${!clickable ? 'opacity-60 cursor-default' : ''}`}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${isActive ? 'bg-white text-blue-600' : 'bg-slate-700 text-white'}`}>
                    <LessonTypeIcon type={l.type} />
                  </span>
                  <span className="truncate">{l.title}</span>
                  <span className={`ml-auto text-[13px] font-semibold shrink-0 ${isActive ? 'text-blue-100' : 'text-slate-500'}`}>{fmtLessonDuration(l.duration)}</span>
                </button>
                );
              })}
              {totalLessons > 4 && (
                <div className="flex items-center gap-3 bg-[#eef2f7] rounded-full pl-4 pr-5 py-3 text-[14px] font-bold text-slate-500 mb-2.5">
                  <span className="w-7 h-7 rounded-full bg-slate-400 text-white flex items-center justify-center shrink-0">
                    <Play size={13} className="fill-white ml-0.5" />
                  </span>
                  <span>{totalLessons - 4} more lessons</span>
                </div>
              )}
              {course.isEnrolled && course.progressPercent === 100 && course.certificateToken ? (
                <a
                  href={`/wallet/${course.certificateToken}`}
                  className="w-full mt-auto pt-0 cursor-pointer block"
                >
                  <span className="flex w-full items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-[15px] font-extrabold py-3.5 rounded-full shadow-[0_6px_18px_rgba(245,158,11,0.35)] transition-all mt-3">
                    <Award size={18} />
                    Lihat Sertifikat
                  </span>
                </a>
              ) : course.isEnrolled && onEnterPlayer ? (
                <button
                  onClick={onEnterPlayer}
                  className="w-full mt-auto pt-0 cursor-pointer"
                >
                  <span className="flex w-full items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white text-[15px] font-extrabold py-3.5 rounded-full shadow-[0_6px_18px_rgba(22,163,74,0.28)] transition-all mt-3">
                    Lanjutkan
                    <ArrowRight size={18} />
                  </span>
                </button>
              ) : (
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
              )}
            </div>
          </div>
        </div>
      </div>
      {/* ===== TAB ===== */}
      <div className="bg-white border-b border-[#eef2f7]">
        <div className="max-w-[1280px] mx-auto px-6 py-3">
          <div data-dtabstrip className="no-scrollbar flex gap-2 bg-[#f1f5f9] rounded-full p-1.5 w-fit max-w-full overflow-x-auto">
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
                className={`border-0 font-extrabold px-8 py-3 rounded-full cursor-pointer transition-all text-[15.5px] whitespace-nowrap shrink-0 max-sm:text-[13.5px] max-sm:px-[22px] max-sm:py-2.5 ${activeTab === t.id ? 'bg-[#0f172a] text-white shadow-[0_6px_16px_rgba(15,23,42,0.3)]' : 'bg-transparent text-slate-500 hover:text-[#0f172a]'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-6 pb-16">
        {/* ===== TENTANG ===== */}
        <section data-secid="tentang" className="pt-9 scroll-mt-[150px]">
          <div>
            <h2 className="text-[22px] font-extrabold text-[#1e293b] mb-[18px]">Tentang Kelas Ini</h2>
            {course.description ? (
              <p className="text-[18px] text-[#334155] font-semibold leading-[1.9] whitespace-pre-line mb-8">{course.description}</p>
            ) : (
              <p className="text-[18px] text-slate-400 font-semibold mb-8">Deskripsi kelas belum tersedia.</p>
            )}

            {/* Sampul Kelas — grid 3 kolom + lightbox */}
            <div className="mb-9">
              <h3 className="text-[22px] font-extrabold text-[#1e293b] mb-5">Sampul Kelas</h3>
              {galleryImages.length > 0 ? (
                <div className="grid grid-cols-3 gap-3.5">
                  {galleryImages.map((src, i) => (
                    <button
                      key={i}
                      onClick={() => setLightboxIdx(i)}
                      className="relative rounded-2xl overflow-hidden aspect-[16/10] group cursor-pointer border-0 p-0"
                    >
                      <img
                        src={src}
                        alt={`${course.title} - ${i + 1}`}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                        <Maximize2 size={22} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  className="rounded-2xl overflow-hidden relative aspect-[16/7] max-w-[280px] flex items-center justify-center"
                  style={{ background: gradientFor(course.id) }}
                >
                  <BookOpen className="absolute -right-6 -bottom-8 w-48 h-48 text-white/15 rotate-[-8deg]" strokeWidth={1} />
                  <div className="absolute top-0 left-0 w-40 h-40 bg-white/10 rounded-full -translate-x-1/2 -translate-y-1/2" />
                  <div className="absolute bottom-0 right-1/4 w-24 h-24 bg-white/10 rounded-full translate-y-1/2" />
                  <div className="relative text-center px-8">
                    <div className="text-white/90 font-black tracking-[0.25em] text-xs mb-3">INDOACADEMY</div>
                    <div className="text-white font-extrabold text-xl sm:text-2xl leading-snug max-w-[480px]">{course.title}</div>
                    {course.category?.name && (
                      <div className="inline-block mt-4 bg-white/20 backdrop-blur-sm text-white text-xs font-bold px-4 py-1.5 rounded-full">
                        {course.category.name}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Lightbox */}
            {lightboxIdx !== null && galleryImages[lightboxIdx] && (
              <div
                className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
                onClick={() => setLightboxIdx(null)}
              >
                <button
                  onClick={() => setLightboxIdx(null)}
                  className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  aria-label="Tutup"
                >
                  <X size={22} />
                </button>
                {galleryImages.length > 1 && (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); setLightboxIdx((lightboxIdx - 1 + galleryImages.length) % galleryImages.length); }}
                      className="absolute left-4 sm:left-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                      aria-label="Sebelumnya"
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setLightboxIdx((lightboxIdx + 1) % galleryImages.length); }}
                      className="absolute right-4 sm:right-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                      aria-label="Berikutnya"
                    >
                      <ChevronRight size={22} />
                    </button>
                  </>
                )}
                <img
                  src={galleryImages[lightboxIdx]}
                  alt={`${course.title} - ${lightboxIdx + 1}`}
                  className="w-[96vw] max-w-[1400px] max-h-[94vh] rounded-2xl object-contain shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/70 text-sm font-semibold">
                  {lightboxIdx + 1} / {galleryImages.length}
                </div>
              </div>
            )}

            {course.learningObjectives && course.learningObjectives.length > 0 && (
              <div className="mb-9">
                <h3 className="text-[22px] font-extrabold text-[#1e293b] mb-5">Poin Utama Kelas</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-[18px]">
                  {course.learningObjectives.map((obj, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-full bg-[#eef4ff] text-[#2563eb] flex items-center justify-center shrink-0">
                        <Check size={16} strokeWidth={3} />
                      </span>
                      <span className="text-[18px] text-[#334155] leading-[1.6] font-semibold pt-0.5">{obj}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(course as any).targetAudience && (course as any).targetAudience.length > 0 && (
              <div>
                <h3 className="text-[22px] font-extrabold text-[#1e293b] mb-5">Target Kelas</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-[18px]">
                  {(course as any).targetAudience.map((t: string, i: number) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-full bg-[#eef4ff] text-[#2563eb] flex items-center justify-center shrink-0">
                        <Check size={16} strokeWidth={3} />
                      </span>
                      <span className="text-[18px] text-[#334155] leading-[1.6] font-semibold pt-0.5">{t}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ===== KURIKULUM ===== */}
        <section data-secid="kurikulum" className="pt-9 scroll-mt-[150px]">
          <div>
            <h2 className="text-[22px] font-extrabold text-[#1e293b] mb-5">Kurikulum</h2>
            {sections.map((sec, si) => {
              const open = openSectionId === sec.id;
              const sectionLocked = !course.isEnrolled && si > 0;
              const visibleLessons = sec.lessons.filter((l) => {
                // Guest: di section 1 hanya tampilkan video, non-video di-hidden
                if (!course.isEnrolled && si === 0 && !isVideoType(l.type)) return false;
                return true;
              });
              return (
                <div key={sec.id} className="border border-[#eef2f7] rounded-[20px] mb-5 overflow-hidden bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenSectionId(open ? null : sec.id)}
                    className="w-full flex items-center gap-4 px-7 py-6 cursor-pointer bg-white border-0 text-left hover:bg-slate-50 transition-colors"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#eef2f7] text-[#1e293b] text-[20px] font-extrabold flex items-center justify-center shrink-0">
                      {si + 1}
                    </span>
                    <span className="text-[19px] font-extrabold text-[#1e293b] flex-1">{sec.title}</span>
                    <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                      <ChevronDown size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  <div
                    className="overflow-hidden transition-all duration-300 ease-in-out"
                    style={{ maxHeight: open ? '2000px' : '0px', opacity: open ? 1 : 0 }}
                  >
                    <div className="px-7 pb-6">
                      {visibleLessons.map((l) => {
                        const locked = sectionLocked;
                        const vid = (l as any).videoYoutubeId || null;
                        const clickable = !locked && isVideoType(l.type) && !!vid;
                        const handleClick = () => {
                          if (locked) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
                          if (clickable) {
                            const idx = allLessons.findIndex((al) => al.id === l.id);
                            setActiveVideoId(vid);
                            setActiveLessonIdx(idx >= 0 ? idx : 0);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }
                        };
                        const dur = isVideoType(l.type)
                          ? fmtLessonDuration(l.duration)
                          : l.type === 'quiz' ? '10 soal' : fmtLessonDuration(l.duration);
                        return (
                          <div
                            key={l.id}
                            onClick={handleClick}
                            title={locked ? 'Ikuti kelas untuk membuka materi ini' : undefined}
                            className={`group relative flex items-center gap-3.5 px-2 py-4 border-b border-[#f8fafc] last:border-0 rounded-xl transition-colors ${clickable ? 'cursor-pointer hover:bg-[#f8fafc]' : locked ? 'cursor-pointer' : ''}`}
                          >
                            <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${locked ? 'bg-[#f1f5f9] text-[#cbd5e1]' : 'bg-[#1e293b] text-white'}`}>
                              {locked ? <PremiumLock size={15} /> : lessonIcon(l.type, 13)}
                            </span>
                            <span className={`text-[18px] font-semibold flex-1 truncate ${locked ? 'text-[#475569]' : 'text-[#1e293b]'}`}>{l.title}</span>
                            <span className={`text-[12px] font-bold px-3.5 py-[5px] rounded-full whitespace-nowrap ${lessonBadgeClass(l.type)}`}>
                              {lessonTypeLabel(l.type)}
                            </span>
                            <span className="text-[14.5px] font-bold text-[#1e293b] min-w-[48px] text-right">{dur}</span>
                            {locked && (
                              <span className="absolute bottom-full left-1/2 -translate-x-1/2 translate-y-[-8px] bg-[#0f172a] text-white text-[12.5px] font-semibold px-4 py-2.5 rounded-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-10">
                                Ikuti kelas untuk membuka materi ini
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===== INSTRUKTUR ===== */}
        <section data-secid="instruktur" className="pt-9 scroll-mt-[150px]">
          <div>
            <h2 className="text-[22px] font-extrabold text-[#1e293b] mb-5">Belajar dengan Ahli</h2>
            {course.instructor ? (
              <div className="max-w-[400px]">
                <div className="bg-white border border-[#eef2f7] rounded-[28px] p-9 sm:p-10 shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
                  <div className="flex gap-[22px] items-center mb-8">
                    <div className="w-24 h-24 rounded-full shrink-0 overflow-hidden" style={{ border: '2.5px solid #1d4ed8', padding: '3px' }}>
                      {instructorAvatar ? (
                        <img src={instructorAvatar} alt={cleanName(course.instructor.name)} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <div className="w-full h-full rounded-full bg-[#dbeafe] text-[#1d4ed8] text-3xl font-extrabold flex items-center justify-center">
                          {cleanName(course.instructor.name).charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[23px] font-extrabold text-[#1e293b] tracking-[-0.01em] leading-tight mb-1.5">{cleanName(course.instructor.name)}</div>
                      <div className="text-[16px] text-[#94a3b8] font-medium">Instruktur IndoAcademy</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 mb-8">
                    <PremiumStar size={26} />
                    <PremiumStar size={26} />
                    <PremiumStar size={26} />
                    <PremiumStar size={26} />
                    <PremiumStar size={26} />
                    <span className="text-[20px] font-bold text-[#1e293b] ml-2.5">
                      ({avgRating > 0 ? avgRating.toFixed(1).replace('.', ',') : '5,0'})
                    </span>
                  </div>

                  <Link
                    href={profileUrl(course.instructor)}
                    className="block w-full bg-[#eef2f7] rounded-full py-[18px] text-[17px] font-extrabold text-[#1e293b] text-center hover:bg-[#e2e8f0] transition-colors tracking-[-0.01em] no-underline"
                  >
                    View Profile
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Instruktur belum ditetapkan untuk kelas ini.</p>
            )}
          </div>
        </section>

        {/* ===== ULASAN ===== */}
        <section data-secid="ulasan" className="pt-9 pb-[50px] scroll-mt-[150px]">
          <div>
            <h2 className="text-[22px] font-extrabold text-[#1e293b] mb-2">Ulasan Siswa</h2>
            <p className="text-[18px] text-[#334155] font-semibold mb-6">Ulasan dari siswa yang telah menyelesaikan kelas ini</p>

            {reviewsLoading ? (
              <div className="py-10 text-center text-slate-400 text-sm font-medium">Memuat ulasan...</div>
            ) : (
              <>
                {/* Filter pills - selalu tampil */}
                <div className="flex gap-3 mb-7 flex-wrap">
                  <button
                    onClick={() => setRatingFilter(0)}
                    className={`border-0 rounded-full px-6 py-2.5 text-[18px] font-extrabold cursor-pointer transition-all ${ratingFilter === 0 ? 'bg-[#1e293b] text-white' : 'bg-[#eef2f7] text-[#1e293b] hover:bg-[#e2e8f0]'}`}
                  >
                    Semua
                  </button>
                  {[5, 4, 3, 2, 1].map((s) => (
                    <button
                      key={s}
                      onClick={() => setRatingFilter(s)}
                      className={`border-0 rounded-full px-5 py-2.5 text-[18px] font-extrabold cursor-pointer transition-all flex items-center gap-1.5 ${ratingFilter === s ? 'bg-[#1e293b] text-white' : 'bg-[#eef2f7] text-[#1e293b] hover:bg-[#e2e8f0]'}`}
                    >
                      <Star size={18} className="fill-amber-400 text-amber-400" /> {s}
                    </button>
                  ))}
                </div>

                {/* Cards grid / empty filtered */}
                {filtered.length === 0 ? (
                  <div className="p-10 rounded-3xl border border-slate-200/80 text-center bg-white mb-7">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-2">
                      <Star size={22} />
                    </div>
                    <h4 className="text-[17px] font-extrabold">{reviews.length === 0 ? 'Belum ada ulasan' : 'Belum ada ulasan dengan rating ini'}</h4>
                    <p className="text-[14px] text-slate-500 font-medium mt-1.5">{reviews.length === 0 ? 'Ulasan dari siswa yang telah menyelesaikan kelas akan tampil di sini.' : 'Coba pilih rating lain atau lihat semua ulasan.'}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-7 items-start">
                    {visible.map((r) => (
                      <ReviewCard key={r.id} review={r} />
                    ))}
                  </div>
                )}

                {visibleCount < filtered.length && (
                  <div className="text-center">
                    <button
                      onClick={() => setVisibleCount((vc) => vc + 4)}
                      className="bg-[#eef2f7] border-0 rounded-full px-12 py-[18px] text-[17px] font-extrabold text-[#1e293b] cursor-pointer hover:bg-[#e2e8f0] transition-colors"
                    >
                      Lihat Ulasan Lainnya
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
        {/* ===== RECOMMENDED FOR YOU ===== */}
        {otherCourses.length > 0 && (
          <section className="pt-2 pb-[50px] mt-[80px]">
            <h2 className="text-[28px] font-extrabold text-[#1e293b] mb-2 tracking-[-0.02em]">Recommended for You</h2>
            <p className="text-[18px] text-[#334155] font-semibold mb-6">Kelas lain yang mungkin kamu suka</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {otherCourses.map((oc) => (
                <a
                  key={oc.id}
                  href={`/kelas/${oc.slug || oc.id}`}
                  className="bg-white rounded-[20px] overflow-hidden border border-[#E8EEF7] shadow-[0_8px_24px_rgba(15,35,80,0.06)] hover:shadow-[0_18px_44px_rgba(15,35,80,0.12)] hover:-translate-y-1 transition-all flex flex-col group cursor-pointer no-underline"
                >
                  <div
                    className="relative h-[190px] overflow-hidden flex-shrink-0"
                    style={oc.thumbnailPath ? undefined : { background: gradientFor(oc.id) }}
                  >
                    {oc.thumbnailPath ? (
                      <img
                        src={thumbUrl(oc.thumbnailPath)}
                        alt={oc.title}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <BookOpen
                        className="absolute -right-4 -bottom-5 w-32 h-32 text-white/20 rotate-[-8deg]"
                        strokeWidth={1.5}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10 pointer-events-none" />
                    {oc.categoryName && (
                      <span className="absolute top-3 right-3 bg-white/95 text-[#0B2447] text-[10.5px] font-extrabold px-3 py-1.5 rounded-full z-10">
                        {oc.categoryName}
                      </span>
                    )}
                    {oc.previewYoutubeId && (
                      <>
                        <div className="absolute inset-0 bg-[#0B2447]/0 group-hover:bg-[#0B2447]/25 transition-colors pointer-events-none" />
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setTrailerCourse({ title: oc.title, youtubeId: oc.previewYoutubeId! });
                          }}
                          aria-label="Putar trailer"
                          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-white flex items-center justify-center opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200 shadow-[0_12px_30px_rgba(0,0,0,0.3)] hover:bg-blue-50 z-10 cursor-pointer"
                        >
                          <Play size={24} className="text-blue-600 ml-1" fill="currentColor" />
                        </button>
                      </>
                    )}
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    {oc.tenantName && (
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-400 mb-2">
                        <Building2 size={14} className="flex-shrink-0" />
                        <span className="truncate">{oc.tenantName}</span>
                      </div>
                    )}
                    <h3 className="text-[19px] font-extrabold text-[#0B2447] leading-snug tracking-tight line-clamp-2 mb-3">
                      {oc.title}
                    </h3>
                    <div className="flex items-center gap-3.5 text-sm text-slate-500 font-semibold flex-wrap mb-4">
                      {oc.reviewCount > 0 && (
                        <span className="flex items-center gap-1.5">
                          <Star size={15} className="fill-amber-400 text-amber-400 flex-shrink-0" />
                          {oc.avgRating.toFixed(1).replace('.', ',')} ({oc.reviewCount})
                        </span>
                      )}
                      <span className="flex items-center gap-1.5">
                        <Clock size={15} className="text-slate-400 flex-shrink-0" />
                        {Math.round((oc.estimatedDuration || 0) / 60)} Jam
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Users size={15} className="text-slate-400 flex-shrink-0" />
                        {fmtNum(oc.enrollmentCount)} siswa
                      </span>
                    </div>
                    {(() => {
                      const st = recStatus[oc.id];
                      const joining = recJoining[oc.id];
                      if (st?.enrolled && st.certificateToken) {
                        return (
                          <a
                            href={`/wallet/${st.certificateToken}`}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full py-3 rounded-[13px] bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-[15px] shadow-[0_8px_18px_rgba(245,158,11,0.35)] transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
                          >
                            <Award size={16} />
                            <span>Lihat Sertifikat</span>
                          </a>
                        );
                      }
                      if (st?.enrolled) {
                        return (
                          <a
                            href={`/kelas/${oc.slug || oc.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full py-3 rounded-[13px] bg-green-600 hover:bg-green-700 text-white font-extrabold text-[15px] shadow-[0_8px_18px_rgba(22,163,74,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
                          >
                            <span>Lanjut Belajar</span>
                            <ArrowRight size={16} />
                          </a>
                        );
                      }
                      return (
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleRecJoin(oc.id, oc.slug); }}
                          disabled={joining}
                          className="w-full py-3 rounded-[13px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-[15px] shadow-[0_8px_18px_rgba(37,99,235,0.28)] transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
                        >
                          {joining ? <Loader2 size={16} className="animate-spin" /> : null}
                          <span>{user ? 'Ikuti Kelas' : 'Lihat Detail'}</span>
                          {!joining && <ArrowRight size={16} />}
                        </button>
                      );
                    })()}
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* ===== CTA ===== */}
        
      </div>

      <PublicFooter />

      {/* Trailer modal */}
      {trailerCourse && (
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          style={{ background: 'rgba(11,36,71,0.65)', backdropFilter: 'blur(4px)' }}
          onClick={() => setTrailerCourse(null)}
        >
          <div
            className="bg-white rounded-[20px] overflow-hidden w-full max-w-[860px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-extrabold text-[#0B2447] text-[17px] truncate">Trailer Kelas — {trailerCourse.title}</h3>
              <button
                onClick={() => setTrailerCourse(null)}
                className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${trailerCourse.youtubeId}?autoplay=1&rel=0`}
                title="Trailer kelas"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}






