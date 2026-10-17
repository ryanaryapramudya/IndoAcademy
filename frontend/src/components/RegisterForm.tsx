'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import AuthTabs, { AuthMode } from './AuthTabs';
import SearchableSelect from './SearchableSelect';
import { User, Mail, Lock, Eye, EyeOff, Building2, ArrowRight } from 'lucide-react';

interface Tenant {
  id: string;
  name: string;
}

const inputCls =
  'w-full bg-white border-[1.5px] border-slate-200 rounded-[14px] pl-[46px] pr-4 py-3.5 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

export default function RegisterForm({ mode, onTabChange }: {
  mode: AuthMode;
  onTabChange: (m: AuthMode) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [blink, setBlink] = useState(0);
  const [tenantId, setTenantId] = useState('');
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setMessage({ type: 'error', text: 'Konfirmasi kata sandi tidak cocok.' });
      return;
    }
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
      setConfirm('');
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

  const togglePw = () => {
    setShowPw((v) => !v);
    setBlink((b) => b + 1);
  };


  return (
    <>

          <h2 className="text-[28px] font-extrabold tracking-tight text-[#0B2447] mb-2">
            Buat akun barumu
          </h2>
          <p className="text-sm text-slate-500 mb-7 leading-relaxed">
            Daftar gratis dan mulai belajar hari ini.
          </p>

          <AuthTabs mode={mode} onChange={onTabChange} />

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
                  autoComplete="name"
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
                  autoComplete="email"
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
                  autoComplete="new-password"
                  className={`${inputCls} pr-12`}
                />
                <button
                  type="button"
                  onClick={togglePw}
                  aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors p-1"
                >
                  <span key={blink} className="eyeblink inline-flex">
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </span>
                </button>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">Konfirmasi Kata Sandi</label>
              <div className="relative">
                <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  autoComplete="new-password"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-[13px] font-bold text-slate-700 mb-2">                Institusi <span className="font-semibold text-slate-400">(opsional)</span>
              </label>
              <SearchableSelect
                value={tenantId}
                onChange={setTenantId}
                options={tenants.map((t) => ({ value: t.id, label: t.name }))}
                placeholder="Pilih institusi"
                icon={<Building2 size={17} className="text-slate-400" />}
              />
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
            <button onClick={() => onTabChange('login')} className="text-blue-600 font-bold hover:underline cursor-pointer">
              Masuk di sini
            </button>
          </p>
          <p className="text-center text-xs text-slate-400 mt-4 leading-relaxed">
            Dengan mendaftar, kamu menyetujui{' '}
            <a href="/terms" className="underline hover:text-slate-500">Syarat &amp; Ketentuan</a> serta{' '}
            <a href="/privacy" className="underline hover:text-slate-500">Kebijakan Privasi</a> IndoAcademy.
          </p>
    </>
  );
}
