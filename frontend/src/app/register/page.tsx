'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthBrandPanel, { MarketingTestimonial } from '@/components/AuthBrandPanel';
import { User, Mail, Lock, Eye, EyeOff, Building2, ArrowRight, Sparkles } from 'lucide-react';

interface Tenant {
  id: string;
  name: string;
}

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [tenantId, setTenantId] = useState('');
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [totalLearners, setTotalLearners] = useState<number | null>(null);
  const [testimonial, setTestimonial] = useState<MarketingTestimonial | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://lms.ryanaryap.my.id/api';

  // Daftar tenant untuk dropdown institusi
  useEffect(() => {
    const fetchTenants = async () => {
      try {
        const res = await axios.get(`${apiUrl}/auth/tenants`);
        setTenants(res.data || []);
      } catch (err) {
        console.error('Failed to fetch tenants:', err);
      }
    };
    fetchTenants();
  }, [apiUrl]);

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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const next = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : null;
      const res = await axios.post(`${apiUrl}/auth/register`, {
        name,
        email,
        password,
        tenantId: tenantId || undefined,
      });

      setMessage({
        type: 'success',
        text: res.data?.message || 'Pendaftaran berhasil! Silakan login.',
      });
      setName('');
      setEmail('');
      setPassword('');
      setTenantId('');
      setTimeout(() => {
        router.push(next && next.startsWith('/') ? `/login?next=${encodeURIComponent(next)}` : '/login');
      }, 1500);
    } catch (err: any) {
      const errorText = err.response?.data?.message || 'Terjadi kesalahan saat mendaftar.';
      setMessage({
        type: 'error',
        text: Array.isArray(errorText) ? errorText.join(', ') : errorText,
      });
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full bg-white border-[1.5px] border-slate-200 rounded-[14px] pl-[46px] pr-4 py-3.5 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

  return (
    <main className="min-h-screen flex bg-gradient-to-br from-[#eff6ff] via-[#f8fafc] to-[#eff6ff]">
      <AuthBrandPanel variant="register" totalLearners={totalLearners} testimonial={testimonial} />

      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px]">
          <span className="inline-flex items-center gap-2 text-xs font-extrabold text-blue-600 bg-blue-50 border border-blue-100 px-3.5 py-[7px] rounded-full mb-[18px]">
            <Sparkles size={13} /> Buat akun gratis
          </span>
          <h2 className="text-[28px] font-extrabold tracking-tight mb-2">Daftar ke EduFlow</h2>
          <p className="text-sm text-slate-500 mb-7 leading-relaxed">Gratis selamanya untuk kelas publik. Tanpa kartu kredit.</p>

          {message && (
            <div
              className={`p-4 rounded-xl mb-6 text-sm font-medium border ${
                message.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-rose-50 border-rose-200 text-rose-600'
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleRegister}>
            <div className="mb-4">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">Nama Lengkap</label>
              <div className="relative">
                <User size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  className={inputCls}
                />
              </div>
            </div>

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
                  className={inputCls}
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">Kata Sandi</label>
              <div className="relative">
                <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className={`${inputCls} pr-12`}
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

            <div className="mb-6">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">
                Institusi <span className="font-semibold text-slate-400">(opsional)</span>
              </label>
              <div className="relative">
                <Building2 size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                  className={`${inputCls} appearance-none cursor-pointer pr-10`}
                >
                  <option value="">Pilih institusi (boleh dikosongkan)</option>
                  {tenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </option>
                  ))}
                </select>
                <svg className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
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
                <>Buat Akun Gratis <ArrowRight size={17} /></>
              )}
            </button>
          </form>

          <p className="text-center text-[13.5px] text-slate-500 font-semibold mt-6">
            Sudah punya akun?{' '}
            <Link href="/login" className="text-blue-600 font-bold hover:underline">
              Masuk di sini
            </Link>
          </p>
          <p className="text-center text-xs text-slate-400 mt-4 leading-relaxed">
            Dengan mendaftar, kamu menyetujui{' '}
            <a href="/terms" className="underline hover:text-slate-500">Syarat &amp; Ketentuan</a> serta{' '}
            <a href="/privacy" className="underline hover:text-slate-500">Kebijakan Privasi</a> EduFlow.
          </p>
        </div>
      </div>
    </main>
  );
}
