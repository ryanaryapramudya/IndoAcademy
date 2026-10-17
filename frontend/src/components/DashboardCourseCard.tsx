'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import {
  BookOpen, Trophy, ArrowRight, Award, Loader2, Check, Clock,
  Building2, Play, Users,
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
  previewYoutubeId?: string | null;
  tenantName?: string | null;
  studentCount?: number;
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
  onTrailer,
}: {
  course: DashboardCourse;
  onClaimed: () => void;
  onTrailer?: (course: DashboardCourse) => void;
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
    <div className="bg-white rounded-[20px] overflow-hidden border border-[#E8EEF7] shadow-[0_8px_24px_rgba(15,35,80,0.06)] hover:shadow-[0_18px_44px_rgba(15,35,80,0.12)] hover:-translate-y-1 transition-all flex flex-col group">
      {/* Thumbnail — ikut desain /kelas-terbuka */}
      <div
        className="relative h-[190px] overflow-hidden flex-shrink-0"
        style={showImg ? undefined : { background: gradientFor(course.id) }}
      >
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
        {course.category && (
          <span className="absolute top-3 right-3 bg-white/95 text-[#0B2447] text-[10.5px] font-extrabold px-3 py-1.5 rounded-full z-10">
            {course.category}
          </span>
        )}
        {/* Tombol play trailer — muncul saat hover, hanya bila ada video */}
        {course.previewYoutubeId && onTrailer && (
          <>
            <div className="absolute inset-0 bg-[#0B2447]/0 group-hover:bg-[#0B2447]/25 transition-colors pointer-events-none" />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTrailer(course);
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
        {(course.tenantName || course.batchName) && (
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-400 mb-2">
            <Building2 size={14} className="flex-shrink-0" />
            <span className="truncate">{course.tenantName || course.batchName}</span>
          </div>
        )}
        <h3 className="text-[19px] font-extrabold text-[#0B2447] leading-snug tracking-tight line-clamp-2 mb-3">
          {course.title}
        </h3>
        <div className="flex items-center gap-3.5 text-sm text-slate-500 font-semibold flex-wrap mb-4">
          <span className="flex items-center gap-1.5">
            <BookOpen size={15} className="text-slate-400 flex-shrink-0" />
            {course.completedLessons} dari {course.totalLessons} modul
          </span>
          {typeof course.studentCount === 'number' && (
            <span className="flex items-center gap-1.5">
              <Users size={15} className="text-slate-400 flex-shrink-0" />
              {course.studentCount} siswa
            </span>
          )}
        </div>

        {/* Status + progress bar */}
        <div className="flex items-center justify-between mb-2">
          <span className={`inline-flex items-center gap-2 text-[13px] font-bold ${done ? 'text-emerald-700' : 'text-blue-700'}`}>
            <span className={`w-[22px] h-[22px] rounded-full inline-flex items-center justify-center shrink-0 ${done ? 'bg-emerald-100' : 'bg-blue-100'}`}>
              {done ? <Check size={12} strokeWidth={3.2} className="text-emerald-600" /> : <Clock size={12} strokeWidth={2.6} className="text-blue-600" />}
            </span>
            {done ? 'Selesai' : 'Berjalan'}
          </span>
          <span className={`text-sm font-extrabold ${done ? 'text-emerald-600' : 'text-blue-600'}`}>
            {course.progressPercent}%
          </span>
        </div>
        <div className="h-[7px] bg-slate-100 rounded-full overflow-hidden mb-4">
          <div
            className={`h-full rounded-full transition-all ${
              done
                ? 'bg-emerald-500'
                : 'bg-gradient-to-r from-blue-600 to-cyan-400'
            }`}
            style={{ width: `${course.progressPercent}%` }}
          />
        </div>

        {/* Tombol aksi */}
        <div className="mt-auto">
          {!done ? (
            <Link
              href={learnHref}
              className={`${primaryBtn} bg-green-600 hover:bg-green-700 shadow-green-500/25 w-full`}
            >
              Lanjut Belajar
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
    </div>
  );
}
