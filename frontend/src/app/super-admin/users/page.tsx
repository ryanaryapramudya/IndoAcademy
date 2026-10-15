'use client';

import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';

interface GlobalUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  tenantId: string | null;
  createdAt: string;
  tenant: { name: string } | null;
}

const roleLabel: Record<string, string> = {
  super_admin: 'Super Admin',
  tenant_admin: 'Admin Mitra',
  instructor: 'Instruktur',
  learner: 'Siswa',
};

export default function SuperAdminUsers() {
  const [users, setUsers] = useState<GlobalUser[]>([]);
  const [total, setTotal] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = { take: '50' };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (roleFilter !== 'all') params.role = roleFilter;
      const res = await api.get('/auth/super-admin/users', { params });
      setUsers(res.data.users || []);
      setTotal(res.data.total ?? 0);
    } catch (err: any) {
      console.error('Gagal memuat pengguna:', err);
      setUsers([]);
      setMessage({ type: 'error', text: err.response?.data?.message || 'Gagal memuat daftar pengguna.' });
    } finally {
      setLoading(false);
    }
  }, [searchTerm, roleFilter]);

  useEffect(() => {
    const t = setTimeout(fetchUsers, 400);
    return () => clearTimeout(t);
  }, [fetchUsers]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleToggleStatus = async (u: GlobalUser) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      setActionLoading(u.id);
      await api.put(`/auth/users/${u.id}/status`, { status: nextStatus });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, status: nextStatus } : x)));
      showMessage('success', nextStatus === 'active' ? `Akun ${u.name} diaktifkan kembali.` : `Akun ${u.name} dinonaktifkan.`);
    } catch (err: any) {
      console.error('Gagal mengubah status:', err);
      const msg = err.response?.data?.message;
      showMessage('error', `Gagal mengubah status: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}`);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Direktori Pengguna Global</h1>
            </div>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
              Seluruh akun terdaftar lintas mitra dan peran di platform.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-xs font-bold border border-emerald-200">
            <span>Total Pengguna: {total} Orang</span>
          </div>
        </div>

        {message && (
          <div className={`p-4 rounded-xl text-sm font-bold border ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            {message.text}
          </div>
        )}

        {/* Filter & Pencarian */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Cari berdasarkan nama atau email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 pl-10 text-sm text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
            <svg className="w-5 h-5 text-slate-400 absolute left-3 top-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-600 cursor-pointer"
          >
            <option value="all">Semua Peran (Roles)</option>
            <option value="super_admin">Super Admin</option>
            <option value="tenant_admin">Admin Mitra</option>
            <option value="instructor">Instruktur</option>
            <option value="learner">Siswa</option>
          </select>
        </div>

        {/* Tabel Data Users */}
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-slate-400 font-medium">Memuat data pengguna...</div>
          ) : users.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <h4 className="text-sm font-bold text-slate-800">Tidak ada pengguna ditemukan</h4>
              <p className="text-xs text-slate-500">Coba ubah kata kunci atau filter peran.</p>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-4 px-6">Nama Pengguna</th>
                      <th className="py-4 px-6">Email Address</th>
                      <th className="py-4 px-6">Peran (Role)</th>
                      <th className="py-4 px-6">Mitra / Tenant</th>
                      <th className="py-4 px-6">Status</th>
                      <th className="py-4 px-6 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-4 px-6 font-bold text-slate-900">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center font-extrabold text-slate-700 text-sm">
                              {u.name.charAt(0).toUpperCase()}
                            </div>
                            <span>{u.name}</span>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-slate-600 font-medium">{u.email}</td>
                        <td className="py-4 px-6">
                          <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                            u.role === 'super_admin' ? 'bg-purple-100 text-purple-800' :
                            u.role === 'tenant_admin' ? 'bg-indigo-100 text-indigo-800' :
                            u.role === 'instructor' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {roleLabel[u.role] ?? u.role}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-slate-500 font-semibold">{u.tenant?.name ?? '—'}</td>
                        <td className="py-4 px-6">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}>
                            {u.status === 'active' ? 'Aktif' : 'Dinonaktifkan'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <button
                            disabled={actionLoading === u.id}
                            onClick={() => handleToggleStatus(u)}
                            className={`font-bold text-xs cursor-pointer disabled:opacity-50 ${
                              u.status === 'active'
                                ? 'text-rose-600 hover:text-rose-800'
                                : 'text-emerald-600 hover:text-emerald-800'
                            }`}
                          >
                            {actionLoading === u.id ? 'Memproses...' : u.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Tampilan Mobile Card */}
              <div className="md:hidden divide-y divide-slate-100">
                {users.map((u) => (
                  <div key={u.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="font-extrabold text-slate-900">{u.name}</div>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
                        {roleLabel[u.role] ?? u.role}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                    <div className="text-xs text-slate-500 font-semibold">Mitra: {u.tenant?.name ?? '—'}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
