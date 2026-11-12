'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import api from '@/lib/api';

interface SearchResult {
  id: string;
  title: string;
  thumbnailPath?: string | null;
  estimatedDuration?: number | null;
  tenant?: { name: string; slug: string } | null;
  _count?: { courseEnrollments: number };
}

type Tab = 'all' | 'umum' | 'lembaga';
const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'umum', label: 'Kelas Umum' },
  { id: 'lembaga', label: 'Dari Lembaga' },
];

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001').replace(/\/$/, '');
const GRADIENTS = [
  'linear-gradient(135deg,#2563eb,#7c3aed)',
  'linear-gradient(135deg,#0d9488,#0f766e)',
  'linear-gradient(135deg,#7c3aed,#db2777)',
  'linear-gradient(135deg,#ea580c,#dc2626)',
  'linear-gradient(135deg,#4f46e5,#7c3aed)',
];

function thumbUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API}${path.startsWith('/') ? path : `/${path}`}`;
}
function fmtDuration(min?: number | null): string {
  const m = min || 0;
  if (m < 60) return `${m} mnt`;
  return `${Math.round(m / 60)} Jam`;
}

function gradientFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return GRADIENTS[h % GRADIENTS.length];
}

export default function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setTab('all');
      setResults([]);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open ]);

  useEffect(() => {
    if (!open) return;
    const keyword = q.trim();
    if (!keyword) {
      if (timer.current) clearTimeout(timer.current);
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const params = { q: keyword, limit: 20 };
        if (tab === 'all') {
          const [pubR, insR] = await Promise.allSettled([
            api.get('/courses/public/catalog', { params }),
            api.get('/courses/my-institutions', { params }),
          ]);
          const pub = pubR.status === 'fulfilled' ? (pubR.value.data?.items ?? []) : [];
          const ins = insR.status === 'fulfilled' ? (insR.value.data ?? []) : [];
          const seen = new Set<string>();
          const merged: SearchResult[] = [];
          for (const c of [...ins, ...pub]) {
            if (!seen.has(c.id)) {
              seen.add(c.id);
              merged.push(c);
            }
          }
          setResults(merged);
        } else {
          const endpoint = tab === 'lembaga' ? '/courses/my-institutions' : '/courses/public/catalog';
          const res = await api.get(endpoint, { params });
          const d = res.data;
          setResults(Array.isArray(d) ? d : (d?.items ?? []));
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q, tab, open ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const openCourse = (id: string) => {
    onClose();
    router.push(`/kelas/${id}`);
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center px-4 pt-[8vh] pb-5"
      style={{ background: 'rgba(11,36,71,.55)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white rounded-[22px] w-full max-w-[640px] max-h-[76vh] flex flex-col overflow-hidden shadow-2xl"
        role="dialog"
        aria-label="Pencarian kelas"
      >
        <div className="flex items-center gap-3 px-5 py-[18px] border-b border-slate-100">
          <Search size={21} className="text-blue-600 flex-shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari kelas, materi, mentor..."
            autoComplete="off"
            className="border-0 outline-none text-[18px] font-semibold w-full text-slate-900 placeholder:text-slate-400 placeholder:font-medium"
          />
          {loading && (
            <span
              className="w-[18px] h-[18px] rounded-full border-2 border-blue-200 border-t-blue-600 animate-spin flex-shrink-0"
              aria-label="Memuat"
            />
          )}
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="w-[34px] h-[34px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
          >
            <X size={15} strokeWidth={2.5} />
          </button>
        </div>
        <div className="flex gap-2 px-5 pt-3.5 pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-5 py-2 text-sm font-bold cursor-pointer transition-all border ${
                tab === t.id
                  ? 'bg-[#0B2447] border-[#0B2447] text-white'
                  : 'bg-white border-slate-200 text-slate-500 hover:border-blue-600 hover:text-blue-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="overflow-y-auto px-3 pt-2.5 pb-4">
          {results.length === 0 ? (
            !q.trim() && !loading ? (
              <div className="text-center px-6 py-12 text-slate-400">
                <b className="block text-slate-600 text-base mb-1.5">Cari kelas impianmu</b>
                <p className="text-sm">Ketik kata kunci di atas untuk mulai mencari.</p>
              </div>
            ) : loading ? (
              <div className="p-1 space-y-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3.5 p-3">
                    <div className="w-24 h-16 rounded-[10px] bg-slate-200 animate-pulse flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="h-4 bg-slate-200 rounded-md animate-pulse w-3/4 mb-2" />
                      <div className="h-3 bg-slate-100 rounded-md animate-pulse w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center px-6 py-12 text-slate-400">
                <b className="block text-slate-600 text-base mb-1.5">Tidak ada kelas yang cocok</b>
                <p className="text-sm">Coba kata kunci lain, misal &quot;web&quot;, &quot;desain&quot;, atau &quot;guru&quot;.</p>
              </div>
            )
          ) : (
            <div className={`transition-opacity duration-200 ${loading ? 'opacity-50' : 'opacity-100'}`}>
            {results.map((c) => {
              const img = thumbUrl(c.thumbnailPath);
              const students = c._count?.courseEnrollments ?? 0;
              return (
                <button
                  key={c.id}
                  onClick={() => openCourse(c.id)}
                  className="w-full flex items-center gap-3.5 p-3 rounded-2xl hover:bg-slate-50 cursor-pointer text-left transition-colors"
                >
                  <span
                    className="w-24 h-16 rounded-[10px] flex-shrink-0 flex items-center justify-center text-white text-[11px] font-extrabold tracking-wide overflow-hidden"
                    style={img ? undefined : { background: gradientFor(c.id) }}
                  >
                    {img ? (
                      <img src={img} alt={c.title} className="w-full h-full object-cover" />
                    ) : (
                      c.tenant?.name?.slice(0, 8).toUpperCase() || 'KELAS'
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <b className="block text-base text-[#0B2447] leading-snug mb-1 line-clamp-2">{c.title}</b>
                    <span className="flex items-center gap-2 text-[13px] text-slate-400 font-semibold">
                      {c.estimatedDuration != null && <span>{fmtDuration(c.estimatedDuration)}</span>}
                      {c.estimatedDuration != null && <span>•</span>}
                      <span>{students.toLocaleString('id-ID')} siswa</span>
                    </span>
                  </span>
                </button>
              );
            })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
