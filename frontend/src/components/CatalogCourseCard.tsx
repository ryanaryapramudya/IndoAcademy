'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Clock, User, Loader2, ArrowRight } from 'lucide-react';
import { formatCourseLevel } from '@/lib/formatLevel';

export interface CatalogCourseData {
  id: string;
  title: string;
  description: string | null;
  thumbnailPath: string | null;
  level: string;
  estimatedDuration: number;
  instructor: { name: string } | null;
}

function thumbUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

const GRADIENTS = [
  'linear-gradient(135deg,#2563eb,#7c3aed)',
  'linear-gradient(135deg,#0d9488,#0f766e)',
  'linear-gradient(135deg,#7c3aed,#db2777)',
  'linear-gradient(135deg,#ea580c,#f59e0b)',
];

function gradientFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

function stripHtml(s: string | null): string {
  if (!s) return 'Pelajari kurikulum materi secara terstruktur untuk menguasai kompetensi secara bertahap.';
  return s.replace(/<[^>]*>?/gm, '');
}

export default function CatalogCourseCard({
  course,
  enrolled,
  joining,
  onJoin,
}: {
  course: CatalogCourseData;
  enrolled: boolean;
  joining: boolean;
  onJoin: (courseId: string) => void;
}) {
  const router = useRouter();
  const [imgOk, setImgOk] = useState(true);

  const img = thumbUrl(course.thumbnailPath);
  const showImg = !!img && imgOk;
  const hours = Math.round((course.estimatedDuration || 0) / 60);
  return (
    <div className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-[0_4px_25px_rgba(0,0,0,0.03)] hover:shadow-xl hover:-translate-y-1 transition-all flex flex-col group">
      {/* Cover: gambar asli atau gradient fallback */}
      <div className="relative h-48 overflow-hidden flex-shrink-0" style={showImg ? undefined : { background: gradientFor(course.id) }}>
        {showImg ? (
          <img
            src={img as string}
            alt={course.title}
            onError={() => setImgOk(false)}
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
      </div>

      <div className="p-6 flex flex-col gap-4 flex-1">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 leading-snug tracking-tight line-clamp-2">
            {course.title}
          </h3>
          <p className="text-slate-500 text-xs font-medium line-clamp-3 leading-relaxed mt-2">
            {stripHtml(course.description)}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold flex-wrap">
          <Clock size={14} className="text-slate-400 flex-shrink-0" />
          <span>{hours} Jam Belajar</span>
          {course.instructor?.name && (
            <>
              <span className="text-slate-300">·</span>
              <User size={14} className="text-slate-400 flex-shrink-0" />
              <span className="truncate max-w-[40%]">{course.instructor.name}</span>
            </>
          )}
          <span className="text-slate-300">·</span>
          <span className="text-indigo-600 font-bold">{formatCourseLevel(course.level)}</span>
        </div>

        {enrolled ? (
          <button
            onClick={() => router.push(`/kelas/${course.id}`)}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
          >
            <span>Lanjut Belajar</span>
            <ArrowRight size={16} />
          </button>
        ) : (
          <div className="flex gap-2.5 mt-auto">
            <button
              onClick={() => onJoin(course.id)}
              disabled={joining}
              className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {joining && <Loader2 size={16} className="animate-spin" />}
              <span>{joining ? 'Memproses...' : 'Ikuti Kelas'}</span>
            </button>
            <button
              onClick={() => router.push(`/courses/${course.id}`)}
              className="flex-1 py-3 rounded-2xl border-2 border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 font-bold text-sm transition-all cursor-pointer"
            >
              Lihat Detail
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

