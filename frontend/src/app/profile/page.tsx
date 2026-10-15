'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import Link from 'next/link';
import AvatarCropModal from '@/components/AvatarCropModal';
import { 
  CheckCircle2, 
  Lock, 
  Globe, 
  ExternalLink, 
  MessageSquare, 
  Copy, 
  Save, 
  User, 
  Check, 
  AlertCircle, 
  X, 
  Sparkles, 
  ShieldCheck,
  Camera,
  Trash2,
  Upload
} from 'lucide-react';

export default function Profile() {
  const { user, loading: authLoading, logout, updateUser } = useAuth();
  const router = useRouter();

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [expertise, setExpertise] = useState('');
  const [github, setGithub] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [twitter, setTwitter] = useState('');
  const [website, setWebsite] = useState('');

  // Visibility, Custom SEO Username & Privacy state
  const [username, setUsername] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [showTimeline, setShowTimeline] = useState(true);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isClosingModal, setIsClosingModal] = useState(false);
  const [modalText, setModalText] = useState({
    title: 'Berhasil Disimpan!',
    subtitle: 'Perubahan profil Anda telah berhasil diperbarui.',
  });

  // Avatar Upload & Interactive Crop State
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  // Load profile from API
  useEffect(() => {
    if (user) {
      const loadProfile = async () => {
        try {
          const response = await api.get('/auth/profile');
          const data = response.data;

          setName(data.name || '');
          setBio(data.bio || '');
          setExpertise(data.expertise || '');

          const social = data.socialLinks || {};
          const fallbackSlug = (data.name || user.name || '')
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9_-]/g, '');

          setUsername(social.username || fallbackSlug);
          setGithub(social.github || '');
          setLinkedin(social.linkedin || '');
          setTwitter(social.twitter || '');
          setWebsite(social.website || '');
          setIsPublic(social.isPublic !== false);
          setShowTimeline(social.showTimeline !== false);
        } catch (err) {
          console.error('Gagal mengambil data profil:', err);
        }
      };
      loadProfile();
    }
  }, [user]);

  const cleanSlug = username.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-');

  // Trigger modal helper
  const triggerSuccessModal = (title = 'Berhasil Disimpan!', subtitle = 'Perubahan profil Anda telah berhasil diperbarui.') => {
    setModalText({ title, subtitle });
    setShowSuccessModal(true);
    setIsClosingModal(false);

    setTimeout(() => {
      setIsClosingModal(true);
    }, 1400);

    setTimeout(() => {
      setShowSuccessModal(false);
      setIsClosingModal(false);
    }, 1850);
  };

  // Instant Auto-Save saat toggle Publik/Private diklik
  const handleTogglePublic = async () => {
    const nextVal = !isPublic;
    setIsPublic(nextVal);

    try {
      await api.put('/auth/profile', {
        name: name || user?.name,
        bio,
        expertise: user?.role === 'instructor' ? expertise : undefined,
        socialLinks: {
          github,
          linkedin,
          twitter,
          website,
          username: cleanSlug,
          isPublic: nextVal,
          showTimeline,
        },
      });

      triggerSuccessModal(
        nextVal ? 'Status Publik Aktif!' : 'Status Private Aktif!',
        nextVal
          ? 'Profil Anda sekarang dapat diakses secara publik.'
          : 'Profil Anda telah disembunyikan dari publik.'
      );
    } catch (err) {
      console.error('Gagal memperbarui status privasi:', err);
      setIsPublic(!nextVal); // Revert on failure
    }
  };

  // Instant Auto-Save saat toggle Timeline Belajar diklik
  const handleToggleTimeline = async () => {
    const nextVal = !showTimeline;
    setShowTimeline(nextVal);

    try {
      await api.put('/auth/profile', {
        name: name || user?.name,
        bio,
        expertise: user?.role === 'instructor' ? expertise : undefined,
        socialLinks: {
          github,
          linkedin,
          twitter,
          website,
          username: cleanSlug,
          isPublic,
          showTimeline: nextVal,
        },
      });

      triggerSuccessModal(
        nextVal ? 'Timeline Belajar Aktif!' : 'Timeline Belajar Disembunyikan!',
        nextVal
          ? 'Riwayat dan progres belajar Anda kini tampil di portofolio.'
          : 'Riwayat belajar Anda kini disembunyikan dari portofolio.'
      );
    } catch (err) {
      console.error('Gagal memperbarui preferensi timeline:', err);
      setShowTimeline(!nextVal); // Revert on failure
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      await api.put('/auth/profile', {
        name,
        bio,
        expertise: user?.role === 'instructor' ? expertise : undefined,
        socialLinks: {
          github,
          linkedin,
          twitter,
          website,
          username: cleanSlug,
          isPublic,
          showTimeline,
        },
      });

      triggerSuccessModal('Profil Berhasil Disimpan!', 'Informasi dan pengaturan profil Anda telah tersimpan.');
    } catch (err: any) {
      const errorText = err.response?.data?.message || 'Gagal memperbarui profil.';
      setMessage({
        type: 'error',
        text: Array.isArray(errorText) ? errorText.join(', ') : errorText,
      });
    } finally {
      setLoading(false);
    }
  };

  // Handle File Pick -> Open Crop Modal
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Format file harus berupa gambar (JPG, PNG, atau WEBP)!' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result as string);
      setIsCropModalOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Handle Crop Complete -> Upload WebP Blob to Backend
  const handleCropComplete = async (croppedBlob: Blob) => {
    setAvatarUploading(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append('file', croppedBlob, 'avatar.webp');

      const response = await api.post('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data?.avatarPath) {
        updateUser({ avatarPath: response.data.avatarPath });
        triggerSuccessModal('Foto Profil Diperbarui!', 'Foto profil baru Anda telah berhasil disimpan dan disinkronkan.');
      }
    } catch (err: any) {
      console.error('Gagal mengupload avatar:', err);
      const errorMsg = err.response?.data?.message || 'Gagal mengunggah foto profil.';
      setMessage({ type: 'error', text: errorMsg });
    } finally {
      setAvatarUploading(false);
    }
  };

  // Handle Delete Avatar -> Reset to Initial
  const handleDeleteAvatar = async () => {
    if (!confirm('Apakah Anda yakin ingin menghapus foto profil dan kembali menggunakan avatar inisial?')) return;
    setAvatarUploading(true);
    setMessage(null);

    try {
      await api.delete('/auth/avatar');
      updateUser({ avatarPath: null });
      triggerSuccessModal('Foto Profil Dihapus', 'Foto profil Anda telah dihapus dan diganti dengan inisial.');
    } catch (err: any) {
      console.error('Gagal menghapus avatar:', err);
      setMessage({ type: 'error', text: 'Gagal menghapus foto profil.' });
    } finally {
      setAvatarUploading(false);
    }
  };

  const appBaseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const publicUrl = appBaseUrl ? `${appBaseUrl}/u/${cleanSlug || user?.id}` : '';

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const roleLabel =
    user?.role === 'learner'
      ? 'Siswa'
      : user?.role === 'instructor'
      ? 'Mentor'
      : user?.role === 'tenant_admin'
      ? 'Admin'
      : 'Super Admin';

  if (authLoading || !user) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-blue-600/20 border-t-blue-600 animate-spin" />
          <span className="text-slate-700 text-sm font-bold">Memuat Pengaturan Profil...</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-8 pb-16">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-blue-100/80 pb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Pengaturan Profil</h2>
            <p className="text-slate-600 text-sm sm:text-base font-semibold mt-1">
              Kelola data diri, foto avatar, akun portofolio, dan preferensi privasi Anda
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleCopyLink}
              className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition-all flex items-center gap-2 cursor-pointer shadow-2xs ${
                copied
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {copied ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Copy size={16} />}
              <span>{copied ? 'Tautan Disalin!' : 'Salin URL Publik'}</span>
            </button>
          </div>
        </div>

        {/* Global Feedback Banner */}
        {message && (
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between text-sm font-bold animate-in fade-in duration-200 ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {message.type === 'success' ? (
                <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle size={18} className="text-rose-600 flex-shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
            <button
              onClick={() => setMessage(null)}
              className="p-1 rounded-lg hover:bg-black/5 text-slate-500 hover:text-slate-800 cursor-pointer transition-colors"
              aria-label="Tutup"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 items-start">
          {/* LEFT COLUMN: User Summary Card (Sticky Aligned with Sidebar) */}
          <div className="lg:col-span-1 bg-white rounded-3xl p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] space-y-6 lg:sticky lg:top-28">
            <div className="text-center space-y-3">
              {/* Hidden File Input for Avatar */}
              <input
                type="file"
                ref={fileInputRef}
                accept="image/png, image/jpeg, image/webp"
                onChange={handleFileSelect}
                className="hidden"
              />

              {/* Avatar Circle with Hover Camera Overlay */}
              <div className="relative inline-block group">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white font-black text-4xl sm:text-5xl flex items-center justify-center shadow-xl shadow-blue-500/25 ring-4 ring-blue-50 mx-auto overflow-hidden cursor-pointer relative group/avatar"
                  title="Klik untuk mengganti foto profil"
                >
                  {user?.avatarPath ? (
                    <img
                      src={user.avatarPath.startsWith('http') ? user.avatarPath : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${user.avatarPath}`}
                      alt={user?.name || 'User'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    user?.name ? user.name.charAt(0).toUpperCase() : 'U'
                  )}

                  {/* Camera Overlay on Hover */}
                  <div className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white backdrop-blur-[2px]">
                    <Camera size={22} />
                    <span className="text-[10px] font-black mt-1">Ubah Foto</span>
                  </div>

                  {avatarUploading && (
                    <div className="absolute inset-0 bg-blue-600/80 flex items-center justify-center text-white">
                      <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                    </div>
                  )}
                </div>

                <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute bottom-0 right-0 border-2 border-white shadow-sm pointer-events-none" title="Akun Terverifikasi">
                  <Check size={14} strokeWidth={3} />
                </span>
              </div>

              <div>
                <h3 className="text-xl font-black text-slate-900 leading-snug">{name || user?.name}</h3>
                <p className="text-slate-600 text-xs sm:text-sm font-semibold mt-0.5">{user?.email}</p>
              </div>

              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs sm:text-sm font-extrabold border border-blue-100">
                  <Check size={14} className="text-blue-600" strokeWidth={2.5} />
                  <span>{roleLabel}</span>
                </span>
              </div>
            </div>

            {/* Live Bio Preview Card */}
            <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-100 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <MessageSquare size={14} className="text-blue-600" />
                <span>Bio Profil:</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 font-medium italic leading-relaxed">
                {bio ? `“${bio}”` : '“Belum ada bio singkat. Tuliskan deskripsi diri Anda pada form di samping.”'}
              </p>
            </div>

            {/* Account Details Box */}
            <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-100 space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between items-center text-slate-600">
                <span className="font-semibold">Visibilitas:</span>
                {isPublic ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Publik</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 bg-slate-200/70 px-2.5 py-0.5 rounded-full">
                    <Lock size={12} className="text-slate-600" />
                    <span>Private</span>
                  </span>
                )}
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span className="font-semibold">URL Publik:</span>
                <strong className="text-blue-700 font-mono font-bold truncate max-w-[150px]">
                  /u/{cleanSlug || 'username'}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span className="font-semibold">Timeline Belajar:</span>
                <strong className={showTimeline ? 'text-blue-600 font-bold' : 'text-slate-600 font-semibold'}>
                  {showTimeline ? 'Ditampilkan' : 'Disembunyikan'}
                </strong>
              </div>
            </div>

            {/* Public Profile Direct Link */}
            {isPublic && (
              <div className="pt-2">
                <Link
                  href={`/u/${cleanSlug || user?.id}`}
                  target="_blank"
                  className="w-full py-3 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs sm:text-sm font-bold border border-blue-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <ExternalLink size={16} />
                  <span>Buka Halaman Portofolio</span>
                </Link>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Form Card */}
          <div className="lg:col-span-2 bg-white rounded-3xl p-7 sm:p-9 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Section 1: Informasi Utama & Bio Lengkap */}
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-base font-black text-slate-900">Informasi Identitas & Bio</h4>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600">
                      Kelola nama lengkap, perkenalan diri (bio), dan spesialisasi keahlian Anda.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Nama Lengkap
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Masukkan nama lengkap Anda"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Role / Peran Akses
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        disabled
                        value={roleLabel}
                        className="w-full bg-slate-100 border border-slate-200 rounded-2xl pl-11 pr-9 py-3 text-slate-600 font-bold text-sm cursor-not-allowed select-none"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <svg className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0110 0v4" />
                      </svg>
                    </div>
                  </div>
                </div>

                {user?.role === 'instructor' && (
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Keahlian / Spesialisasi Mentor
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={expertise}
                        onChange={(e) => setExpertise(e.target.value)}
                        placeholder="Misal: React, NestJS, Cloud Architecture, DevOps"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                  </div>
                )}

                {/* Enhanced Bio Field */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider">
                      Bio Singkat / Tentang Saya
                    </label>
                    <span className="text-[11px] font-mono font-bold text-slate-500">
                      {bio.length}/300 Karakter
                    </span>
                  </div>

                  <div className="relative">
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tuliskan perkenalan singkat tentang minat belajar, latar belakang, atau tujuan karir Anda..."
                      className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl p-4 text-slate-900 font-semibold placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm resize-none transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Pengaturan Visibilitas & URL SEO Publik */}
              <div className="space-y-5 border-t border-slate-100 pt-6">
                <div className="border-b border-slate-100 pb-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-base font-black text-slate-900">Visibilitas Profil (Publik / Private)</h4>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600">
                      Kelola tautan profil dan visibilitas pencapaian belajar Anda.
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50/90 rounded-3xl p-5 sm:p-6 border border-slate-200/80 space-y-6">
                  {/* Toggle 1: Profil Publik / Private */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900">Status Profil:</span>
                        <span
                          className={`text-xs font-black px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
                            isPublic
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isPublic ? (
                            <>
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              <span>Publik</span>
                            </>
                          ) : (
                            <>
                              <svg className="w-3 h-3 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                <path d="M7 11V7a5 5 0 0110 0v4" />
                              </svg>
                              <span>Private</span>
                            </>
                          )}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                        {isPublic
                          ? 'Profil Anda dapat diakses secara terbuka melalui tautan URL khusus.'
                          : 'Profil Anda disembunyikan. Pengunjung eksternal akan dialihkan langsung ke beranda.'}
                      </p>
                    </div>

                    {/* Ultra-Smooth Tactile Toggle Switch (Instant Auto-Save) */}
                    <button
                      type="button"
                      onClick={handleTogglePublic}
                      className={`w-14 h-8 rounded-full p-1 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${
                        isPublic
                          ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                          : 'bg-slate-300/90 ring-1 ring-slate-300'
                      }`}
                      aria-label="Toggle Public / Private"
                    >
                      <div
                        className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) active:scale-x-125 ${
                          isPublic ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* If Public: Custom SEO Username & Public URL */}
                  {isPublic && (
                    <div className="pt-4 border-t border-slate-200 space-y-5 animate-in fade-in duration-200">
                      {/* SEO Username Slug Input */}
                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                          Username URL Publik:
                        </label>
                        <div className="flex items-center bg-white border border-blue-100 rounded-2xl overflow-hidden shadow-2xs focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                          <span className="pl-4 pr-1 text-slate-400 font-mono text-xs sm:text-sm font-bold select-none">
                            {(appBaseUrl || '').replace(/^https?:\/\//, '')}/u/
                          </span>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="nama-pengguna"
                            className="w-full py-3 pr-4 text-xs sm:text-sm font-mono font-bold text-blue-700 bg-transparent focus:outline-none placeholder:text-slate-400"
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium mt-1.5 flex items-center gap-1.5">
                          <svg className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="16" x2="12" y2="12" />
                            <line x1="12" y1="8" x2="12.01" y2="8" />
                          </svg>
                          <span>Gunakan huruf kecil, angka, atau tanda hubung (-). Contoh: <strong className="font-mono text-blue-600">andi-developer</strong></span>
                        </p>
                      </div>

                      {/* Live Public URL Preview & Copy */}
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Tautan Lengkap Profil Anda:
                        </label>
                        <div className="flex flex-col sm:flex-row items-center gap-2">
                          <div className="w-full bg-white border border-blue-100 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-mono font-bold text-slate-800 truncate select-all">
                            {publicUrl}
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyLink}
                            className="w-full sm:w-auto px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm whitespace-nowrap transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            {copied ? (
                              <>
                                <svg className="w-4 h-4 text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                                <span>Tersalin!</span>
                              </>
                            ) : (
                              <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                  <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                                </svg>
                                <span>Salin Link</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Sub-Toggle: Timeline Belajar */}
                      <div className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-white border border-blue-100">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs sm:text-sm font-black text-slate-900">
                              Tampilkan Riwayat & Timeline Belajar
                            </span>
                            <span
                              className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                                showTimeline ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {showTimeline ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed font-medium">
                            {showTimeline
                              ? 'Pengunjung publik dapat melihat kelas yang sedang Anda pelajari, progres kurikulum, dan sertifikat yang Anda raih.'
                              : 'Riwayat dan sertifikat disembunyikan. Pengunjung publik hanya melihat bio dan media sosial Anda.'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleToggleTimeline}
                          className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${
                            showTimeline
                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                              : 'bg-slate-300/90 ring-1 ring-slate-300'
                          }`}
                          aria-label="Toggle Timeline Belajar"
                        >
                          <div
                            className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) active:scale-x-125 ${
                              showTimeline ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 3: Tautan Media Sosial */}
              <div className="space-y-5 border-t border-slate-100 pt-6">
                <div className="border-b border-slate-100 pb-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
                    </svg>
                  </div>
                  <h4 className="text-base font-black text-slate-900">Tautan Media Sosial & Portofolio</h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      GitHub Username
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={github}
                        onChange={(e) => setGithub(e.target.value)}
                        placeholder="username_github"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 24 24">
                        <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      LinkedIn Profile URL
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={linkedin}
                        onChange={(e) => setLinkedin(e.target.value)}
                        placeholder="https://linkedin.com/in/username"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Twitter/X Username
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={twitter}
                        onChange={(e) => setTwitter(e.target.value)}
                        placeholder="username_twitter"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Personal Website / Portofolio URL
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://myportfolio.dev"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                        <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-4 flex items-center justify-end border-t border-slate-100">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 transform hover:scale-[1.02]"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                      </svg>
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* AUTO-DISMISSING ANIMATED SUCCESS MODAL WITH SMOOTH FADE OUT */}
      {showSuccessModal && (
        <div
          className={`fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-none transition-opacity duration-500 ease-out ${
            isClosingModal ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div
            className={`bg-white rounded-3xl p-8 sm:p-10 max-w-xs w-full border border-blue-100/90 shadow-[0_25px_70px_rgba(0,0,0,0.14)] space-y-5 text-center pointer-events-auto transition-all duration-500 ease-out ${
              isClosingModal
                ? 'opacity-0 scale-90 translate-y-3'
                : 'opacity-100 scale-100 translate-y-0 animate-scale-spring'
            }`}
          >
            {/* Ultra-Smooth Animated Drawing Checkmark SVG */}
            <div className="w-20 h-20 mx-auto relative flex items-center justify-center">
              <svg className="w-20 h-20" viewBox="0 0 52 52">
                {/* Outer Smooth Circular Stroke */}
                <circle
                  className="animate-circle-draw text-emerald-500"
                  cx="26"
                  cy="26"
                  r="23"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Inner Animated Checkmark */}
                <path
                  className="animate-check-draw text-emerald-500"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.5 26.5l8 8 15-15"
                />
              </svg>
            </div>

            {/* Modal Title & Text */}
            <div className="space-y-1.5">
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {modalText.title}
              </h3>
              <p className="text-slate-600 text-xs sm:text-sm font-semibold leading-relaxed">
                {modalText.subtitle}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Avatar Crop & Zoom Modal */}
      <AvatarCropModal
        isOpen={isCropModalOpen}
        imageSrc={cropImageSrc || ''}
        onClose={() => setIsCropModalOpen(false)}
        onCropComplete={handleCropComplete}
      />
    </DashboardLayout>
  );
}
