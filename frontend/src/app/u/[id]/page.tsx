'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import Link from 'next/link';
import { formatCourseLevel } from '@/lib/formatLevel';

interface PublicProfileData {
  id: string;
  name: string;
  bio?: string;
  role: string;
  tenant?: { name: string; slug: string } | null;
  avatarPath?: string;
  expertise?: string;
  createdAt: string;
  isPublic: boolean;
  showTimeline: boolean;
  socialLinks?: {
    github?: string;
    linkedin?: string;
    twitter?: string;
    website?: string;
  };
  timeline?: {
    enrollments: Array<{
      progressPercent: number;
      enrolledAt: string;
      course: {
        id: string;
        title: string;
        slug: string;
        category?: { name: string };
        level: string;
      };
    }>;
    certificates: Array<{
      id: string;
      certificateNumber: string;
      verificationToken?: string;
      issuedAt: string;
      course: {
        id: string;
        title: string;
        category?: { name: string };
      };
    }>;
  } | null;
}

export default function PublicProfilePage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.id as string;

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;

    const fetchPublicProfile = async () => {
      try {
        const res = await api.get(`/auth/public-profile/${userId}`);
        setProfile(res.data);
        if (res.data?.name) {
          document.title = `${res.data.name} - Portofolio | IndoAcademy`;
        }
      } catch (err: any) {
        const status = err.response?.status;
        if (status === 404) {
          setError('not_found');
        } else if (status === 403) {
          setError('private');
        } else {
          setError('error');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchPublicProfile();
  }, [userId, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-[#f8fafc] to-[#eff6ff] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-400 flex items-center justify-center font-black text-white text-2xl shadow-lg shadow-blue-500/30 animate-pulse">
            E
          </div>
          <span className="text-slate-700 text-sm font-bold">Memuat Halaman...</span>
        </div>
      </div>
    );
  }
  // ERROR STATES
  if (error === 'not_found') {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[24px] p-10 text-center shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-[#eef2f7]">
          <div className="w-20 h-20 rounded-full bg-[#f1f5f9] flex items-center justify-center mx-auto mb-6">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
          </div>
          <h1 className="text-[22px] font-extrabold text-[#1e293b] mb-3">Profil Tidak Ditemukan</h1>
          <p className="text-[15px] text-slate-500 font-medium leading-relaxed mb-8">Pengguna dengan nama ini tidak ditemukan atau sudah dihapus.</p>
          <Link href="/" className="inline-block bg-[#0f172a] text-white font-extrabold text-[15px] px-8 py-3.5 rounded-full no-underline hover:bg-[#1e293b] transition-colors">Kembali ke Beranda</Link>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[24px] p-10 text-center shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-[#eef2f7]">
          <h1 className="text-[22px] font-extrabold text-[#1e293b] mb-3">Gagal Memuat Profil</h1>
          <p className="text-[15px] text-slate-500 font-medium leading-relaxed mb-8">Terjadi kesalahan saat memuat profil. Silakan coba lagi.</p>
          <Link href="/" className="inline-block bg-[#0f172a] text-white font-extrabold text-[15px] px-8 py-3.5 rounded-full no-underline hover:bg-[#1e293b] transition-colors">Kembali ke Beranda</Link>
        </div>
      </div>
    );
  }
  // PRIVATE PROFILE VIEW
  if (profile.isPublic === false) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[24px] p-10 text-center shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-[#eef2f7]">
          <div className="w-20 h-20 rounded-full bg-[#f1f5f9] flex items-center justify-center mx-auto mb-6">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
          </div>
          <h1 className="text-[22px] font-extrabold text-[#1e293b] mb-3">Profil Private</h1>
          <p className="text-[15px] text-slate-500 font-medium leading-relaxed mb-8">
            {profile.name} mengatur profilnya sebagai private. Hanya informasi terbatas yang bisa dilihat.
          </p>
          <Link
            href="/"
            className="inline-block bg-[#0f172a] text-white font-extrabold text-[15px] px-8 py-3.5 rounded-full no-underline hover:bg-[#1e293b] transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  // PUBLIC PROFILE VIEW
  // Universal: institusi hanya ditampilkan bila user punya tenant
  const tenantName = profile.tenant?.name;
  const roleTitle =
    profile.role === 'instructor'
      ? (tenantName ? `Mentor • ${tenantName}` : 'Mentor')
      : (tenantName ? `Siswa • ${tenantName}` : 'Pelajar');
  const memberSince = new Date(profile.createdAt).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
  });

  const enrollments = profile.timeline?.enrollments || [];
  const certificates = profile.timeline?.certificates || [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-[#f8fafc] to-[#eff6ff] text-slate-900 flex flex-col">
      {/* 1. TOP NAVBAR */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-blue-100/80 sticky top-0 z-40 shadow-[0_4px_25px_rgba(37,99,235,0.03)]">
        <div className="max-w-5xl mx-auto px-6 sm:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 text-white font-black text-xl flex items-center justify-center shadow-lg shadow-blue-500/30 group-hover:scale-105 transition-transform">
              E
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">EduFlow</h1>
              <p className="text-[11px] font-bold text-blue-700">Upgrade Your Tech Skills</p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all cursor-pointer"
            >
              Masuk Platform
            </Link>
          </div>
        </div>
      </header>

      {/* 2. MAIN CONTAINER */}
      <main className="max-w-5xl mx-auto px-6 sm:px-8 py-10 w-full flex-1 space-y-8">
        {/* Profile Identity Hero Card */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-blue-100/80 shadow-[0_10px_35px_rgba(37,99,235,0.04)] space-y-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-blue-100/40 via-sky-50/20 to-transparent rounded-full blur-2xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-7 text-center sm:text-left relative z-10">
            {/* Big Avatar */}
            <div className="relative flex-shrink-0">
              <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 text-white font-black text-4xl flex items-center justify-center shadow-xl shadow-blue-500/25 ring-4 ring-blue-50 overflow-hidden">
                {profile.avatarPath ? (
                  <img
                    src={profile.avatarPath.startsWith('http') ? profile.avatarPath : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${profile.avatarPath}`}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.name ? profile.name.charAt(0).toUpperCase() : 'U'
                )}
              </div>
              <span className="w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-black flex items-center justify-center absolute bottom-1 right-1 border-2 border-white shadow-sm" title="Akun Terverifikasi">
                ✓
              </span>
            </div>

            {/* Main Info */}
            <div className="space-y-3 flex-1 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {profile.name}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-extrabold border border-blue-100 self-center sm:self-auto">
                  <svg className="w-3.5 h-3.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{roleTitle}</span>
                </span>
              </div>

              {profile.expertise && (
                <p className="text-sm font-bold text-blue-700">
                  ✨ Spesialisasi: {profile.expertise}
                </p>
              )}

              <p className="text-slate-700 text-sm sm:text-base font-medium leading-relaxed max-w-2xl">
                {profile.bio || 'Pembelajar aktif di EduFlow yang berfokus meningkatkan kompetensi teknologi dan keahlian digital masa depan.'}
              </p>

              <div className="flex items-center justify-center sm:justify-start gap-4 text-xs sm:text-sm text-slate-600 font-semibold pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>Bergabung sejak {memberSince}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Social Links Pill Bar */}
          {profile.socialLinks && Object.values(profile.socialLinks).some(Boolean) && (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-5 border-t border-slate-100 relative z-10">
              {profile.socialLinks.github && (
                <a
                  href={`https://github.com/${profile.socialLinks.github}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold border border-slate-200 transition-colors"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                  </svg>
                  <span>github.com/{profile.socialLinks.github}</span>
                </a>
              )}

              {profile.socialLinks.linkedin && (
                <a
                  href={profile.socialLinks.linkedin.startsWith('http') ? profile.socialLinks.linkedin : `https://${profile.socialLinks.linkedin}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 hover:bg-blue-50 text-slate-800 hover:text-blue-700 text-xs sm:text-sm font-bold border border-slate-200 hover:border-blue-200 transition-colors"
                >
                  <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
                  </svg>
                  <span>LinkedIn Profil</span>
                </a>
              )}

              {profile.socialLinks.twitter && (
                <a
                  href={`https://twitter.com/${profile.socialLinks.twitter}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold border border-slate-200 transition-colors"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                  <span>@{profile.socialLinks.twitter}</span>
                </a>
              )}

              {profile.socialLinks.website && (
                <a
                  href={profile.socialLinks.website.startsWith('http') ? profile.socialLinks.website : `https://${profile.socialLinks.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-50 hover:bg-blue-50 text-slate-800 hover:text-blue-700 text-xs sm:text-sm font-bold border border-slate-200 hover:border-blue-200 transition-colors"
                >
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
                  </svg>
                  <span>Website Portofolio</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* 3. TIMELINE & LEARNING HISTORY SECTION */}
        {profile.showTimeline ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Riwayat & Timeline Belajar
                </h3>
                <p className="text-slate-700 text-sm font-semibold mt-0.5">
                  Pencapaian kurikulum, sertifikat resmi, dan progres materi yang telah ditempuh
                </p>
              </div>

              {/* Quick Stat Pill */}
              <div className="hidden sm:flex items-center gap-3">
                <span className="px-3.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
                  {enrollments.length} Kelas Diambil
                </span>
                <span className="px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                  {certificates.length} Sertifikat Resmi
                </span>
              </div>
            </div>

            {/* Timeline Milestones */}
            <div className="space-y-5">
              {/* Certificates Showcase */}
              {certificates.length > 0 && (
                <div className="space-y-4">
                  <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Sertifikat Kelulusan Resmi ({certificates.length})</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="bg-white rounded-3xl p-6 border border-blue-100 shadow-[0_4px_20px_rgba(37,99,235,0.03)] space-y-4 flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-50 text-amber-800 font-extrabold text-xs border border-amber-200">
                              <span className="w-2 h-2 rounded-full bg-amber-500" />
                              <span>Kelulusan Resmi</span>
                            </span>
                            <span className="text-xs font-bold text-slate-600">
                              {new Date(cert.issuedAt).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                          <h5 className="text-lg font-black text-slate-900 pt-1">{cert.course.title}</h5>
                        </div>

                        <div className="space-y-3">
                          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs flex justify-between items-center text-slate-700 font-medium">
                            <span>No. Seri Sertifikat:</span>
                            <strong className="font-mono text-blue-700 font-bold">{cert.certificateNumber}</strong>
                          </div>

                          <Link
                            href={`/wallet/${cert.verificationToken}`}
                            target="_blank"
                            className="w-full py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                          >
                            <span>Lihat Kredensial & Verifikasi</span>
                            <span className="text-sm">↗</span>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Course Enrollments & Progress */}
              {enrollments.length > 0 ? (
                <div className="space-y-4 pt-2">
                  <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    <span>Progres Kurikulum ({enrollments.length})</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {enrollments.map((enr, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-3xl p-6 border border-blue-100 shadow-[0_4px_20px_rgba(37,99,235,0.03)] space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-3 py-0.5 rounded-full bg-blue-50 text-blue-700 font-extrabold text-xs border border-blue-100">
                            {enr.course.category?.name || 'General'}
                          </span>
                          <span className="text-xs font-bold text-slate-600">
                            &bull; {formatCourseLevel(enr.course.level)}
                          </span>
                        </div>

                        <div>
                          <h5 className="text-base font-black text-slate-900">{enr.course.title}</h5>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-600">Progres Belajar</span>
                            <span className="text-blue-700 font-black">{enr.progressPercent}%</span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-blue-600 to-sky-400 h-full rounded-full"
                              style={{ width: `${enr.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-3xl p-8 border border-blue-100 text-center text-slate-600 text-sm font-semibold">
                  Belum ada kelas yang terdaftar.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-8 border border-blue-100 text-center space-y-2 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
            </div>
            <h4 className="text-base font-black text-slate-900">Riwayat Belajar Disembunyikan</h4>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              Pemilik profil telah mengatur agar riwayat kurikulum dan sertifikat bersifat pribadi.
            </p>
          </div>
        )}
      </main>

      {/* 4. FOOTER */}
      <footer className="w-full border-t border-blue-100/80 bg-white/80 py-6 text-center text-xs text-slate-600 font-semibold space-y-1">
        <p>Portofolio Siswa &bull; Terverifikasi Resmi oleh <strong>EduFlow Learning Platform</strong></p>
        <p className="text-slate-500 text-[11px]">&copy; {new Date().getFullYear()} EduFlow. All rights reserved.</p>
      </footer>
    </div>
  );
}
