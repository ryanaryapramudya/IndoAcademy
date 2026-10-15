'use client';

import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';

interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  tenantId: string | null;
  metadata: Record<string, any> | null;
  createdAt: string;
  actor: { id: string; name: string; email: string } | null;
}

const actionLabel: Record<string, string> = {
  'user.suspend': 'Nonaktifkan user',
  'user.activate': 'Aktifkan user',
  'tenant.create': 'Buat mitra',
  'tenant.verify': 'Verifikasi mitra',
  'tenant.suspend': 'Suspend mitra',
  'tenant.update': 'Ubah mitra',
  'tenant.delete': 'Hapus mitra',
  'tenant_admin.create': 'Buat admin mitra',
  'review.approve': 'Setujui review',
  'review.delete': 'Hapus review',
  'course.delete': 'Hapus course',
  'submission.grade': 'Nilai submission',
  'discussion.topic.delete': 'Hapus topik diskusi',
  'discussion.reply.delete': 'Hapus balasan diskusi',
  'platform_settings.update': 'Ubah pengaturan platform',
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function SuperAdminLogs() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [actionFilter, setActionFilter] = useState('');
  const [limit, setLimit] = useState('50');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, string> = { limit };
      if (actionFilter.trim()) params.action = actionFilter.trim();
      const res = await api.get('/auth/super-admin/audit-logs', { params });
      setLogs(res.data.items || []);
      setTotal(res.data.total ?? 0);
    } catch (err: any) {
      console.error('Gagal memuat audit log:', err);
      setLogs([]);
      const msg = err.response?.data?.message;
      setError(`Gagal memuat log audit: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}`);
    } finally {
      setLoading(false);
    }
  }, [actionFilter, limit]);

  useEffect(() => {
    const t = setTimeout(fetchLogs, 400);
    return () => clearTimeout(t);
  }, [fetchLogs]);

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Log Audit Keamanan</h1>
            </div>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
              Riwayat aksi sensitif: suspend user/mitra, verifikasi mitra, moderasi review, hapus course, grading.
              {total > 0 && <span className="text-slate-400"> &middot; {total} entri</span>}
            </p>
          </div>
        </div>

        {/* Filter */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 sm:items-center">
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter aksi, mis. user.suspend"
            className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <select
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            className="border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="25">25 / halaman</option>
            <option value="50">50 / halaman</option>
            <option value="100">100 / halaman</option>
            <option value="200">200 / halaman</option>
          </select>
          <button
            onClick={fetchLogs}
            className="bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl transition"
          >
            Muat ulang
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm font-semibold">
            {error}
          </div>
        )}

        {/* Tabel */}
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500 font-medium">Memuat log audit...</div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h4 className="text-sm font-bold text-slate-800">Belum ada log aktivitas</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
                Log tercatat otomatis setiap ada aksi sensitif (suspend user/mitra, verifikasi mitra,
                moderasi review, hapus course, grading, hapus diskusi). Lakukan salah satu aksi
                tersebut, lalu muat ulang halaman ini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="bg-slate-50 text-left text-xs uppercase text-slate-500 font-extrabold">
                    <th className="px-5 py-3">Waktu</th>
                    <th className="px-5 py-3">Aktor</th>
                    <th className="px-5 py-3">Aksi</th>
                    <th className="px-5 py-3">Entitas</th>
                    <th className="px-5 py-3">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 whitespace-nowrap text-xs text-slate-500 font-medium">
                        {formatTime(l.createdAt)}
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-bold text-slate-800 text-xs">{l.actor?.name || '—'}</div>
                        <div className="text-[11px] text-slate-400 font-medium">
                          {l.actor?.email || l.actorRole || 'sistem'}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="inline-block bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-extrabold rounded-full px-3 py-1">
                          {actionLabel[l.action] || l.action}
                        </span>
                        <div className="text-[10px] text-slate-400 font-mono mt-1">{l.action}</div>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600 font-medium">
                        {l.entityType ? (
                          <>
                            <span className="font-bold text-slate-700">{l.entityType}</span>
                            <div className="text-[10px] text-slate-400 font-mono truncate max-w-[160px]">
                              {l.entityId}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-[11px] text-slate-500 font-mono max-w-[220px]">
                        <span className="block truncate" title={l.metadata ? JSON.stringify(l.metadata) : ''}>
                          {l.metadata ? JSON.stringify(l.metadata) : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
