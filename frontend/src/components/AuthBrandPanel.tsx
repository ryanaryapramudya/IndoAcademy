'use client';

import React from 'react';
import { Users, Award, Clock, Check, Star } from 'lucide-react';

export interface MarketingTestimonial {
  name: string;
  comment: string;
  meta?: string;
}

interface Props {
  variant: 'login' | 'register';
  totalLearners: number | null;
  testimonial: MarketingTestimonial | null;
}

function fmtId(n: number): string {
  return n.toLocaleString('id-ID');
}

const FALLBACK: Record<string, MarketingTestimonial> = {
  login: {
    name: 'Rizky Pratama',
    comment: 'Baru 2 bulan ikut kelas Web Development, sekarang saya sudah berani ambil proyek freelance pertama.',
    meta: 'Alumni \u00b7 Web Developer',
  },
  register: {
    name: 'Sarah Wijaya',
    comment: 'Kurikulumnya praktis banget, tiap modul langsung ada studi kasus. Nggak cuma teori.',
    meta: 'Siswa \u00b7 UI/UX Design',
  },
};

export default function AuthBrandPanel({ variant, totalLearners, testimonial }: Props) {
  const isLogin = variant === 'login';
  const learnersLabel = totalLearners && totalLearners > 0 ? `${fmtId(totalLearners)}+` : '12.000+';

  const features = isLogin
    ? [
        { icon: <Users size={17} />, text: `${learnersLabel} siswa aktif belajar` },
        { icon: <Award size={17} />, text: 'Sertifikat terverifikasi tiap kelas' },
        { icon: <Clock size={17} />, text: 'Belajar fleksibel, tanpa batas waktu' },
      ]
    : [
        { icon: <Check size={17} />, text: 'Gratis selamanya untuk kelas publik' },
        { icon: <Award size={17} />, text: 'Sertifikat tiap kelas yang diselesaikan' },
        { icon: <Users size={17} />, text: `Gabung komunitas ${learnersLabel} siswa` },
      ];

  const t = testimonial || FALLBACK[variant];

  return (
    <div className="hidden lg:flex flex-col justify-between relative overflow-hidden flex-1 max-w-[46%] bg-gradient-to-br from-[#1e3a8a] via-[#2563eb] to-[#3b82f6] text-white p-12">
      <div className="absolute w-[480px] h-[480px] rounded-full bg-white/[0.07] -top-[140px] -right-[140px] pointer-events-none" />
      <div className="absolute w-[300px] h-[300px] rounded-full bg-white/[0.05] -bottom-[80px] -left-[80px] pointer-events-none" />

      <div className="flex items-center gap-3 relative z-10">
        <div className="w-[46px] h-[46px] rounded-[15px] bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center font-black text-2xl text-white">E</div>
        <div>
          <h1 className="text-2xl font-black tracking-tight leading-none">EduFlow</h1>
          <p className="text-xs font-semibold text-white/75 mt-1">Upgrade Your Tech Skills</p>
        </div>
      </div>

      <div className="relative z-10">
        <h2 className="text-[34px] font-extrabold tracking-tight leading-[1.25] mb-3.5">
          {isLogin ? (<>Belajar skill digital,<br />naik level karier.</>) : (<>Mulai perjalanan<br />belajarmu hari ini.</>)}
        </h2>
        <p className="text-[15px] text-white/80 leading-relaxed max-w-[420px]">
          {isLogin
            ? 'Akses ratusan kelas praktis, sertifikat terverifikasi, dan kurikulum yang disusun praktisi industri.'
            : 'Daftar gratis dalam 30 detik. Tanpa kartu kredit, langsung akses katalog kelas.'}
        </p>
        <div className="flex flex-col gap-3.5 mt-7">
          {features.map((f, i) => (
            <div key={i} className="flex items-center gap-3 text-sm font-semibold text-white/90">
              <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">{f.icon}</span>
              {f.text}
            </div>
          ))}
        </div>

        <div className="mt-8 bg-white/10 border border-white/20 backdrop-blur-md rounded-[20px] p-[22px]">
          <div className="flex gap-[2px] mb-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star key={i} size={15} className="fill-amber-400 text-amber-400" />
            ))}
          </div>
          <p className="text-sm leading-relaxed text-white/90 italic">&ldquo;{t.comment}&rdquo;</p>
          <div className="flex items-center gap-2.5 mt-3.5">
            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center font-extrabold text-[13px]">
              {t.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="text-[13px] font-bold leading-tight">{t.name}</div>
              {t.meta && <div className="text-[11.5px] text-white/70">{t.meta}</div>}
            </div>
          </div>
        </div>
      </div>

      <div />
    </div>
  );
}
