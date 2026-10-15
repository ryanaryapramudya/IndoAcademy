'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import {
  BookOpen, Trophy, ArrowRight, Award, Loader2, Check, Clock,
} from 'lucide-react';

export interface DashboardCourse {
  id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  thumbnail: string | null;
  progressPercent: number;
  completedLessons: number;
  totalLessons: number;
  nextLessonTitle: string;
  nextLessonId?: string;
  nextLessonType?: string;
  batchName: string;
  hasCertificate: boolean;
  certificateId: string | null;
  certificateToken: string | null;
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

export default function DashboardCourseCard({
  course,
  onClaimed,
}: {
  course: DashboardCourse;
  onClaimed: () => void;
}) {
  const [claiming, setClaiming] = useState(false);
  const [imgOk, setImgOk] = useState(true);

  const img = thumbUrl(course.thumbnail);
  const showImg = !!img && imgOk;
  const done = course.progressPercent >= 100;
  const learnHref = `/kelas/${course.id}${course.nextLessonId ? `?lesson=${course.nextLessonId}` : ''}`;

  const handleClaim = async () => {
    if (claiming) return;
    setClaiming(true);
    try {
      await api.post(`/certificates/claim/${course.id}`);
      onClaimed();
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Gagal mengklaim sertifikat.');
    } finally {
      setClaiming(false);
    }
  };
  const primaryBtn =
    'flex-1 py-3 rounded-xl text-white font-bold text-sm shadow-md transition-all inline-flex items-center justify-center gap-2 cursor-pointer';
  const ghostBtn =
    'px-[26px] py-3 rounded-xl font-bold text-sm transition-all inline-flex items-center justify-center cursor-pointer border-[1.5px] border-slate-200 text-slate-700 hover:bg-slate-50';

  return (
    <div className="bg-white rounded-[18px] p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-all flex flex-col">
      {/* Thumbnail — bersih, tanpa badge */}
      <div
        className="h-[220px] rounded-xl mb-3.5 relative overflow-hidden"
        style={showImg ? undefined : { background: gradientFor(course.id) }}
      >
        {showImg ? (
          <img
            src={img as string}
            alt={course.title}
            onError={() => setImgOk(false)}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <BookOpen
            className="absolute -right-2 -bottom-3 w-24 h-24 text-white/20 rotate-[-8deg]"
            strokeWidth={1.5}
          />
        )}
      </div>

      <h4 className="text-[22px] font-extrabold text-slate-900 leading-snug line-clamp-2 min-h-[62px]">
        {course.title}
      </h4>
      <p className="text-[17px] text-slate-500 font-semibold mt-1.5">
        {course.batchName} · {course.completedLessons} dari {course.totalLessons} modul
      </p>

      {/* Status + progress bar */}
      <div className="flex flex-col gap-2 mt-3">
        <div className="flex items-center justify-between text-[17px] font-extrabold">
          <span className="inline-flex items-center gap-2 text-slate-900">
            <span
              className={`w-[26px] h-[26px] rounded-full inline-flex items-center justify-center shrink-0 ${
                done ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'
              }`}
            >
              {done ? <Check size={13} strokeWidth={3.2} /> : <Clock size={13} strokeWidth={2.6} />}
            </span>
            {done ? 'Selesai' : 'Berjalan'}
          </span>
          <span className={done ? 'text-emerald-600' : 'text-blue-600'}>
            {course.progressPercent}%
          </span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              done
                ? 'bg-gradient-to-r from-emerald-500 to-green-400'
                : 'bg-gradient-to-r from-blue-600 to-cyan-400'
            }`}
            style={{ width: `${course.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Tombol aksi */}
      <div className="mt-3.5">
        {!done ? (
          <Link
            href={learnHref}
            className={`${primaryBtn} bg-blue-600 hover:bg-blue-700 shadow-blue-500/25 w-full`}
          >
            Lanjutkan Belajar
            <ArrowRight size={16} />
          </Link>
        ) : (
          <div className="flex gap-2">
            {course.certificateToken ? (
              <Link
                href={`/wallet/${course.certificateToken}`}
                className={`${primaryBtn} bg-gradient-to-r from-amber-600 to-amber-500 hover:brightness-105 shadow-amber-500/25`}
              >
                <Trophy size={16} />
                Lihat Sertifikat
              </Link>
            ) : course.hasCertificate ? (
              <button
                onClick={handleClaim}
                disabled={claiming}
                className={`${primaryBtn} bg-blue-600 hover:bg-blue-700 disabled:opacity-60 shadow-blue-500/25`}
              >
                {claiming ? <Loader2 size={16} className="animate-spin" /> : <Award size={16} />}
                {claiming ? 'Mengklaim...' : 'Klaim Sertifikat'}
              </button>
            ) : (
              <Link
                href={`/kelas/${course.id}`}
                className={`${primaryBtn} bg-blue-600 hover:bg-blue-700 shadow-blue-500/25`}
              >
                Lihat Detail
              </Link>
            )}
            {(course.certificateToken || course.hasCertificate) && (
              <Link href={`/kelas/${course.id}`} className={ghostBtn}>
                Detail
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
