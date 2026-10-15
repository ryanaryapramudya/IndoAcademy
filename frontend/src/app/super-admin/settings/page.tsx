'use client';

import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';

export default function SuperAdminSettings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/auth/super-admin/settings');
      setSettings(res.data || {});
    } catch (err: any) {
      console.error('Gagal memuat pengaturan:', err);
      const msg = err.response?.data?.message;
      showMessage('error', `Gagal memuat pengaturan: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await api.put('/auth/super-admin/settings', { settings });
      setSettings(res.data || {});
      showMessage('success', 'Pengaturan berhasil disimpan.');
    } catch (err: any) {
      console.error('Gagal menyimpan pengaturan:', err);
      const msg = err.response?.data?.message;
      showMessage('error', `Gagal menyimpan: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleAddKey = () => {
    const key = newKey.trim();
    if (!key) {
      showMessage('error', 'Key tidak boleh kosong.');
      return;
    }
    if (key in settings) {
      showMessage('error', `Key "${key}" sudah ada.`);
      return;
    }
    setSettings((prev) => ({ ...prev, [key]: newValue }));
    setNewKey('');
    setNewValue('');
  };

  const keys = Object.keys(settings).sort();

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Pengaturan Platform Global</h1>
            </div>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
              Penyimpanan key-value generik untuk konfigurasi platform (mis. nama aplikasi, email dukungan, mode pemeliharaan).
            </p>
          </div>
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold px-6 py-3 rounded-xl transition"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>

        {message && (
          <div
            className={`p-4 rounded-xl text-sm font-bold ${
              message.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Daftar key-value */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm space-y-4">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500 font-medium">Memuat pengaturan...</div>
          ) : keys.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">Belum ada pengaturan tersimpan</p>
              <p className="text-xs text-slate-500 font-medium max-w-md mx-auto">
                Tambahkan key baru di bawah, lalu tekan Simpan Pengaturan. Perubahan tercatat di log audit.
              </p>
            </div>
          ) : (
            keys.map((key) => (
              <div key={key} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1">Key</label>
                  <code className="text-sm font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 block truncate">
                    {key}
                  </code>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-extrabold text-slate-400 uppercase mb-1">Value</label>
                  <input
                    type="text"
                    value={settings[key]}
                    onChange={(e) => setSettings((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>
            ))
          )}

          {/* Tambah key baru */}
          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-extrabold text-slate-700 uppercase mb-3">Tambah key baru</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="cth. platform_name"
                className="border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
              />
              <input
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="cth. EduFlow LMS"
                className="border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button
                onClick={handleAddKey}
                className="border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:text-indigo-700 text-slate-500 text-sm font-bold px-4 py-2.5 rounded-xl transition"
              >
                + Tambah
              </button>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-400 font-medium">
          Catatan jujur: ini penyimpanan key-value generik — belum ada validasi tipe khusus (mis. boolean/angka)
          dan belum ada endpoint hapus key. Nilai tersimpan sebagai string.
        </p>
      </div>
    </DashboardLayout>
  );
}
