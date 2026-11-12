"use client";
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import LexkitEditor from '@/components/LexkitEditor';
import SearchableSelect from '@/components/SearchableSelect';
import api from '@/lib/api';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  ArrowLeft,
  Users,
  BookOpen,
  Eye,
  Layers,
  ClipboardList,
  ChevronDown,
  Play,
  FileText,
  HelpCircle,
  PenTool,
  Globe,
  Building2,
  EyeOff,
  AlertCircle,
  Zap,
  Plus,
  X,
  Check,
  Star,
  Tag,
  Edit3,
  Trash2,
  ChevronUp,
  Video,
  Clock,
  GripVertical,
  CheckCircle2,
  Folder,
  Link2,
  Lock,
  Search,
  Loader2,
  NotebookPen,
  Copy,
  Download,
  ExternalLink,
  Type,
  Target,
  RotateCcw,
  Award,
} from 'lucide-react';

const TABS = [
  { key: 'silabus', label: 'Silabus' },
  { key: 'siswa', label: 'Siswa' },
  { key: 'tugas', label: 'Tugas' },
  { key: 'pengaturan', label: 'Pengaturan' },
];

interface Lesson {
  id: string;
  title: string;
  slug?: string;
  type: string;
  description?: string | null;
  content?: string | null;
  videoYoutubeId?: string | null;
  duration?: number | null;
  order?: number;
}

interface Section {
  id: string;
  title: string;
  lessons: Lesson[];
}

interface ManageCourse {
  id: string;
  title: string;
  slug?: string;
  description?: string | null;
  visibility?: string;
  thumbnailPath?: string | null;
  instructorId?: string | null;
  sections?: Section[];
  _count?: { courseEnrollments?: number };
  learningObjectives?: string[];
  prerequisites?: string[];
  level?: string;
  categoryId?: string | null;
  estimatedDuration?: number;
}

function resolveFileUrl(path?: string | null): string {
  if (!path) return '';
  return path.startsWith('http')
    ? path
    : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${path}`;
}

function lessonIcon(type: string, size = 14) {
  const t = (type || '').toLowerCase();
  if (t === 'video') return <Play size={size} className="text-blue-600" fill="currentColor" />;
  if (t === 'quiz') return <HelpCircle size={size} className="text-amber-600" />;
  if (t === 'assignment' || t === 'tugas') return <PenTool size={size} className="text-purple-600" />;
  return <FileText size={size} className="text-emerald-600" />;
}

function lessonTypeLabel(type: string): string {
  const t = (type || '').toLowerCase();
  if (t === 'video') return 'Video';
  if (t === 'quiz') return 'Kuis';
  if (t === 'assignment' || t === 'tugas') return 'Tugas';
  return 'Ebook';
}

function lessonBadgeClass(type: string): string {
  const t = (type || '').toLowerCase();
  if (t === 'video') return 'bg-blue-100 text-blue-700';
  if (t === 'quiz') return 'bg-amber-100 text-amber-700';
  if (t === 'assignment' || t === 'tugas') return 'bg-purple-100 text-purple-700';
  return 'bg-emerald-100 text-emerald-700';
}


// ================= TAB SISWA =================

const SISWA_AVATAR_COLORS = [
  '#2563eb', '#7c3aed', '#059669', '#d97706',
  '#dc2626', '#0891b2', '#db2777', '#4f46e5',
];

function siswaAvatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h += name.charCodeAt(i);
  return SISWA_AVATAR_COLORS[h % SISWA_AVATAR_COLORS.length];
}

function SiswaAvatar({
  name,
  avatarPath,
  sizeClass,
  textClass,
}: {
  name: string;
  avatarPath?: string | null;
  sizeClass: string;
  textClass: string;
}) {
  const [imgError, setImgError] = useState(false);
  const src = avatarPath
    ? avatarPath.startsWith('http')
      ? avatarPath
      : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${avatarPath}`
    : null;
  if (!src || imgError) {
    return (
      <span
        className={`${sizeClass} rounded-full text-white font-bold ${textClass} flex items-center justify-center shrink-0`}
        style={{ backgroundColor: siswaAvatarColor(name) }}
      >
        {name.charAt(0).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      className={`${sizeClass} rounded-full object-cover shrink-0`}
      onError={() => setImgError(true)}
    />
  );
}

function fmtDateId(d: string | null | undefined): string {
  if (!d) return '-';
  try {
    return new Date(d).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '-';
  }
}

function fmtRelative(d: string | null | undefined): string {
  if (!d) return '';
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Kemarin';
  if (days < 30) return `${days} hari lalu`;
  return fmtDateId(d);
}

function score10(v: number | null | undefined): string {
  if (v === null || v === undefined) return '-';
  return String(parseFloat((v / 10).toFixed(1)));
}

type SiswaStatus = 'done' | 'active' | 'late' | 'idle';

const SISWA_STATUS_META: Record<SiswaStatus, { label: string; badge: string }> = {
  done: { label: 'Selesai', badge: 'bg-emerald-100 text-emerald-700' },
  active: { label: 'Aktif', badge: 'bg-blue-100 text-blue-700' },
  late: { label: 'Tertinggal', badge: 'bg-amber-100 text-amber-700' },
  idle: { label: 'Belum Mulai', badge: 'bg-slate-100 text-slate-500' },
};

interface SiswaItem {
  userId: string;
  name: string;
  email: string;
  avatarPath?: string | null;
  progressPercent: number;
  enrolledAt: string;
  completedAt?: string | null;
  lastActivityAt?: string | null;
  status: SiswaStatus;
}

interface SiswaSummary {
  total: number;
  done: number;
  active: number;
  late: number;
  idle: number;
}

const STATUS_OPTIONS: { key: 'all' | SiswaStatus; label: string }[] = [
  { key: 'all', label: 'Semua Status' },
  { key: 'done', label: 'Selesai' },
  { key: 'active', label: 'Aktif' },
  { key: 'late', label: 'Tertinggal' },
  { key: 'idle', label: 'Belum Mulai' },
];

const SORT_OPTIONS: { key: 'new' | 'old' | 'name' | 'prog'; label: string; btn: string }[] = [
  { key: 'new', label: 'Terbaru', btn: 'Urutkan: Terbaru' },
  { key: 'name', label: 'Nama A-Z', btn: 'Urutkan: Nama A-Z' },
  { key: 'prog', label: 'Progress Tertinggi', btn: 'Urutkan: Progress Tertinggi' },
  { key: 'old', label: 'Terlama', btn: 'Urutkan: Terlama' },
];

const PAGE_SIZE = 10;

function SiswaPanel({ courseId }: { courseId: string }) {
  const [items, setItems] = useState<SiswaItem[]>([]);
  const [summary, setSummary] = useState<SiswaSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SiswaStatus>('all');
  const [sortBy, setSortBy] = useState<'new' | 'old' | 'name' | 'prog'>('new');
  const [openDD, setOpenDD] = useState<'status' | 'sort' | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [detailUser, setDetailUser] = useState<SiswaItem | null>(null);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    api
      .get(`/courses/${courseId}/students`, { params: { limit: 1000 } })
      .then((r) => {
        if (cancelled) return;
        setItems(Array.isArray(r.data?.items) ? r.data.items : []);
        setSummary(r.data?.summary ?? null);
      })
      .catch(() => {
        if (!cancelled) setErr('Gagal memuat daftar siswa.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setOpenDD(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items.filter(
      (s) =>
        (statusFilter === 'all' || s.status === statusFilter) &&
        (!q || s.name.toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q)),
    );
    list = [...list];
    if (sortBy === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'prog') list.sort((a, b) => b.progressPercent - a.progressPercent);
    else if (sortBy === 'old')
      list.sort((a, b) => new Date(a.enrolledAt).getTime() - new Date(b.enrolledAt).getTime());
    else
      list.sort((a, b) => new Date(b.enrolledAt).getTime() - new Date(a.enrolledAt).getTime());
    return list;
  }, [items, query, statusFilter, sortBy]);

  const total = summary?.total ?? items.length;
  const statusLabel = STATUS_OPTIONS.find((o) => o.key === statusFilter)?.label ?? 'Semua Status';
  const sortLabel = SORT_OPTIONS.find((o) => o.key === sortBy)?.btn ?? 'Urutkan: Terbaru';

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 p-12 shadow-[0_4px_25px_rgba(0,0,0,0.03)] flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-[0_4px_25px_rgba(0,0,0,0.03)]">
        <h3 className="text-xl font-black tracking-tight text-slate-900">Siswa Terdaftar ({total})</h3>
        <p className="text-sm font-medium text-slate-500 mt-1.5">Pantau progress belajar setiap siswa di kelas ini.</p>

        {err && (
          <div className="mt-5 bg-red-50 border border-red-100 text-red-700 text-sm font-semibold rounded-xl px-4 py-3">
            {err}
          </div>
        )}

        {total === 0 && !err ? (
          <div className="text-center py-12">
            <Users size={36} className="mx-auto text-slate-300 mb-3" />
            <p className="font-bold text-slate-700 mb-1">Belum ada siswa terdaftar</p>
            <p className="text-sm text-slate-500">Daftar detail siswa akan tampil di sini.</p>
          </div>
        ) : (
          <>
            {/* Mini stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 mb-5">
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-slate-900">{summary?.total ?? 0}</div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Total Siswa</div>
              </div>
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-emerald-600">{summary?.done ?? 0}</div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Selesai 100%</div>
              </div>
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-blue-600">{summary?.active ?? 0}</div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Sedang Belajar</div>
              </div>
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-amber-600">{summary?.idle ?? 0}</div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Belum Mulai</div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap gap-3 mb-5" ref={ddRef}>
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  size={19}
                  className="absolute left-[18px] top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisible(PAGE_SIZE);
                  }}
                  placeholder="Cari nama atau email siswa..."
                  className="w-full bg-slate-50/90 hover:bg-slate-50 focus:bg-white border border-slate-300 focus:border-blue-600 rounded-2xl px-5 py-4 pl-[50px] text-base font-bold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all"
                />
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDD(openDD === 'status' ? null : 'status')}
                  className={`flex items-center gap-2.5 px-5 py-4 border rounded-2xl text-[15px] font-bold bg-white transition-all ${
                    openDD === 'status'
                      ? 'border-blue-600 shadow-[0_0_0_4px_rgba(59,130,246,0.15)]'
                      : 'border-slate-300 hover:border-blue-600 hover:bg-slate-50/90'
                  } text-slate-700`}
                >
                  <span>{statusLabel}</span>
                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform ${openDD === 'status' ? 'rotate-180' : ''}`}
                  />
                </button>
                {openDD === 'status' && (
                  <div className="absolute right-0 top-[calc(100%+8px)] min-w-[220px] bg-white border border-slate-200 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1.5 z-50">
                    {STATUS_OPTIONS.map((o) => {
                      const active = statusFilter === o.key;
                      return (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => {
                            setStatusFilter(o.key);
                            setVisible(PAGE_SIZE);
                            setOpenDD(null);
                          }}
                          className={`flex items-center gap-2.5 w-full px-3.5 py-[11px] text-sm font-bold rounded-lg text-left ${
                            active ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {o.label}
                          {active && <Check size={14} className="ml-auto" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDD(openDD === 'sort' ? null : 'sort')}
                  className={`flex items-center gap-2.5 px-5 py-4 border rounded-2xl text-[15px] font-bold bg-white transition-all ${
                    openDD === 'sort'
                      ? 'border-blue-600 shadow-[0_0_0_4px_rgba(59,130,246,0.15)]'
                      : 'border-slate-300 hover:border-blue-600 hover:bg-slate-50/90'
                  } text-slate-700`}
                >
                  <span>{sortLabel}</span>
                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform ${openDD === 'sort' ? 'rotate-180' : ''}`}
                  />
                </button>
                {openDD === 'sort' && (
                  <div className="absolute right-0 top-[calc(100%+8px)] min-w-[220px] bg-white border border-slate-200 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1.5 z-50">
                    {SORT_OPTIONS.map((o, idx) => {
                      const active = sortBy === o.key;
                      return (
                        <React.Fragment key={o.key}>
                          {idx === 3 && <div className="h-px bg-slate-100 my-1.5 mx-2" />}
                          <button
                            type="button"
                            onClick={() => {
                              setSortBy(o.key);
                              setOpenDD(null);
                            }}
                            className={`flex items-center gap-2.5 w-full px-3.5 py-[11px] text-sm font-bold rounded-lg text-left ${
                              active ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {o.label}
                            {active && <Check size={14} className="ml-auto" />}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Tabel */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left text-xs font-extrabold text-slate-500 uppercase tracking-wider border-b-2 border-slate-100">
                    <th className="py-3 px-3 w-11">No</th>
                    <th className="py-3 px-3">Siswa</th>
                    <th className="py-3 px-3">Progress</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Bergabung</th>
                    <th className="py-3 px-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, visible).map((s, i) => {
                    const meta = SISWA_STATUS_META[s.status] ?? SISWA_STATUS_META.active;
                    return (
                      <tr
                        key={s.userId}
                        onClick={() => setDetailUser(s)}
                        className="border-b border-slate-100 last:border-0 hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-4 px-3 font-bold text-slate-500">{i + 1}</td>
                        <td className="py-4 px-3">
                          <div className="flex items-center gap-3">
                            <SiswaAvatar name={s.name} avatarPath={s.avatarPath} sizeClass="w-10 h-10" textClass="text-sm" />
                            <div>
                              <div className="text-[15px] font-extrabold text-slate-800">{s.name}</div>
                              <div className="text-[13px] font-medium text-slate-500">{s.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-2 w-[120px] bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  s.progressPercent >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                                }`}
                                style={{ width: `${s.progressPercent}%` }}
                              />
                            </div>
                            <span className="font-bold text-[13px] text-slate-700 min-w-[40px]">
                              {s.progressPercent}%
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-3">
                          <span
                            className={`text-[11.5px] font-extrabold px-[13px] py-[6px] rounded-full whitespace-nowrap ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-4 px-3 text-[13px] text-slate-500 whitespace-nowrap">
                          {fmtDateId(s.enrolledAt)}
                        </td>
                        <td className="py-4 px-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailUser(s);
                            }}
                            className="px-5 py-[9px] rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[13.5px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.25)] transition-all"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length === 0 && (
              <p className="text-center text-sm text-slate-400 font-semibold py-8">
                Tidak ada siswa yang cocok dengan filter.
              </p>
            )}

            {/* Muat lebih banyak */}
            <div className="flex justify-center mt-5">
              <button
                type="button"
                disabled={visible >= filtered.length}
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="inline-flex items-center gap-2 px-10 py-[13px] border-[1.5px] border-slate-300 bg-white rounded-full text-[15px] font-bold text-slate-900 shadow-[0_6px_18px_rgba(15,23,42,0.07)] hover:border-blue-600 hover:text-blue-600 disabled:opacity-55 disabled:hover:border-slate-300 disabled:hover:text-slate-900 disabled:cursor-default transition-all"
              >
                {visible >= filtered.length ? 'Semua siswa sudah ditampilkan' : 'Muat Lebih Banyak'}
              </button>
            </div>
          </>
        )}
      </div>

      {detailUser && (
        <SiswaDetailModal
          courseId={courseId}
          siswa={detailUser}
          onClose={() => setDetailUser(null)}
        />
      )}
    </>
  );
}

