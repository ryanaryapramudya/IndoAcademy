import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Clock, Users, Building2, Loader2, ArrowRight, Play, Award } from 'lucide-react';

export interface CatalogCourseData {
  id: string;
  slug?: string;
  title: string;
  description: string | null;
  thumbnailPath: string | null;
  level: string;
  estimatedDuration: number;
  previewYoutubeId: string | null;
  tenant: { name: string; slug: string } | null;
  category: { name: string } | null;
  _count: { courseEnrollments: number };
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

export default function CatalogCourseCard({
  course,
  enrolled,
  joining,
  onJoin,
  onTrailer,
  certificateToken,
}: {
  course: CatalogCourseData;
  enrolled: boolean;
  joining: boolean;
  onJoin: (courseId: string) => void;
  onTrailer: (course: CatalogCourseData) => void;
  certificateToken?: string | null;
}) {
  const router = useRouter();
  const [imgOk, setImgOk] = useState(true);

  const img = thumbUrl(course.thumbnailPath);
  const showImg = !!img && imgOk;
  const hours = Math.round((course.estimatedDuration || 0) / 60);
  const students = course._count?.courseEnrollments ?? 0;

  return (
    <div
      onClick={() => router.push(`/kelas/${course.slug || course.id}`)}
      className="bg-white rounded-[20px] overflow-hidden border border-[#E8EEF7] shadow-[0_8px_24px_rgba(15,35,80,0.06)] hover:shadow-[0_18px_44px_rgba(15,35,80,0.12)] hover:-translate-y-1 transition-all flex flex-col group cursor-pointer"
    >
      {/* Thumbnail: gambar asli atau gradient fallback */}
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
        {course.category?.name && (
          <span className="absolute top-3 right-3 bg-white/95 text-[#0B2447] text-[10.5px] font-extrabold px-3 py-1.5 rounded-full z-10">
            {course.category.name}
          </span>
        )}
        {/* Tombol play trailer — muncul saat hover, hanya bila ada video */}
        {course.previewYoutubeId && (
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
        {course.tenant?.name && (
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-slate-400 mb-2">
            <Building2 size={14} className="flex-shrink-0" />
            <span className="truncate">{course.tenant.name}</span>
          </div>
        )}
        <h3 className="text-[19px] font-extrabold text-[#0B2447] leading-snug tracking-tight line-clamp-2 mb-3">
          {course.title}
        </h3>
        <div className="flex items-center gap-3.5 text-sm text-slate-500 font-semibold flex-wrap mb-4">
          <span className="flex items-center gap-1.5">
            <Clock size={15} className="text-slate-400 flex-shrink-0" />
            {hours} Jam
          </span>
          <span className="flex items-center gap-1.5">
            <Users size={15} className="text-slate-400 flex-shrink-0" />
            {students} siswa
          </span>
        </div>

        {enrolled && certificateToken ? (
          <a
            href={`/wallet/${certificateToken}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full py-3 rounded-[13px] bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-[15px] shadow-[0_8px_18px_rgba(245,158,11,0.35)] transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
          >
            <Award size={16} />
            <span>Lihat Sertifikat</span>
          </a>
        ) : enrolled ? (
          <button
            onClick={(e) => { e.stopPropagation(); router.push(`/kelas/${course.slug || course.id}`); }}
            className="w-full py-3 rounded-[13px] bg-green-600 hover:bg-green-700 text-white font-extrabold text-[15px] shadow-[0_8px_18px_rgba(22,163,74,0.3)] transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
          >
            <span>Lanjut Belajar</span>
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); onJoin(course.id); }}
            disabled={joining}
            className="w-full py-3 rounded-[13px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-[15px] shadow-[0_8px_18px_rgba(37,99,235,0.28)] transition-all cursor-pointer flex items-center justify-center gap-2 mt-auto"
          >
            {joining && <Loader2 size={16} className="animate-spin" />}
            <span>{joining ? 'Memproses...' : 'Ikuti Kelas'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
