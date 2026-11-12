'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AuthVisualPanel from './AuthVisualPanel';

import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import { AuthMode } from './AuthTabs';

/**
 * Shell halaman auth. Panel visual kiri PERSISTEN — tidak remount saat pindah
 * tab Masuk/Daftar, jadi animasi floating karakter & ikon tidak ke-reset.
 * Form kanan ganti via state (dengan animasi slide), URL disinkronkan
 * lewat history.pushState agar back/forward & ?next= tetap jalan.
 */
export default function AuthScreen({ initialMode }: { initialMode: AuthMode }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  const switchMode = useCallback((m: AuthMode) => {
    setMode((prev) => {
      if (prev === m) return prev;
      const q = typeof window !== 'undefined' ? window.location.search : '';
      window.history.pushState({}, '', (m === 'login' ? '/login' : '/register') + q);
      return m;
    });
  }, []);

  // Sinkron dengan tombol back/forward browser
  useEffect(() => {
    const onPopState = () => {
      setMode(window.location.pathname.startsWith('/register') ? 'register' : 'login');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return (
    <main className="min-h-screen flex flex-col lg:flex-row bg-white">
      <AuthVisualPanel />

      <div className="order-1 lg:order-2 flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px]">
          <Link href="/" aria-label="Ke Beranda" className="lg:hidden block w-fit mx-auto">
            <img
              src="/logo-square.svg"
              alt="IndoAcademy"
              className="w-[150px] h-auto mb-8 cursor-pointer hover:opacity-90 transition-opacity"
            />
          </Link>
          <div key={mode} className={mode === 'login' ? 'auth-form-in-left' : 'auth-form-in-right'}>
            {mode === 'login' ? (
              <LoginForm mode={mode} onTabChange={switchMode} />
            ) : (
              <RegisterForm mode={mode} onTabChange={switchMode} />
            )}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes authFormInLeft { from { opacity: 0; transform: translateX(-30px); } to { opacity: 1; transform: none; } }
        @keyframes authFormInRight { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: none; } }
        .auth-form-in-left { animation: authFormInLeft .34s cubic-bezier(.22,.8,.32,1); }
        .auth-form-in-right { animation: authFormInRight .34s cubic-bezier(.22,.8,.32,1); }
        @keyframes eyeblink { 0% { transform: scaleY(1); } 35% { transform: scaleY(.1); } 70% { transform: scaleY(1); } }
        .eyeblink { animation: eyeblink .32s ease; }
      `}</style>
    </main>
  );
}
