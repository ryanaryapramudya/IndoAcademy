'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';

/** Halaman paket berbayar dihapus — platform sepenuhnya gratis. */
export default function SuperAdminPackages() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('eduflow_packages_config');
    }
    router.replace('/super-admin');
  }, [router]);

  return (
    <DashboardLayout>
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-bold uppercase tracking-wider">
          Platform Gratis
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Tidak ada paket berbayar</h1>
        <p className="text-sm text-slate-500 font-medium">
          EduFlow tidak lagi memakai lisensi berbayar atau gateway pembayaran. Semua akses belajar gratis.
        </p>
        <p className="text-xs text-slate-400">Mengalihkan ke dashboard…</p>
      </div>
    </DashboardLayout>
  );
}
