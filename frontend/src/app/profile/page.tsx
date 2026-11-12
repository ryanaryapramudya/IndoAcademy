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

const PROFILE_TABS = [
  { key: 'profil', label: 'Profil' },
  { key: 'keamanan', label: 'Keamanan' },
  { key: 'privasi', label: 'Privasi' },
  { key: 'sosial', label: 'Sosial' },
  { key: 'notifikasi', label: 'Notifikasi' },
];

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

  // Tab navigation: Profil | Keamanan | Privasi | Sosial | Notifikasi
  const [activeTab, setActiveTab] = useState<string>('profil');
  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [slider, setSlider] = React.useState({ left: 0, width: 0 });
  const moveSlider = React.useCallback(() => {
    const el = tabRefs.current[activeTab];
    if (el) setSlider({ left: el.offsetLeft, width: el.offsetWidth });
  }, [activeTab]);
  React.useEffect(() => {
    moveSlider();
    const raf = requestAnimationFrame(moveSlider);
    window.addEventListener('resize', moveSlider);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => moveSlider()).catch(() => {});
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', moveSlider);
    };
  }, [moveSlider]);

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
      <div className="space-y-6 pb-16">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Pengaturan Profil</h2>
            <p className="text-slate-600 text-sm sm:text-base font-semibold mt-1">
              Kelola data diri, keamanan, dan preferensi akun Anda
            </p>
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

        {/* 2-Column Layout: Profile Card (left) | Tabs + Content (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 items-start">
          {/* Profile Summary Card — left column */}
        <div className="bg-white rounded-3xl p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] space-y-6 overflow-hidden">
          <div className="h-[200px] -mx-7 -mt-7" style={{ background: 'linear-gradient(135deg, #2563eb, #60a5fa)' }} />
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
            <div className="relative inline-block group" style={{ marginTop: '-105px' }}>
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="w-48 h-48 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white font-black text-4xl sm:text-5xl flex items-center justify-center shadow-xl shadow-blue-500/25 ring-4 ring-white mx-auto overflow-hidden cursor-pointer relative group/avatar"
                
              >
                {user?.avatarPath ? (
                  <img
                    src={user.avatarPath.startsWith('http') ? user.avatarPath : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001'}${user.avatarPath}`}
                    alt={user?.name || 'User'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user?.name ? user.name.charAt(0).toUpperCase() : 'U'
                )}

                {/* Camera Overlay on Hover */}
                <div className="absolute inset-0 rounded-full bg-slate-950/45 opacity-0 group-hover/avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white backdrop-blur-[2px] overflow-hidden">
                  <Camera size={28} />
                  <span className="text-[13px] font-black mt-1.5">Ubah Foto</span>
                </div>

                {avatarUploading && (
                  <div className="absolute inset-0 bg-blue-600/80 flex items-center justify-center text-white">
                    <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                  </div>
                )}
              </div>

              <span className="w-[26px] h-[26px] rounded-full bg-emerald-500 text-white flex items-center justify-center absolute bottom-0 right-0 border-[3px] border-white shadow-sm pointer-events-none" title="Akun Terverifikasi">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </span>
            </div>

            <div>
              <h3 className="text-xl font-black text-slate-900 leading-snug">{name || user?.name}</h3>
              <p className="text-slate-600 text-xs sm:text-sm font-semibold mt-0.5">{user?.email}</p>
            </div>

          </div>

          {/* Live Bio Preview Card */}
          <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-100 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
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
                  <svg width="8" height="8" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="#16a34a"/></svg>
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
                className="w-full py-3.5 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_4px_14px_rgba(37,99,235,0.3)]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                <span>Buka Halaman Portofolio</span>
              </Link>
            </div>
          )}
        </div>

          {/* Right column: Tabs + Content */}
          <div className="min-w-0">
            {/* Tab Bar — sliding pill indicator */}
        <div className="relative inline-flex bg-[#eef1f6] border border-slate-200/70 rounded-full p-1.5 max-w-full overflow-x-auto shrink-0 mb-[20px]">
          <div
            className="absolute top-1.5 bottom-1.5 bg-[#0f172a] rounded-full shadow-[0_6px_16px_rgba(15,23,42,0.3)] transition-all duration-300 pointer-events-none"
            style={{
              left: slider.left,
              width: slider.width,
              transitionTimingFunction: 'cubic-bezier(.21,.9,.35,1)',
            }}
          />
          {PROFILE_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              ref={(el) => { tabRefs.current[t.key] = el; }}
              onClick={() => setActiveTab(t.key)}
              className={`relative z-10 whitespace-nowrap px-6 py-[11px] rounded-full text-[14.5px] font-extrabold transition-colors duration-300 cursor-pointer ${
                activeTab === t.key ? `text-white ${slider.width === 0 ? 'bg-[#0f172a] shadow-[0_6px_16px_rgba(15,23,42,0.3)]' : ''}` : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <form onSubmit={handleSubmit}>
          {activeTab === 'profil' && (
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
{/* Tab Profil: Identitas & Bio */}
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-5 mb-5 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(135deg,#eff6ff,#dbeafe)' }}>
                    <svg className="w-5 h-5" fill="none" stroke="#2563eb" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-[19px] font-black text-slate-900">Identitas & Bio</h4>
                    <p className="text-sm font-medium text-slate-500">
                      Lengkapi data diri dan ceritakan tentang Anda.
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
                      Peran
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
                      Tentang Saya
                    </label>
                    <span className="text-[11px] font-mono font-bold text-slate-500">
                      {bio.length}/300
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
<div className="pt-2 mt-4 flex items-center justify-end">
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
            </div>
          )}
          {activeTab === 'keamanan' && (
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
<div className="text-center py-14 px-5">
                <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-5" style={{ background: 'linear-gradient(135deg,#eff6ff,#dbeafe)' }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
                    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
                  </svg>
                </div>
                <div className="text-xl font-extrabold text-slate-900 mb-2">Segera Hadir</div>
                <p className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed">Fitur ini sedang dalam pengembangan dan akan segera tersedia.</p>
              </div>
            </div>
          )}
          {activeTab === 'privasi' && (
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
{/* Tab Privasi: Visibilitas */}
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-5 mb-5 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[linear-gradient(135deg,#eff6ff,#dbeafe)] text-blue-600 flex items-center justify-center font-bold shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-[19px] font-extrabold text-slate-900">Visibilitas Profil</h4>
                    <p className="text-sm text-[#64748b]">
                      Atur siapa yang bisa melihat profil dan pencapaian Anda.
                    </p>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Toggle 1: Profil Publik / Private — card terpisah */}
                  <div className={`rounded-[20px] p-6 flex items-center justify-between gap-4 transition-colors duration-300 ${isPublic ? "bg-gradient-to-br from-emerald-50 to-emerald-100" : "bg-slate-100"}`}>
                    <div className="space-y-1">
                      <div className="text-base font-extrabold text-slate-900">
                        {isPublic ? 'Profil Publik' : 'Profil Private'}
                      </div>
                      <p className="text-[13px] text-[#475569] font-medium leading-relaxed">
                        {isPublic
                          ? 'Siapa pun dengan tautan bisa melihat profil Anda.'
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

                  {/* Username URL & tautan profil — selalu tampil */}
                    <div className="space-y-5">
                      {/* SEO Username Slug Input */}
                      <div>
                        <label className="block text-[13px] font-bold text-slate-800 mb-2">
                          Nama Pengguna URL
                        </label>
                        <div className="flex items-center bg-white border border-blue-100 rounded-2xl overflow-hidden shadow-2xs focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                          <span className="pl-4 pr-1 text-slate-400 font-mono text-sm font-bold select-none">
                            {(appBaseUrl || '').replace(/^https?:\/\//, '')}/u/
                          </span>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="nama-pengguna"
                            className="w-full py-3 pr-4 text-[15px] font-mono font-bold text-blue-700 bg-transparent focus:outline-none placeholder:text-slate-400"
                          />
                        </div>
                        <p className="text-[13px] text-slate-500 font-medium mt-2.5 flex items-center gap-2">
                          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="#2563eb" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="17" x2="12" y2="10.5" />
                            <line x1="12" y1="7" x2="12.01" y2="7" />
                          </svg>
                          <span>Huruf kecil, angka, atau strip (-) saja</span>
                        </p>
                      </div>

                      {/* Live Public URL Preview & Copy */}
                      <div className="space-y-2">
                        <label className="block text-[13px] font-bold text-slate-700">
                          Tautan Profil Anda
                        </label>
                        <div className="flex flex-col sm:flex-row items-center gap-2">
                          <div className="w-full bg-white border border-blue-100 rounded-2xl px-4 py-2.5 text-sm font-mono font-bold text-slate-800 truncate select-all">
                            {publicUrl}
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyLink}
                            className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm whitespace-nowrap transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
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
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Sub-Toggle: Timeline Belajar */}
                      <div className={`flex items-center justify-between gap-4 p-6 rounded-[20px] transition-colors duration-300 ${showTimeline ? "bg-gradient-to-br from-emerald-50 to-emerald-100" : "bg-slate-100"}`}>
                        <div className="space-y-1">
                          <div className="text-base font-extrabold text-slate-900">
                            Timeline Belajar
                          </div>
                          <p className="text-[13px] text-[#64748b] leading-relaxed font-medium">
                            {showTimeline
                              ? 'Tampilkan kelas, progres, dan sertifikat ke publik.'
                              : 'Riwayat dan sertifikat disembunyikan dari publik.'}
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
                </div>
              </div>
<div className="pt-2 mt-4 flex items-center justify-end">
<button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-[15px] shadow-md shadow-blue-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 transform hover:scale-[1.02]"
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
            </div>
          )}
          {activeTab === 'sosial' && (
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
{/* Tab Sosial: Media Sosial */}
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-5 mb-5 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-[linear-gradient(135deg,#eff6ff,#dbeafe)] flex items-center justify-center">
                    <svg className="w-5 h-5" fill="none" stroke="#2563eb" viewBox="0 0 24 24" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-[19px] font-extrabold text-slate-900">Media Sosial & Portofolio</h4>
                    <p className="text-sm text-[#64748b]">Hubungkan akun untuk tampil di profil publik Anda.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-2">
                      GitHub
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={github}
                        onChange={(e) => setGithub(e.target.value)}
                        placeholder="username GitHub Anda"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 24 24">
                        <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-2">
                      LinkedIn
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={linkedin}
                        onChange={(e) => setLinkedin(e.target.value)}
                        placeholder="linkedin.com/in/username-anda"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-2">
                      Twitter / X
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={twitter}
                        onChange={(e) => setTwitter(e.target.value)}
                        placeholder="username X Anda"
                        className="w-full bg-slate-50/80 border border-blue-100 rounded-2xl pl-11 pr-4 py-3 text-slate-900 font-semibold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                      />
                      <svg className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-2">
                      Website
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="website-portofolio.com"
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
<div className="pt-2 mt-4 flex items-center justify-end">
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
            </div>
          )}
          {activeTab === 'notifikasi' && (
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
<div className="text-center py-14 px-5">
                <div className="w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-5" style={{ background: 'linear-gradient(135deg,#eff6ff,#dbeafe)' }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
                    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
                  </svg>
                </div>
                <div className="text-xl font-extrabold text-slate-900 mb-2">Segera Hadir</div>
                <p className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed">Fitur ini sedang dalam pengembangan dan akan segera tersedia.</p>
              </div>
            </div>
          )}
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
