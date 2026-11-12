
import Link from 'next/link';
import { AUTH_CHARACTER } from '@/lib/auth-character';
import { AUTH_ICON_TOGA, AUTH_ICON_STAR, AUTH_ICON_BOOK } from '@/lib/auth-icons';

const STEPS = [
  { n: '1', title: 'Daftar gratis', desc: '30 detik, cukup email.' },
  { n: '2', title: 'Pilih kelas', desc: 'Katalog kelas terbuka.' },
  { n: '3', title: 'Raih sertifikat', desc: 'Selesaikan & klaim.' },
];

/**
 * Panel visual kiri halaman auth (desain Opsi G · Terang):
 * logo resmi, headline, karakter maskot 3D transparan + 3 ikon melayang,
 * dan 3 langkah. Disembunyikan di mobile (hidden lg:flex) — keputusan 2026-10-17: panel bawah jelek di viewport kecil.
 */
export default function AuthVisualPanel() {
  return (
    <div style={{ background: 'linear-gradient(150deg,#EFF6FF 0%,#DBEAFE 60%,#BFDBFE 100%)' }} className="hidden lg:flex lg:order-1 lg:w-[44%] xl:w-[46%] shrink-0 relative overflow-hidden flex-col justify-center px-8 sm:px-12 xl:px-16 py-12 lg:py-8">
      {/* lingkaran dekoratif mockup (.brand::before / ::after) */}
      <div aria-hidden="true" className="absolute rounded-full bg-white/50 pointer-events-none" style={{ width: 380, height: 380, top: -120, right: -100 }} />
      <div aria-hidden="true" className="absolute rounded-full pointer-events-none" style={{ width: 220, height: 220, bottom: -80, left: -60, background: '#F97316', opacity: 0.14 }} />

      <div className="relative w-full max-w-[520px] mx-auto">
        <Link href="/" aria-label="Ke Beranda">
          <img
            src="/logo-square.svg"
            alt="IndoAcademy"
            className="w-[190px] h-auto mb-10 auth-enter cursor-pointer hover:opacity-90 transition-opacity"
          />
        </Link>

        <h1 className="text-[30px] xl:text-[36px] font-extrabold text-[#0B2447] leading-[1.18] tracking-tight mb-4 auth-enter" style={{ animationDelay: '.08s' }}>
          Mulai Belajar dalam
          <br />
          Hitungan Menit
        </h1>
        <p className="text-slate-500 text-[15px] leading-relaxed mb-10 auth-enter" style={{ animationDelay: '.14s' }}>
          Daftar gratis, pilih kelas terbuka, dan langsung mulai.
        </p>

        {/* hero visual */}
        <div className="relative flex justify-center mb-10 auth-enter" aria-hidden="true" style={{ animationDelay: '.22s' }}>
          <div className="absolute w-[290px] h-[290px] bg-white/70 rounded-full top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
          <img
            src={AUTH_CHARACTER}
            alt=""
            className="relative w-[min(320px,68%)] drop-shadow-[0_28px_44px_rgba(15,35,80,0.30)] auth-float"
            style={{ WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 99%)', maskImage: 'linear-gradient(to bottom, black 82%, transparent 99%)' }}
          />
          <img
            src={AUTH_ICON_TOGA}
            alt=""
            className="absolute w-[104px] auth-float auth-float-d1 drop-shadow-[0_14px_26px_rgba(15,35,80,0.28)]"
            style={{ top: '9%', left: '9%' }}
          />
          <img
            src={AUTH_ICON_BOOK}
            alt=""
            className="absolute w-[104px] auth-float auth-float-d2 drop-shadow-[0_14px_26px_rgba(15,35,80,0.28)]"
            style={{ top: '8%', right: '12%' }}
          />
          <img
            src={AUTH_ICON_STAR}
            alt=""
            className="absolute w-[96px] auth-float auth-float-d3 drop-shadow-[0_14px_26px_rgba(15,35,80,0.28)]"
            style={{ bottom: '9%', right: '10%' }}
          />
        </div>

        {/* steps */}
        <div className="grid grid-cols-3 gap-3">
          {STEPS.map((s, idx) => (
            <div
              key={s.n}
              className="bg-white/80 backdrop-blur rounded-2xl p-4 border border-white shadow-[0_10px_30px_rgba(15,35,80,0.08)] auth-enter"
              style={{ animationDelay: `${0.32 + idx * 0.08}s` }}
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-[13px] font-extrabold mb-2.5">
                {s.n}
              </span>
              <p className="text-[13px] font-extrabold text-[#0B2447] leading-snug">{s.title}</p>
              <p className="text-[11.5px] text-slate-500 font-medium mt-1 leading-snug">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes authFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
        .auth-float { animation: authFloat 6s ease-in-out infinite; }
        .auth-float-d1 { animation-delay: 0.8s; }
        .auth-float-d2 { animation-delay: 1.6s; }
        .auth-float-d3 { animation-delay: 2.4s; }
        @keyframes authPanelIn { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: none; } }
        .auth-enter { opacity: 0; animation: authPanelIn .7s cubic-bezier(.22,.8,.32,1) forwards; }
      `}</style>
    </div>
  );
}
