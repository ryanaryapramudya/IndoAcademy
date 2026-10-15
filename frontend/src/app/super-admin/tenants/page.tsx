'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';

interface TenantItem {
  id: string;
  name: string;
  slug: string;
  contactEmail?: string;
  status: 'pending' | 'active' | 'suspended';
  featuresEnabled?: string[];
  createdAt?: string;
}

export default function SuperAdminTenants() {
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal buat akun tenant_admin
  const [adminModalTenant, setAdminModalTenant] = useState<TenantItem | null>(null);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const fetchTenants = async () => {
    try {
      setLoading(true);
      // Endpoint khusus super_admin: menampilkan SEMUA status (pending/active/suspended)
      const res = await api.get('/auth/tenants/all');
      setTenants(res.data || []);
    } catch (err: any) {
      console.error('Gagal mengambil data tenant:', err);
      setTenants([]);
      setError(err.response?.data?.message || 'Gagal memuat daftar mitra.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const handleNameChange = (val: string) => {
    setName(val);
    const generatedSlug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    setSlug(generatedSlug);
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await api.post('/auth/tenants', { name, slug });
      setSuccessMsg(`Mitra "${res.data.name}" berhasil didaftarkan dengan status Menunggu Verifikasi.`);
      setShowAddModal(false);
      setName('');
      setSlug('');
      await fetchTenants();
    } catch (err: any) {
      const msg = err.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Gagal membuat mitra baru.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleTenantStatus = async (tenantId: string, currentStatus: string) => {
    // pending/active -> toggle ke suspended; suspended -> active
    const newStatus: 'active' | 'suspended' = currentStatus === 'active' ? 'suspended' : 'active';
    const targetTenant = tenants.find((t) => t.id === tenantId);

    try {
      await api.patch(`/auth/tenants/${tenantId}`, { status: newStatus });
      setTenants((prev) =>
        prev.map((t) => (t.id === tenantId ? { ...t, status: newStatus } : t))
      );
      const actionName =
        newStatus === 'active'
          ? currentStatus === 'pending'
            ? 'disetujui & diverifikasi'
            : 'diaktifkan kembali'
          : 'ditangguhkan. Pengguna mitra ini tidak bisa login sampai diaktifkan kembali';
      setSuccessMsg(`Status mitra "${targetTenant?.name || tenantId}" berhasil ${actionName}.`);
    } catch (err: any) {
      console.error('Gagal mengubah status tenant:', err);
      const msg = err.response?.data?.message;
      setError(`Gagal mengubah status: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}`);
    }
  };

  const handleDeleteTenant = async (tenantId: string, tenantName: string) => {
    const ok = window.confirm(
      `Hapus mitra "${tenantName}"?\n\nMitra yang masih memiliki pengguna atau kursus aktif TIDAK dapat dihapus (gunakan Suspend untuk menonaktifkan sementara). Data yang dihapus disembunyikan via soft-delete.`,
    );
    if (!ok) return;
    try {
      await api.delete(`/auth/tenants/${tenantId}`);
      setTenants((prev) => prev.filter((t) => t.id !== tenantId));
      setSuccessMsg(`Mitra "${tenantName}" berhasil dihapus.`);
    } catch (err: any) {
      console.error('Gagal menghapus tenant:', err);
      const msg = err.response?.data?.message;
      setError(`Gagal menghapus: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}`);
    }
  };

  const handleCreateTenantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminModalTenant) return;
    if (adminPassword.length < 8) {
      setAdminError('Password minimal 8 karakter.');
      return;
    }
    setAdminSubmitting(true);
    setAdminError(null);
    try {
      await api.post('/auth/super-admin/tenant-admins', {
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        tenantId: adminModalTenant.id,
      });
      setSuccessMsg(`Akun admin untuk "${adminModalTenant.name}" berhasil dibuat (${adminEmail}).`);
      setAdminModalTenant(null);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
    } catch (err: any) {
      const msg = err.response?.data?.message;
      setAdminError(Array.isArray(msg) ? msg.join(', ') : msg || 'Gagal membuat akun admin.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Manajemen & Verifikasi Mitra (Tenant)</h1>
            </div>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
              Verifikasi pendaftaran mitra baru dan kelola status aktif/suspend. Akses platform gratis untuk semua mitra.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-3 rounded-xl text-sm shadow-md shadow-indigo-500/20 transition-all cursor-pointer min-h-[44px]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span>Tambah Mitra Baru</span>
          </button>
        </div>

        {error && !showAddModal && !adminModalTenant && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl text-sm font-bold flex items-center justify-between shadow-sm">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-rose-600 font-black hover:text-rose-800 cursor-pointer">✕</button>
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-sm font-bold flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
              </svg>
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 font-black hover:text-emerald-800 cursor-pointer">✕</button>
          </div>
        )}

        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-slate-500 font-medium">
              <svg className="animate-spin h-8 w-8 text-indigo-600 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Memuat data mitra...
            </div>
          ) : tenants.length === 0 ? (
            <div className="p-12 text-center text-slate-500 space-y-3">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div className="text-base font-bold text-slate-900">Belum ada mitra terdaftar</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">Klik tombol &quot;Tambah Mitra Baru&quot; di atas untuk mendaftarkan lembaga pertama.</p>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-4 px-6">Nama Lembaga</th>
                      <th className="py-4 px-6">Domain / Slug URL</th>
                      <th className="py-4 px-6">Akses</th>
                      <th className="py-4 px-6">Status Verifikasi</th>
                      <th className="py-4 px-6 text-right">Aksi Kelola</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tenants.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-4 px-6 font-bold text-slate-900">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center font-extrabold text-indigo-600 text-sm">
                              {t.name.charAt(0)}
                            </div>
                            <div>
                              <div className="font-extrabold text-slate-900">{t.name}</div>
                              <span className="text-[11px] text-slate-400 font-medium">Mitra Terdaftar</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-slate-500 font-mono text-xs">
                          /b/{t.slug}
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold">
                            Gratis
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                              t.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : t.status === 'pending'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200 animate-pulse'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${
                              t.status === 'active'
                                ? 'bg-emerald-500'
                                : t.status === 'pending'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`} />
                            {t.status === 'active'
                              ? 'Aktif (Terverifikasi)'
                              : t.status === 'pending'
                              ? 'Menunggu Verifikasi'
                              : 'Ditangguhkan'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right space-x-2">
                          <button
                            onClick={() => { setAdminModalTenant(t); setAdminError(null); }}
                            title="Buat akun Admin untuk mitra ini"
                            className="px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            Buat Admin
                          </button>
                          {t.status === 'pending' ? (
                            <button
                              onClick={() => toggleTenantStatus(t.id, t.status)}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>Verifikasi & Setujui</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => toggleTenantStatus(t.id, t.status)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                t.status === 'active'
                                  ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200'
                                  : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200'
                              }`}
                            >
                              {t.status === 'active' ? 'Suspend' : 'Aktifkan'}
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteTenant(t.id, t.name)}
                            title="Hapus mitra (soft-delete). Ditolak bila masih ada pengguna/kursus aktif."
                            className="px-3 py-1.5 bg-slate-50 text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 border border-slate-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-100">
                {tenants.map((t) => (
                  <div key={t.id} className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center font-black text-indigo-600 text-base">
                          {t.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900">{t.name}</div>
                          <div className="text-xs text-slate-500 font-mono">/b/{t.slug}</div>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          t.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : t.status === 'pending'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {t.status === 'active' ? 'Aktif' : t.status === 'pending' ? 'Pending' : 'Suspend'}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl text-xs flex justify-between">
                      <span className="font-bold text-slate-500">Akses:</span>
                      <span className="font-extrabold text-emerald-700">Gratis</span>
                    </div>

                    <div className="flex items-center pt-2 border-t border-slate-100 gap-2">
                      <button
                        onClick={() => { setAdminModalTenant(t); setAdminError(null); }}
                        className="flex-1 px-3 py-2 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-600 border border-indigo-200"
                      >
                        Buat Admin
                      </button>
                      <button
                        onClick={() => toggleTenantStatus(t.id, t.status)}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold ${
                          t.status === 'active'
                            ? 'bg-rose-50 text-rose-600 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                        }`}
                      >
                        {t.status === 'pending' ? 'Verifikasi & Setujui' : t.status === 'active' ? 'Suspend' : 'Aktifkan'}
                      </button>
                      <button
                        onClick={() => handleDeleteTenant(t.id, t.name)}
                        className="flex-1 px-3 py-2 rounded-lg text-xs font-bold bg-slate-50 text-slate-500 border border-slate-200"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {adminModalTenant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Buat Akun Admin Mitra</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Untuk "{adminModalTenant.name}" — akun langsung aktif.
                  </p>
                </div>
                <button
                  onClick={() => setAdminModalTenant(null)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              {adminError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-xs font-bold">
                  {adminError}
                </div>
              )}

              <form onSubmit={handleCreateTenantAdmin} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 uppercase mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Nama admin mitra"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 uppercase mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@mitra.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 uppercase mb-1">Password (min 8 karakter)</label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setAdminModalTenant(null)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all min-h-[44px]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={adminSubmitting}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/20 disabled:opacity-50 min-h-[44px]"
                  >
                    {adminSubmitting ? 'Membuat...' : 'Buat Akun Admin'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-lg font-black text-slate-900">Registrasi Mitra Baru</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-xs font-bold">
                  {error}
                </div>
              )}

              <form onSubmit={handleCreateTenant} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 uppercase mb-1">Nama Lembaga / Bootcamp</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Contoh: Digital Code Academy"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 uppercase mb-1">Slug URL Unik</label>
                  <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-500 text-xs font-mono">
                    <span>/b/</span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="digital-code-academy"
                      className="bg-transparent border-0 text-slate-900 text-sm font-mono focus:outline-none w-full pl-1"
                    />
                  </div>
                </div>

                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 font-semibold">
                  Akses mitra selalu gratis — tidak ada paket berbayar.
                </p>

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all min-h-[44px]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/20 disabled:opacity-50 min-h-[44px]"
                  >
                    {submitting ? 'Simpan...' : 'Simpan Mitra'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
