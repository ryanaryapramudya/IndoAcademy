'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthBrandPanel, { MarketingTestimonial } from '@/components/AuthBrandPanel';
import { Mail, Lock, Eye, EyeOff, ArrowRight, LogIn } from 'lucide-react';

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalLearners, setTotalLearners] = useState<number | null>(null);
  const [testimonial, setTestimonial] = useState<MarketingTestimonial | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://lms.ryanaryap.my.id/api';

  // Statistik & testimoni realtime — berganti setiap refresh
  useEffect(() => {
    axios.get(`${apiUrl}/auth/public/stats`)
      .then((r) => setTotalLearners(r.data?.totalLearners ?? null))
      .catch(() => {});
    axios.get(`${apiUrl}/reviews/public/latest?take=5`)
      .then((r) => {
        const list = r.data || [];
        if (list.length > 0) {
          const pick = list[Math.floor(Math.random() * list.length)];
          if (pick.comment) {
            setTestimonial({
              name: pick.user?.name || 'Siswa',
              comment: pick.comment,
              meta: pick.course?.title ? `Siswa \u00b7 ${pick.course.title}` : 'Siswa EduFlow',
            });
          }
        }
      })
      .catch(() => {});
  }, [apiUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post(`${apiUrl}/auth/login`, {
        email,
        password,
      });

      const { accessToken, refreshToken, user } = response.data;

      // Update AuthContext state
      login(accessToken, refreshToken, user);

      const next = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : null;
      if (next && next.startsWith('/') && user.role === 'learner') {
        router.push(next);
      } else if (user.role === 'super_admin') {
        router.push('/super-admin');
      } else if (user.role === 'tenant_admin') {
        router.push('/admin');
      } else if (user.role === 'instructor') {
        router.push('/instructor');
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      const errorText = err.response?.data?.message || 'Email atau password salah.';
      setError(Array.isArray(errorText) ? errorText.join(', ') : errorText);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex bg-gradient-to-br from-[#eff6ff] via-[#f8fafc] to-[#eff6ff]">
      <AuthBrandPanel variant="login" totalLearners={totalLearners} testimonial={testimonial} />

      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px]">
          <span className="inline-flex items-center gap-2 text-xs font-extrabold text-blue-600 bg-blue-50 border border-blue-100 px-3.5 py-[7px] rounded-full mb-[18px]">
            <LogIn size={13} /> Selamat datang kembali
          </span>
          <h2 className="text-[28px] font-extrabold tracking-tight mb-2">Masuk ke EduFlow</h2>
          <p className="text-sm text-slate-500 mb-7 leading-relaxed">Lanjutkan belajarmu tepat dari modul terakhir yang kamu buka.</p>

          {error && (
            <div className="p-4 rounded-xl mb-6 text-sm font-medium border bg-rose-50 border-rose-200 text-rose-600">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="mb-4">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">Email</label>
              <div className="relative">
                <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full bg-white border-[1.5px] border-slate-200 rounded-[14px] pl-[46px] pr-4 py-3.5 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all"
                />
              </div>
            </div>

            <div className="mb-2">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">Kata Sandi</label>
              <div className="relative">
                <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full bg-white border-[1.5px] border-slate-200 rounded-[14px] pl-[46px] pr-12 py-3.5 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors p-1"
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="flex justify-end mb-5 mt-3">
              <Link href="/forgot-password" className="text-[13px] font-bold text-blue-600 hover:underline">
                Lupa kata sandi?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-[14px] py-[15px] px-4 font-extrabold text-[15px] shadow-[0_8px_20px_rgba(37,99,235,0.28)] hover:shadow-[0_8px_24px_rgba(37,99,235,0.35)] hover:-translate-y-[1px] transition-all cursor-pointer flex items-center justify-center gap-2.5"
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                <>Masuk <ArrowRight size={17} /></>
              )}
            </button>
          </form>

          <p className="text-center text-[13.5px] text-slate-500 font-semibold mt-6">
            Belum punya akun?{' '}
            <Link href="/register" className="text-blue-600 font-bold hover:underline">
              Daftar gratis
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
