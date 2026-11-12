'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import {
  Award,
  Eye,
  Download,
  Share2,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  X,
  GraduationCap,
  Link2,
  Loader2,
} from 'lucide-react';

interface CertificateItem {
  id: string;
  certificateNumber: string;
  verificationToken: string;
  filePath: string;
  issuedAt: string;
  course: {
    id: string;
    title: string;
    slug: string;
    description?: string;
    category?: {
      name: string;
    };
  };
}

const PAGE_SIZE = 4;

export default function CertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [shareOpenId, setShareOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok?: boolean } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (msg: string, ok = false) => {
    setToast({ msg, ok });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Tutup menu share saat klik di luar area share / tekan Escape
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest?.('[data-share-root]')) return;
      setShareOpenId(null);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShareOpenId(null); };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    const fetchCertificates = async () => {
      try {
        const res = await api.get('/certificates/my');
        setCertificates(res.data);
      } catch (err) {
        console.error('Gagal mengambil daftar sertifikat:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCertificates();
  }, []);

  const filteredCerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return certificates;
    return certificates.filter((cert) =>
      cert.course.title.toLowerCase().includes(q) ||
      cert.certificateNumber.toLowerCase().includes(q) ||
      (cert.course.category?.name || '').toLowerCase().includes(q)
    );
  }, [certificates, searchQuery]);

  const visibleCerts = filteredCerts.slice(0, visibleCount);
  const handleDownload = async (cert: CertificateItem) => {
    if (downloadingId) return;
    setDownloadingId(cert.id);
    try {
      const res = await api.get(`/certificates/download/${cert.id}`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sertifikat-${cert.certificateNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Berhasil mengunduh sertifikat-${cert.certificateNumber}.pdf`, true);
    } catch (err) {
      console.error('Gagal mengunduh sertifikat:', err);
      showToast('Gagal mengunduh sertifikat. Silakan coba lagi.');
    } finally {
      setDownloadingId(null);
    }
  };

  const certPublicUrl = (cert: CertificateItem) => {
    const appBase =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== 'undefined' ? window.location.origin : '');
    return `${appBase}/wallet/${cert.verificationToken}`;
  };

  // Tambah ke profil LinkedIn — form terisi otomatis (nama, organisasi, tahun/bulan, nomor & URL)
  const handleAddToLinkedInProfile = (cert: CertificateItem) => {
    const issued = new Date(cert.issuedAt);
    const params = new URLSearchParams({
      startTask: 'CERTIFICATION_NAME',
      name: cert.course.title,
      organizationName: 'EduFlow',
      issueYear: String(issued.getFullYear()),
      issueMonth: String(issued.getMonth() + 1),
      certId: cert.certificateNumber,
      certUrl: certPublicUrl(cert),
    });
    window.open(`https://www.linkedin.com/profile/add?${params.toString()}`, '_blank');
    setShareOpenId(null);
  };

  const handleSharePost = (cert: CertificateItem) => {
    const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certPublicUrl(cert))}`;
    window.open(shareUrl, '_blank');
    setShareOpenId(null);
  };

  const handleCopyLink = async (cert: CertificateItem) => {
    try {
      await navigator.clipboard.writeText(certPublicUrl(cert));
      showToast('Tautan sertifikat disalin ke clipboard', true);
    } catch {
      showToast('Gagal menyalin tautan.');
    }
    setShareOpenId(null);
  };

  return (
    <DashboardLayout>
      <style>{`@keyframes certIn { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }`}</style>
      <div className="space-y-6 pb-16">
        {/* Page Header */}
        <div className="animate-[certIn_.5s_cubic-bezier(.21,.9,.35,1)_both]">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Sertifikat Kelulusan
          </h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            Kredensial resmi dan sertifikat kelulusan digital yang telah berhasil Anda peroleh
          </p>
        </div>

        {/* Search — live search ala halaman Kelas Saya */}
        <div className="relative flex-1 animate-[certIn_.5s_cubic-bezier(.21,.9,.35,1)_both]" style={{ animationDelay: '.1s' }}>
          <svg className="absolute left-5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input
            type="text"
            placeholder="Cari nomor atau kelas..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
            className="w-full bg-[#eef1f6] border border-transparent rounded-full pl-[46px] pr-5 py-3 text-[18px] font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition-all"
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-3">
            <div className="w-10 h-10 rounded-full border-[3px] border-blue-600/20 border-t-blue-600 animate-spin" />
            <span className="text-slate-700 text-sm font-bold">Memuat sertifikat Anda...</span>
          </div>
        ) : filteredCerts.length === 0 ? (
          <div className="bg-white border border-blue-100 rounded-3xl p-12 text-center space-y-4 max-w-md mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
              <Award className="w-8 h-8" />
            </div>
            {searchQuery.trim() ? (
              <>
                <div>
                  <h3 className="text-base font-black text-slate-900">Tidak Ditemukan</h3>
                  <p className="text-slate-600 text-sm font-medium leading-relaxed mt-1">
                    Tidak ada sertifikat yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;. Coba kata kunci lain.
                  </p>
                </div>
                <button
                  onClick={() => { setSearchQuery(''); setVisibleCount(PAGE_SIZE); }}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  <span>Hapus Pencarian</span>
                </button>
              </>
            ) : (
              <>
                <div>
                  <h3 className="text-base font-black text-slate-900">Belum Ada Sertifikat Kelulusan</h3>
                  <p className="text-slate-600 text-sm font-medium leading-relaxed mt-1">
                    Selesaikan 100% kurikulum pada kelas belajar Anda untuk mengklaim sertifikat kelulusan resmi ber-QR Code.
                  </p>
                </div>
                <Link
                  href="/kelas"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 transition-all"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Lihat Kelas Saya</span>
                </Link>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3">
              {visibleCerts.map((cert, idx) => {
                const formattedDate = new Date(cert.issuedAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });

                return (
                  <div
                    key={cert.id}
                    className="bg-white rounded-2xl border border-[#e8eef7] p-[18px] shadow-[0_4px_16px_rgba(15,35,80,0.05)] hover:shadow-[0_10px_28px_rgba(37,99,235,0.12)] hover:border-blue-300 hover:-translate-y-0.5 transition-all flex flex-col sm:flex-row sm:items-center gap-4 animate-[certIn_.5s_cubic-bezier(.21,.9,.35,1)_both]"
                    style={{ animationDelay: `${(idx % PAGE_SIZE) * 0.08}s` }}
                  >
                    {/* Badge emas */}
                    <div
                      className="w-16 h-16 rounded-full shrink-0 flex items-center justify-center border-2"
                      style={{ background: 'linear-gradient(135deg,#fef3c7,#fde68a)', borderColor: '#f59e0b' }}
                    >
                      <Award size={28} className="text-[#b45309]" />
                    </div>

                    {/* Judul + nomor seri */}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-[18px] font-extrabold text-[#0B2447] leading-snug">
                        {cert.course.title}
                      </h4>
                      <p className="text-[14px] text-[#64748b] font-medium mt-1">
                        No. {cert.certificateNumber} &middot; {formattedDate}
                      </p>
                    </div>

                    {/* Tombol aksi */}
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <Link
                        href={`/wallet/${cert.verificationToken}`}
                        target="_blank"
                        className="px-5 py-[10px] rounded-[10px] text-white text-[14px] font-bold transition-all hover:brightness-105 cursor-pointer"
                        style={{ background: 'linear-gradient(135deg,#f59e0b,#f97316)' }}
                      >
                        Lihat
                      </Link>
                      <button
                        onClick={() => handleDownload(cert)}
                        disabled={downloadingId === cert.id}
                        className="px-5 py-[10px] rounded-[10px] bg-[#f1f5f9] hover:bg-slate-200 text-[#334155] text-[14px] font-bold transition-all cursor-pointer disabled:cursor-wait inline-flex items-center gap-2"
                      >
                        {downloadingId === cert.id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Download size={15} />
                        )}
                        Unduh
                      </button>

                      <div className="relative" data-share-root>
                        <button
                          onClick={() => setShareOpenId((prev) => (prev === cert.id ? null : cert.id))}
                          className={`w-[42px] h-[42px] rounded-[10px] transition-all cursor-pointer flex items-center justify-center ${
                            shareOpenId === cert.id
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-[#dbeafe] hover:bg-[#bfdbfe] text-[#1d4ed8]'
                          }`}
                          title="Bagikan"
                        >
                          <Share2 size={17} />
                        </button>

                        {shareOpenId === cert.id && (
                          <div className="absolute right-0 bottom-[calc(100%+12px)] bg-white border border-slate-100 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.14)] p-2 min-w-[250px] z-30">
                            <button
                              onClick={() => handleAddToLinkedInProfile(cert)}
                              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer text-left"
                            >
                              <span className="w-9 h-9 rounded-[10px] bg-[#0a66c2] text-white flex items-center justify-center shrink-0 font-extrabold text-[13px]">
                                in
                              </span>
                              <span className="text-sm font-bold text-slate-700">Tambah ke Profil LinkedIn</span>
                            </button>
                            <button
                              onClick={() => handleSharePost(cert)}
                              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer text-left"
                            >
                              <span className="w-9 h-9 rounded-[10px] bg-[#378fe9] text-white flex items-center justify-center shrink-0 font-extrabold text-[13px]">
                                in
                              </span>
                              <span className="text-sm font-bold text-slate-700">Bagikan sebagai Postingan</span>
                            </button>
                            <button
                              onClick={() => handleCopyLink(cert)}
                              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer text-left"
                            >
                              <span className="w-9 h-9 rounded-[10px] bg-slate-500 text-white flex items-center justify-center shrink-0">
                                <Link2 size={16} />
                              </span>
                              <span className="text-sm font-bold text-slate-700">Salin Tautan</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );})}
            </div>

            {filteredCerts.length > PAGE_SIZE && (
              <div className="text-center pt-2">
                <button
                  onClick={() => setVisibleCount((v) => v + PAGE_SIZE)}
                  disabled={visibleCount >= filteredCerts.length}
                  className="border border-slate-300 bg-white text-[#0B2447] rounded-full px-10 py-3.5 text-sm font-extrabold shadow-[0_6px_18px_rgba(15,35,80,0.07)] hover:border-blue-600 hover:text-blue-600 transition-all disabled:opacity-60 disabled:hover:border-slate-300 disabled:hover:text-[#0B2447] cursor-pointer disabled:cursor-default"
                >
                  {visibleCount >= filteredCerts.length ? 'Semua sertifikat sudah ditampilkan' : 'Muat lebih banyak'}
                </button>
              </div>
            )}
          </>
        )}

        {/* Verification Modal */}
        {selectedCert && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-blue-100 shadow-2xl space-y-6 relative">
              <button
                onClick={() => setSelectedCert(null)}
                className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center absolute top-6 right-6 cursor-pointer font-bold"
              >
                <X size={16} />
              </button>

              <div className="text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center mx-auto">
                  <ShieldCheck size={32} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">Kredensial Resmi Terverifikasi</h3>
                  <p className="text-xs sm:text-sm text-slate-600 font-semibold mt-0.5">EduFlow Learning Platform & Bootcamp</p>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-3 text-xs sm:text-sm">
                <div>
                  <span className="text-slate-500 block font-semibold">Nama Kursus</span>
                  <strong className="text-slate-900 text-sm sm:text-base font-black">{selectedCert.course.title}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block font-semibold">Nomor Sertifikat</span>
                  <strong className="font-mono text-blue-600 font-bold">{selectedCert.certificateNumber}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block font-semibold">Token Verifikasi Publik</span>
                  <span className="font-mono text-xs text-slate-700 break-all">{selectedCert.verificationToken}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <Link
                  href={`/wallet/${selectedCert.verificationToken}`}
                  target="_blank"
                  className="w-full py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ExternalLink size={15} />
                  <span>Buka Halaman Preview Publik</span>
                </Link>

                <button
                  onClick={() => handleDownload(selectedCert)}
                  className="w-full py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Unduh Dokumen PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="fixed bottom-7 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white text-sm font-semibold px-6 py-3.5 rounded-full shadow-2xl flex items-center gap-2.5 max-w-[90vw]">
            {toast.ok && <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />}
            <span className="truncate">{toast.msg}</span>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