function SiswaDetailModal({
  courseId,
  siswa,
  onClose,
}: {
  courseId: string;
  siswa: SiswaItem;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'ringkasan' | 'kuis' | 'tugas' | 'aktivitas'>('ringkasan');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/courses/${courseId}/students/${siswa.userId}/progress`)
      .then((r) => {
        if (!cancelled) setData(r.data);
      })
      .catch(() => {
        if (!cancelled) setErr(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, siswa.userId]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const tabs: { key: 'ringkasan' | 'kuis' | 'tugas' | 'aktivitas'; label: string }[] = [
    { key: 'ringkasan', label: 'Ringkasan' },
    { key: 'kuis', label: 'Kuis' },
    { key: 'tugas', label: 'Tugas' },
    { key: 'aktivitas', label: 'Aktivitas' },
  ];

  const quizCount = data?.quizzes?.length ?? 0;

  return (
    <div
      className="fixed inset-0 z-[200] bg-[rgba(15,23,42,0.5)] overflow-y-auto p-5 flex items-start justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-[24px] max-w-[720px] w-full my-10 shadow-[0_30px_80px_rgba(0,0,0,0.25)] overflow-hidden">
        {/* Header */}
        <div className="px-7 py-6 border-b border-slate-100 flex items-center gap-4">
          <SiswaAvatar name={siswa.name} avatarPath={siswa.avatarPath} sizeClass="w-14 h-14" textClass="text-xl" />
          <div className="min-w-0">
            <div className="text-xl font-black tracking-tight text-slate-900 truncate">{siswa.name}</div>
            <div className="text-[13.5px] font-medium text-slate-500 mt-0.5">
              {siswa.email} · Bergabung {fmtDateId(siswa.enrolledAt)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="ml-auto w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex gap-1.5 px-7 pt-3.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-5 py-[10px] rounded-full text-sm font-extrabold transition-all ${
                tab === t.key ? 'bg-[#0f172a] text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-7 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={28} className="animate-spin text-blue-600" />
            </div>
          ) : err || !data ? (
            <p className="text-sm text-red-600 font-semibold text-center py-8">
              Gagal memuat detail siswa.
            </p>
          ) : (
            <>
              {tab === 'ringkasan' && (
                <>
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-[18px] text-center">
                      <div
                        className={`text-[22px] font-black tracking-tight ${
                          data.progressPercent >= 100 ? 'text-emerald-600' : 'text-blue-600'
                        }`}
                      >
                        {data.progressPercent}%
                      </div>
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Progress</div>
                    </div>
                    <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-[18px] text-center">
                      <div className="text-[22px] font-black tracking-tight text-slate-900">
                        {score10(data.avgQuizScore)}
                      </div>
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Rata-rata Kuis</div>
                    </div>
                    <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-[18px] text-center">
                      <div className="text-[22px] font-black tracking-tight text-slate-900">
                        {data.completedLessons}/{data.totalLessons}
                      </div>
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Materi Selesai</div>
                    </div>
                  </div>

                  <h4 className="text-base font-black text-slate-900 mb-3.5">Progress per Bab</h4>
                  {data.sections && data.sections.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {data.sections.map((sec: any) => {
                        const pct = sec.progressPercent;
                        return (
                          <div
                            key={sec.id}
                            className="flex items-center gap-3 bg-slate-50/90 border border-slate-100 rounded-[14px] px-4 py-3"
                          >
                            <span
                              className={`w-[38px] h-[38px] rounded-full text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                                pct >= 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-blue-600' : 'bg-[#cbd5e1]'
                              }`}
                            >
                              {pct >= 100 ? <Check size={14} strokeWidth={3} /> : pct}
                            </span>
                            <div className="min-w-0">
                              <div
                                className={`text-[13.5px] font-extrabold truncate ${
                                  pct === 0 ? 'text-slate-400' : 'text-slate-800'
                                }`}
                              >
                                {sec.title}
                              </div>
                              <div
                                className={`text-[11px] font-semibold ${
                                  pct >= 100
                                    ? 'text-emerald-600'
                                    : pct > 0
                                    ? 'text-blue-600'
                                    : 'text-slate-400'
                                }`}
                              >
                                {pct >= 100 ? 'Selesai' : pct > 0 ? 'Sedang berjalan' : 'Belum mulai'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 font-semibold">Belum ada bab di kelas ini.</p>
                  )}
                </>
              )}

              {tab === 'kuis' && (
                <div>
                  {(!data.quizzes || data.quizzes.length === 0) && (
                    <p className="text-[13px] text-slate-400 font-semibold py-1">
                      Belum ada kuis yang dikerjakan.
                    </p>
                  )}
                  {(data.quizzes ?? []).map((q: any) => {
                    const s10 = Number(q.score) / 10;
                    return (
                      <div
                        key={q.quizId}
                        className="flex items-center gap-3 bg-slate-50/90 border border-slate-100 rounded-[14px] px-4 py-[13px] mb-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-slate-800 truncate">
                            {q.title}
                          </div>
                          <div className="text-[11.5px] text-slate-500 font-semibold mt-0.5">
                            {q.correctCount}/{q.totalQuestions} soal benar
                          </div>
                        </div>
                        <div className="ml-auto flex items-center gap-2 shrink-0">
                          {q.isLate && (
                            <span className="inline-flex text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Terlambat
                            </span>
                          )}
                          <div
                            className={`text-[15px] font-extrabold ${
                              s10 >= 8 ? 'text-emerald-600' : s10 >= 6 ? 'text-amber-600' : 'text-red-600'
                            }`}
                          >
                            {score10(Number(q.score))}/10
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'tugas' && (
                <div>
                  {(!data.assignments || data.assignments.length === 0) && (
                    <p className="text-[13px] text-slate-400 font-semibold py-1">
                      Belum ada tugas yang dikumpulkan.
                    </p>
                  )}
                  {(data.assignments ?? []).map((a: any) => (
                    <div
                      key={a.assignmentId}
                      className="flex items-center gap-3 bg-slate-50/90 border border-slate-100 rounded-[14px] px-4 py-[13px] mb-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-800 truncate">
                          {a.title}
                        </div>
                        <div className="text-[11.5px] text-slate-500 font-semibold mt-0.5">
                          {a.status === 'graded'
                            ? `Sudah dinilai · ${a.score}/${a.maxGrade}`
                            : 'Menunggu dinilai'}
                        </div>
                      </div>
                      <span
                        className={`ml-auto text-[11px] font-extrabold px-3 py-[5px] rounded-full whitespace-nowrap shrink-0 ${
                          a.status === 'graded'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {a.status === 'graded' ? 'Dinilai' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'aktivitas' && (
                <div>
                  {(!data.activities || data.activities.length === 0) && (
                    <p className="text-[13px] text-slate-400 font-semibold py-1">
                      Belum ada aktivitas tercatat.
                    </p>
                  )}
                  {(data.activities ?? []).map((a: any, i: number) => (
                    <div
                      key={i}
                      className="flex gap-3 py-[11px] border-b border-slate-50 last:border-0 text-[15px]"
                    >
                      <span className="w-2 h-2 rounded-full bg-blue-600 mt-[7px] shrink-0" />
                      <div className="text-slate-700">{a.text}</div>
                      <div className="text-slate-400 text-[13px] ml-auto whitespace-nowrap">
                        {fmtRelative(a.at)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ================= TAB TUGAS =================

interface TugasItem {
  id: string;
  title: string;
  dueDate: string | null;
  maxGrade: number;
  createdAt: string;
  lessonTitle?: string | null;
  sectionTitle?: string | null;
  submittedCount: number;
  pendingCount: number;
  gradedCount: number;
  avgGrade: number | null;
  totalStudents: number;
}

interface TugasSummary {
  totalAssignments: number;
  totalPending: number;
  totalGraded: number;
  overallAvg: number | null;
  totalStudents: number;
}

interface SubmissionItem {
  id: string;
  user: { id: string; name: string; avatarPath?: string | null };
  submittedAt: string;
  status: 'pending' | 'graded' | 'revision_required';
  isLate?: boolean;
  grade: number | null;
  mentorFeedback?: string | null;
  linkUrl?: string | null;
  textAnswer?: string | null;
  filePath?: string | null;
}

type TugasFilter = 'all' | 'pending' | 'done' | 'empty';
type TugasSort = 'new' | 'pending' | 'name' | 'avg';

const TUGAS_FILTER_OPTIONS: { key: TugasFilter; label: string }[] = [
  { key: 'all', label: 'Semua Status' },
  { key: 'pending', label: 'Ada yang Menunggu' },
  { key: 'done', label: 'Semua Dinilai' },
  { key: 'empty', label: 'Belum Ada Submission' },
];

const TUGAS_SORT_OPTIONS: { key: TugasSort; label: string; btn: string }[] = [
  { key: 'new', label: 'Terbaru', btn: 'Urutkan: Terbaru' },
  { key: 'pending', label: 'Pending Terbanyak', btn: 'Urutkan: Pending Terbanyak' },
  { key: 'name', label: 'Nama A-Z', btn: 'Urutkan: Nama A-Z' },
  { key: 'avg', label: 'Rata-rata Tertinggi', btn: 'Urutkan: Rata-rata Tertinggi' },
];

const TUGAS_PAGE_SIZE = 5;
const SCORE_CHIPS = [100, 95, 90, 85, 80, 75];

function tugasStatusOf(t: TugasItem): 'pending' | 'done' | 'empty' {
  if (t.submittedCount === 0) return 'empty';
  return t.pendingCount > 0 ? 'pending' : 'done';
}

function fmtDateTimeId(d: string | null | undefined): string {
  if (!d) return '-';
  try {
    const dt = new Date(d);
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${fmtDateId(d)} · ${hh}:${mm}`;
  } catch {
    return '-';
  }
}

function scoreColorClass(v: number): string {
  return v >= 80 ? 'text-emerald-600' : v >= 65 ? 'text-amber-600' : 'text-red-600';
}

// textAnswer tersimpan sebagai HTML (rich text) — strip tag agar tidak tampil mentah
function stripHtml(html?: string | null): string {
  if (!html) return '';
  const withBreaks = html
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n');
  try {
    const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
    return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  } catch {
    return withBreaks.replace(/<[^>]*>/g, '').trim();
  }
}

function TugasPanel({ courseId }: { courseId: string }) {
  const [items, setItems] = useState<TugasItem[]>([]);
  const [summary, setSummary] = useState<TugasSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TugasFilter>('all');
  const [sortBy, setSortBy] = useState<TugasSort>('new');
  const [openDD, setOpenDD] = useState<'status' | 'sort' | null>(null);
  const [visible, setVisible] = useState(TUGAS_PAGE_SIZE);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [subsMap, setSubsMap] = useState<Record<string, SubmissionItem[]>>({});
  const [subsLoading, setSubsLoading] = useState<Record<string, boolean>>({});
  const [grading, setGrading] = useState<{ tugas: TugasItem; sub: SubmissionItem } | null>(null);
  const ddRef = useRef<HTMLDivElement>(null);

  const loadOverview = useCallback(async () => {
    try {
      const r = await api.get(`/assignments/course/${courseId}/overview`);
      setItems(Array.isArray(r.data?.items) ? r.data.items : []);
      setSummary(r.data?.summary ?? null);
      setErr(null);
    } catch {
      setErr('Gagal memuat daftar tugas.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    setLoading(true);
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setOpenDD(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadSubs = useCallback(async (assignmentId: string) => {
    setSubsLoading((p) => ({ ...p, [assignmentId]: true }));
    try {
      const r = await api.get(`/assignments/${assignmentId}/submissions`);
      setSubsMap((p) => ({ ...p, [assignmentId]: Array.isArray(r.data) ? r.data : [] }));
    } catch {
      setSubsMap((p) => ({ ...p, [assignmentId]: [] }));
    } finally {
      setSubsLoading((p) => ({ ...p, [assignmentId]: false }));
    }
  }, []);

  const toggleExpand = (t: TugasItem) => {
    if (expandedId === t.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(t.id);
    if (!subsMap[t.id]) loadSubs(t.id);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter(
      (t) =>
        (statusFilter === 'all' || tugasStatusOf(t) === statusFilter) &&
        (!q || t.title.toLowerCase().includes(q)),
    );
    const sorted = [...list];
    if (sortBy === 'name') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === 'pending') sorted.sort((a, b) => b.pendingCount - a.pendingCount);
    else if (sortBy === 'avg') sorted.sort((a, b) => (b.avgGrade ?? 0) - (a.avgGrade ?? 0));
    return sorted;
  }, [items, query, statusFilter, sortBy]);

  const filterLabel = TUGAS_FILTER_OPTIONS.find((o) => o.key === statusFilter)?.label ?? 'Semua Status';
  const sortLabel = TUGAS_SORT_OPTIONS.find((o) => o.key === sortBy)?.btn ?? 'Urutkan: Terbaru';

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/90 p-12 shadow-[0_4px_25px_rgba(0,0,0,0.03)] flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-[0_4px_25px_rgba(0,0,0,0.03)]">
        <h3 className="text-xl font-black tracking-tight text-slate-900">Tugas Kelas</h3>
        <p className="text-sm font-medium text-slate-500 mt-1.5">
          Kelola tugas dan pantau submission siswa di kelas ini.
        </p>

        {err && (
          <div className="mt-5 bg-red-50 border border-red-100 text-red-700 text-sm font-semibold rounded-xl px-4 py-3">
            {err}
          </div>
        )}

        {(summary?.totalAssignments ?? 0) === 0 && !err ? (
          <div className="text-center py-12">
            <NotebookPen size={36} className="mx-auto text-slate-300 mb-3" />
            <p className="font-bold text-slate-700 mb-1">Belum ada tugas di kelas ini</p>
            <p className="text-sm text-slate-500 mb-5">
              Tugas dari materi kelas akan tampil di sini beserta submission siswanya.
            </p>
            <Link
              href="/instructor/submissions"
              className="inline-flex items-center gap-2 bg-[#eff6ff] hover:bg-[#dbeafe] text-blue-700 font-bold text-sm px-5 py-2.5 rounded-full transition-all"
            >
              <ClipboardList size={15} /> Buka Halaman Koreksi
            </Link>
          </div>
        ) : (
          <>
            {/* Mini stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 mb-5">
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-slate-900">
                  {summary?.totalAssignments ?? 0}
                </div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Total Tugas</div>
              </div>
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-amber-600">
                  {summary?.totalPending ?? 0}
                </div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Menunggu Koreksi</div>
              </div>
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-emerald-600">
                  {summary?.totalGraded ?? 0}
                </div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Sudah Dinilai</div>
              </div>
              <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-5">
                <div className="text-2xl font-black tracking-tight text-slate-900">
                  {summary?.overallAvg ?? '-'}
                  {summary?.overallAvg != null && (
                    <span className="text-sm font-black text-slate-400">/100</span>
                  )}
                </div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-1">Rata-rata Nilai</div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap gap-3 mb-5" ref={ddRef}>
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  size={19}
                  className="absolute left-[18px] top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisible(TUGAS_PAGE_SIZE);
                  }}
                  placeholder="Cari tugas..."
                  className="w-full bg-slate-50/90 hover:bg-slate-50 focus:bg-white border border-slate-300 focus:border-blue-600 rounded-2xl px-5 py-4 pl-[50px] text-base font-bold text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all"
                />
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDD(openDD === 'status' ? null : 'status')}
                  className={`flex items-center gap-2.5 px-5 py-4 border rounded-2xl text-[15px] font-bold bg-white transition-all ${
                    openDD === 'status'
                      ? 'border-blue-600 shadow-[0_0_0_4px_rgba(59,130,246,0.15)]'
                      : 'border-slate-300 hover:border-blue-600 hover:bg-slate-50/90'
                  } text-slate-700`}
                >
                  <span>{filterLabel}</span>
                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform ${openDD === 'status' ? 'rotate-180' : ''}`}
                  />
                </button>
                {openDD === 'status' && (
                  <div className="absolute right-0 top-[calc(100%+8px)] min-w-[220px] bg-white border border-slate-200 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1.5 z-50">
                    {TUGAS_FILTER_OPTIONS.map((o) => {
                      const active = statusFilter === o.key;
                      return (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => {
                            setStatusFilter(o.key);
                            setVisible(TUGAS_PAGE_SIZE);
                            setOpenDD(null);
                          }}
                          className={`flex items-center gap-2.5 w-full px-3.5 py-[11px] text-sm font-bold rounded-lg text-left ${
                            active ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {o.label}
                          {active && <Check size={14} className="ml-auto" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDD(openDD === 'sort' ? null : 'sort')}
                  className={`flex items-center gap-2.5 px-5 py-4 border rounded-2xl text-[15px] font-bold bg-white transition-all ${
                    openDD === 'sort'
                      ? 'border-blue-600 shadow-[0_0_0_4px_rgba(59,130,246,0.15)]'
                      : 'border-slate-300 hover:border-blue-600 hover:bg-slate-50/90'
                  } text-slate-700`}
                >
                  <span>{sortLabel}</span>
                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform ${openDD === 'sort' ? 'rotate-180' : ''}`}
                  />
                </button>
                {openDD === 'sort' && (
                  <div className="absolute right-0 top-[calc(100%+8px)] min-w-[230px] bg-white border border-slate-200 rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1.5 z-50">
                    {TUGAS_SORT_OPTIONS.map((o) => {
                      const active = sortBy === o.key;
                      return (
                        <button
                          key={o.key}
                          type="button"
                          onClick={() => {
                            setSortBy(o.key);
                            setOpenDD(null);
                          }}
                          className={`flex items-center gap-2.5 w-full px-3.5 py-[11px] text-sm font-bold rounded-lg text-left ${
                            active ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {o.label}
                          {active && <Check size={14} className="ml-auto" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Daftar tugas */}
            <div>
              {filtered.slice(0, visible).map((t) => {
                const st = tugasStatusOf(t);
                const pct =
                  t.totalStudents > 0 ? Math.round((t.submittedCount / t.totalStudents) * 100) : 0;
                const expanded = expandedId === t.id;
                const subs = subsMap[t.id];
                const sourceMeta = t.sectionTitle || t.lessonTitle;
                return (
                  <div
                    key={t.id}
                    className="border border-[#e8eef7] rounded-[20px] p-6 mb-3.5 transition-all hover:border-blue-200 hover:shadow-[0_8px_24px_rgba(37,99,235,0.07)]"
                  >
                    <div className="flex items-start gap-4 flex-wrap">
                      <span className="w-12 h-12 rounded-[14px] bg-indigo-50 flex items-center justify-center shrink-0">
                        <NotebookPen size={23} className="text-indigo-600" />
                      </span>
                      <div className="flex-1 min-w-[220px]">
                        <div className="text-[17px] font-extrabold tracking-tight text-slate-900">
                          {t.title}
                        </div>
                        <div className="flex flex-wrap gap-x-3.5 gap-y-1 mt-1.5 text-[13px] font-semibold text-slate-500">
                          {sourceMeta && (
                            <span className="inline-flex items-center gap-[5px]">
                              <BookOpen size={14} className="text-slate-400" /> {sourceMeta}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-[5px]">
                            <Clock size={14} className="text-slate-400" /> {t.dueDate ? `Tenggat ${fmtDateId(t.dueDate)}` : 'Tanpa tenggat'}
                          </span>
                          {t.avgGrade != null && (
                            <span>
                              Rata-rata: <b className="text-slate-900">{t.avgGrade}</b>
                            </span>
                          )}
                        </div>
                      </div>
                      {st === 'pending' && (
                        <span className="text-[11.5px] font-extrabold px-[13px] py-[6px] rounded-full whitespace-nowrap bg-amber-100 text-amber-800">
                          {t.pendingCount} menunggu koreksi
                        </span>
                      )}
                      {st === 'done' && (
                        <span className="text-[11.5px] font-extrabold px-[13px] py-[6px] rounded-full whitespace-nowrap bg-emerald-100 text-emerald-700">
                          Semua dinilai
                        </span>
                      )}
                      {st === 'empty' && (
                        <span className="text-[11.5px] font-extrabold px-[13px] py-[6px] rounded-full whitespace-nowrap bg-slate-100 text-slate-500">
                          Belum ada submission
                        </span>
                      )}
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between text-[13px] font-bold text-slate-600 mb-[7px]">
                        <span>
                          {t.submittedCount} dari {t.totalStudents} siswa mengumpulkan
                        </span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#eef1f6] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex gap-2.5 mt-[18px] flex-wrap">
                      <button
                        type="button"
                        onClick={() => toggleExpand(t)}
                        className={`inline-flex items-center gap-2 px-[22px] py-[11px] rounded-full text-sm font-bold transition-all ${
                          expanded
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            : 'bg-blue-600 hover:bg-blue-700 text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)]'
                        }`}
                      >
                        {expanded ? 'Tutup Submission' : 'Lihat Submission'}
                      </button>
                      <Link
                        href="/instructor/submissions"
                        className="inline-flex items-center gap-2 px-[22px] py-[11px] rounded-full text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all"
                      >
                        <ClipboardList size={16} /> Buka Halaman Koreksi
                      </Link>
                    </div>

                    {expanded && (
                      <div className="mt-5 border-t border-slate-100 pt-[18px]">
                        {subsLoading[t.id] ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 size={22} className="animate-spin text-blue-600" />
                          </div>
                        ) : !subs || subs.length === 0 ? (
                          <p className="text-sm text-slate-400 font-semibold text-center py-4">
                            Belum ada siswa yang mengumpulkan tugas ini.
                          </p>
                        ) : (
                          subs.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center gap-3.5 flex-wrap px-1.5 py-3 border-b border-slate-50 last:border-0"
                            >
                              <SiswaAvatar
                                name={s.user.name}
                                avatarPath={s.user.avatarPath}
                                sizeClass="w-10 h-10"
                                textClass="text-sm"
                              />
                              <div className="min-w-0">
                                <div className="text-[14.5px] font-extrabold text-slate-800">
                                  {s.user.name}
                                </div>
                                <div className="text-xs font-medium text-slate-500">
                                  Dikumpulkan {fmtDateTimeId(s.submittedAt)}
                                </div>
                                {s.isLate && (
                                  <span className="mt-1 inline-flex w-fit text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                    Terlambat
                                  </span>
                                )}
                              </div>
                              <div className="ml-auto flex items-center gap-2.5">
                                {s.status === 'pending' ? (
                                  <button
                                    type="button"
                                    onClick={() => setGrading({ tugas: t, sub: s })}
                                    className="px-[18px] py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-bold transition-all"
                                  >
                                    Nilai Sekarang
                                  </button>
                                ) : (
                                  <>
                                    <span
                                      className={`text-[15px] font-black ${scoreColorClass(s.grade ?? 0)}`}
                                    >
                                      {s.grade ?? '-'}
                                    </span>
                                    {s.status === 'revision_required' ? (
                                      <span className="text-[11.5px] font-extrabold px-[13px] py-[6px] rounded-full whitespace-nowrap bg-amber-100 text-amber-800">
                                        Perlu Revisi
                                      </span>
                                    ) : (
                                      <span className="text-[11.5px] font-extrabold px-[13px] py-[6px] rounded-full whitespace-nowrap bg-emerald-100 text-emerald-700">
                                        Dinilai
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {filtered.length === 0 && (
              <p className="text-center text-sm text-slate-400 font-semibold py-8">
                Tidak ada tugas yang cocok dengan filter.
              </p>
            )}

            {/* Muat lebih banyak */}
            <div className="flex justify-center mt-5">
              <button
                type="button"
                disabled={visible >= filtered.length}
                onClick={() => setVisible((v) => v + TUGAS_PAGE_SIZE)}
                className="inline-flex items-center gap-2 px-10 py-[13px] border-[1.5px] border-slate-300 bg-white rounded-full text-[15px] font-bold text-slate-900 shadow-[0_6px_18px_rgba(15,23,42,0.07)] hover:border-blue-600 hover:text-blue-600 disabled:opacity-55 disabled:hover:border-slate-300 disabled:hover:text-slate-900 disabled:cursor-default transition-all"
              >
                {visible >= filtered.length ? 'Semua tugas sudah ditampilkan' : 'Muat Lebih Banyak'}
              </button>
            </div>
          </>
        )}
      </div>

      {grading && (
        <GradeSubmissionModal
          tugas={grading.tugas}
          sub={grading.sub}
          onClose={() => setGrading(null)}
          onSaved={() => {
            loadOverview();
            loadSubs(grading.tugas.id);
          }}
        />
      )}
    </>
  );
}

function GradeSubmissionModal({
  tugas,
  sub,
  onClose,
  onSaved,
}: {
  tugas: TugasItem;
  sub: SubmissionItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState(sub.mentorFeedback ?? '');
  const [gradeStatus, setGradeStatus] = useState<'graded' | 'revision_required'>('graded');
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const copyLink = async () => {
    if (!sub.linkUrl) return;
    try {
      await navigator.clipboard.writeText(sub.linkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const handleSave = async () => {
    const v = parseInt(score, 10);
    if (Number.isNaN(v) || v < 0 || v > 100) {
      setErrMsg('Nilai wajib diisi antara 0–100.');
      return;
    }
    setSaving(true);
    setErrMsg(null);
    try {
      const feedbackText = feedback.replace(/<[^>]*>/g, '').trim();
      await api.put(`/assignments/submissions/${sub.id}/grade`, {
        grade: v,
        mentorFeedback: feedbackText ? feedback.trim() : undefined,
        status: gradeStatus,
      });
      onSaved();
      onClose();
    } catch (e: any) {
      setErrMsg(e.response?.data?.message || 'Gagal menyimpan nilai.');
    } finally {
      setSaving(false);
    }
  };

  const labelClass = 'block text-[13px] font-extrabold uppercase tracking-wide text-slate-700 mb-2';
  const essayText = stripHtml(sub.textAnswer);

  return (
    <div
      className="fixed inset-0 z-[300] bg-[rgba(15,23,42,0.5)] overflow-y-auto flex items-end sm:items-center justify-center sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-[620px] rounded-t-[24px] sm:rounded-[24px] shadow-[0_24px_60px_rgba(15,23,42,0.25)] max-h-[94vh] sm:max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center gap-4 px-5 py-5 sm:px-7 sm:py-6 border-b border-slate-100">
          <SiswaAvatar
            name={sub.user.name}
            avatarPath={sub.user.avatarPath}
            sizeClass="w-[52px] h-[52px]"
            textClass="text-lg"
          />
          <div className="min-w-0">
            <div className="text-[19px] font-black tracking-tight text-slate-900 truncate">
              {sub.user.name}
            </div>
            <div className="text-[14.5px] font-bold text-slate-700 mt-[3px] truncate">{tugas.title}</div>
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-slate-500 mt-1">
              <Clock size={14} className="text-slate-400" />
              <span>Dikumpulkan {fmtDateTimeId(sub.submittedAt)}</span>
            </div>
            {sub.isLate && (
              <span className="mt-1.5 inline-flex w-fit text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Terlambat
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="ml-auto w-[38px] h-[38px] rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-5 sm:px-7 sm:py-6 space-y-5">
          {sub.linkUrl && (
            <div>
              <span className={labelClass}>Tautan Proyek</span>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-slate-50/90 border border-slate-100 rounded-[14px] p-3 sm:px-3.5">
                <span className="flex-1 font-mono text-[13.5px] font-semibold text-blue-600 break-all">
                  {sub.linkUrl}
                </span>
                <span className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 px-4 py-[9px] rounded-full border-[1.5px] border-slate-200 bg-white text-[13px] font-extrabold text-slate-500 hover:border-blue-600 hover:text-blue-600 transition-all"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Tersalin' : 'Salin'}
                  </button>
                  <a
                    href={sub.linkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-[9px] rounded-full border-[1.5px] border-slate-200 bg-white text-[13px] font-extrabold text-slate-500 hover:border-blue-600 hover:text-blue-600 transition-all"
                  >
                    <ExternalLink size={13} /> Buka Link
                  </a>
                </span>
              </div>
            </div>
          )}

          {essayText && (
            <div>
              <span className={labelClass}>Jawaban Esai</span>
              <div className="bg-slate-50/90 border border-slate-100 rounded-[14px] p-4 text-sm font-semibold text-slate-700 leading-[1.65] whitespace-pre-wrap max-h-[300px] overflow-y-auto">
                {essayText}
              </div>
            </div>
          )}

          {sub.filePath && (
            <div>
              <span className={labelClass}>File Lampiran</span>
              <a
                href={resolveFileUrl(sub.filePath)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 bg-slate-50/90 border border-slate-100 rounded-[14px] p-3.5 hover:border-blue-200 transition-all"
              >
                <span className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  <FileText size={18} className="text-indigo-600" />
                </span>
                <span className="flex-1 min-w-0 text-sm font-bold text-slate-700 truncate">
                  {sub.filePath.split('/').pop()}
                </span>
                <Download size={17} className="text-blue-600 shrink-0" />
              </a>
            </div>
          )}

          {!sub.linkUrl && !essayText && !sub.filePath && (
            <p className="text-sm text-slate-400 font-semibold text-center py-2">
              Submission ini tidak memiliki isi yang dapat ditampilkan.
            </p>
          )}

          <div>
            <span className={labelClass}>Nilai</span>
            <div className="flex items-center gap-2.5 border-[1.5px] border-slate-300 rounded-2xl px-2 pr-5 bg-white transition-all focus-within:border-blue-600 focus-within:shadow-[0_0_0_4px_rgba(59,130,246,0.15)]">
              <input
                type="number"
                min={0}
                max={100}
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder="0"
                className="flex-1 min-w-0 border-none bg-transparent text-[28px] font-black text-slate-900 px-3.5 py-2.5 focus:outline-none placeholder:text-slate-300"
              />
              <span className="text-[15px] font-extrabold text-slate-400 whitespace-nowrap">dari 100</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2.5">
              {SCORE_CHIPS.map((v) => {
                const on = score === String(v);
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setScore(String(v))}
                    className={`py-3 rounded-xl border-[1.5px] text-[15px] font-extrabold transition-all ${
                      on
                        ? 'bg-blue-600 border-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.3)]'
                        : 'bg-white border-slate-200 text-slate-500 hover:border-blue-600 hover:text-blue-600'
                    }`}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className={labelClass}>Feedback untuk Siswa</span>
            <div className="rounded-[14px] border border-slate-300 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/15 transition-all shadow-2xs bg-white">
              <LexkitEditor
                key={sub.id}
                value={feedback}
                onChange={(html) => setFeedback(html)}
                placeholder="Contoh: Struktur kodenya rapi. Tinggal perbaiki penanganan error saat input kosong ya."
                className="min-h-[120px] bg-white"
              />
            </div>
          </div>

          <div>
            <span className={labelClass}>Hasil Penilaian</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setGradeStatus('graded')}
                className={`text-left border-[1.5px] rounded-[14px] px-[18px] py-4 transition-all ${
                  gradeStatus === 'graded'
                    ? 'border-emerald-500 bg-emerald-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-[14.5px] font-extrabold text-slate-900">Selesai &amp; Lulus</div>
                <div className="text-xs font-medium text-slate-500 mt-[3px] leading-relaxed">
                  Nilai final tersimpan untuk siswa ini.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setGradeStatus('revision_required')}
                className={`text-left border-[1.5px] rounded-[14px] px-[18px] py-4 transition-all ${
                  gradeStatus === 'revision_required'
                    ? 'border-amber-500 bg-amber-50'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-[14.5px] font-extrabold text-slate-900">Perlu Revisi</div>
                <div className="text-xs font-medium text-slate-500 mt-[3px] leading-relaxed">
                  Siswa memperbaiki, lalu mengumpulkan ulang.
                </div>
              </button>
            </div>
          </div>

          {errMsg && (
            <div className="bg-red-50 border border-red-100 text-red-700 text-sm font-semibold rounded-xl px-4 py-3">
              {errMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2.5 justify-end px-5 py-4 sm:px-7 sm:py-5 border-t border-slate-100 sticky bottom-0 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none inline-flex items-center justify-center px-[22px] py-[11px] rounded-full text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-[22px] py-[11px] rounded-full text-sm font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)] transition-all"
          >
            {saving && <Loader2 size={15} className="animate-spin" />}
            {saving ? 'Menyimpan...' : 'Simpan Nilai'}
          </button>
        </div>
      </div>
    </div>
  );
}


export default function KelolaKelasPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const courseId = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);

  const [course, setCourse] = useState<ManageCourse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notOwner, setNotOwner] = useState(false);

  // Tab bar sliding pill
  const [activeTab, setActiveTab] = useState('silabus');
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [slider, setSlider] = useState({ left: 0, width: 0 });
  const moveSlider = useCallback(() => {
    const el = tabRefs.current[activeTab];
    if (el) setSlider({ left: el.offsetLeft, width: el.offsetWidth });
  }, [activeTab]);
  useEffect(() => {
    moveSlider();
    const raf = requestAnimationFrame(moveSlider);
    window.addEventListener('resize', moveSlider);
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      (document as any).fonts.ready.then(() => moveSlider()).catch(() => {});
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', moveSlider);
    };
  }, [moveSlider]);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!courseId || !user || authLoading) return;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await api.get(`/courses/${courseId}`);
        const c: ManageCourse = res.data;
        if (user.role === 'instructor' && c.instructorId && c.instructorId !== (user as any).id) {
          setNotOwner(true);
        } else {
          setCourse(c);
          setFormTitle(c.title || '');
          setFormSlug(c.slug || '');
          setIsManualSlug(false);
          setFormDesc(c.description || '');
          setFormVisibility(c.visibility || 'public');
          setFormObjectives(Array.isArray(c.learningObjectives) ? (c.learningObjectives as string[]) : []);
          setFormAudience(Array.isArray(c.prerequisites) ? (c.prerequisites as string[]) : []);
          setFormLevel(c.level || 'beginner');
          setFormCategoryId(c.categoryId || '');
          setFormPhotos(c.thumbnailPath ? [c.thumbnailPath] : []);
          setFormStatus(c.visibility === 'private' ? 'draft' : 'published');
        }
      } catch (e: any) {
        setError(e.response?.data?.message || 'Gagal memuat data kelas');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [courseId, user, authLoading]);

  // Silabus: expand/collapse bab
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const syllabusOpenedRef = useRef(false);
  useEffect(() => {
    if (!syllabusOpenedRef.current && course?.sections?.length) {
      setOpenSectionId(course.sections[0].id);
      syllabusOpenedRef.current = true;
    }
  }, [course]);

  // ===== Silabus Editor (tambah/edit/hapus/reorder bab & materi) =====
  const [sylMsg, setSylMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sylBusy, setSylBusy] = useState(false);
  // Bab
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState('');
  // Materi
  const [activeAddLessonSectionId, setActiveAddLessonSectionId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSlug, setLessonSlug] = useState('');
  const [lessonType, setLessonType] = useState('video');
  const [lessonDescription, setLessonDescription] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonYoutubeId, setLessonYoutubeId] = useState('');
  const [lessonDuration, setLessonDuration] = useState(10); // default 10 menit
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<{ id: string; sectionId: string } | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-type-dropdown]')) {
        setIsTypeDropdownOpen(false);
      }
    };
    if (isTypeDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isTypeDropdownOpen]);

  const LESSON_TYPE_OPTIONS = [
    {
      id: 'video',
      label: 'Video',
      icon: Video,
      color: 'text-rose-600',
      bg: 'bg-rose-50 border-rose-200/80',
    },
    {
      id: 'text',
      label: 'Artikel',
      icon: FileText,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 border-emerald-200/80',
    },
    {
      id: 'essay',
      label: 'Essay',
      icon: PenTool,
      color: 'text-blue-600',
      bg: 'bg-blue-50 border-blue-200/80',
    },
    {
      id: 'link',
      label: 'Tautan',
      icon: Link2,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50 border-indigo-200/80',
    },
    {
      id: 'quiz',
      label: 'Pilihan Ganda',
      icon: HelpCircle,
      color: 'text-purple-600',
      bg: 'bg-purple-50 border-purple-200/80',
    },
  ];

  const getCurrentLessonTypeId = () => {
    if (lessonType === 'video') return 'video';
    if (lessonType === 'text') return 'text';
    if (lessonType === 'quiz') return 'quiz';
    if (lessonType === 'assignment') {
      if (assignmentSubmissionType === 'url') return 'link';
      return 'essay';
    }
    return 'video';
  };

  const handleSelectLessonType = (typeId: string) => {
    if (typeId === 'video') {
      setLessonType('video');
    } else if (typeId === 'text') {
      setLessonType('text');
    } else if (typeId === 'quiz') {
      setLessonType('quiz');
    } else if (typeId === 'essay') {
      setLessonType('assignment');
      setAssignmentSubmissionType('text');
    } else if (typeId === 'link') {
      setLessonType('assignment');
      setAssignmentSubmissionType('url');
    }
    setIsTypeDropdownOpen(false);
  };

  // Quiz Specific State
  const [quizPassingGrade, setQuizPassingGrade] = useState<number>(75);
  const [quizTimerMinutes, setQuizTimerMinutes] = useState<number>(15);
  const [quizTimerEnabled, setQuizTimerEnabled] = useState<boolean>(true);
  const [quizAllowRetake, setQuizAllowRetake] = useState<boolean>(true);
  const [quizAllowRetryAfterComplete, setQuizAllowRetryAfterComplete] = useState<boolean>(true);
  const [quizMaxAttempts, setQuizMaxAttempts] = useState<number>(0); // 0 = Tanpa Batas, 1 = 1x, N = Nx
  const [quizDueDateEnabled, setQuizDueDateEnabled] = useState<boolean>(false);
  const [quizDueDate, setQuizDueDate] = useState<string>('');
  const [quizLatePolicy, setQuizLatePolicy] = useState<'accept-marked' | 'reject'>('accept-marked');
  const editLessonQuizReqRef = React.useRef(0);
  const [quizQuestions, setQuizQuestions] = useState<
    Array<{
      id?: string;
      questionText: string;
      options: string[];
      optionIds?: (string | null)[];
      correctOptionIndex: number;
      explanation?: string;
    }>
  >([]);


  const handleAddQuizQuestion = () => {
    setQuizQuestions(prev => [
      ...prev,
      {
        questionText: '',
        options: ['', '', '', ''],
        correctOptionIndex: 0,
        explanation: '',
      },
    ]);
  };

  const handleRemoveQuizQuestion = (index: number) => {
    setQuizQuestions(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateQuizQuestion = (index: number, field: string, value: any) => {
    setQuizQuestions(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      return updated;
    });
  };

  const handleUpdateQuizOption = (qIndex: number, oIndex: number, value: string) => {
    setQuizQuestions(prev => {
      const updated = [...prev];
      const options = [...updated[qIndex].options];
      options[oIndex] = value;
      updated[qIndex] = { ...updated[qIndex], options };
      return updated;
    });
  };

  const [assignmentSubmissionType, setAssignmentSubmissionType] = useState<string>('url');
  const [assignmentRubric, setAssignmentRubric] = useState<string>('');
  const [assignmentRubrics, setAssignmentRubrics] = useState<string[]>([]);
  const [assignmentMaxScore, setAssignmentMaxScore] = useState<number>(100);
  const [assignmentAllowResubmit, setAssignmentAllowResubmit] = useState<boolean>(true);
  const [assignmentMaxAttempts, setAssignmentMaxAttempts] = useState<number>(0); // 0 = Unlimited (Nonaktif), 1 = 1x, N = Nx (Aktif)
  const [assignmentDueDateEnabled, setAssignmentDueDateEnabled] = useState<boolean>(false);
  const [assignmentDueDate, setAssignmentDueDate] = useState<string>('');
  const [assignmentRequireGrading, setAssignmentRequireGrading] = useState<boolean>(false);
  const [assignmentLatePolicy, setAssignmentLatePolicy] = useState<'accept-marked' | 'reject'>('accept-marked');

  const handleAddRubric = () => {
    setAssignmentRubrics(prev => [...prev, '']);
  };

  const handleUpdateRubric = (index: number, val: string) => {
    setAssignmentRubrics(prev => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const handleRemoveRubric = (index: number) => {
    setAssignmentRubrics(prev => prev.filter((_, i) => i !== index));
  };

  // Format ISO -> nilai input datetime-local (waktu lokal, bukan UTC)
  const toDatetimeLocalValue = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const getLessonContentPayload = () => {
    if (lessonType === 'text') return lessonContent;
    if (lessonType === 'assignment') {
      const filteredRubrics = assignmentRubrics.map(r => r.trim()).filter(Boolean);
      return JSON.stringify({
        instructions: lessonContent,
        submissionType: assignmentSubmissionType,
        rubric: filteredRubrics.length > 0 ? filteredRubrics : (assignmentRubric || ''),
        maxScore: assignmentMaxScore,
        allowResubmit: assignmentMaxAttempts !== 1,
        maxAttempts: assignmentMaxAttempts,
        dueDate: assignmentDueDateEnabled && assignmentDueDate ? new Date(assignmentDueDate).toISOString() : null,
        requireGrading: assignmentRequireGrading,
        latePolicy: assignmentLatePolicy,
      });
    }
    if (lessonType === 'quiz') {
      return JSON.stringify({
        instructions: lessonContent,
        passingGrade: quizPassingGrade,
        timerMinutes: quizTimerEnabled ? quizTimerMinutes : null,
        allowRetake: quizMaxAttempts !== 1,
        maxAttempts: quizMaxAttempts,
        allowRetryAfterComplete: quizAllowRetryAfterComplete,
        dueDate: quizDueDateEnabled && quizDueDate ? new Date(quizDueDate).toISOString() : null,
        latePolicy: quizLatePolicy,
        questions: quizQuestions,
      });
    }
    return undefined;
  };

  const refreshCourse = async () => {
    if (!courseId) return;
    try {
      const res = await api.get(`/courses/${courseId}`);
      setCourse(res.data);
    } catch {}
  };


  // --- Bab CRUD ---
  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim() || !course) return;
    setSylBusy(true);
    try {
      const order = (course.sections?.length || 0) + 1;
      await api.post('/lessons/sections', { courseId: course.id, title: newSectionTitle.trim(), order });
      setNewSectionTitle('');
      setSylMsg({ type: 'ok', text: `Bab "${newSectionTitle.trim()}" berhasil ditambahkan!` });
      await refreshCourse();
    } catch (err: any) {
      setSylMsg({ type: 'err', text: err.response?.data?.message || 'Gagal menambahkan bab.' });
    } finally {
      setSylBusy(false);
    }
  };

  const handleSaveSectionTitle = async (sectionId: string) => {
    if (!editingSectionTitle.trim()) return;
    setSylBusy(true);
    try {
      await api.put(`/lessons/sections/${sectionId}`, { title: editingSectionTitle.trim() });
      setEditingSectionId(null);
      setSylMsg({ type: 'ok', text: 'Nama bab berhasil diperbarui!' });
      await refreshCourse();
    } catch (err: any) {
      setSylMsg({ type: 'err', text: err.response?.data?.message || 'Gagal memperbarui nama bab.' });
    } finally {
      setSylBusy(false);
    }
  };

  const handleDeleteSection = async (sectionId: string, title: string) => {
    if (!confirm(`Hapus bab "${title}" beserta seluruh materinya?`)) return;
    setSylBusy(true);
    try {
      await api.delete(`/lessons/sections/${sectionId}`);
      setSylMsg({ type: 'ok', text: `Bab "${title}" berhasil dihapus.` });
      await refreshCourse();
    } catch (err: any) {
      setSylMsg({ type: 'err', text: err.response?.data?.message || 'Gagal menghapus bab.' });
    } finally {
      setSylBusy(false);
    }
  };

  const handleMoveSection = async (idx: number, dir: 'up' | 'down') => {
    const secs = course?.sections;
    if (!secs) return;
    const t = dir === 'up' ? idx - 1 : idx + 1;
    if (t < 0 || t >= secs.length) return;
    const reordered = [...secs];
    const [m] = reordered.splice(idx, 1);
    reordered.splice(t, 0, m);
    setCourse((prev) => (prev ? { ...prev, sections: reordered } : prev));
    try {
      await api.put('/lessons/sections/reorder', { sectionIds: reordered.map((s) => s.id) });
    } catch {
      setSylMsg({ type: 'err', text: 'Gagal memperbarui urutan bab.' });
      await refreshCourse();
    }
  };

  // --- Materi CRUD ---
  const resetLessonForm = () => {
    setLessonTitle('');
    setLessonSlug('');
    setLessonType('video');
    setLessonDescription('');
    setLessonContent('');
    setLessonYoutubeId('');
    setLessonDuration(10);
    setQuizQuestions([]);
    setQuizDueDateEnabled(false);
    setQuizDueDate('');
    setQuizLatePolicy('accept-marked');
    setAssignmentRubrics([]);
    setAssignmentRubric('');
    setAssignmentDueDateEnabled(false);
    setAssignmentDueDate('');
    setAssignmentRequireGrading(false);
    setAssignmentLatePolicy('accept-marked');
    setEditingLesson(null);
    setActiveAddLessonSectionId(null);
  };

  const handleStartAddLesson = (sectionId: string) => {
    resetLessonForm();
    setActiveAddLessonSectionId(sectionId);
    setOpenSectionId(sectionId);
  };

  const handleCancelAddLesson = () => {
    setActiveAddLessonSectionId(null);
  };

  const handleCancelEditLesson = () => {
    setEditingLesson(null);
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAddLessonSectionId || !lessonTitle.trim() || !lessonSlug.trim() || !course) return;
    if (lessonType === 'assignment' && assignmentDueDateEnabled && !assignmentDueDate) {
      setSylMsg({ type: 'err', text: 'Tenggat pengumpulan wajib diisi saat Batas Waktu aktif.' });
      return;
    }
    if (lessonType === 'quiz' && quizDueDateEnabled && !quizDueDate) {
      setSylMsg({ type: 'err', text: 'Tenggat kuis wajib diisi saat Tenggat Kuis aktif.' });
      return;
    }
    const section = course.sections?.find((s) => s.id === activeAddLessonSectionId);
    const order = (section?.lessons?.length || 0) + 1;
    setSylBusy(true);
    try {
      await api.post('/lessons', {
        sectionId: activeAddLessonSectionId,
        title: lessonTitle,
        slug: lessonSlug,
        type: lessonType,
        description: lessonDescription || undefined,
        content: getLessonContentPayload(),
        videoYoutubeId: lessonType === 'video' ? (lessonYoutubeId || undefined) : undefined,
        duration: (Number(lessonDuration) || 10) * 60,
        order,
      });
      setSylMsg({ type: 'ok', text: `Modul "${lessonTitle}" berhasil ditambahkan!` });
      resetLessonForm();
      await refreshCourse();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal menambahkan modul.';
      setSylMsg({ type: 'err', text: Array.isArray(msg) ? msg.join(', ') : msg });
    } finally {
      setSylBusy(false);
    }
  };

  const handleStartEditLesson = (sectionId: string, lesson: Lesson) => {
    setEditingLesson({ id: lesson.id, sectionId });
    setActiveAddLessonSectionId(null);
    setLessonTitle(lesson.title);
    setLessonSlug(lesson.slug || slugify(lesson.title || ''));
    setLessonType(lesson.type);
    setLessonDescription(lesson.description || '');
    setLessonYoutubeId(lesson.videoYoutubeId || '');
    setLessonDuration(Math.round((lesson.duration || 600) / 60) || 10);
    setSylMsg(null);
    setOpenSectionId(sectionId);
    // Parse Quiz & Assignment payload
    if (lesson.type === 'quiz') {
      setQuizQuestions([]);
      setQuizDueDateEnabled(false);
      setQuizDueDate('');
      setQuizLatePolicy('accept-marked');
      if (lesson.content) {
        try {
          const parsed = JSON.parse(lesson.content);
          // Fallback legacy: lesson lama yang content-nya masih berisi soal
          if (parsed.questions && Array.isArray(parsed.questions)) setQuizQuestions(parsed.questions);
          if (parsed.passingGrade) setQuizPassingGrade(parsed.passingGrade);
          if (parsed.timerMinutes) {
            setQuizTimerMinutes(parsed.timerMinutes);
            setQuizTimerEnabled(true);
          } else {
            setQuizTimerEnabled(false);
          }
          if (parsed.allowRetake !== undefined) setQuizAllowRetake(parsed.allowRetake);
          if (parsed.allowRetryAfterComplete !== undefined) setQuizAllowRetryAfterComplete(Boolean(parsed.allowRetryAfterComplete));
          if (parsed.maxAttempts !== undefined) {
            setQuizMaxAttempts(Number(parsed.maxAttempts));
          } else if (parsed.allowRetake === false) {
            setQuizMaxAttempts(1);
          } else {
            setQuizMaxAttempts(0);
          }
          if (parsed.dueDate) {
            setQuizDueDateEnabled(true);
            setQuizDueDate(toDatetimeLocalValue(parsed.dueDate));
          }
          setQuizLatePolicy(parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked');
          setLessonContent(parsed.instructions || '');
        } catch (e) {
          setLessonContent(lesson.content);
          setQuizQuestions([]);
        }
      }
      // D2: muat soal dari Quiz row tertaut (sumber kebenaran baru). Bila
      // tidak ada Quiz row (lesson lama sebelum backfill), nilai fallback
      // legacy di atas dipertahankan. Guard reqId mencegah fetch lesson lama
      // menimpa form lesson lain yang dibuka berurutan cepat.
      const quizReqId = ++editLessonQuizReqRef.current;
      api.get(`/quizzes/by-lesson/${lesson.id}`)
        .then((res) => {
          if (quizReqId !== editLessonQuizReqRef.current) return;
          const q = res.data;
          if (!q) return;
          if (Array.isArray(q.questions)) {
            setQuizQuestions(q.questions.map((qq: any) => ({
              id: qq.id,
              questionText: qq.questionText,
              options: (qq.answers ?? []).map((a: any) => a.answerText),
              optionIds: (qq.answers ?? []).map((a: any) => a.id),
              correctOptionIndex: Math.max(0, (qq.answers ?? []).findIndex((a: any) => a.isCorrect)),
              explanation: qq.explanation || '',
            })));
          }
          if (q.passingGrade) setQuizPassingGrade(q.passingGrade);
          if (q.timer) {
            setQuizTimerMinutes(q.timer);
            setQuizTimerEnabled(true);
          } else {
            setQuizTimerEnabled(false);
          }
          if (q.maxAttempts !== undefined && q.maxAttempts !== null) {
            setQuizMaxAttempts(Number(q.maxAttempts));
            setQuizAllowRetake(Number(q.maxAttempts) !== 1);
            if (q.allowRetryAfterComplete !== undefined && q.allowRetryAfterComplete !== null) setQuizAllowRetryAfterComplete(Boolean(q.allowRetryAfterComplete));
          }
          if (q.dueDate) {
            setQuizDueDateEnabled(true);
            setQuizDueDate(toDatetimeLocalValue(q.dueDate));
          } else {
            setQuizDueDateEnabled(false);
            setQuizDueDate('');
          }
          setQuizLatePolicy(q.latePolicy === 'reject' ? 'reject' : 'accept-marked');
        })
        .catch(() => { /* tidak ada Quiz row / gagal fetch: pakai fallback legacy */ });
    } else if (lesson.type === 'assignment' && lesson.content) {
      try {
        const parsed = JSON.parse(lesson.content);
        if (parsed.submissionType) setAssignmentSubmissionType(parsed.submissionType);
        if (parsed.rubric) {
          if (Array.isArray(parsed.rubric)) {
            setAssignmentRubrics(parsed.rubric);
            setAssignmentRubric(parsed.rubric.join('\n'));
          } else if (typeof parsed.rubric === 'string') {
            const lines = parsed.rubric.split('\n').map((s: string) => s.trim()).filter(Boolean);
            setAssignmentRubrics(lines.length > 0 ? lines : (parsed.rubric ? [parsed.rubric] : []));
            setAssignmentRubric(parsed.rubric);
          }
        } else {
          setAssignmentRubrics([]);
          setAssignmentRubric('');
        }
        if (parsed.maxScore !== undefined) setAssignmentMaxScore(parsed.maxScore);
        if (parsed.maxAttempts !== undefined) {
          setAssignmentMaxAttempts(Number(parsed.maxAttempts));
          setAssignmentAllowResubmit(Number(parsed.maxAttempts) !== 1);
        } else if (parsed.allowResubmit === false) {
          setAssignmentMaxAttempts(1);
          setAssignmentAllowResubmit(false);
        } else {
          setAssignmentMaxAttempts(0);
          setAssignmentAllowResubmit(true);
        }
        if (parsed.dueDate) {
          setAssignmentDueDateEnabled(true);
          setAssignmentDueDate(toDatetimeLocalValue(parsed.dueDate));
        } else {
          setAssignmentDueDateEnabled(false);
          setAssignmentDueDate('');
        }
        setAssignmentRequireGrading(parsed.requireGrading === true);
        setAssignmentLatePolicy(parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked');
        setLessonContent(parsed.instructions || '');
      } catch (e) {
        setLessonContent(lesson.content);
      }
    } else {
      setLessonContent(lesson.content || '');
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !lessonTitle.trim() || !lessonSlug.trim()) return;
    if (lessonType === 'assignment' && assignmentDueDateEnabled && !assignmentDueDate) {
      setSylMsg({ type: 'err', text: 'Tenggat pengumpulan wajib diisi saat Batas Waktu aktif.' });
      return;
    }
    if (lessonType === 'quiz' && quizDueDateEnabled && !quizDueDate) {
      setSylMsg({ type: 'err', text: 'Tenggat kuis wajib diisi saat Tenggat Kuis aktif.' });
      return;
    }
    setSylBusy(true);
    try {
      await api.put(`/lessons/${editingLesson.id}`, {
        title: lessonTitle,
        slug: lessonSlug,
        type: lessonType,
        description: lessonDescription || undefined,
        content: getLessonContentPayload(),
        videoYoutubeId: lessonType === 'video' ? lessonYoutubeId : undefined,
        duration: (Number(lessonDuration) || 10) * 60,
      });
      setSylMsg({ type: 'ok', text: `Materi "${lessonTitle}" berhasil diperbarui!` });
      resetLessonForm();
      await refreshCourse();
    } catch (err: any) {
      setSylMsg({ type: 'err', text: err.response?.data?.message || 'Gagal memperbarui materi.' });
    } finally {
      setSylBusy(false);
    }
  };


  const handleDeleteLesson = async (lessonId: string, title: string) => {
    if (!confirm(`Hapus materi "${title}"?`)) return;
    setSylBusy(true);
    try {
      await api.delete(`/lessons/${lessonId}`);
      setSylMsg({ type: 'ok', text: `Materi "${title}" berhasil dihapus.` });
      await refreshCourse();
    } catch (err: any) {
      setSylMsg({ type: 'err', text: err.response?.data?.message || 'Gagal menghapus materi.' });
    } finally {
      setSylBusy(false);
    }
  };

  const handleMoveLesson = async (sectionId: string, idx: number, dir: 'up' | 'down') => {
    const section = course?.sections?.find((s) => s.id === sectionId);
    const lessons = section?.lessons;
    if (!lessons) return;
    const t = dir === 'up' ? idx - 1 : idx + 1;
    if (t < 0 || t >= lessons.length) return;
    const reordered = [...lessons];
    const [m] = reordered.splice(idx, 1);
    reordered.splice(t, 0, m);
    setCourse((prev) => {
      if (!prev?.sections) return prev;
      return { ...prev, sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, lessons: reordered } : s)) };
    });
    try {
      await api.put('/lessons/reorder', { lessonIds: reordered.map((l) => l.id) });
    } catch {
      setSylMsg({ type: 'err', text: 'Gagal memperbarui urutan materi.' });
      await refreshCourse();
    }
  };

  useEffect(() => {
    api
      .get('/courses/categories')
      .then((r) => setCategories(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  // Pengaturan: form edit info kelas
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [isManualSlug, setIsManualSlug] = useState(false);
  const [formDesc, setFormDesc] = useState('');
  const [formVisibility, setFormVisibility] = useState('public');
  const [formObjectives, setFormObjectives] = useState<string[]>([]);
  const [formAudience, setFormAudience] = useState<string[]>([]);
  const [formLevel, setFormLevel] = useState('beginner');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formPhotos, setFormPhotos] = useState<string[]>([]);
  const [formStatus, setFormStatus] = useState<'draft' | 'published' | 'archived'>('draft');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [thumbError, setThumbError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const slugify = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const handleFormTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormTitle(val);
    if (!isManualSlug) {
      setFormSlug(slugify(val));
    }
  };

  const handleFormSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const formatted = rawVal
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-');
    setFormSlug(formatted);
    if (formatted.trim() === '') {
      setIsManualSlug(false);
      if (formTitle.trim()) {
        setFormSlug(slugify(formTitle));
      }
    } else {
      setIsManualSlug(true);
    }
  };

  const formatDurationDisplay = (minutes: number) => {
    if (!minutes || minutes <= 0) return '0 Menit';
    if (minutes < 60) return `${minutes} Menit`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (m === 0) return `${h} Jam`;
    return `${h} Jam ${m} Menit`;
  };

  const handleAddObjective = () => setFormObjectives((prev) => [...prev, '']);
  const handleUpdateObjective = (index: number, val: string) =>
    setFormObjectives((prev) => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  const handleRemoveObjective = (index: number) =>
    setFormObjectives((prev) => prev.filter((_, i) => i !== index));

  const handleAddAudience = () => setFormAudience((prev) => [...prev, '']);
  const handleUpdateAudience = (index: number, val: string) =>
    setFormAudience((prev) => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  const handleRemoveAudience = (index: number) =>
    setFormAudience((prev) => prev.filter((_, i) => i !== index));

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = 6 - formPhotos.length;
    if (remaining <= 0) return;
    const newPhotos: string[] = [];
    const count = Math.min(files.length, remaining);
    for (let i = 0; i < count; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        if (uploadEvent.target?.result) {
          newPhotos.push(uploadEvent.target.result as string);
          if (newPhotos.length === count) {
            setFormPhotos((prev) => [...prev, ...newPhotos]);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemovePhoto = (index: number) =>
    setFormPhotos((prev) => prev.filter((_, i) => i !== index));

  const handleSetPrimaryPhoto = (index: number) => {
    if (index === 0) return;
    setFormPhotos((prev) => {
      const next = [...prev];
      const target = next[index];
      next.splice(index, 1);
      next.unshift(target);
      return next;
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const filteredObjectives = formObjectives.map((s) => s.trim()).filter(Boolean);
      const filteredAudience = formAudience.map((s) => s.trim()).filter(Boolean);
      const payload: any = {
        title: formTitle,
        slug: formSlug,
        description: formDesc,
        learningObjectives: filteredObjectives,
        prerequisites: filteredAudience,
        level: formLevel,
        categoryId: formCategoryId ? formCategoryId : null,
        thumbnailPath: formPhotos.length > 0 ? formPhotos[0] : undefined,
        visibility: formStatus === 'published' ? formVisibility : 'private',
      };
      await api.put(`/courses/${course.id}`, payload);
      setCourse({
        ...course,
        title: formTitle,
        slug: formSlug,
        description: formDesc,
        visibility: payload.visibility,
        learningObjectives: filteredObjectives,
        prerequisites: filteredAudience,
        level: formLevel,
        categoryId: formCategoryId ? formCategoryId : null,
        thumbnailPath: payload.thumbnailPath,
      });
      setSaveMsg({ type: 'ok', text: 'Perubahan berhasil disimpan.' });
    } catch (err: any) {
      setSaveMsg({ type: 'err', text: err.response?.data?.message || 'Gagal menyimpan perubahan.' });
    } finally {
      setSaving(false);
    }
  };

  const totalLessons = (course?.sections || []).reduce((a, s) => a + (s.lessons?.length || 0), 0);
  const studentCount = course?._count?.courseEnrollments ?? 0;
  const isPublished = (course?.visibility || 'public') !== 'private';
  const totalSections = course?.sections?.length || 0;
  const categoryName = categories.find((c) => c.id === course?.categoryId)?.name;
  const resolvedThumb = course?.thumbnailPath
    ? course.thumbnailPath.startsWith('http')
      ? course.thumbnailPath
      : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${course.thumbnailPath}`
    : null;

  return (
    <DashboardLayout>
      <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}.panel-anim{animation:fadeUp .4s cubic-bezier(.21,.9,.35,1)}`}</style>
      <div className="space-y-6 pb-16">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-10 h-10 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl border border-red-100 p-10 text-center">
            <AlertCircle size={40} className="mx-auto text-red-400 mb-3" />
            <p className="font-extrabold text-slate-800 text-lg mb-1">Gagal Memuat Kelas</p>
            <p className="text-sm text-slate-500 mb-5">{error}</p>
            <Link href="/instructor" className="inline-flex items-center gap-2 bg-[#0f172a] text-white font-bold text-sm px-6 py-3 rounded-full">
              <ArrowLeft size={16} /> Kembali ke Dashboard
            </Link>
          </div>
        ) : notOwner ? (
          <div className="bg-white rounded-2xl border border-amber-100 p-10 text-center">
            <AlertCircle size={40} className="mx-auto text-amber-400 mb-3" />
            <p className="font-extrabold text-slate-800 text-lg mb-1">Anda bukan pengampu kursus ini</p>
            <p className="text-sm text-slate-500 mb-5">Hanya pengampu kelas yang dapat mengelola halaman ini.</p>
            <Link href="/instructor" className="inline-flex items-center gap-2 bg-[#0f172a] text-white font-bold text-sm px-6 py-3 rounded-full">
              <ArrowLeft size={16} /> Kembali ke Dashboard
            </Link>
          </div>
        ) : course ? (
          <>
            {/* Header halaman */}
            <div>
              <h1 className="text-[30px] font-black tracking-tight text-slate-900">Kelola Kelas</h1>
              <p className="text-base font-medium text-slate-500 mt-1.5">Atur silabus, pantau progress dan tugas siswa, dan kelola kelas ini.</p>
            </div>

            {/* Baris tombol */}
            <div className="flex items-center justify-between mb-4">
              <Link
                href="/instructor"
                className="group inline-flex items-center gap-2.5 bg-white border-[1.5px] border-slate-200 shadow-[0_4px_14px_rgba(15,23,42,0.05)] text-slate-900 font-extrabold text-[15px] py-[13px] pl-[22px] pr-7 rounded-full transition-all hover:border-blue-600 hover:text-blue-600 hover:shadow-[0_8px_20px_rgba(37,99,235,0.15)] hover:-translate-y-px active:scale-[.97]"
              >
                <ArrowLeft size={18} strokeWidth={2.5} className="transition-transform group-hover:-translate-x-[3px]" /> Dashboard
              </Link>
              <Link
                href={`/kelas/${course.slug || course.id}`}
                target="_blank"
                className="inline-flex items-center justify-center gap-2.5 bg-blue-600 text-white font-bold text-[15px] py-[13px] px-7 rounded-full shrink-0 transition-all hover:bg-blue-700 hover:-translate-y-px hover:shadow-[0_10px_22px_rgba(37,99,235,0.35)] active:scale-[.97]"
              >
                <Eye size={19} /> Pratinjau Kelas
              </Link>
            </div>

            {/* Header kelas */}
            <div className="bg-white border border-slate-200/90 rounded-3xl px-6 py-6 sm:px-7 sm:py-[22px] flex flex-col sm:flex-row gap-6 sm:items-center shadow-[0_4px_25px_rgba(0,0,0,0.03)]">
              <div className="relative w-full sm:w-[180px] h-[150px] sm:h-[118px] rounded-[18px] overflow-hidden shrink-0 bg-[#2563eb]">
                {resolvedThumb && !thumbError ? (
                  <img src={resolvedThumb} alt={course.title} className="w-full h-full object-cover" onError={() => setThumbError(true)} />
                ) : (
                  <BookOpen size={88} className="absolute -right-3 -bottom-4 text-white/20 -rotate-[8deg]" strokeWidth={1.5} />
                )}
                {categoryName && (
                  <span className="absolute top-2.5 left-2.5 bg-white/90 text-blue-700 text-[10.5px] font-extrabold px-2.5 py-1 rounded-full">{categoryName}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-[28px] font-black tracking-tight text-slate-900 leading-snug">{course.title}</h2>
                <div className="flex items-center gap-[18px] text-[15.5px] text-slate-500 font-semibold mt-3 flex-wrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={18} className="text-slate-400" /> {studentCount} siswa
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen size={18} className="text-slate-400" /> {totalSections} modul · {totalLessons} materi
                  </span>
                  <span className={`text-[13px] font-extrabold px-3.5 py-1.5 rounded-full ${isPublished ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    {isPublished ? 'Publik' : 'Draft'}
                  </span>
                </div>
              </div>
            </div>


            {/* Tab bar — sliding pill hitam */}
            <div className="relative inline-flex bg-[#eef1f6] border border-slate-200/70 rounded-full p-1.5 max-w-full overflow-x-auto shrink-0">
              <div
                className="absolute top-1.5 bottom-1.5 bg-[#0f172a] rounded-full shadow-[0_6px_16px_rgba(15,23,42,0.3)] transition-all duration-300 pointer-events-none"
                style={{ left: slider.left, width: slider.width, transitionTimingFunction: 'cubic-bezier(.21,.9,.35,1)' }}
              />
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  ref={(el) => {
                    tabRefs.current[t.key] = el;
                  }}
                  onClick={() => setActiveTab(t.key)}
                  className={`relative z-10 whitespace-nowrap px-6 py-[11px] rounded-full text-[14.5px] font-extrabold transition-colors duration-300 cursor-pointer ${
                    activeTab === t.key
                      ? `text-white ${slider.width === 0 ? 'bg-[#0f172a] shadow-[0_6px_16px_rgba(15,23,42,0.3)]' : ''}`
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div key={activeTab} className={activeTab === 'pengaturan' ? 'hidden' : 'panel-anim'}>
              {/* PANEL: Silabus — Editor */}
              {activeTab === 'silabus' && (
                <div className="space-y-6">
                  {sylMsg && (
                    <div className={`p-4 rounded-2xl text-sm font-bold border flex items-center justify-between shadow-sm animate-in fade-in ${sylMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                      <div className="flex items-center gap-2.5">
                        {sylMsg.type === 'ok' ? (
                          <CheckCircle2 size={18} className="text-emerald-600" />
                        ) : (
                          <X size={18} className="text-rose-600" />
                        )}
                        <span>{sylMsg.text}</span>
                      </div>
                      <button onClick={() => setSylMsg(null)} className="font-black text-slate-500 hover:text-slate-700 cursor-pointer p-1">✕</button>
                    </div>
                  )}

                  {course.sections && course.sections.length > 0 ? (
                    <div className="space-y-6">
                      {course.sections.map((sec, si) => {
                        const open = openSectionId === sec.id;
                        const isEditingSec = editingSectionId === sec.id;
                        const sectionDurationMinutes = Math.round((sec.lessons?.reduce((acc, l) => acc + (l.duration || 600), 0) || 0) / 60);
                        const cleanSectionTitle = sec.title.replace(/^(?:(?:bab|modul)\s*\d+[\s.:-]*|\d+[\s.:-]+)/i, '').trim() || sec.title;
                        return (
                          <div key={sec.id} className="bg-white border border-slate-200/90 rounded-3xl shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden transition-all hover:border-slate-300 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
                            <div className="bg-white px-6 sm:px-8 py-5 sm:py-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              {isEditingSec ? (
                                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3 animate-in fade-in duration-200">
                                  <div className="flex-1 min-w-0">
                                    <input
                                      type="text"
                                      autoFocus
                                      value={editingSectionTitle}
                                      onChange={(e) => setEditingSectionTitle(e.target.value)}
                                      onKeyDown={(e) => { if (e.key === 'Enter') handleSaveSectionTitle(sec.id); if (e.key === 'Escape') setEditingSectionId(null); }}
                                      placeholder="Nama bab/modul..."
                                      className="w-full h-12 bg-white border-2 border-blue-500 focus:border-blue-600 rounded-xl px-4 text-slate-900 text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 shadow-2xs transition-all"
                                    />
                                  </div>
                                  <div className="flex items-center gap-2.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveSectionTitle(sec.id)}
                                      disabled={sylBusy}
                                      className="h-12 px-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 disabled:opacity-50 text-white text-sm font-black rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                                    >
                                      <Check size={17} className="stroke-[3]" />
                                      <span>Simpan</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSectionId(null)}
                                      className="h-12 px-5 bg-white hover:bg-slate-100 active:scale-95 text-slate-600 text-sm font-bold rounded-xl border border-slate-200 shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                                    >
                                      <X size={17} />
                                      <span>Batal</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div
                                  onClick={() => setOpenSectionId(open ? null : sec.id)}
                                  className="flex items-center gap-4 cursor-pointer select-none group/title flex-1 min-w-0"
                                >
                                  <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center shadow-md shadow-blue-500/25 ring-4 ring-blue-100 group-hover/title:scale-105 group-hover/title:shadow-lg group-hover/title:shadow-blue-500/35 transition-all shrink-0">
                                    <ChevronDown
                                      size={22}
                                      strokeWidth={3}
                                      className={`transition-transform duration-300 ease-out text-white ${open ? '' : '-rotate-90'}`}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight group-hover/title:text-blue-600 transition-colors">
                                      {si + 1}. {cleanSectionTitle}
                                    </h3>
                                    <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
                                      <span>{sec.lessons?.length || 0} Materi</span>
                                      {sectionDurationMinutes > 0 && (
                                        <>
                                          <span className="mx-2 text-slate-300">•</span>
                                          <span>
                                            {sectionDurationMinutes >= 60
                                              ? `${Math.floor(sectionDurationMinutes / 60)} Jam ${sectionDurationMinutes % 60} Menit`
                                              : `${sectionDurationMinutes} Menit`}
                                          </span>
                                        </>
                                      )}
                                    </p>
                                  </div>
                                </div>
                              )}
                              {!isEditingSec && (
                                <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
                                  {(course.sections?.length || 0) > 1 && (
                                    <div className="h-11 px-1 bg-slate-50 border border-slate-200/90 rounded-2xl flex items-center gap-0.5 shadow-2xs">
                                      <button
                                        type="button"
                                        disabled={si === 0 || sylBusy}
                                        onClick={() => handleMoveSection(si, 'up')}
                                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-white transition-all ${si === 0 || sylBusy ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-95 shadow-2xs'}`}
                                        title="Pindahkan Bab ke Atas"
                                      >
                                        <ChevronUp size={16} />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={si === (course.sections?.length || 1) - 1 || sylBusy}
                                        onClick={() => handleMoveSection(si, 'down')}
                                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-white transition-all ${si === (course.sections?.length || 1) - 1 || sylBusy ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-95 shadow-2xs'}`}
                                        title="Pindahkan Bab ke Bawah"
                                      >
                                        <ChevronDown size={16} />
                                      </button>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => { setEditingSectionId(sec.id); setEditingSectionTitle(sec.title); }}
                                    className="h-11 px-4.5 bg-blue-50/80 hover:bg-blue-100 text-blue-700 hover:text-blue-800 text-xs sm:text-sm font-extrabold rounded-2xl border border-blue-200 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                                  >
                                    <Edit3 size={16} className="text-blue-600" />
                                    <span>Ubah</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSection(sec.id, sec.title)}
                                    disabled={sylBusy}
                                    className="h-11 px-4.5 bg-rose-50/80 hover:bg-rose-100 text-rose-600 hover:text-rose-700 text-xs sm:text-sm font-extrabold rounded-2xl border border-rose-200 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                                  >
                                    <Trash2 size={16} className="text-rose-500" />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              )}
                            </div>
                            {open && (
                              <div className="divide-y divide-slate-100 animate-in fade-in duration-200">
                              {(!sec.lessons || sec.lessons.length === 0) ? (
                                <div className="p-10 text-center space-y-2 bg-slate-50/30">
                                  <p className="text-sm font-bold text-slate-700">Belum ada materi pelajaran di bab ini.</p>
                                  <p className="text-xs text-slate-400">Klik tombol di bawah untuk menambahkan materi pertama ke bab ini.</p>
                                </div>
                              ) : (
                                sec.lessons.map((les, li) => {
                                  const isEditingLes = editingLesson?.id === les.id;
                                  const cleanLessonTitle = les.title.replace(/^(?:(?:materi|lesson)\s*\d+(?:\.\d+)?[\s.:-]*|\d+(?:\.\d+)?[\s.:-]+)/i, '').trim() || les.title;
                                  return (
                                    <div key={les.id}>
                                      <div className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-8 py-3.5 bg-white hover:bg-blue-50/30 transition-all">
                                        <div className="flex items-center gap-3.5 min-w-0">
                                          <div className="flex items-center gap-1 shrink-0">
                                            <div
                                              className="text-slate-400 hover:text-blue-600 cursor-grab active:cursor-grabbing shrink-0 transition-colors p-1.5 rounded-lg hover:bg-blue-50 active:scale-95"
                                              title="Geser untuk mengubah urutan materi"
                                            >
                                              <GripVertical size={16} />
                                            </div>
                                            <div className="flex flex-col -space-y-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                              <button
                                                type="button"
                                                disabled={li === 0 || sylBusy}
                                                onClick={(e) => { e.stopPropagation(); handleMoveLesson(sec.id, li, 'up'); }}
                                                className={`p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-all ${li === 0 || sylBusy ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-90'}`}
                                                title="Pindahkan ke Atas"
                                              >
                                                <ChevronUp size={12} />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={li === (sec.lessons?.length || 1) - 1 || sylBusy}
                                                onClick={(e) => { e.stopPropagation(); handleMoveLesson(sec.id, li, 'down'); }}
                                                className={`p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-all ${li === (sec.lessons?.length || 1) - 1 || sylBusy ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-90'}`}
                                                title="Pindahkan ke Bawah"
                                              >
                                                <ChevronDown size={12} />
                                              </button>
                                            </div>
                                          </div>
                                          {(() => {
                                            const isLink = les.type === 'assignment' && (les as any).content?.includes('"submissionType":"url"');
                                            return (
                                              <div className={`w-9 h-9 rounded-full flex items-center justify-center shadow-2xs group-hover:scale-110 transition-transform shrink-0 ${les.type === 'video' ? 'bg-rose-50 border border-rose-200/80 text-rose-600' : isLink ? 'bg-indigo-50 border border-indigo-200/80 text-indigo-600' : les.type === 'assignment' ? 'bg-blue-50 border border-blue-200/80 text-blue-600' : les.type === 'quiz' ? 'bg-purple-50 border border-purple-200/80 text-purple-600' : 'bg-emerald-50 border border-emerald-200/80 text-emerald-600'}`}>
                                                {les.type === 'video' ? (
                                                  <Video size={16} />
                                                ) : isLink ? (
                                                  <Link2 size={16} />
                                                ) : les.type === 'assignment' ? (
                                                  <PenTool size={16} />
                                                ) : les.type === 'quiz' ? (
                                                  <HelpCircle size={16} />
                                                ) : (
                                                  <FileText size={16} />
                                                )}
                                              </div>
                                            );
                                          })()}
                                          <div className="min-w-0">
                                            <span className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors truncate block">
                                              {si + 1}.{li + 1} {cleanLessonTitle}
                                            </span>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => handleStartEditLesson(sec.id, les)}
                                            className="h-8 px-3.5 bg-blue-50/80 hover:bg-blue-100 text-blue-700 hover:text-blue-800 border border-blue-200/90 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95 shadow-2xs"
                                          >
                                            <Edit3 size={13} className="text-blue-600" />
                                            <span>Ubah</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteLesson(les.id, les.title)}
                                            disabled={sylBusy}
                                            className="h-8 px-3.5 bg-rose-50/80 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200/90 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95 shadow-2xs"
                                          >
                                            <Trash2 size={13} className="text-rose-500" />
                                            <span>Hapus</span>
                                          </button>
                                        </div>
                                      </div>
                                      {isEditingLes && (
                                    <div id={`lesson-editor-${les.id}`} className="p-6 sm:p-8 bg-slate-50/70 border-t border-b border-blue-200">
                                      <form onSubmit={handleSaveLesson} className="bg-white border border-blue-200/90 p-6 sm:p-8 rounded-3xl space-y-6 shadow-sm animate-in fade-in duration-150">
                                        {/* Header */}
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                          <div className="flex items-center gap-3.5">
                                            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black shrink-0 shadow-2xs">
                                              <Edit3 size={20} />
                                            </div>
                                            <h4 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-wide">
                                              Ubah Materi Pembelajaran
                                            </h4>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={handleCancelEditLesson}
                                            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-all active:scale-95"
                                          >
                                            ✕ Batal
                                          </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Type size={15} className="text-blue-500" />
                                              <span>Judul Materi</span>
                                            </label>
                                            <input
                                              type="text"
                                              required
                                              value={lessonTitle}
                                              onChange={(e) => {
                                                setLessonTitle(e.target.value);
                                                setLessonSlug(slugify(e.target.value));
                                              }}
                                              placeholder="Contoh: Pengenalan Komponen..."
                                              className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-sm sm:text-base font-semibold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Link2 size={15} className="text-slate-400" />
                                              <span>Slug URL</span>
                                            </label>
                                            <input
                                              type="text"
                                              required
                                              value={lessonSlug}
                                              onChange={(e) => setLessonSlug(e.target.value)}
                                              className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Layers size={15} className="text-indigo-500" />
                                              <span>Tipe Materi</span>
                                            </label>
                                            <div className="relative" data-type-dropdown>
                                              <button
                                                type="button"
                                                onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                                                className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-2.5 text-slate-900 text-sm sm:text-base font-bold flex items-center justify-between shadow-2xs cursor-pointer transition-all active:scale-[0.99] focus:ring-4 focus:ring-blue-500/15"
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  {(() => {
                                                    const currentId = getCurrentLessonTypeId();
                                                    const opt = LESSON_TYPE_OPTIONS.find((t) => t.id === currentId) || LESSON_TYPE_OPTIONS[0];
                                                    const IconComp = opt.icon;
                                                    return (
                                                      <>
                                                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${opt.bg} ${opt.color}`}>
                                                          <IconComp size={16} />
                                                        </div>
                                                        <span className="truncate text-slate-900 font-extrabold">{opt.label}</span>
                                                      </>
                                                    );
                                                  })()}
                                                </div>
                                                <ChevronDown
                                                  size={18}
                                                  className={`text-slate-400 transition-transform duration-200 shrink-0 ml-2 ${isTypeDropdownOpen ? 'rotate-180 text-blue-600' : ''}`}
                                                />
                                              </button>

                                              {isTypeDropdownOpen && (
                                                <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 z-40 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                                                  {LESSON_TYPE_OPTIONS.map((t) => {
                                                    const isSelected = t.id === getCurrentLessonTypeId();
                                                    const IconComp = t.icon;
                                                    return (
                                                      <button
                                                        key={t.id}
                                                        type="button"
                                                        onClick={() => handleSelectLessonType(t.id)}
                                                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-all ${isSelected
                                                          ? 'bg-blue-50 text-blue-900 font-black ring-1 ring-blue-200/80'
                                                          : 'hover:bg-slate-50 text-slate-700 font-bold'
                                                          }`}
                                                      >
                                                        <div className="flex items-center gap-2.5">
                                                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${t.bg} ${t.color}`}>
                                                            <IconComp size={16} />
                                                          </div>
                                                          <span className="text-sm">{t.label}</span>
                                                        </div>
                                                        {isSelected && <Check size={16} className="text-blue-600 stroke-[3] shrink-0" />}
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                              )}
                                            </div>
                                          </div>

                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Clock size={15} className="text-emerald-500" />
                                              <span>Estimasi Durasi</span>
                                            </label>
                                            <div className="relative">
                                              <input
                                                type="number"
                                                required
                                                min={1}
                                                value={lessonDuration}
                                                onChange={(e) => setLessonDuration(Number(e.target.value))}
                                                className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl pl-4.5 pr-20 py-3 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                              />
                                              <span className="absolute right-4.5 top-1/2 -translate-y-1/2 text-sm sm:text-base font-bold text-slate-900 pointer-events-none">
                                                Menit
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="space-y-2.5">
                                          <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                            <FileText size={15} className="text-slate-400" />
                                            <span>Deskripsi Materi</span>
                                          </label>
                                          <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                            <LexkitEditor
                                              value={lessonDescription}
                                              onChange={(html) => setLessonDescription(html)}
                                              className="bg-white"
                                              placeholder="Tuliskan deskripsi atau ringkasan materi ini..."
                                            />
                                          </div>
                                        </div>

                                        {lessonType === 'video' ? (
                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Video size={15} className="text-rose-500" />
                                              <span>YouTube Video ID</span>
                                            </label>
                                            <input
                                              type="text"
                                              value={lessonYoutubeId}
                                              onChange={(e) => setLessonYoutubeId(e.target.value)}
                                              placeholder="Contoh: dQw4w9WgXcQ atau https://youtu.be/..."
                                              className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>
                                        ) : lessonType === 'assignment' ? (
                                          <div className="space-y-6">
                                            {/* Instruksi Tugas */}
                                            <div className="space-y-2">
                                              <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                                                <FileText size={15} className="text-blue-600" />
                                                <span>Instruksi Tugas</span>
                                              </label>
                                              <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                                <LexkitEditor
                                                  value={lessonContent}
                                                  onChange={(html) => setLessonContent(html)}
                                                  className="bg-white"
                                                  placeholder={
                                                    assignmentSubmissionType === 'url'
                                                      ? 'Tulis instruksi tugas dan panduan tautan yang harus dikumpulkan siswa...'
                                                      : 'Tulis pertanyaan atau instruksi tugas essay di sini...'
                                                  }
                                                />
                                              </div>
                                            </div>

                                            {/* Baris 1: Grid 3 Kolom Parameter Tugas (Maksimal Nilai & Batasi Pengumpulan) */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                              {/* Kolom 1: Maksimal Nilai */}
                                              <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Target size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Maksimal Nilai
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    Batas skor tertinggi yang dapat diperoleh siswa.
                                                  </p>
                                                </div>
                                                <div className="relative">
                                                  <input
                                                    type="number"
                                                    min={10}
                                                    max={100}
                                                    value={assignmentMaxScore}
                                                    onChange={(e) => setAssignmentMaxScore(Number(e.target.value))}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                                    Poin
                                                  </span>
                                                </div>
                                              </div>

                                              {/* Kolom 2: Batas Pengumpulan Tugas */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                        Batas Pengumpulan
                                                      </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">
                                                      {assignmentMaxAttempts > 0
                                                        ? 'Batas pengumpulan tugas siswa.'
                                                        : 'Bebas tanpa batasan kuota.'}
                                                    </p>
                                                  </div>

                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      if (assignmentMaxAttempts === 0) {
                                                        setAssignmentMaxAttempts(1);
                                                        setAssignmentAllowResubmit(false);
                                                      } else {
                                                        setAssignmentMaxAttempts(0);
                                                        setAssignmentAllowResubmit(true);
                                                      }
                                                    }}
                                                    className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentMaxAttempts > 0
                                                      ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                      : 'bg-slate-300 ring-1 ring-slate-300'
                                                      }`}
                                                    aria-label="Toggle Batas Pengumpulan Tugas"
                                                  >
                                                    <div
                                                      className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                    />
                                                  </button>
                                                </div>

                                                {assignmentMaxAttempts > 0 ? (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                                    <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                                    <div className="flex items-center gap-1.5">
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentMaxAttempts(Math.max(1, assignmentMaxAttempts - 1))}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        -
                                                      </button>
                                                      <input
                                                        type="number"
                                                        min={1}
                                                        max={99}
                                                        value={assignmentMaxAttempts}
                                                        onChange={(e) => setAssignmentMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                        className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentMaxAttempts(assignmentMaxAttempts + 1)}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        +
                                                      </button>
                                                      <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                        Kali
                                                      </span>
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                    <span>Status Pengumpulan:</span>
                                                    <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                      Tidak Terbatas
                                                    </span>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Kolom 3: Harus Dinilai Dulu (Gating Tugas) */}
                                                                                        <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
                                                                                          <div className="flex items-start justify-between gap-3">
                                                                                            <div>
                                                                                              <div className="flex items-center gap-2">
                                                                                                <Lock size={16} className="text-blue-600" />
                                                                                                <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                                                                  Harus Dinilai Dulu
                                                                                                </span>
                                                                                              </div>
                                                                                              <p className="text-xs text-slate-500 font-medium mt-1">
                                                                                                Siswa baru bisa membuka materi berikutnya setelah instruktur menilai & menyetujui (ACC) tugas ini.
                                                                                              </p>
                                                                                            </div>
                                                                                            <button
                                                                                              type="button"
                                                                                              onClick={() => setAssignmentRequireGrading(!assignmentRequireGrading)}
                                                                                              className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentRequireGrading
                                                                                                ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                                                                : 'bg-slate-300 ring-1 ring-slate-300'
                                                                                              }`}
                                                                                              aria-label="Toggle Harus Dinilai Dulu"
                                                                                            >
                                                                                              <div
                                                                                                className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentRequireGrading ? 'translate-x-5' : 'translate-x-0'
                                                                                                }`}
                                                                                              />
                                                                                            </button>
                                                                                          </div>
                                                                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                                                            <span>Status Gating:</span>
                                                                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                                                              {assignmentRequireGrading ? 'Aktif — Materi Berikutnya Terkunci' : 'Nonaktif'}
                                                                                            </span>
                                                                                          </div>
                                                                                        </div>
                                            </div>
                                                                                        {/* Batas Waktu (Tenggat Pengumpulan) */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <Clock size={16} className="text-blue-600" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                        Batas Waktu
                                                      </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">
                                                      {assignmentDueDateEnabled
                                                        ? 'Tenggat pengumpulan tugas siswa.'
                                                        : 'Tanpa tenggat pengumpulan.'}
                                                    </p>
                                                  </div>
                                            
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setAssignmentDueDateEnabled(!assignmentDueDateEnabled);
                                                    }}
                                                    className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentDueDateEnabled
                                                      ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                      : 'bg-slate-300 ring-1 ring-slate-300'
                                                      }`}
                                                    aria-label="Toggle Batas Waktu Tugas"
                                                  >
                                                    <div
                                                      className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                    />
                                                  </button>
                                                </div>
                                            
                                                {assignmentDueDateEnabled ? (
                                                  <div className="animate-in fade-in duration-150">
                                                    <input
                                                      type="datetime-local"
                                                      value={assignmentDueDate}
                                                      onChange={(e) => setAssignmentDueDate(e.target.value)}
                                                      className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                    />
                                                  </div>
                                                ) : (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                    <span>Status Tenggat:</span>
                                                    <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                      Tanpa Tenggat
                                                    </span>
                                                  </div>
                                                )}
                                                {assignmentDueDateEnabled && (
                                                  <div className="animate-in fade-in duration-150 space-y-2">
                                                    <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                                    <div className="grid grid-cols-2 gap-2">
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentLatePolicy('accept-marked')}
                                                        className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                      >
                                                        Terima & tandai Terlambat
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentLatePolicy('reject')}
                                                        className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                      >
                                                        Tolak pengumpulan
                                                      </button>
                                                    </div>
                                                    <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                                      {assignmentLatePolicy === 'reject'
                                                        ? 'Pengumpulan lewat tenggat ditolak. Resubmit revisi dari instruktur tetap diizinkan.'
                                                        : 'Pengumpulan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                                    </p>
                                                  </div>
                                                )}</div>
                                                                                        {/* Baris 2: Rubrik Penilaian (Full-Width Card - Model Poin Utama & Target Kelas) */}
                                            <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
                                              <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                                                <div className="flex items-center gap-2.5">
                                                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                                    <Award size={18} />
                                                  </div>
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                        Rubrik Penilaian
                                                      </h4>
                                                      <span className="text-[11px] font-bold text-slate-400 lowercase">(opsional)</span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                                                      Kriteria acuan dan bobot penilaian untuk tugas ini.
                                                    </p>
                                                  </div>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={handleAddRubric}
                                                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                                >
                                                  <Plus size={15} strokeWidth={2.5} />
                                                  <span>Tambah Poin</span>
                                                </button>
                                              </div>

                                              {assignmentRubrics.length === 0 ? (
                                                <div className="p-4 sm:p-5 rounded-2xl border border-dashed border-slate-200 bg-white text-xs sm:text-sm text-slate-500 font-medium text-center">
                                                  Belum ada poin rubrik penilaian.
                                                </div>
                                              ) : (
                                                <div className="space-y-2.5">
                                                  {assignmentRubrics.map((rubric, idx) => (
                                                    <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                                                      <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 ml-1 font-black text-xs">
                                                        {idx + 1}
                                                      </div>
                                                      <input
                                                        type="text"
                                                        value={rubric}
                                                        onChange={(e) => handleUpdateRubric(idx, e.target.value)}
                                                        placeholder={`Contoh: ${idx === 0
                                                          ? 'Kelengkapan fitur utama & fungsionalitas berjalan baik (40%)'
                                                          : idx === 1
                                                            ? 'Kerapian struktur kode dan dokumentasi (30%)'
                                                            : 'Desain responsif dan estetika antarmuka (30%)'
                                                          }`}
                                                        className="w-full py-2 px-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => handleRemoveRubric(idx)}
                                                        className="w-8 h-8 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                                                        title="Hapus poin rubrik ini"
                                                      >
                                                        <X size={16} strokeWidth={2.5} />
                                                      </button>
                                                    </div>
                                                  ))}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        ) : lessonType === 'quiz' ? (
                                          <div className="space-y-6">
                                            {/* Baris 1: Grid 3 Kolom Parameter Kuis */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                              {/* Kolom 1: Passing Grade (%) */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Target size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Passing Grade
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    Batas skor minimum kelulusan kuis.
                                                  </p>
                                                </div>
                                                <div className="relative">
                                                  <input
                                                    type="number"
                                                    min={10}
                                                    max={100}
                                                    value={quizPassingGrade}
                                                    onChange={(e) => setQuizPassingGrade(Number(e.target.value))}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-12 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                                    %
                                                  </span>
                                                </div>
                                              </div>

                                              {/* Kolom 3: Batasi Kesempatan Mengulang */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                        Batas Pengerjaan
                                                      </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">
                                                      {quizMaxAttempts > 0
                                                        ? 'Batas pengerjaan kuis siswa.'
                                                        : 'Bebas tanpa batasan kuota.'}
                                                    </p>
                                                  </div>

                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      if (quizMaxAttempts === 0) {
                                                        setQuizMaxAttempts(3);
                                                        setQuizAllowRetake(true);
                                                      } else {
                                                        setQuizMaxAttempts(0);
                                                        setQuizAllowRetake(true);
                                                      }
                                                    }}
                                                    className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizMaxAttempts > 0
                                                      ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                      : 'bg-slate-300 ring-1 ring-slate-300'
                                                      }`}
                                                    aria-label="Toggle Batasi Kesempatan Kuis"
                                                  >
                                                    <div
                                                      className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                    />
                                                  </button>
                                                </div>

                                                {quizMaxAttempts > 0 ? (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                                    <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                                    <div className="flex items-center gap-1.5">
                                                      <button
                                                        type="button"
                                                        onClick={() => setQuizMaxAttempts(Math.max(1, quizMaxAttempts - 1))}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        -
                                                      </button>
                                                      <input
                                                        type="number"
                                                        min={1}
                                                        max={99}
                                                        value={quizMaxAttempts}
                                                        onChange={(e) => setQuizMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                        className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => setQuizMaxAttempts(quizMaxAttempts + 1)}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        +
                                                      </button>
                                                      <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                        Kali
                                                      </span>
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                    <span>Status Percobaan:</span>
                                                    <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                      Tidak Terbatas
                                                    </span>
                                                  </div>
                                                )}
                                              </div>
                                              {/* Mengulang Setelah Selesai */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3 sm:col-span-2">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">Mengulang Setelah Selesai</span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">{quizAllowRetryAfterComplete ? 'Siswa boleh mencoba lagi setelah lesson selesai.' : 'Tombol Coba Lagi hilang setelah lesson selesai.'}</p>
                                                  </div>
                                                  <button type="button" onClick={() => setQuizAllowRetryAfterComplete(!quizAllowRetryAfterComplete)} className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizAllowRetryAfterComplete ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20' : 'bg-slate-300 ring-1 ring-slate-300'}`} aria-label="Toggle Mengulang Setelah Selesai">
                                                    <div className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizAllowRetryAfterComplete ? 'translate-x-5' : 'translate-x-0'}`} />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>

                                            {/* Batas Waktu (Menit) */}
                                            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                              <div className="flex items-start justify-between gap-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Clock size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Batas Waktu
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    {quizTimerEnabled
                                                      ? 'Durasi pengerjaan kuis siswa.'
                                                      : 'Tanpa batas waktu pengerjaan.'}
                                                  </p>
                                                </div>

                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (!quizTimerEnabled) {
                                                      setQuizTimerEnabled(true);
                                                      if (!quizTimerMinutes) setQuizTimerMinutes(15);
                                                    } else {
                                                      setQuizTimerEnabled(false);
                                                    }
                                                  }}
                                                  className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizTimerEnabled
                                                    ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                    : 'bg-slate-300 ring-1 ring-slate-300'
                                                    }`}
                                                  aria-label="Toggle Batas Waktu Kuis"
                                                >
                                                  <div
                                                    className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizTimerEnabled ? 'translate-x-5' : 'translate-x-0'
                                                      }`}
                                                  />
                                                </button>
                                              </div>

                                              {quizTimerEnabled ? (
                                                <div className="relative animate-in fade-in duration-150">
                                                  <input
                                                    type="number"
                                                    min={0}
                                                    value={quizTimerMinutes}
                                                    onChange={(e) => setQuizTimerMinutes(Number(e.target.value))}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                                    Menit
                                                  </span>
                                                </div>
                                              ) : (
                                                <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                  <span>Status Batas Waktu:</span>
                                                  <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                    Tidak Terbatas
                                                  </span>
                                                </div>
                                              )}
                                            </div>

                                            {/* Tenggat Kuis */}
                                            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                              <div className="flex items-start justify-between gap-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Clock size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Tenggat Kuis
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    {quizDueDateEnabled
                                                      ? 'Tenggat pengerjaan kuis siswa.'
                                                      : 'Tanpa tenggat kuis.'}
                                                  </p>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setQuizDueDateEnabled(!quizDueDateEnabled);
                                                  }}
                                                  className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizDueDateEnabled
                                                    ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                    : 'bg-slate-300 ring-1 ring-slate-300'
                                                    }`}
                                                  aria-label="Toggle Tenggat Kuis"
                                                >
                                                  <div
                                                    className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                                      }`}
                                                  />
                                                </button>
                                              </div>
                                              {quizDueDateEnabled ? (
                                                <div className="animate-in fade-in duration-150">
                                                  <input
                                                    type="datetime-local"
                                                    value={quizDueDate}
                                                    onChange={(e) => setQuizDueDate(e.target.value)}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                </div>
                                              ) : (
                                                <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                  <span>Status Tenggat:</span>
                                                  <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                    Tanpa Tenggat
                                                  </span>
                                                </div>
                                              )}
                                              {quizDueDateEnabled && (
                                                <div className="animate-in fade-in duration-150 space-y-2">
                                                  <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                                  <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                      type="button"
                                                      onClick={() => setQuizLatePolicy('accept-marked')}
                                                      className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                    >
                                                      Terima & tandai Terlambat
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => setQuizLatePolicy('reject')}
                                                      className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                    >
                                                      Tolak pengumpulan
                                                    </button>
                                                  </div>
                                                  <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                                    {quizLatePolicy === 'reject'
                                                      ? 'Pengerjaan lewat tenggat ditolak dan attempt tidak tercatat.'
                                                      : 'Pengerjaan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                                  </p>
                                                </div>
                                              )}
                                            </div>

                                            {/* Baris 2: Header Daftar Pertanyaan Kuis */}
                                            <div className="flex items-center justify-between gap-3 pt-2">
                                              <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                                  <HelpCircle size={18} />
                                                </div>
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                      Daftar Pertanyaan Kuis
                                                    </h4>
                                                    <span className="text-xs font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
                                                      {quizQuestions.length} Soal
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                                                    Soal pilihan ganda beserta pilihan jawaban dan kunci jawaban.
                                                  </p>
                                                </div>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={handleAddQuizQuestion}
                                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                              >
                                                <Plus size={15} strokeWidth={2.5} />
                                                <span>Tambah Soal</span>
                                              </button>
                                            </div>

                                            {/* Daftar Kartu Soal */}
                                            {quizQuestions.length === 0 ? (
                                              <div className="p-8 sm:p-10 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 text-center space-y-3.5">
                                                <div className="w-13 h-13 rounded-2xl bg-blue-50 border border-blue-100/80 text-blue-600 flex items-center justify-center mx-auto shadow-2xs">
                                                  <HelpCircle size={26} />
                                                </div>
                                                <div className="space-y-1">
                                                  <h5 className="text-sm sm:text-base font-black text-slate-800">
                                                    Belum Ada Pertanyaan Kuis
                                                  </h5>
                                                  <p className="text-xs sm:text-sm text-slate-400 font-medium max-w-sm mx-auto">
                                                    Daftar pertanyaan masih kosong. Klik tombol di bawah untuk mulai menambahkan soal pilihan ganda.
                                                  </p>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={handleAddQuizQuestion}
                                                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                                                >
                                                  <Plus size={16} strokeWidth={2.5} />
                                                  <span>Tambah Soal Pertama</span>
                                                </button>
                                              </div>
                                            ) : (
                                              <div className="space-y-4">
                                                {quizQuestions.map((q, qIdx) => (
                                                  <div
                                                    key={qIdx}
                                                    className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs hover:border-slate-300 transition-all"
                                                  >
                                                    {/* Header Soal */}
                                                    <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                                                      <div className="flex items-center gap-2.5">
                                                        <span className="w-7 h-7 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                                          {qIdx + 1}
                                                        </span>
                                                        <span className="text-sm font-extrabold text-slate-900">
                                                          Pertanyaan #{qIdx + 1}
                                                        </span>
                                                      </div>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleRemoveQuizQuestion(qIdx)}
                                                        className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                                                      >
                                                        <Trash2 size={13} />
                                                        <span>Hapus Soal</span>
                                                      </button>
                                                    </div>

                                                    {/* Input Teks Pertanyaan (Rich Text) */}
                                                    <div>
                                                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                        Teks Pertanyaan <span className="text-rose-500">*</span>
                                                      </label>
                                                      <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                                        <LexkitEditor
                                                          value={q.questionText}
                                                          onChange={(html) => handleUpdateQuizQuestion(qIdx, 'questionText', html)}
                                                          className="bg-white"
                                                          placeholder="Tuliskan butir pertanyaan kuis di sini..."
                                                        />
                                                      </div>
                                                    </div>

                                                    {/* Grid Pilihan Jawaban */}
                                                    <div className="space-y-2.5">
                                                      <div className="flex items-center justify-between">
                                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                                                          Pilihan Jawaban
                                                        </label>
                                                        <span className="text-3xs text-slate-600 font-semibold tracking-wide">
                                                          Klik bulatan/kartu untuk memilih kunci jawaban benar
                                                        </span>
                                                      </div>

                                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                        {['A', 'B', 'C', 'D'].map((letter, optIdx) => {
                                                          const isCorrect = q.correctOptionIndex === optIdx;
                                                          return (
                                                            <div
                                                              key={optIdx}
                                                              onClick={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                              className={`flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${isCorrect
                                                                ? 'bg-emerald-50/60 border-emerald-500 ring-2 ring-emerald-500/20'
                                                                : 'bg-white border-slate-200/90 hover:border-slate-300'
                                                                }`}
                                                            >
                                                              <input
                                                                type="radio"
                                                                name={`quiz-correct-edit-${qIdx}`}
                                                                checked={isCorrect}
                                                                onChange={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                                className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                                                              />
                                                              <span
                                                                className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${isCorrect
                                                                  ? 'bg-emerald-600 text-white'
                                                                  : 'bg-slate-100 text-slate-600'
                                                                  }`}
                                                              >
                                                                {letter}
                                                              </span>
                                                              <input
                                                                type="text"
                                                                required
                                                                value={q.options[optIdx] || ''}
                                                                onChange={(e) => handleUpdateQuizOption(qIdx, optIdx, e.target.value)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                placeholder={`Pilihan ${letter}`}
                                                                className="w-full bg-transparent text-slate-900 text-xs sm:text-sm font-semibold focus:outline-none placeholder:text-slate-400"
                                                              />
                                                              {isCorrect && (
                                                                <span className="shrink-0 text-3xs font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                                                  Kunci
                                                                </span>
                                                              )}
                                                            </div>
                                                          );
                                                        })}
                                                      </div>
                                                    </div>

                                                    {/* Input Penjelasan / Pembahasan */}
                                                    <div>
                                                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                        Pembahasan / Penjelasan Jawaban <span className="text-slate-400 font-normal normal-case">(opsional)</span>
                                                      </label>
                                                      <input
                                                        type="text"
                                                        value={q.explanation || ''}
                                                        onChange={(e) => handleUpdateQuizQuestion(qIdx, 'explanation', e.target.value)}
                                                        placeholder="Berikan penjelasan singkat mengapa jawaban tersebut benar..."
                                                        className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs placeholder:text-slate-400"
                                                      />
                                                    </div>
                                                  </div>
                                                ))}

                                                {/* Tombol Tambah Soal Tambahan di Bagian Bawah */}
                                                <button
                                                  type="button"
                                                  onClick={handleAddQuizQuestion}
                                                  className="w-full py-3.5 border-2 border-dashed border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 rounded-2xl text-slate-500 hover:text-blue-600 font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                                                >
                                                  <Plus size={16} strokeWidth={2.5} />
                                                  <span>Tambah Soal Berikutnya</span>
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="space-y-2.5">
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <FileText size={15} className="text-emerald-600" />
                                              <span>Konten Teks Artikel</span>
                                            </label>
                                            <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                              <LexkitEditor
                                                value={lessonContent}
                                                onChange={(html) => setLessonContent(html)}
                                                className="bg-white"
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {/* Footer Action Bar */}
                                        <div className="flex items-center justify-end gap-3.5 pt-4 border-t border-slate-100">
                                          <button
                                            type="button"
                                            onClick={handleCancelEditLesson}
                                            className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-700 font-bold text-sm sm:text-base rounded-2xl border border-slate-200 shadow-2xs transition-all cursor-pointer active:scale-95"
                                          >
                                            Batal
                                          </button>
                                          <button
                                            type="submit"
                                            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm sm:text-base rounded-2xl shadow-md shadow-blue-500/25 cursor-pointer active:scale-95 transition-all inline-flex items-center gap-2.5"
                                          >
                                            <Check size={18} className="stroke-[3]" />
                                            <span>Simpan</span>
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                      )}
                                    </div>
                                  );
                                })
                              )}
                              {activeAddLessonSectionId === sec.id ? (
                            <div id={`add-lesson-form-${sec.id}`} className="p-6 sm:p-8 bg-slate-50/70 border-t border-dashed border-blue-200">
                              <form onSubmit={handleAddLesson} className="bg-white border border-blue-200 p-6 sm:p-7 rounded-3xl space-y-5 shadow-sm animate-in fade-in duration-150">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                  <div className="flex items-center gap-3.5">
                                    <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black shrink-0 shadow-2xs">
                                      <Plus size={20} />
                                    </div>
                                    <h4 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-wide">
                                      {lessonType === 'assignment' ? 'Buat Tugas Praktik Baru' : lessonType === 'quiz' ? 'Buat Kuis Baru' : 'Buat Materi Pembelajaran Baru'}
                                    </h4>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleCancelAddLesson}
                                    className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-all active:scale-95"
                                  >
                                    ✕ Batal
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Type size={15} className="text-blue-500" />
                                      <span>Judul Materi</span>
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={lessonTitle}
                                      onChange={(e) => {
                                        setLessonTitle(e.target.value);
                                        setLessonSlug(slugify(e.target.value));
                                      }}
                                      placeholder={lessonType === 'assignment' ? 'Tugas: Relasi DB Prisma ORM' : 'Contoh: Pengenalan Komponen...'}
                                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-sm sm:text-base font-semibold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Link2 size={15} className="text-slate-400" />
                                      <span>Slug URL</span>
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={lessonSlug}
                                      onChange={(e) => setLessonSlug(e.target.value)}
                                      placeholder="pengenalan-komponen"
                                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Layers size={15} className="text-indigo-500" />
                                      <span>Tipe Materi</span>
                                    </label>
                                    <div className="relative" data-type-dropdown>
                                      <button
                                        type="button"
                                        onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                                        className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-2.5 text-slate-900 text-sm sm:text-base font-bold flex items-center justify-between shadow-2xs cursor-pointer transition-all active:scale-[0.99] focus:ring-4 focus:ring-blue-500/15"
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          {(() => {
                                            const currentId = getCurrentLessonTypeId();
                                            const opt = LESSON_TYPE_OPTIONS.find((t) => t.id === currentId) || LESSON_TYPE_OPTIONS[0];
                                            const IconComp = opt.icon;
                                            return (
                                              <>
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${opt.bg} ${opt.color}`}>
                                                  <IconComp size={16} />
                                                </div>
                                                <span className="truncate text-slate-900 font-extrabold">{opt.label}</span>
                                              </>
                                            );
                                          })()}
                                        </div>
                                        <ChevronDown
                                          size={18}
                                          className={`text-slate-400 transition-transform duration-200 shrink-0 ml-2 ${isTypeDropdownOpen ? 'rotate-180 text-blue-600' : ''}`}
                                        />
                                      </button>

                                      {isTypeDropdownOpen && (
                                        <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 z-40 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                                          {LESSON_TYPE_OPTIONS.map((t) => {
                                            const isSelected = t.id === getCurrentLessonTypeId();
                                            const IconComp = t.icon;
                                            return (
                                              <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => handleSelectLessonType(t.id)}
                                                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-all ${isSelected
                                                  ? 'bg-blue-50 text-blue-900 font-black ring-1 ring-blue-200/80'
                                                  : 'hover:bg-slate-50 text-slate-700 font-bold'
                                                  }`}
                                              >
                                                <div className="flex items-center gap-2.5">
                                                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${t.bg} ${t.color}`}>
                                                    <IconComp size={16} />
                                                  </div>
                                                  <span className="text-sm">{t.label}</span>
                                                </div>
                                                {isSelected && <Check size={16} className="text-blue-600 stroke-[3] shrink-0" />}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Clock size={15} className="text-emerald-500" />
                                      <span>Estimasi Durasi</span>
                                    </label>
                                    <div className="relative">
                                      <input
                                        type="number"
                                        required
                                        min={1}
                                        value={lessonDuration}
                                        onChange={(e) => setLessonDuration(Number(e.target.value))}
                                        className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl pl-4.5 pr-20 py-3 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                      />
                                      <span className="absolute right-4.5 top-1/2 -translate-y-1/2 text-sm sm:text-base font-bold text-slate-900 pointer-events-none">
                                        Menit
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-2.5">
                                  <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                    <FileText size={15} className="text-slate-400" />
                                    <span>Deskripsi Materi</span>
                                  </label>
                                  <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                    <LexkitEditor
                                      value={lessonDescription}
                                      onChange={(html) => setLessonDescription(html)}
                                      className="bg-white"
                                      placeholder="Tuliskan deskripsi atau ringkasan materi ini..."
                                    />
                                  </div>
                                </div>

                                {lessonType === 'video' ? (
                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Video size={15} className="text-rose-500" />
                                      <span>YouTube Video ID</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={lessonYoutubeId}
                                      onChange={(e) => setLessonYoutubeId(e.target.value)}
                                      placeholder="Contoh: dQw4w9WgXcQ atau https://youtu.be/..."
                                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                    />
                                  </div>
                                ) : lessonType === 'assignment' ? (
                                  <div className="space-y-6">
                                    {/* Instruksi Tugas */}
                                    <div className="space-y-2">
                                      <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                                        <FileText size={15} className="text-blue-600" />
                                        <span>Instruksi Tugas</span>
                                      </label>
                                      <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                        <LexkitEditor
                                          value={lessonContent}
                                          onChange={(html) => setLessonContent(html)}
                                          className="bg-white"
                                          placeholder={
                                            assignmentSubmissionType === 'url'
                                              ? 'Tulis instruksi tugas dan panduan tautan yang harus dikumpulkan siswa...'
                                              : 'Tulis pertanyaan atau instruksi tugas essay di sini...'
                                          }
                                        />
                                      </div>
                                    </div>

                                    {/* Grid 3 Kolom Parameter Tugas (Maksimal Nilai & Batasi Pengumpulan) */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                      {/* Kolom 1: Maksimal Nilai */}
                                      <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Target size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Maksimal Nilai
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            Batas skor tertinggi yang dapat diperoleh siswa.
                                          </p>
                                        </div>
                                        <div className="relative">
                                          <input
                                            type="number"
                                            min={10}
                                            max={100}
                                            value={assignmentMaxScore}
                                            onChange={(e) => setAssignmentMaxScore(Number(e.target.value))}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                            Poin
                                          </span>
                                        </div>
                                      </div>

                                      {/* Kolom 2: Batas Pengumpulan Tugas */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                Batas Pengumpulan
                                              </span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">
                                              {assignmentMaxAttempts > 0
                                                ? 'Batas pengumpulan tugas siswa.'
                                                : 'Bebas tanpa batasan kuota.'}
                                            </p>
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (assignmentMaxAttempts === 0) {
                                                setAssignmentMaxAttempts(1);
                                                setAssignmentAllowResubmit(false);
                                              } else {
                                                setAssignmentMaxAttempts(0);
                                                setAssignmentAllowResubmit(true);
                                              }
                                            }}
                                            className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentMaxAttempts > 0
                                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                              : 'bg-slate-300 ring-1 ring-slate-300'
                                              }`}
                                            aria-label="Toggle Batas Pengumpulan Tugas"
                                          >
                                            <div
                                              className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                }`}
                                            />
                                          </button>
                                        </div>

                                        {assignmentMaxAttempts > 0 ? (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                            <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentMaxAttempts(Math.max(1, assignmentMaxAttempts - 1))}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                -
                                              </button>
                                              <input
                                                type="number"
                                                min={1}
                                                max={99}
                                                value={assignmentMaxAttempts}
                                                onChange={(e) => setAssignmentMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentMaxAttempts(assignmentMaxAttempts + 1)}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                +
                                              </button>
                                              <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                Kali
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                            <span>Status Pengumpulan:</span>
                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                              Tidak Terbatas
                                            </span>
                                          </div>
                                        )}
                                      </div>

                                      {/* Kolom 3: Harus Dinilai Dulu (Gating Tugas) */}
                                                                        <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
                                                                          <div className="flex items-start justify-between gap-3">
                                                                            <div>
                                                                              <div className="flex items-center gap-2">
                                                                                <Lock size={16} className="text-blue-600" />
                                                                                <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                                                  Harus Dinilai Dulu
                                                                                </span>
                                                                              </div>
                                                                              <p className="text-xs text-slate-500 font-medium mt-1">
                                                                                Siswa baru bisa membuka materi berikutnya setelah instruktur menilai & menyetujui (ACC) tugas ini.
                                                                              </p>
                                                                            </div>
                                                                            <button
                                                                              type="button"
                                                                              onClick={() => setAssignmentRequireGrading(!assignmentRequireGrading)}
                                                                              className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentRequireGrading
                                                                                ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                                                : 'bg-slate-300 ring-1 ring-slate-300'
                                                                              }`}
                                                                              aria-label="Toggle Harus Dinilai Dulu"
                                                                            >
                                                                              <div
                                                                                className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentRequireGrading ? 'translate-x-5' : 'translate-x-0'
                                                                                }`}
                                                                              />
                                                                            </button>
                                                                          </div>
                                                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                                            <span>Status Gating:</span>
                                                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                                              {assignmentRequireGrading ? 'Aktif — Materi Berikutnya Terkunci' : 'Nonaktif'}
                                                                            </span>
                                                                          </div>
                                                                        </div>
                                    </div>
                                                                        {/* Batas Waktu (Tenggat Pengumpulan) */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <Clock size={16} className="text-blue-600" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                Batas Waktu
                                              </span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">
                                              {assignmentDueDateEnabled
                                                ? 'Tenggat pengumpulan tugas siswa.'
                                                : 'Tanpa tenggat pengumpulan.'}
                                            </p>
                                          </div>
                                    
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setAssignmentDueDateEnabled(!assignmentDueDateEnabled);
                                            }}
                                            className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentDueDateEnabled
                                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                              : 'bg-slate-300 ring-1 ring-slate-300'
                                              }`}
                                            aria-label="Toggle Batas Waktu Tugas"
                                          >
                                            <div
                                              className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                                }`}
                                            />
                                          </button>
                                        </div>
                                    
                                        {assignmentDueDateEnabled ? (
                                          <div className="animate-in fade-in duration-150">
                                            <input
                                              type="datetime-local"
                                              value={assignmentDueDate}
                                              onChange={(e) => setAssignmentDueDate(e.target.value)}
                                              className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>
                                        ) : (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                            <span>Status Tenggat:</span>
                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                              Tanpa Tenggat
                                            </span>
                                          </div>
                                        )}
                                        {assignmentDueDateEnabled && (
                                          <div className="animate-in fade-in duration-150 space-y-2">
                                            <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                            <div className="grid grid-cols-2 gap-2">
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentLatePolicy('accept-marked')}
                                                className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                              >
                                                Terima & tandai Terlambat
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentLatePolicy('reject')}
                                                className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                              >
                                                Tolak pengumpulan
                                              </button>
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                              {assignmentLatePolicy === 'reject'
                                                ? 'Pengumpulan lewat tenggat ditolak. Resubmit revisi dari instruktur tetap diizinkan.'
                                                : 'Pengumpulan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                            </p>
                                          </div>
                                        )}</div>
                                                                        {/* Rubrik Penilaian (Full-Width Card - Model Poin Utama & Target Kelas) */}
                                    <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
                                      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                                        <div className="flex items-center gap-2.5">
                                          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                            <Award size={18} />
                                          </div>
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                Rubrik Penilaian
                                              </h4>
                                              <span className="text-[11px] font-bold text-slate-400 lowercase">(opsional)</span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                              Kriteria acuan dan bobot penilaian untuk tugas ini.
                                            </p>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={handleAddRubric}
                                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                        >
                                          <Plus size={15} strokeWidth={2.5} />
                                          <span>Tambah Poin</span>
                                        </button>
                                      </div>

                                      {assignmentRubrics.length === 0 ? (
                                        <div className="p-4 sm:p-5 rounded-2xl border border-dashed border-slate-200 bg-white text-xs sm:text-sm text-slate-500 font-medium text-center">
                                          Belum ada poin rubrik penilaian.
                                        </div>
                                      ) : (
                                        <div className="space-y-2.5">
                                          {assignmentRubrics.map((rubric, idx) => (
                                            <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                                              <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 ml-1 font-black text-xs">
                                                {idx + 1}
                                              </div>
                                              <input
                                                type="text"
                                                value={rubric}
                                                onChange={(e) => handleUpdateRubric(idx, e.target.value)}
                                                placeholder={`Contoh: ${idx === 0
                                                  ? 'Kelengkapan fitur utama & fungsionalitas berjalan baik (40%)'
                                                  : idx === 1
                                                    ? 'Kerapian struktur kode dan dokumentasi (30%)'
                                                    : 'Desain responsif dan estetika antarmuka (30%)'
                                                  }`}
                                                className="w-full py-2 px-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveRubric(idx)}
                                                className="w-8 h-8 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                                                title="Hapus poin rubrik ini"
                                              >
                                                <X size={16} strokeWidth={2.5} />
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : lessonType === 'quiz' ? (
                                  <div className="space-y-6">
                                    {/* Baris 1: Grid 3 Kolom Parameter Kuis */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                      {/* Kolom 1: Passing Grade (%) */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Target size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Passing Grade
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            Batas skor minimum kelulusan kuis.
                                          </p>
                                        </div>
                                        <div className="relative">
                                          <input
                                            type="number"
                                            min={10}
                                            max={100}
                                            value={quizPassingGrade}
                                            onChange={(e) => setQuizPassingGrade(Number(e.target.value))}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-12 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                            %
                                          </span>
                                        </div>
                                      </div>

                                      {/* Kolom 3: Batasi Kesempatan Mengulang */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                              <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                Batas Pengerjaan
                                              </span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">
                                              {quizMaxAttempts > 0
                                                ? 'Batas pengerjaan kuis siswa.'
                                                : 'Bebas tanpa batasan kuota.'}
                                            </p>
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (quizMaxAttempts === 0) {
                                                setQuizMaxAttempts(3);
                                                setQuizAllowRetake(true);
                                              } else {
                                                setQuizMaxAttempts(0);
                                                setQuizAllowRetake(true);
                                              }
                                            }}
                                            className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizMaxAttempts > 0
                                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                              : 'bg-slate-300 ring-1 ring-slate-300'
                                              }`}
                                            aria-label="Toggle Batasi Kesempatan Kuis"
                                          >
                                            <div
                                              className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                }`}
                                            />
                                          </button>
                                        </div>

                                        {quizMaxAttempts > 0 ? (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                            <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => setQuizMaxAttempts(Math.max(1, quizMaxAttempts - 1))}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                -
                                              </button>
                                              <input
                                                type="number"
                                                min={1}
                                                max={99}
                                                value={quizMaxAttempts}
                                                onChange={(e) => setQuizMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => setQuizMaxAttempts(quizMaxAttempts + 1)}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                +
                                              </button>
                                              <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                Kali
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                            <span>Status Percobaan:</span>
                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                              Tidak Terbatas
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                      {/* Mengulang Setelah Selesai */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3 sm:col-span-2">
                                        <div className="flex items-start justify-between gap-3">
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">Mengulang Setelah Selesai</span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">{quizAllowRetryAfterComplete ? 'Siswa boleh mencoba lagi setelah lesson selesai.' : 'Tombol Coba Lagi hilang setelah lesson selesai.'}</p>
                                          </div>
                                          <button type="button" onClick={() => setQuizAllowRetryAfterComplete(!quizAllowRetryAfterComplete)} className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizAllowRetryAfterComplete ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20' : 'bg-slate-300 ring-1 ring-slate-300'}`} aria-label="Toggle Mengulang Setelah Selesai">
                                            <div className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizAllowRetryAfterComplete ? 'translate-x-5' : 'translate-x-0'}`} />
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Batas Waktu (Menit) */}
                                    <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                      <div className="flex items-start justify-between gap-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Clock size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Batas Waktu
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            {quizTimerEnabled
                                              ? 'Durasi pengerjaan kuis siswa.'
                                              : 'Tanpa batas waktu pengerjaan.'}
                                          </p>
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (!quizTimerEnabled) {
                                              setQuizTimerEnabled(true);
                                              if (!quizTimerMinutes) setQuizTimerMinutes(15);
                                            } else {
                                              setQuizTimerEnabled(false);
                                            }
                                          }}
                                          className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizTimerEnabled
                                            ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                            : 'bg-slate-300 ring-1 ring-slate-300'
                                            }`}
                                          aria-label="Toggle Batas Waktu Kuis"
                                        >
                                          <div
                                            className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizTimerEnabled ? 'translate-x-5' : 'translate-x-0'
                                              }`}
                                          />
                                        </button>
                                      </div>

                                      {quizTimerEnabled ? (
                                        <div className="relative animate-in fade-in duration-150">
                                          <input
                                            type="number"
                                            min={0}
                                            value={quizTimerMinutes}
                                            onChange={(e) => setQuizTimerMinutes(Number(e.target.value))}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                            Menit
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                          <span>Status Batas Waktu:</span>
                                          <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                            Tidak Terbatas
                                          </span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Tenggat Kuis */}
                                    <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                      <div className="flex items-start justify-between gap-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Clock size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Tenggat Kuis
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            {quizDueDateEnabled
                                              ? 'Tenggat pengerjaan kuis siswa.'
                                              : 'Tanpa tenggat kuis.'}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setQuizDueDateEnabled(!quizDueDateEnabled);
                                          }}
                                          className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizDueDateEnabled
                                            ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                            : 'bg-slate-300 ring-1 ring-slate-300'
                                            }`}
                                          aria-label="Toggle Tenggat Kuis"
                                        >
                                          <div
                                            className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                              }`}
                                          />
                                        </button>
                                      </div>
                                      {quizDueDateEnabled ? (
                                        <div className="animate-in fade-in duration-150">
                                          <input
                                            type="datetime-local"
                                            value={quizDueDate}
                                            onChange={(e) => setQuizDueDate(e.target.value)}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                        </div>
                                      ) : (
                                        <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                          <span>Status Tenggat:</span>
                                          <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                            Tanpa Tenggat
                                          </span>
                                        </div>
                                      )}
                                      {quizDueDateEnabled && (
                                        <div className="animate-in fade-in duration-150 space-y-2">
                                          <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                          <div className="grid grid-cols-2 gap-2">
                                            <button
                                              type="button"
                                              onClick={() => setQuizLatePolicy('accept-marked')}
                                              className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                            >
                                              Terima & tandai Terlambat
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setQuizLatePolicy('reject')}
                                              className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                            >
                                              Tolak pengumpulan
                                            </button>
                                          </div>
                                          <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                            {quizLatePolicy === 'reject'
                                              ? 'Pengerjaan lewat tenggat ditolak dan attempt tidak tercatat.'
                                              : 'Pengerjaan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                          </p>
                                        </div>
                                      )}
                                    </div>

                                    {/* Baris 2: Header Daftar Pertanyaan Kuis */}
                                    <div className="flex items-center justify-between gap-3 pt-2">
                                      <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                          <HelpCircle size={18} />
                                        </div>
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <h4 className="text-sm sm:text-base font-black text-slate-900">
                                              Daftar Pertanyaan Kuis
                                            </h4>
                                            <span className="text-xs font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
                                              {quizQuestions.length} Soal
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                                            Soal pilihan ganda beserta pilihan jawaban dan kunci jawaban.
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={handleAddQuizQuestion}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                      >
                                        <Plus size={15} strokeWidth={2.5} />
                                        <span>Tambah Soal</span>
                                      </button>
                                    </div>

                                    {/* Daftar Kartu Soal */}
                                    {quizQuestions.length === 0 ? (
                                      <div className="p-8 sm:p-10 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 text-center space-y-3.5">
                                        <div className="w-13 h-13 rounded-2xl bg-blue-50 border border-blue-100/80 text-blue-600 flex items-center justify-center mx-auto shadow-2xs">
                                          <HelpCircle size={26} />
                                        </div>
                                        <div className="space-y-1">
                                          <h5 className="text-sm sm:text-base font-black text-slate-800">
                                            Belum Ada Pertanyaan Kuis
                                          </h5>
                                          <p className="text-xs sm:text-sm text-slate-400 font-medium max-w-sm mx-auto">
                                            Daftar pertanyaan masih kosong. Klik tombol di bawah untuk mulai menambahkan soal pilihan ganda.
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={handleAddQuizQuestion}
                                          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                                        >
                                          <Plus size={16} strokeWidth={2.5} />
                                          <span>Tambah Soal Pertama</span>
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-4">
                                        {quizQuestions.map((q, qIdx) => (
                                          <div
                                            key={qIdx}
                                            className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs hover:border-slate-300 transition-all"
                                          >
                                            {/* Header Soal */}
                                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                                              <div className="flex items-center gap-2.5">
                                                <span className="w-7 h-7 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                                  {qIdx + 1}
                                                </span>
                                                <span className="text-sm font-extrabold text-slate-900">
                                                  Pertanyaan #{qIdx + 1}
                                                </span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveQuizQuestion(qIdx)}
                                                className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                                              >
                                                <Trash2 size={13} />
                                                <span>Hapus Soal</span>
                                              </button>
                                            </div>

                                            {/* Input Teks Pertanyaan (Rich Text) */}
                                            <div>
                                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                Teks Pertanyaan <span className="text-rose-500">*</span>
                                              </label>
                                              <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                                <LexkitEditor
                                                  value={q.questionText}
                                                  onChange={(html) => handleUpdateQuizQuestion(qIdx, 'questionText', html)}
                                                  className="bg-white"
                                                  placeholder="Tuliskan butir pertanyaan kuis di sini..."
                                                />
                                              </div>
                                            </div>

                                            {/* Grid Pilihan Jawaban */}
                                            <div className="space-y-2.5">
                                              <div className="flex items-center justify-between">
                                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                                                  Pilihan Jawaban
                                                </label>
                                                <span className="text-3xs text-slate-600 font-semibold tracking-wide">
                                                  Klik bulatan/kartu untuk memilih kunci jawaban benar
                                                </span>
                                              </div>

                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {['A', 'B', 'C', 'D'].map((letter, optIdx) => {
                                                  const isCorrect = q.correctOptionIndex === optIdx;
                                                  return (
                                                    <div
                                                      key={optIdx}
                                                      onClick={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                      className={`flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${isCorrect
                                                        ? 'bg-emerald-50/60 border-emerald-500 ring-2 ring-emerald-500/20'
                                                        : 'bg-white border-slate-200/90 hover:border-slate-300'
                                                        }`}
                                                    >
                                                      <input
                                                        type="radio"
                                                        name={`quiz-correct-add-${qIdx}`}
                                                        checked={isCorrect}
                                                        onChange={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                                                      />
                                                      <span
                                                        className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${isCorrect
                                                          ? 'bg-emerald-600 text-white'
                                                          : 'bg-slate-100 text-slate-600'
                                                          }`}
                                                      >
                                                        {letter}
                                                      </span>
                                                      <input
                                                        type="text"
                                                        required
                                                        value={q.options[optIdx] || ''}
                                                        onChange={(e) => handleUpdateQuizOption(qIdx, optIdx, e.target.value)}
                                                        onClick={(e) => e.stopPropagation()}
                                                        placeholder={`Pilihan ${letter}`}
                                                        className="w-full bg-transparent text-slate-900 text-xs sm:text-sm font-semibold focus:outline-none placeholder:text-slate-400"
                                                      />
                                                      {isCorrect && (
                                                        <span className="shrink-0 text-3xs font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                                          Kunci
                                                        </span>
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>

                                            {/* Input Penjelasan / Pembahasan */}
                                            <div>
                                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                Pembahasan / Penjelasan Jawaban <span className="text-slate-400 font-normal normal-case">(opsional)</span>
                                              </label>
                                              <input
                                                type="text"
                                                value={q.explanation || ''}
                                                onChange={(e) => handleUpdateQuizQuestion(qIdx, 'explanation', e.target.value)}
                                                placeholder="Berikan penjelasan singkat mengapa jawaban tersebut benar..."
                                                className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs placeholder:text-slate-400"
                                              />
                                            </div>
                                          </div>
                                        ))}

                                        {/* Tombol Tambah Soal Tambahan di Bagian Bawah */}
                                        <button
                                          type="button"
                                          onClick={handleAddQuizQuestion}
                                          className="w-full py-3.5 border-2 border-dashed border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 rounded-2xl text-slate-500 hover:text-blue-600 font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                                        >
                                          <Plus size={16} strokeWidth={2.5} />
                                          <span>Tambah Soal Berikutnya</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="space-y-2.5">
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <FileText size={15} className="text-emerald-600" />
                                      <span>Konten Teks Artikel</span>
                                    </label>
                                    <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                      <LexkitEditor
                                        value={lessonContent}
                                        onChange={(html) => setLessonContent(html)}
                                        className="bg-white"
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* Footer Action Bar */}
                                <div className="flex items-center justify-end gap-3.5 pt-4 border-t border-slate-100">
                                  <button
                                    type="button"
                                    onClick={handleCancelAddLesson}
                                    className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-700 font-bold text-sm sm:text-base rounded-2xl border border-slate-200 shadow-2xs transition-all cursor-pointer active:scale-95"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="submit"
                                    className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm sm:text-base rounded-2xl shadow-md shadow-blue-500/25 cursor-pointer active:scale-95 transition-all inline-flex items-center gap-2.5"
                                  >
                                    <Plus size={18} className="stroke-[3]" />
                                    <span>Tambah</span>
                                  </button>
                                </div>
                              </form>
                            </div>
                              ) : (
                                <div className="p-4 sm:p-5 bg-slate-50/40 border-t border-slate-100 flex items-center justify-center">
                                  <button
                                    type="button"
                                    onClick={() => handleStartAddLesson(sec.id)}
                                    className="px-6 py-3 bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-black rounded-full shadow-md shadow-blue-500/25 hover:shadow-lg hover:shadow-blue-500/35 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-2.5 border border-blue-500/30"
                                  >
                                    <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-white">
                                      <Plus size={14} className="stroke-[3]" />
                                    </div>
                                    <span>Tambah Materi</span>
                                  </button>
                                </div>
                              )}
                            </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-16 text-center bg-white border border-slate-200/90 rounded-3xl text-slate-500 text-sm font-medium shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-4">
                      <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto border border-blue-100 shadow-sm">
                        <Folder size={32} />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-lg font-black text-slate-900">Kurikulum Kelas Masih Kosong</h3>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">Mulai susun struktur kurikulum dengan menambahkan bab pertama di bawah ini.</p>
                      </div>
                    </div>
                  )}

                  <form
                    onSubmit={handleAddSection}
                    className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-6 sm:p-7 transition-all shadow-2xs space-y-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
                        <Plus size={20} className="stroke-[2.5]" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-wide">Tambah Bab Baru</h3>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">Buat bab berikutnya untuk mengelompokkan materi silabus kelas</p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                      <input
                        id="new-section-input"
                        type="text"
                        required
                        value={newSectionTitle}
                        onChange={(e) => setNewSectionTitle(e.target.value)}
                        placeholder="Contoh: Bab 2 - Routing & Server Components..."
                        className="flex-1 w-full bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-5 h-13 sm:h-14 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs placeholder:text-slate-400 placeholder:font-medium"
                      />
                      <button
                        type="submit"
                        disabled={sylBusy}
                        className="w-full sm:w-auto px-7 sm:px-8 h-13 sm:h-14 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 disabled:opacity-50 text-white rounded-2xl font-black text-xs sm:text-sm shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 transition-all cursor-pointer inline-flex items-center justify-center gap-2.5 shrink-0"
                      >
                        <Plus size={18} className="stroke-[3]" />
                        <span>Tambah Bab</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* PANEL: Siswa */}
              {activeTab === 'siswa' && <SiswaPanel courseId={courseId} />}

              {/* PANEL: Tugas */}
              {activeTab === 'tugas' && <TugasPanel courseId={courseId} />}

            </div>

            {/* PANEL: Pengaturan — selalu ter-mount, disembunyikan via class 'hidden' saat tab lain aktif.
                Alasan: form ini memuat editor Lexkit yang meng-inject konten awal via useEffect setelah
                first paint (DefaultTemplate 'Load initial HTML'), sehingga mount saat tab diklik memicu
                layout bertahap + scroll halaman melompat. Dengan selalu ter-mount, inject terjadi sekali
                saat halaman dimuat dan klik tab tidak lagi memicu mount/scroll jump. Animasi masuk tetap
                memakai class .panel-anim + keyframe fadeUp yang sama persis seperti panel lain. */}
            <div className={activeTab === 'pengaturan' ? 'panel-anim' : 'hidden'}>
              <form onSubmit={handleSaveSettings} className="space-y-6">
                  {/* SECTION 1: Informasi Dasar Kelas */}
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        1. Informasi Dasar Kelas
                      </h3>
                      <span className="px-3.5 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-sm font-black uppercase tracking-wide">
                        Wajib Diisi *
                      </span>
                    </div>
                    {/* Judul Kelas */}
                    <div className="space-y-2">
                      <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                        Judul Kelas <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formTitle}
                        onChange={handleFormTitleChange}
                        placeholder="Contoh: Intensive English Speaking & Communication Mastery"
                        className="w-full bg-slate-50/90 hover:bg-slate-50 focus:bg-white border border-slate-300 focus:border-blue-600 rounded-2xl px-5 py-4 text-slate-900 text-base font-bold placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                      />
                      <div className="flex items-center justify-between text-sm text-slate-600 font-medium px-1">
                        <span>Buat judul yang jelas, menarik, dan langsung mencerminkan materi kelas.</span>
                        <span className="font-bold text-slate-700">{formTitle.length} karakter</span>
                      </div>
                    </div>
                    {/* Slug URL Kelas */}
                    <div className="space-y-2">
                      <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                        Slug URL Kelas <span className="text-rose-600">*</span>
                      </label>
                      <div className="flex rounded-2xl border border-slate-300 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/15 transition-all shadow-2xs bg-white">
                        <span className="bg-slate-200/90 px-5 py-4 text-sm font-mono font-black text-slate-700 border-r border-slate-300 select-none flex items-center shrink-0">
                          /kelas/
                        </span>
                        <input
                          type="text"
                          required
                          value={formSlug}
                          onChange={handleFormSlugChange}
                          placeholder="intensive-english-speaking"
                          className="w-full bg-slate-50/70 hover:bg-slate-50 focus:bg-white px-5 py-4 text-sm sm:text-base font-mono font-bold text-slate-900 transition-all focus:outline-none placeholder:text-slate-500"
                        />
                      </div>
                      <span className="text-sm text-slate-600 font-medium flex items-center gap-1.5 px-1">
                        <Zap size={14} className="text-amber-500 shrink-0" />
                        Terisi otomatis dari judul kelas (dapat langsung diedit manual untuk kustomisasi link URL).
                      </span>
                    </div>
                    {/* Deskripsi Ringkas Kurikulum */}
                    <div className="space-y-2">
                      <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                        Deskripsi Ringkas Kurikulum
                      </label>
                      <div className="rounded-2xl border border-slate-300 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/15 transition-all shadow-2xs bg-white">
                        <LexkitEditor
                          value={formDesc}
                          onChange={(html) => setFormDesc(html)}
                          placeholder="Jelaskan ringkasan kurikulum, target capaian, dan kemampuan yang akan dipelajari siswa setelah menyelesaikan kelas ini..."
                          className="min-h-[160px] bg-white"
                        />
                      </div>
                      <span className="text-xs sm:text-sm text-slate-500 font-medium flex items-center gap-1.5 px-1">
                        <Zap size={14} className="text-amber-500 shrink-0" />
                        Anda dapat menggunakan format tebal, miring, daftar poin/angka, dan link pada deskripsi kurikulum.
                      </span>
                    </div>
                  </div>

                  {/* SECTION 2: Poin Utama & Target Kelas */}
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        2. Poin Utama & Target Kelas
                      </h3>
                      <span className="px-3.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-sm font-black uppercase tracking-wide">
                        Direkomendasikan
                      </span>
                    </div>
                    <div className="space-y-6">
                      {/* Sub-card 1: Poin Utama Kelas */}
                      <div className="bg-gradient-to-br from-blue-50/70 via-white to-slate-50/50 border border-blue-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                        <div className="flex items-center justify-between gap-3 border-b border-blue-100/80 pb-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
                                <path d="M9 12.5L11 14.5L15.5 9.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </div>
                            <div>
                              <h4 className="text-base font-black text-slate-900">Poin Utama Kelas</h4>
                              <p className="text-sm text-slate-600 font-medium mt-1">Materi atau kemampuan kunci yang akan dikuasai siswa.</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleAddObjective}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                          >
                            <Plus size={16} strokeWidth={3} />
                            <span>Tambah Poin</span>
                          </button>
                        </div>
                        {formObjectives.length === 0 ? (
                          <div className="p-5 rounded-xl border-2 border-dashed border-blue-200 bg-white/70 text-sm sm:text-base text-slate-600 font-semibold text-center">
                            Belum ada poin utama kelas.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {formObjectives.map((obj, idx) => (
                              <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-300 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20">
                                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 ml-1">
                                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M5 13L9 17L19 7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                </div>
                                <input
                                  type="text"
                                  value={obj}
                                  onChange={(e) => handleUpdateObjective(idx, e.target.value)}
                                  placeholder={`Contoh: ${idx === 0 ? 'Memahami konsep dasar dan alur kerja dari nol' : idx === 1 ? 'Mampu mempraktikkan materi ke studi kasus nyata' : 'Menguasai strategi tingkat lanjut'}`}
                                  className="w-full py-2 px-2 text-base font-bold text-slate-900 placeholder:text-slate-500 focus:outline-none bg-transparent"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveObjective(idx)}
                                  className="w-8 h-8 rounded-xl hover:bg-rose-100 text-slate-500 hover:text-rose-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                                  title="Hapus poin ini"
                                >
                                  <X size={16} strokeWidth={2.5} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {/* Sub-card 2: Target Kelas */}
                      <div className="bg-gradient-to-br from-indigo-50/70 via-white to-slate-50/50 border border-indigo-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                        <div className="flex items-center justify-between gap-3 border-b border-indigo-100/80 pb-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M16 21V19C16 17.3431 14.6569 16 13 16H7C5.34315 16 4 17.3431 4 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                <circle cx="10" cy="8" r="4" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
                                <path d="M20 21V19C19.9984 17.8288 19.3364 16.7641 18.28 16.23M16 4.2C17.07 4.67 17.82 5.75 17.82 7C17.82 8.25 17.07 9.33 16 9.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              </svg>
                            </div>
                            <div>
                              <h4 className="text-base font-black text-slate-900">Target Kelas</h4>
                              <p className="text-sm text-slate-600 font-medium mt-1">Profil atau latar belakang siswa yang paling cocok.</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleAddAudience}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm rounded-xl shadow-md shadow-indigo-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                          >
                            <Plus size={16} strokeWidth={3} />
                            <span>Tambah Target</span>
                          </button>
                        </div>
                        {formAudience.length === 0 ? (
                          <div className="p-5 rounded-xl border-2 border-dashed border-indigo-200 bg-white/70 text-sm sm:text-base text-slate-600 font-semibold text-center">
                            Belum ada target kelas.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {formAudience.map((item, idx) => (
                              <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-300 shadow-2xs focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-500/20">
                                <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 ml-1">
                                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M5 13L9 17L19 7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                </div>
                                <input
                                  type="text"
                                  value={item}
                                  onChange={(e) => handleUpdateAudience(idx, e.target.value)}
                                  placeholder={`Contoh: ${idx === 0 ? 'Pemula yang ingin belajar materi secara terarah' : 'Siswa yang sudah punya dasar dan ingin naik level'}`}
                                  className="w-full py-2 px-2 text-base font-bold text-slate-900 placeholder:text-slate-500 focus:outline-none bg-transparent"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAudience(idx)}
                                  className="w-8 h-8 rounded-xl hover:bg-rose-100 text-slate-500 hover:text-rose-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                                  title="Hapus target ini"
                                >
                                  <X size={16} strokeWidth={2.5} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* SECTION 3: Kategori & Level Kelas */}
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-7">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        3. Kategori & Level Kelas
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                          Kategori Bidang Keahlian
                        </label>
                        <SearchableSelect
                          value={formCategoryId}
                          onChange={setFormCategoryId}
                          options={[{ value: '', label: 'Tanpa Kategori' }, ...categories.map((cat) => ({ value: cat.id, label: cat.name }))]}
                          placeholder="Pilih kategori..."
                          searchPlaceholder="Cari kategori..."
                          emptyText="Belum ada kategori tersedia."
                          icon={<Tag size={17} className="text-slate-400" />}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                          Estimasi Durasi Belajar
                        </label>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={(() => {
                            let totalMinutes = 0;
                            if (course?.sections && course.sections.length > 0) {
                              const totalSeconds = course.sections.reduce((acc, sec) => {
                                return acc + (sec.lessons?.reduce((lAcc, l) => lAcc + (l.duration || 0), 0) || 0);
                              }, 0);
                              totalMinutes = Math.round(totalSeconds / 60);
                            }
                            if (totalMinutes === 0 && course?.estimatedDuration) {
                              totalMinutes = course.estimatedDuration;
                            }
                            return formatDurationDisplay(totalMinutes);
                          })()}
                          className="w-full bg-slate-100 border border-slate-300 rounded-2xl px-5 py-4 text-slate-800 text-sm sm:text-base font-bold cursor-not-allowed select-none shadow-2xs"
                        />
                        <p className="text-sm text-slate-600 font-medium px-1 flex items-center gap-1.5">
                          <Zap size={14} className="text-amber-500 shrink-0" />
                          Otomatis terkalkulasi dari akumulasi durasi materi di silabus.
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3 pt-2">
                      <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                        Tingkat Kesulitan (Level) <span className="text-rose-600">*</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {[
                          {
                            id: 'beginner',
                            name: 'Pemula',
                            desc: 'Mulai dari materi dasar tanpa prasyarat rumit',
                            activeClass: 'bg-emerald-50 border-2 border-emerald-500 shadow-md shadow-emerald-500/10 ring-4 ring-emerald-500/15 text-emerald-950',
                            checkBg: 'bg-emerald-600 border-emerald-600 text-white',
                            icon: (
                              <svg className="w-5 h-5 text-emerald-600" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M12 22V12M12 12C12 7.02944 16.0294 3 21 3C21 8 17 12 12 12ZM12 12C12 8 8 4 3 4C3 9 7.02944 12 12 12Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            ),
                          },
                          {
                            id: 'intermediate',
                            name: 'Menengah',
                            desc: 'Memahami konsep pokok & dasar materi pembelajaran',
                            activeClass: 'bg-blue-50 border-2 border-blue-500 shadow-md shadow-blue-500/10 ring-4 ring-blue-500/15 text-blue-950',
                            checkBg: 'bg-blue-600 border-blue-600 text-white',
                            icon: (
                              <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M12 2C10.5 4.5 9 7 9 10C9 13 11 14.5 12 17C13 14.5 15 13 15 10C15 7 13.5 4.5 12 2Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" />
                                <path d="M12 22C6.47715 22 2 17.5228 2 12C2 8.5 4 6 5.5 4.5C5.5 8 7 10.5 9 12C9 9 11 7 12 5C13 7 15 9 15 12C17 10.5 18.5 8 18.5 4.5C20 6 22 8.5 22 12C22 17.5228 17.5228 22 12 22Z" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.8" />
                              </svg>
                            ),
                          },
                          {
                            id: 'advanced',
                            name: 'Mahir',
                            desc: 'Penerapan lanjutan, strategi spesifik & profesional',
                            activeClass: 'bg-purple-50 border-2 border-purple-500 shadow-md shadow-purple-500/10 ring-4 ring-purple-500/15 text-purple-950',
                            checkBg: 'bg-purple-600 border-purple-600 text-white',
                            icon: (
                              <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M2 19H22V21H2V19ZM3 6L7 11L12 4L17 11L21 6L20 17H4L3 6Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                                <circle cx="12" cy="4" r="1.5" fill="currentColor" />
                                <circle cx="3" cy="6" r="1.5" fill="currentColor" />
                                <circle cx="21" cy="6" r="1.5" fill="currentColor" />
                              </svg>
                            ),
                          },
                        ].map((lvl) => {
                          const isSelected = formLevel === lvl.id;
                          return (
                            <button
                              key={lvl.id}
                              type="button"
                              onClick={() => setFormLevel(lvl.id)}
                              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${isSelected
                                ? lvl.activeClass
                                : 'bg-slate-50/80 border-slate-200/90 hover:bg-slate-100/70 hover:border-slate-300 text-slate-800'
                                }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                  {lvl.icon}
                                  <span className="text-sm font-black uppercase tracking-wide">{lvl.name}</span>
                                </div>
                                <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${isSelected ? lvl.checkBg : 'border-slate-300 bg-white'}`}>
                                  {isSelected && <Check size={12} strokeWidth={3} />}
                                </div>
                              </div>
                              <p className="text-sm sm:text-base font-medium text-slate-600 leading-snug">{lvl.desc}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* SECTION 4: Media & Sampul Kelas */}
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        4. Media & Sampul Kelas
                      </h3>
                      <span className="px-3.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-sm font-black">
                        {formPhotos.length}/6 Foto Terunggah
                      </span>
                    </div>
                    {formPhotos.length < 6 && (
                      <label className="flex flex-col items-center justify-center p-8 sm:p-10 border-2 border-dashed border-blue-300 hover:border-blue-600 bg-gradient-to-b from-blue-50/40 via-slate-50/30 to-indigo-50/20 hover:bg-blue-50/60 rounded-2xl cursor-pointer transition-all group">
                        <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-md shadow-blue-500/25">
                          <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M7 16C4.23858 16 2 13.7614 2 11C2 8.41012 3.96229 6.27988 6.5 6.035C7.29 3.69 9.45 2 12 2C15.14 2 17.74 4.41 17.97 7.51C20.25 7.84 22 9.77 22 12.1C22 14.81 19.81 17 17.1 17H16M12 12V21M12 12L9 15M12 12L15 15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </div>
                        <span className="text-base font-black text-slate-900">Unggah Gambar Cover Kelas</span>
                        <span className="text-sm sm:text-base font-medium text-slate-600 mt-1.5">Format PNG, JPG, WEBP rasio 16:9 hingga 6 foto</span>
                        <input type="file" accept="image/*" multiple onChange={handlePhotoUpload} className="hidden" />
                      </label>
                    )}
                    {formPhotos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-1">
                        {formPhotos.map((url, idx) => (
                          <div key={idx} className={`relative group rounded-2xl overflow-hidden border ${idx === 0 ? 'border-2 border-emerald-500 shadow-md ring-4 ring-emerald-500/20' : 'border-slate-300'}`}>
                            <img src={resolveFileUrl(url)} alt={`Cover ${idx + 1}`} className="w-full h-36 object-cover" />
                            {idx === 0 ? (
                              <div className="absolute top-2 left-2 bg-emerald-600 text-white text-xs font-black px-2.5 py-1 rounded-full shadow-sm inline-flex items-center gap-1">
                                <Star size={12} fill="currentColor" /> THUMBNAIL UTAMA
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryPhoto(idx)}
                                className="absolute top-2 left-2 bg-slate-900/85 hover:bg-slate-900 text-white text-xs font-extrabold px-3 py-1 rounded-full backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              >
                                Jadikan Utama
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              className="absolute top-2 right-2 bg-rose-600 hover:bg-rose-700 text-white w-8 h-8 rounded-full flex items-center justify-center shadow-md transition-all cursor-pointer"
                              title="Hapus foto ini"
                            >
                              <X size={16} strokeWidth={2.5} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <span className="text-sm sm:text-base text-slate-600 font-medium flex items-center gap-1.5 px-1">
                      <Zap size={14} className="text-amber-500 shrink-0" />
                      Foto pertama (dengan badge hijau) otomatis dijadikan gambar cover kartu kelas di katalog siswa.
                    </span>
                  </div>

                  {/* SECTION 5: Status Publikasi Kelas */}
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                        5. Status Publikasi Kelas
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <button
                        type="button"
                        onClick={() => setFormStatus('draft')}
                        className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${formStatus === 'draft'
                          ? 'bg-amber-50 border-2 border-amber-500 shadow-md shadow-amber-500/10 ring-4 ring-amber-500/15'
                          : 'bg-slate-50/80 border-slate-200/90 hover:bg-amber-50/40 hover:border-amber-300'
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black uppercase text-amber-800 flex items-center gap-2">
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M6 2H18M6 22H18M7 2V6C7 8 9 10 12 10C15 10 17 8 17 6V2M7 22V18C7 16 9 14 12 14C15 14 17 16 17 18V22" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            <span>Draft</span>
                          </span>
                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${formStatus === 'draft' ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-300 bg-white'}`}>
                            {formStatus === 'draft' && <Check size={12} strokeWidth={3} />}
                          </div>
                        </div>
                        <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                          Hanya instruktur pengampu yang dapat melihat dan menyusun modul silabus kelas.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormStatus('published')}
                        className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${formStatus === 'published'
                          ? 'bg-emerald-50 border-2 border-emerald-500 shadow-md shadow-emerald-500/10 ring-4 ring-emerald-500/15'
                          : 'bg-slate-50/80 border-slate-200/90 hover:bg-emerald-50/40 hover:border-emerald-300'
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black uppercase text-emerald-800 flex items-center gap-2">
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
                              <path d="M3.6 9H20.4M3.6 15H20.4M12 3C14.5 6 15.5 9 15.5 12C15.5 15 14.5 18 12 21C9.5 18 8.5 15 8.5 12C8.5 9 9.5 6 12 3Z" stroke="currentColor" strokeWidth="1.8" />
                            </svg>
                            <span>Published</span>
                          </span>
                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${formStatus === 'published' ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'}`}>
                            {formStatus === 'published' && <Check size={12} strokeWidth={3} />}
                          </div>
                        </div>
                        <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                          Kelas aktif dipublikasikan dan langsung dapat diakses oleh seluruh siswa terdaftar.
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormStatus('archived')}
                        className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${formStatus === 'archived'
                          ? 'bg-rose-50 border-2 border-rose-500 shadow-md shadow-rose-500/10 ring-4 ring-rose-500/15'
                          : 'bg-slate-50/80 border-slate-200/90 hover:bg-rose-50/40 hover:border-rose-300'
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black uppercase text-rose-800 flex items-center gap-2">
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <rect x="3" y="3" width="18" height="5" rx="1.5" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" />
                              <path d="M4 8V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M10 12H14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                            </svg>
                            <span>Archived</span>
                          </span>
                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${formStatus === 'archived' ? 'bg-rose-600 border-rose-600 text-white' : 'border-slate-300 bg-white'}`}>
                            {formStatus === 'archived' && <Check size={12} strokeWidth={3} />}
                          </div>
                        </div>
                        <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                          Kelas diarsipkan dan tidak ditampilkan pada daftar katalog aktif siswa.
                        </p>
                      </button>
                    </div>
                    <div className="pt-2">
                      <label className="block text-sm font-black text-slate-900 mb-3">
                        Visibilitas Kelas <span className="text-slate-400 font-semibold">(berlaku saat status Published)</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <button
                          type="button"
                          onClick={() => setFormVisibility('public')}
                          className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${formVisibility === 'public'
                            ? 'bg-blue-50 border-2 border-blue-600 shadow-md shadow-blue-600/10 ring-4 ring-blue-600/15'
                            : 'bg-slate-50/80 border-slate-200/90 hover:bg-blue-50/40 hover:border-blue-300'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black uppercase text-blue-800 flex items-center gap-2">
                              <Globe size={20} />
                              <span>Umum</span>
                            </span>
                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${formVisibility === 'public' ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white'}`}>
                              {formVisibility === 'public' && <Check size={12} strokeWidth={3} />}
                            </div>
                          </div>
                          <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                            Tampil di katalog publik & bisa diikuti siapa saja.
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormVisibility('tenant')}
                          className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${formVisibility === 'tenant'
                            ? 'bg-blue-50 border-2 border-blue-600 shadow-md shadow-blue-600/10 ring-4 ring-blue-600/15'
                            : 'bg-slate-50/80 border-slate-200/90 hover:bg-blue-50/40 hover:border-blue-300'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black uppercase text-blue-800 flex items-center gap-2">
                              <Building2 size={20} />
                              <span>Institusi</span>
                            </span>
                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${formVisibility === 'tenant' ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white'}`}>
                              {formVisibility === 'tenant' && <Check size={12} strokeWidth={3} />}
                            </div>
                          </div>
                          <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                            Hanya murid institusi ini yang bisa melihat & mengikuti.
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormVisibility('private')}
                          className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${formVisibility === 'private'
                            ? 'bg-blue-50 border-2 border-blue-600 shadow-md shadow-blue-600/10 ring-4 ring-blue-600/15'
                            : 'bg-slate-50/80 border-slate-200/90 hover:bg-blue-50/40 hover:border-blue-300'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black uppercase text-blue-800 flex items-center gap-2">
                              <EyeOff size={20} />
                              <span>Tersembunyi</span>
                            </span>
                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${formVisibility === 'private' ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300 bg-white'}`}>
                              {formVisibility === 'private' && <Check size={12} strokeWidth={3} />}
                            </div>
                          </div>
                          <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                            Kelas tidak tampil di katalog mana pun; murid hanya bisa masuk lewat batch atau didaftarkan admin.
                          </p>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Save bar */}
                  <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)]">
                    {saveMsg && (
                      <p className={`text-sm font-semibold mb-4 ${saveMsg.type === 'ok' ? 'text-emerald-600' : 'text-red-600'}`}>
                        {saveMsg.text}
                      </p>
                    )}
                    <div className="flex items-center justify-end">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-[15px] px-10 py-[13px] rounded-full transition-all cursor-pointer"
                      >
                        {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                      </button>
                    </div>
                  </div>
              </form>
            </div>
          </>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
