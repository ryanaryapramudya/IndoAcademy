'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import Link from 'next/link';
import api from '@/lib/api';

interface SuperAdminStats {
  tenants: { total: number; byStatus: Record<string, number> };
  users: { total: number; byRole: Record<string, number> };
  courses: { total: number };
  enrollments: { total: number };
}

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const res = await api.get('/auth/super-admin/stats');
        setStats(res.data);
      } catch (err: any) {
        console.error('Gagal memuat statistik platform:', err);
        setError(err.response?.data?.message || 'Gagal memuat data.');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const t = stats?.tenants;
  const u = stats?.users;
  const tenantDesc = t
    ? `${t.byStatus['active'] ?? 0} Aktif, ${t.byStatus['suspended'] ?? 0} Suspended, ${t.byStatus['pending'] ?? 0} Menunggu`
    : '—';
  const userDesc = u
    ? `${u.byRole['learner'] ?? 0} Siswa, ${u.byRole['instructor'] ?? 0} Instruktur, ${u.byRole['tenant_admin'] ?? 0} Admin`
    : '—';

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Banner Selamat Datang */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold tracking-wide">
              <span>Control Panel Utama</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Sistem Super Administrator
            </h1>
            <p className="text-indigo-100 text-sm sm:text-base max-w-2xl font-medium leading-relaxed">
              Pusat pengawasan platform EduFlow LMS. Kelola mitra, alokasi pengguna global, dan pantau aktivitas platform.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl text-sm font-bold border bg-rose-50 border-rose-200 text-rose-800">
            {error}
          </div>
        )}

        {/* Kartu Statistik Utama */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              title: 'Total Mitra (Tenant)',
              value: loading ? '...' : `${t?.total ?? 0}`,
              desc: loading ? 'Memuat...' : tenantDesc,
              icon: (
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              ),
            },
            {
              title: 'Pengguna Global',
              value: loading ? '...' : `${u?.total ?? 0} Orang`,
              desc: loading ? 'Memuat...' : userDesc,
              icon: (
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ),
            },
            {
              title: 'Kursus & Enrollment',
              value: loading ? '...' : `${stats?.courses.total ?? 0} Kursus`,
              desc: loading ? 'Memuat...' : `${stats?.enrollments.total ?? 0} Enrollment`,
              icon: (
                <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              ),
            },
          ].map((card, idx) => (
            <div key={idx} className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">{card.title}</span>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">{card.icon}</div>
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900 tracking-tight">{card.value}</div>
                <span className="text-xs font-semibold text-slate-500 mt-1 inline-block">{card.desc}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Akses Cepat Modul Utama */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h7" />
            </svg>
            <span>Modul Pengelolaan Platform</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                title: 'Manajemen Mitra (Tenant)',
                desc: 'Tambah mitra baru, verifikasi, kelola status aktif/suspend.',
                href: '/super-admin/tenants',
                color: 'from-blue-500 to-indigo-600',
                icon: (
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                ),
              },
              {
                title: 'Pengguna Global',
                desc: 'Direktori seluruh akun lintas institusi dan kontrol akses.',
                href: '/super-admin/users',
                color: 'from-emerald-500 to-teal-600',
                icon: (
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ),
              },
              {
                title: 'Log Aktivitas',
                desc: 'Catatan aktivitas platform (modul audit dalam pengembangan).',
                href: '/super-admin/logs',
                color: 'from-rose-500 to-pink-600',
                icon: (
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                ),
              },
              {
                title: 'Pengaturan Platform',
                desc: 'Konfigurasi tingkat platform.',
                href: '/super-admin/settings',
                color: 'from-amber-500 to-orange-600',
                icon: (
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                ),
              },
            ].map((module, idx) => (
              <Link
                key={idx}
                href={module.href}
                className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all group flex flex-col justify-between space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className={`p-3 rounded-xl bg-gradient-to-r ${module.color} shadow-md`}>
                    {module.icon}
                  </div>
                  <span className="text-xs font-bold text-indigo-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    Buka Modul
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {module.title}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 mt-1 leading-relaxed">
                    {module.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
