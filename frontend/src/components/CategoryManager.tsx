'use client';

import React, { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Plus, Pencil, Trash2, X, Check, Loader2, Tags, AlertCircle,
} from 'lucide-react';

interface Category {
  id: string;
  name: string;
  slug: string;
  tenantId: string;
  _count?: { courses: number };
}

interface TenantOpt {
  id: string;
  name: string;
}

/**
 * Kelola kategori kelas per-tenant (Opsi B).
 * tenant_admin: kelola kategori tenant sendiri.
 * super_admin: pilih tenant dulu lewat dropdown.
 */
export default function CategoryManager() {
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';

  const [tenants, setTenants] = useState<TenantOpt[]>([]);
  const [tenantId, setTenantId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // super_admin: muat daftar tenant untuk picker
  useEffect(() => {
    if (!isSuper) return;
    api.get('/auth/tenants/all')
      .then((res) => {
        const list: TenantOpt[] = res.data || [];
        setTenants(list);
        if (list.length > 0) setTenantId(list[0].id);
      })
      .catch(() => setTenants([]));
  }, [isSuper]);

  const load = async (tid: string) => {
    setLoading(true);
    setError('');
    try {
      const params = isSuper ? { tenantId: tid } : {};
      const { data } = await api.get('/courses/categories', { params });
      setCategories(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Gagal memuat kategori.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuper && !tenantId) return;
    load(isSuper ? tenantId : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, isSuper]);

  const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback;

  const handleCreate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const name = newName.trim();
    if (!name || busy) return;
    if (isSuper && !tenantId) {
      alert('Pilih tenant terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, string> = { name };
      if (isSuper) body.tenantId = tenantId;
      const { data } = await api.post('/courses/categories', body);
      setCategories((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewName('');
    } catch (e: any) {
      alert(errMsg(e, 'Gagal menambah kategori.'));
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
  };

  const handleRename = async (id: string) => {
    const name = editName.trim();
    if (!name) return;
    try {
      const { data } = await api.put(`/courses/categories/${id}`, { name });
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name: data.name, slug: data.slug } : c))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditingId(null);
    } catch (e: any) {
      alert(errMsg(e, 'Gagal mengubah nama kategori.'));
    }
  };

  const handleDelete = async (cat: Category) => {
    const used = cat._count?.courses ?? 0;
    if (!confirm(
      used > 0
        ? `Kategori "${cat.name}" masih dipakai ${used} kelas dan tidak bisa dihapus. Pindahkan kelas-kelas tersebut ke kategori lain terlebih dahulu.`
        : `Hapus kategori "${cat.name}"?`,
    )) return;
    if (used > 0) return;
    try {
      await api.delete(`/courses/categories/${cat.id}`);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    } catch (e: any) {
      alert(errMsg(e, 'Gagal menghapus kategori.'));
    }
  };
  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
            <Tags size={22} />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
              Kategori Kelas
            </h2>
            <p className="text-slate-500 text-xs font-medium mt-0.5">
              {isSuper
                ? 'Kelola kategori per institusi — pilih tenant terlebih dahulu.'
                : 'Kategori dipakai saat membuat kelas dan sebagai filter katalog.'}
            </p>
          </div>
        </div>
        {isSuper && (
          <select
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-indigo-500 cursor-pointer"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl text-xs font-bold">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <form onSubmit={handleCreate} className="flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nama kategori baru, mis. Data Science"
          maxLength={60}
          className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500 placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl text-xs font-extrabold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          Tambah
        </button>
      </form>

      {loading ? (
        <div className="py-8 text-center text-slate-400 text-xs font-medium">
          <Loader2 size={20} className="animate-spin mx-auto mb-2 text-indigo-500" />
          Memuat kategori...
        </div>
      ) : categories.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-xs font-bold text-slate-500">Belum ada kategori.</p>
          <p className="text-[11px] text-slate-400 mt-1">
            Tambahkan kategori agar bisa dipakai saat membuat kelas.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
          {categories.map((cat) => {
            const used = cat._count?.courses ?? 0;
            const isEditing = editingId === cat.id;
            return (
              <div key={cat.id} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/60 transition-colors">
                {isEditing ? (
                  <>
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={60}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRename(cat.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 px-3 py-2 bg-white border border-indigo-300 rounded-xl text-xs font-bold focus:outline-indigo-500"
                    />
                    <button
                      onClick={() => handleRename(cat.id)}
                      title="Simpan"
                      className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Check size={15} />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      title="Batal"
                      className="p-2 text-slate-400 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-extrabold text-slate-800 truncate">{cat.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono truncate">{cat.slug}</p>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-1 rounded-xl whitespace-nowrap ${
                        used > 0
                          ? 'bg-blue-50 text-blue-700 border border-blue-100'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {used} kelas
                    </span>
                    <button
                      onClick={() => startEdit(cat)}
                      title="Ubah nama"
                      className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => handleDelete(cat)}
                      title={used > 0 ? 'Tidak bisa dihapus: masih dipakai kelas' : 'Hapus kategori'}
                      className={`p-2 rounded-xl transition-colors cursor-pointer ${
                        used > 0
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

