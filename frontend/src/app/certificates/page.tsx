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
  ChevronLeft,
  ChevronRight,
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

const PER_PAGE = 6;

function pageNums(cur: number, total: number): (number | '...')[] {
  const out: (number | '...')[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) out.push(i);
    return out;
  }
  out.push(1);
  if (cur > 3) out.push('...');
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) out.push(i);
  if (cur < total - 2) out.push('...');
  out.push(total);
  return out;
}

export default function CertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [page, setPage] = useState(1);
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

  const totalPages = Math.max(1, Math.ceil(filteredCerts.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageCerts = filteredCerts.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const doReset = () => {
    setSearchQuery('');
    setPage(1);
  };

  const goPage = (n: number) => {
    setPage(Math.min(Math.max(1, n), totalPages));
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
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

  const pageBtn =
    'w-11 h-11 rounded-full text-[18px] font-bold transition-all cursor-pointer inline-flex items-center justify-center';
  const pageBtnIdle = 'bg-white border border-slate-200 text-slate-600 hover:border-blue-400';
  const pageBtnActive = 'bg-blue-600 text-white border-blue-600';

  const renderPagination = (isMobile: boolean) => (
    <div className={`items-center gap-2 pt-2 ${isMobile ? 'flex sm:hidden' : 'hidden sm:flex'}`}>
      <button
        onClick={() => goPage(safePage - 1)}
        disabled={safePage === 1}
        title="Sebelumnya"
        className={`${pageBtn} ${pageBtnIdle} disabled:opacity-35 disabled:cursor-default`}
      >
        <ChevronLeft size={20} />
      </button>
      {isMobile ? (
        <span className="text-[16px] font-extrabold text-slate-700 px-3 whitespace-nowrap">
          {safePage} / {totalPages}
        </span>
      ) : (
        pageNums(safePage, totalPages).map((n, i) =>
          n === '...' ? (
            <span key={`d${i}`} className="text-slate-400 font-extrabold px-1">...</span>
          ) : (
            <button
              key={n}
              onClick={() => goPage(n)}
              className={`${pageBtn} ${safePage === n ? pageBtnActive : pageBtnIdle}`}
            >
              {n}
            </button>
          )
        )
      )}
      <button
        onClick={() => goPage(safePage + 1)}
        disabled={safePage === totalPages}
        title="Berikutnya"
        className={`${pageBtn} ${pageBtnIdle} disabled:opacity-35 disabled:cursor-default`}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
  return (
    <DashboardLayout>
      <div className="space-y-6 pb-16">
        {/* Page Header */}
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Sertifikat Kelulusan
          </h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            Kredensial resmi dan sertifikat kelulusan digital yang telah berhasil Anda peroleh
          </p>
        </div>

        {/* Search row — ala halaman Kelas Saya */}
        <div className="flex gap-2.5">
          <input
            type="text"
            placeholder="Cari nomor atau kelas..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            className="flex-1 bg-[#eef1f6] border border-transparent rounded-full px-5 py-3 text-[18px] font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 transition-all"
          />
          <button
            onClick={() => setPage(1)}
            className="px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[18px] font-bold transition-all cursor-pointer"
          >
            Search
          </button>
          <button
            onClick={doReset}
            className="px-6 py-3 rounded-full bg-red-500 hover:bg-red-600 text-white text-[18px] font-bold transition-all cursor-pointer"
          >
            Reset
          </button>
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
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {pageCerts.map((cert) => {
                const formattedDate = new Date(cert.issuedAt).toLocaleDateString('id-ID', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                });

                return (
                  <div
                    key={cert.id}
                    className="bg-white rounded-3xl p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:border-blue-200 hover:shadow-md transition-all flex flex-col justify-between space-y-6 group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold tracking-[1.5px] text-slate-500 uppercase">
                          {cert.course.category?.name || 'General'}
                        </span>
                        <span
                          className="inline-flex items-center gap-2 text-[13px] font-extrabold text-white px-[18px] py-[9px] rounded-full shadow-[0_4px_12px_rgba(22,163,74,0.35)]"
                          style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)' }}
                        >
                          <ShieldCheck size={14} />
                          <span>Terverifikasi</span>
                        </span>
                      </div>

                      <h4 className="text-xl font-black text-slate-900 leading-snug group-hover:text-blue-600 transition-colors pt-1">
                        {cert.course.title}
                      </h4>
                      <p className="text-slate-700 text-sm font-medium line-clamp-2 leading-relaxed">
                        {cert.course.description || 'Telah berhasil menuntaskan seluruh materi kurikulum dan evaluasi kompetensi.'}
                      </p>
                    </div>

                    <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-100 space-y-2.5 text-xs sm:text-sm">
                      <div className="flex justify-between items-center text-slate-600">
                        <span className="font-semibold">No. Seri:</span>
                        <strong className="font-mono text-slate-900 font-bold">{cert.certificateNumber}</strong>
                      </div>
                      <div className="flex justify-between items-center text-slate-600">
                        <span className="font-semibold">Tanggal Terbit:</span>
                        <span className="font-bold text-slate-800">{formattedDate}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-slate-100">
                      <Link
                        href={`/wallet/${cert.verificationToken}`}
                        target="_blank"
                        className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 inline-flex items-center gap-2 transition-all cursor-pointer"
                      >
                        <Eye size={15} />
                        <span>Lihat Detail Sertifikat</span>
                      </Link>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDownload(cert)}
                          disabled={downloadingId === cert.id}
                          className="p-2.5 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 transition-all hover:-translate-y-0.5 cursor-pointer disabled:cursor-wait"
                          title="Unduh PDF Resmi"
                        >
                          {downloadingId === cert.id ? (
                            <Loader2 size={17} className="animate-spin" />
                          ) : (
                            <Download size={17} />
                          )}
                        </button>

                        <button
                          onClick={() => setSelectedCert(cert)}
                          className="p-2.5 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 transition-all hover:-translate-y-0.5 cursor-pointer"
                          title="Detail Kredensial"
                        >
                          <ShieldCheck size={17} />
                        </button>

                        <div className="relative" data-share-root>
                          <button
                            onClick={() => setShareOpenId((prev) => (prev === cert.id ? null : cert.id))}
                            className={`p-2.5 rounded-full transition-all hover:-translate-y-0.5 cursor-pointer ${
                              shareOpenId === cert.id
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600'
                            }`}
                            title="Bagikan"
                          >
                            <Share2 size={17} />
                          </button>

                          {shareOpenId === cert.id && (
                            <div
                              className="absolute right-0 bottom-[calc(100%+12px)] bg-white border border-slate-100 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.14)] p-2 min-w-[250px] z-30"
                            >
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
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <>
                {renderPagination(false)}
                {renderPagination(true)}
              </>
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
