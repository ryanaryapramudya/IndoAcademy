'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import api from '@/lib/api';
import Link from 'next/link';
import { 
  CheckCircle2, 
  Download, 
  Share2, 
  Copy, 
  ArrowLeft, 
  ShieldCheck, 
  Sparkles, 
  Award, 
  Printer, 
  GraduationCap
} from 'lucide-react';

interface Certificate {
  id: string;
  certificateNumber: string;
  verificationToken: string;
  issuedAt: string;
  user: {
    name: string;
  };
  course: {
    id?: string;
    title: string;
    description: string;
    level?: string;
    tenant: {
      name: string;
    };
  };
}

export default function CertificateWalletPage() {
  const { token } = useParams();
  const [cert, setCert] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!token) return;

    const verifyCertificate = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
        const response = await axios.get(`${apiUrl}/certificates/verify/${token}`);
        setCert(response.data);
      } catch (err: any) {
        console.error('Verifikasi sertifikat gagal:', err);
        setError(err.response?.data?.message || 'Sertifikat tidak valid atau tidak ditemukan di database.');
      } finally {
        setLoading(false);
      }
    };

    verifyCertificate();
  }, [token]);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownload = async () => {
    if (!cert) return;
    setIsDownloading(true);
    try {
      const response = await api.get(`/certificates/download/${cert.id}`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sertifikat-${cert.certificateNumber || cert.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Gagal mengunduh:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShareLinkedIn = () => {
    if (!cert) return;
    const certUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(certUrl)}`;
    window.open(shareUrl, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 rounded-full border-3 border-blue-600/20 border-t-blue-600 animate-spin" />
        <p className="text-sm font-bold text-slate-600">Memverifikasi keaslian kredensial sertifikat...</p>
      </div>
    );
  }

  if (error || !cert) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 text-3xl font-black shadow-xs">
          ✕
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Sertifikat Tidak Valid</h1>
          <p className="text-slate-600 text-sm max-w-md mx-auto leading-relaxed">{error}</p>
        </div>
        <Link 
          href="/dashboard" 
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-blue-600/20"
        >
          Kembali ke Dashboard
        </Link>
      </div>
    );
  }

  const formattedDate = new Date(cert.issuedAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-blue-50/40 to-slate-200/70 text-slate-900 antialiased selection:bg-blue-600 selection:text-white flex flex-col">
      {/* Top Navbar: Clean Light Theme (Hidden on Print) */}
      <header className="print:hidden h-16 sm:h-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center font-black text-white text-xl shadow-md shadow-blue-500/25 group-hover:scale-105 transition-transform">
              E
            </div>
          </Link>
          <div className="border-l border-slate-200 pl-3">
            <span className="text-xs font-black text-blue-600 tracking-wider uppercase block">EduFlow Verified</span>
            <span className="text-sm font-bold text-slate-800">Credential Wallet</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={handleCopyLink}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs ${
              copied 
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700' 
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200/80'
            }`}
          >
            {copied ? <CheckCircle2 size={15} className="text-emerald-600" /> : <Copy size={15} />}
            <span>{copied ? 'Tautan Disalin!' : 'Salin Link'}</span>
          </button>

          <button
            onClick={handleShareLinkedIn}
            className="px-3.5 py-2 rounded-xl text-xs font-black bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Bagikan ke LinkedIn"
          >
            <Share2 size={15} />
            <span className="hidden sm:inline">LinkedIn</span>
          </button>

          <button
            onClick={handlePrint}
            className="px-3.5 py-2 rounded-xl text-xs font-black bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Cetak Sertifikat"
          >
            <Printer size={15} />
            <span className="hidden sm:inline">Cetak</span>
          </button>

          <button
            onClick={handleDownload}
            disabled={isDownloading}
            className="px-4 py-2 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/20"
          >
            <Download size={15} />
            <span className="hidden sm:inline">{isDownloading ? 'Memproses...' : 'Unduh PDF'}</span>
            <span className="sm:hidden">PDF</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-8 space-y-8">
        {/* ========================================================================= */}
        {/* PRESTIGIOUS BRIGHT PARCHMENT CERTIFICATE CANVAS (High Definition & Clean) */}
        {/* ========================================================================= */}
        <div className="relative w-full rounded-3xl shadow-2xl border-8 sm:border-[12px] border-[#d4af37]/50 bg-[#fffdfa] text-slate-900 p-6 sm:p-10 md:p-14 flex flex-col justify-between space-y-6">
          
          {/* Decorative Corner Ornaments (Gold Filigrees) */}
          <div className="absolute top-2.5 left-2.5 w-10 h-10 border-t-3 border-l-3 border-[#b8860b] rounded-tl-xl pointer-events-none" />
          <div className="absolute top-2.5 right-2.5 w-10 h-10 border-t-3 border-r-3 border-[#b8860b] rounded-tr-xl pointer-events-none" />
          <div className="absolute bottom-2.5 left-2.5 w-10 h-10 border-b-3 border-l-3 border-[#b8860b] rounded-bl-xl pointer-events-none" />
          <div className="absolute bottom-2.5 right-2.5 w-10 h-10 border-b-3 border-r-3 border-[#b8860b] rounded-br-xl pointer-events-none" />
          
          {/* Subtle Inner Double Gold Border */}
          <div className="absolute inset-3 sm:inset-5 border-2 border-[#b8860b]/40 rounded-2xl pointer-events-none" />

          {/* Certificate Header */}
          <div className="text-center space-y-2 relative z-10 pt-1">
            <div className="flex items-center justify-center">
              <Award className="w-9 h-9 sm:w-11 sm:h-11 text-[#b8860b]" />
            </div>
            <div>
              <span className="text-[11px] sm:text-xs font-black tracking-[0.25em] uppercase text-[#8b6508] block">
                Certificate of Academic & Professional Completion
              </span>
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-serif font-black tracking-tight text-[#0f2147] mt-1">
                SERTIFIKAT KELULUSAN
              </h1>
            </div>
            <p className="text-xs sm:text-sm font-black text-slate-700 uppercase tracking-widest pt-1">
              Diberikan secara resmi dan sah kepada:
            </p>
          </div>

          {/* Learner Name in Large Regal Serif */}
          <div className="text-center my-3 sm:my-5 relative z-10">
            <h2 className="text-3xl sm:text-5xl md:text-6xl font-serif font-black text-[#0f2147] tracking-wide pb-1">
              {cert.user.name}
            </h2>
            <div className="w-44 sm:w-72 h-[2.5px] bg-gradient-to-r from-transparent via-[#b8860b] to-transparent mx-auto mt-2" />
          </div>

          {/* Course Statement & Course Title */}
          <div className="text-center max-w-2xl mx-auto space-y-2 relative z-10">
            <p className="text-xs sm:text-sm text-slate-800 font-bold leading-relaxed">
              Atas keberhasilan menuntaskan seluruh kurikulum, studi kasus terapan, dan uji kompetensi pada program kelas:
            </p>
            <h3 className="text-lg sm:text-2xl md:text-3xl font-black text-blue-700 tracking-tight">
              {cert.course.title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 font-bold">
              Diselenggarakan oleh <strong className="text-slate-950 font-black">{cert.course.tenant?.name || 'EduFlow Academy'}</strong>
            </p>
          </div>

          {/* Certificate Footer (Signatures, Medallion Seal, Verification No) */}
          <div className="pt-6 sm:pt-8 mt-6 sm:mt-8 border-t border-slate-300 flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10 text-slate-700 pb-2">
            
            {/* Left: Verification Metadata */}
            <div className="space-y-1 text-center sm:text-left">
              <div className="text-[11px] font-black uppercase text-[#8b6508] tracking-wider">No. Seri Sertifikat</div>
              <div className="font-mono font-black text-slate-950 text-xs sm:text-sm">{cert.certificateNumber}</div>
              <div className="text-xs text-slate-700 font-bold">Diterbitkan: {formattedDate}</div>
            </div>

            {/* Center: Gold Medallion Seal Badge */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#b8860b] bg-gradient-to-tr from-amber-200 via-yellow-100 to-amber-300 flex flex-col items-center justify-center text-center shadow-md shadow-amber-500/25 flex-shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#8b6508] mb-0.5" />
              <span className="text-[8px] sm:text-[9px] font-black text-[#6b4700] uppercase tracking-tighter">OFFICIAL</span>
              <span className="text-[7px] sm:text-[8px] font-extrabold text-[#8b6508]">VERIFIED</span>
            </div>

            {/* Right: Instructor / Director Signature */}
            <div className="space-y-1 text-center sm:text-right">
              <div className="font-serif italic font-black text-[#0f2147] text-base sm:text-lg">EduFlow Academic Board</div>
              <div className="w-32 sm:w-40 h-[1.5px] bg-slate-700 mx-auto sm:ml-auto" />
              <div className="text-[11px] font-black text-slate-700 uppercase tracking-wider">Dewan Kurikulum & Asesmen</div>
            </div>

          </div>

        </div>

        {/* Credential Details Grid Card (Bright Theme, Hidden on Print) */}
        <div className="print:hidden bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 font-bold shadow-2xs">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">Rincian Kredensial Siswa</h3>
              <p className="text-xs sm:text-sm font-bold text-slate-700">Informasi otentikasi data yang tersimpan di sistem otentikasi resmi</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 text-xs sm:text-sm">
            <div className="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-2xl space-y-1.5">
              <span className="text-slate-700 font-black block text-xs">Nama Penerima</span>
              <strong className="text-slate-950 font-black block text-sm sm:text-base">{cert.user.name}</strong>
            </div>

            <div className="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-2xl space-y-1.5">
              <span className="text-slate-700 font-black block text-xs">Lembaga Penyelenggara</span>
              <strong className="text-blue-700 font-black block text-sm sm:text-base">{cert.course.tenant?.name || 'EduFlow Academy'}</strong>
              <span className="text-slate-700 text-xs font-bold block">LMS & Professional Bootcamp</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-2xl space-y-1.5 sm:col-span-2 md:col-span-1">
              <span className="text-slate-700 font-black block text-xs">Tanggal Kelulusan</span>
              <strong className="text-slate-950 font-black block text-sm sm:text-base">{formattedDate}</strong>
              <span className="text-emerald-700 text-xs font-black block">Status: Valid Permanen</span>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-sm font-black text-slate-800 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft size={17} />
              <span>Kembali ke Dashboard Siswa</span>
            </Link>

            <button
              onClick={handleDownload}
              className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs sm:text-sm font-black transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download size={16} />
              <span>Unduh Dokumen PDF Resmi</span>
            </button>
          </div>
        </div>

      </main>
    </div>
  );
}
