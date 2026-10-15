'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import { 
  Palette, 
  Building, 
  Mail, 
  Phone, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  ExternalLink,
  Sparkles,
  Globe
} from 'lucide-react';

interface TenantData {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  logoLightPath?: string | null;
  logoDarkPath?: string | null;
  bannerPath?: string | null;
  customColors?: {
    primary?: string;
    secondary?: string;
  } | null;
}

export default function AdminTenantSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [logoLightPath, setLogoLightPath] = useState('');
  const [bannerPath, setBannerPath] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#4f46e5');
  const [secondaryColor, setSecondaryColor] = useState('#7c3aed');

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        setLoading(true);
        const res = await api.get('/auth/admin/tenant');
        const t: TenantData = res.data;
        setName(t.name || '');
        setSlug(t.slug || '');
        setDescription(t.description || '');
        setContactEmail(t.contactEmail || '');
        setContactPhone(t.contactPhone || '');
        setLogoLightPath(t.logoLightPath || '');
        setBannerPath(t.bannerPath || '');
        if (t.customColors?.primary) setPrimaryColor(t.customColors.primary);
        if (t.customColors?.secondary) setSecondaryColor(t.customColors.secondary);
      } catch (err: any) {
        console.error('Gagal mengambil profil mitra:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTenant();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.put('/auth/admin/tenant', {
        name,
        description,
        contactEmail,
        contactPhone,
        logoLightPath,
        bannerPath,
        customColors: {
          primary: primaryColor,
          secondary: secondaryColor,
        },
      });

      setMessage({ type: 'success', text: 'Pengaturan identitas dan branding mitra berhasil disimpan!' });
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal menyimpan pengaturan mitra',
      });
    } finally {
      setSubmitting(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-5xl mx-auto pb-10">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-purple-50 text-purple-600 rounded-2xl">
                <Palette size={24} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Pengaturan Identitas & Branding Mitra
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">
                  Sesuaikan nama brand, logo, warna tema, dan kontak institusi yang tampil pada landing page publik bootcamp.
                </p>
              </div>
            </div>
          </div>

          {slug && (
            <a
              href={`/b/${slug}`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border border-slate-200"
            >
              <Globe size={15} />
              <span>Lihat Halaman Publik (/b/{slug})</span>
              <ExternalLink size={12} />
            </a>
          )}
        </div>

        {message && (
          <div
            className={`p-4 rounded-2xl text-sm font-bold border flex items-center justify-between shadow-sm animate-in fade-in duration-200 ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>{message.text}</span>
            </div>
            <button onClick={() => setMessage(null)} className="font-bold text-slate-400 hover:text-slate-600">✕</button>
          </div>
        )}

        {loading ? (
          <div className="py-20 text-center text-slate-400 font-medium bg-white rounded-3xl border border-slate-200 p-8">
            Memuat pengaturan mitra...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Profil Umum */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Building size={18} className="text-indigo-600" />
                <span>Informasi Umum Bootcamp</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Bootcamp / Institusi *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Slug URL Publik (Read-only)</label>
                  <input
                    type="text"
                    disabled
                    value={slug}
                    className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-2xl text-xs font-bold text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Deskripsi Institusi</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan tentang institusi atau bootcamp Anda..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Mail size={13} className="text-slate-400" />
                    <span>Email Resmi / Bantuan</span>
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="kontak@bootcamp.com"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Phone size={13} className="text-slate-400" />
                    <span>Nomor WhatsApp CS / Admin</span>
                  </label>
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+62 812-3456-7890"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Warna Tema & Branding */}
            <div className="bg-white border border-slate-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Palette size={18} className="text-purple-600" />
                <span>Warna Tema & Visual Brand</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700">Warna Utama (Primary Color)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-12 h-12 rounded-2xl border border-slate-200 cursor-pointer p-1 bg-white"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono font-bold w-32 focus:outline-purple-500"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">Digunakan untuk tombol utama, aksen navbar, dan stempel sertifikat.</span>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700">Warna Pendukung (Secondary Color)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-12 h-12 rounded-2xl border border-slate-200 cursor-pointer p-1 bg-white"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono font-bold w-32 focus:outline-purple-500"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">Digunakan untuk gradient banner dan badge kategori.</span>
                </div>
              </div>

              {/* Live Preview Card */}
              <div className="mt-4 p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
                  Pratinjau Tombol & Gradient Tema
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    style={{ backgroundColor: primaryColor }}
                    className="px-4 py-2 text-white rounded-xl text-xs font-bold shadow-md cursor-default"
                  >
                    Tombol Utama
                  </button>
                  <div
                    style={{ background: `linear-gradient(to right, ${primaryColor}, ${secondaryColor})` }}
                    className="px-4 py-2 text-white rounded-xl text-xs font-bold shadow-md cursor-default"
                  >
                    Gradient Banner
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">URL Logo Institusi</label>
                  <input
                    type="text"
                    placeholder="https://... atau /uploads/..."
                    value={logoLightPath}
                    onChange={(e) => setLogoLightPath(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">URL Banner Sampul</label>
                  <input
                    type="text"
                    placeholder="https://... atau /uploads/..."
                    value={bannerPath}
                    onChange={(e) => setBannerPath(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-purple-500"
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save size={16} />
                <span>{submitting ? 'Menyimpan...' : 'Simpan Semua Perubahan'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
