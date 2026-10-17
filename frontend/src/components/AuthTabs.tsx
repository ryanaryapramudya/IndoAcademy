'use client';

import { useEffect, useRef, useState } from 'react';

export type AuthMode = 'login' | 'register';

/** Tab Masuk/Daftar dengan indikator biru yang bergeser halus. Controlled oleh parent — pindah tab TIDAK pindah route. */
export default function AuthTabs({ mode, onChange }: {
  mode: AuthMode;
  onChange: (m: AuthMode) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const loginRef = useRef<HTMLButtonElement>(null);
  const regRef = useRef<HTMLButtonElement>(null);
  const [ind, setInd] = useState({ left: 0, width: 0, ready: false });

  useEffect(() => {
    const place = () => {
      const wrap = wrapRef.current;
      const active = mode === 'login' ? loginRef.current : regRef.current;
      if (!wrap || !active) return;
      const w = wrap.getBoundingClientRect();
      const r = active.getBoundingClientRect();
      setInd({ left: r.left - w.left, width: r.width, ready: true });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [mode]);

  const cls = (active: boolean) =>
    `pb-3 px-0.5 text-[15px] font-bold transition-colors cursor-pointer ${
      active ? 'text-[#0B2447]' : 'text-slate-400 hover:text-slate-600'
    }`;

  return (
    <div ref={wrapRef} className="relative flex gap-7 border-b border-slate-200 mb-7">
      <button ref={loginRef} type="button" onClick={() => onChange('login')} className={cls(mode === 'login')}>
        Masuk
      </button>
      <button ref={regRef} type="button" onClick={() => onChange('register')} className={cls(mode === 'register')}>
        Daftar
      </button>
      <span
        className="absolute -bottom-px h-[3px] rounded-full bg-blue-600 transition-all duration-300 ease-out"
        style={{ left: ind.left, width: ind.width, opacity: ind.ready ? 1 : 0 }}
      />
    </div>
  );
}
