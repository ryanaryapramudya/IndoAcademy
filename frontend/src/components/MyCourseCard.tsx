'use client';

import Link from 'next/link';
import { BookOpen } from 'lucide-react';

export interface MyCourse {
  id: string;
  title: string;
  thumbnail: string | null;
  batchName: string;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
}

function thumbUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001').replace(/\/$/, '');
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

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

export default function MyCourseCard({ course }: { course: MyCourse }) {
  const done = course.progressPercent >= 100;
  const img = thumbUrl(course.thumbnail);

  return (
    <Link
      href={`/kelas/${course.id}`}
      className="bg-white rounded-[18px] p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-all block"
    >
      <div
        className="h-[220px] rounded-xl mb-3.5 relative overflow-hidden"
        style={img ? undefined : { background: gradientFor(course.id) }}
      >
        {img ? (
          <img
            src={img}
            alt={course.title}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        ) : (
          <BookOpen
            className="absolute -right-2 -bottom-3 w-20 h-20 text-white/20 rotate-[-8deg]"
            strokeWidth={1.5}
          />
        )}
      </div>

      <h4 className="text-[22px] font-extrabold text-slate-900 leading-snug line-clamp-2 min-h-[62px]">
        {course.title}
      </h4>
      <p className="text-[17px] text-slate-500 font-semibold mt-1.5 mb-3">
        {course.batchName} · {course.completedLessons} dari {course.totalLessons} modul
      </p>

      {done ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[17px] font-extrabold">
            <span className="inline-flex items-center gap-2 text-slate-900">
              <span className="w-[26px] h-[26px] rounded-full bg-emerald-100 text-emerald-600 inline-flex items-center justify-center shrink-0">
                <CheckIcon />
              </span>
              Selesai
            </span>
            <span className="text-emerald-600">100%</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-400" style={{ width: '100%' }} />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[17px] font-extrabold">
            <span className="inline-flex items-center gap-2 text-slate-900">
              <span className="w-[26px] h-[26px] rounded-full bg-blue-100 text-blue-600 inline-flex items-center justify-center shrink-0">
                <ClockIcon />
              </span>
              Berjalan
            </span>
            <span className="text-blue-600">{course.progressPercent}%</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all"
              style={{ width: `${course.progressPercent}%` }}
            />
          </div>
        </div>
      )}
    </Link>
  );
}
