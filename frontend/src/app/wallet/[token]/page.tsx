'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Download,
  Share2,
  Copy,
  ShieldCheck,
  Printer,
  GraduationCap,
  BadgeCheck,
} from 'lucide-react';

interface Certificate {
  id: string;
  certificateNumber: string;
  verificationToken: string;
  issuedAt: string;
  user: { name: string };
  course: {
    id?: string;
    title: string;
    description: string;
    level?: string;
    tenant: { name: string };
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
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001';
        const response = await axios.get(`${apiUrl}/certificates/verify/${token}`);
        setCert(response.data);
      } catch (err: any) {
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

  // Unduh PDF via print-to-PDF browser — dijamin 100% sama dengan tampilan
  // (backend pdf-lib tidak bisa render desain HTML yang sama persis)
  const handleDownload = () => {
    setIsDownloading(true);
    setTimeout(() => {
      window.print();
      setIsDownloading(false);
    }, 100);
  };

  const handlePrint = () => window.print();

  const handleShareLinkedIn = () => {
    if (!cert || typeof window === 'undefined') return;
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f3ec] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-full border-[3px] border-blue-600/20 border-t-blue-600 animate-spin" />
        <p className="text-sm font-bold text-slate-600">Memverifikasi keaslian sertifikat...</p>
      </div>
    );
  }

  if (error || !cert) {
    return (
      <div className="min-h-screen bg-[#f5f3ec] flex flex-col items-center justify-center p-6 text-center gap-5">
        <div className="w-16 h-16 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 text-3xl font-black">✕</div>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Sertifikat Tidak Valid</h1>
          <p className="text-slate-600 text-sm max-w-md mx-auto mt-2">{error}</p>
        </div>
        <Link href="/" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-sm font-bold transition-all">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const tenantName = cert.course.tenant?.name || 'IndoAcademy';
  const formattedDate = new Date(cert.issuedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const formattedDateEn = new Date(cert.issuedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const verifyUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className="min-h-screen bg-[#f5f3ec] text-slate-900 antialiased flex flex-col" style={{ fontFamily: "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" }}>
      <style>{`
        .cert-frame{background:linear-gradient(135deg,#c8a951,#e8d5a3 25%,#b8933f 50%,#f0e2b8 75%,#c8a951);border-radius:20px;padding:12px;box-shadow:0 30px 70px rgba(0,0,0,.18),0 0 0 1px rgba(184,147,63,.4);-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .cert{background:#fff;border-radius:10px;text-align:center;position:relative;overflow:hidden}
        .cert-bg{position:absolute;inset:0;pointer-events:none;background:#fff}
        .cert-bg::before{content:'';position:absolute;inset:0;background-image:repeating-linear-gradient(45deg,transparent,transparent 12px,rgba(184,147,63,.05) 12px,rgba(184,147,63,.05) 13px),repeating-linear-gradient(-45deg,transparent,transparent 12px,rgba(184,147,63,.05) 12px,rgba(184,147,63,.05) 13px)}
        .cert-watermark{position:absolute;top:50%;left:50%;transform:translate(-50%,-54%);width:380px;max-width:70%;opacity:.08;pointer-events:none;user-select:none;mix-blend-mode:multiply}
        .cert-inner{position:relative;padding:52px 54px 44px;border:1px solid rgba(200,169,81,.35);margin:14px;border-radius:6px}
        .cert-inner::before,.cert-inner::after{content:'';position:absolute;width:44px;height:44px;border-color:#b8933f;border-style:solid;opacity:.85}
        .cert-inner::before{top:8px;left:8px;border-width:2px 0 0 2px;border-top-left-radius:6px}
        .cert-inner::after{bottom:8px;right:8px;border-width:0 2px 2px 0;border-bottom-right-radius:6px}
        .cert h1{font-family:Georgia,serif;font-size:clamp(32px,5vw,54px);font-weight:700;letter-spacing:.05em;margin:12px 0 4px;color:#1a2340}
        .cert .h1-en{font-size:12px;letter-spacing:.3em;color:#a8821a;font-weight:600;text-transform:uppercase}
        .cert .rule{width:180px;height:1px;background:linear-gradient(90deg,transparent,#c8a951,transparent);margin:14px auto;position:relative}
        .cert .rule::after{content:'◆';position:absolute;top:50%;left:50%;transform:translate(-50%,-58%);font-size:9px;color:#c8a951;background:#fff;padding:0 10px}
        .cert .given{font-size:11px;letter-spacing:.26em;text-transform:uppercase;color:#8a8474;margin:24px 0 2px;font-weight:600}
        .cert .given-en{font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:#b3ab94;margin-bottom:10px}
        .cert .cname{font-family:Georgia,serif;font-size:clamp(30px,4.8vw,48px);font-weight:700;color:#1a2340;font-style:italic;line-height:1.15}
        .cert .desc{font-size:14px;color:#5b564a;max-width:520px;margin:22px auto 0;line-height:1.6}
        .cert .desc-en{font-size:12px;color:#a09a88;font-style:italic;max-width:520px;margin:0 auto;line-height:1.5}
        .cert .course{font-size:clamp(20px,3vw,28px);color:#1D4ED8;font-weight:800;margin:14px 0 6px;letter-spacing:-.01em}
        .cert .org{font-size:13px;color:#8a8474}
        .cert .org b{color:#1a2340}
        .cert .org-en{font-size:11.5px;color:#a09a88;font-style:italic;margin-top:2px}
        .cert-foot{display:flex;align-items:center;justify-content:space-between;margin-top:40px;padding-top:24px;gap:14px;flex-wrap:wrap}
        .cert-foot .lbl{font-size:9.5px;letter-spacing:.2em;color:#a8821a;font-weight:700;text-transform:uppercase}
        .cert-foot .lbl-en{font-size:9px;letter-spacing:.16em;color:#b3ab94;font-weight:600;text-transform:uppercase;margin-top:2px}
        .cert-foot .val{font-size:13.5px;font-weight:700;margin-top:5px;font-family:ui-monospace,Menlo,monospace;color:#1a2340}
        .cert-foot .date{font-size:12px;color:#8a8474;margin-top:4px}
        .stamp{width:96px;height:96px;border-radius:50%;background:radial-gradient(circle at 35% 28%,#f7ecc9 0%,#e8c766 45%,#c8a951 75%,#a8821a 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 8px 22px rgba(168,130,26,.4),inset 0 2px 6px rgba(255,255,255,.5),inset 0 -3px 8px rgba(122,92,10,.35);border:2px solid #8a6d1c;position:relative;flex-shrink:0}
        .stamp::before{content:'';position:absolute;inset:7px;border-radius:50%;border:1.5px dashed rgba(122,92,10,.55)}
        .sign{text-align:center;min-width:150px}
        .sign .sig{font-family:Georgia,serif;font-style:italic;font-size:22px;color:#1a2340}
        .sign .line{width:150px;height:1px;background:#b8ab8a;margin:8px auto 6px}
        .sign .role{font-size:9.5px;letter-spacing:.18em;color:#8a8474;text-transform:uppercase;font-weight:600;line-height:1.7}
        .qrbox{display:flex;flex-direction:column;align-items:center;gap:6px}
        .qrbox .qr{width:84px;height:84px;border:1px solid rgba(200,169,81,.5);border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center;padding:8px}
        .qrbox small{font-size:9px;letter-spacing:.14em;color:#a8821a;font-weight:700;text-transform:uppercase;text-align:center;line-height:1.7}
        @media(max-width:640px){.cert-frame{padding:8px!important;border-radius:14px!important}.cert-inner{padding:32px 20px 28px!important;margin:8px!important}.cert h1{font-size:28px!important}.cert .cname{font-size:30px!important}.cert .course{font-size:20px!important}.cert-foot{flex-direction:column;align-items:center;text-align:center;gap:20px;margin-top:28px!important}.cert-foot>div:first-child{text-align:center}.stamp{width:88px!important;height:88px!important}.cert-watermark{width:280px!important}}
        @media print{*{ -webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}@page{size:A4 landscape;margin:0}.print-hide{display:none!important}html,body{background:#fff!important;margin:0!important;padding:0!important}main{max-width:none!important;padding:0!important;margin:0!important}.cert-frame{box-shadow:none!important;margin:0!important;border-radius:0!important;padding:16px!important;break-inside:avoid;page-break-inside:avoid;height:210mm;display:flex;flex-direction:column;justify-content:center}.cert{border-radius:6px!important;flex:1;display:flex;flex-direction:column;justify-content:center}.cert-inner{padding:36px 48px 32px!important;margin:10px!important;flex:1;display:flex;flex-direction:column;justify-content:center}.cert h1{font-size:52px!important;margin:10px 0 4px!important}.cert .h1-en{font-size:15px!important}.cert .given{font-size:14px!important;margin:20px 0 2px!important}.cert .given-en{font-size:12.5px!important}.cert .cname{font-size:48px!important}.cert .course{font-size:32px!important;margin:12px 0 6px!important}.cert .desc{margin:16px auto 0!important;font-size:17px!important;max-width:640px!important}.cert .desc-en{font-size:14px!important;max-width:640px!important}.cert .org{font-size:16px!important}.cert .org-en{font-size:14px!important}.cert-foot{margin-top:24px!important;padding-top:16px!important}.stamp{width:80px!important;height:80px!important}.qrbox .qr{width:70px!important;height:70px!important}.sign .sig{font-size:18px!important}.cert-watermark{width:300px!important}}
      `}</style>

      {/* Topbar */}
      <header className="print-hide bg-white border-b border-[#e5e0d0] px-4 sm:px-6 py-3.5 flex items-center justify-between sticky top-0 z-30">
        <Link href="/" className="flex items-center gap-3">
          <img src="/logo-square-no-teks.svg" alt="IndoAcademy" className="w-10 h-10 rounded-xl" />
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] font-bold tracking-[0.18em] text-blue-600 uppercase whitespace-nowrap">IndoAcademy Verified</div>
            <div className="text-[14px] sm:text-[15px] font-bold text-slate-900 whitespace-nowrap">Credential Wallet</div>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={handleCopyLink} className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold border-[1.5px] border-[#e5e0d0] bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 transition-all cursor-pointer">
            {copied ? <CheckCircle2 size={15} className="text-emerald-600" /> : <Copy size={15} />}
            {copied ? 'Tersalin!' : 'Salin Link'}
          </button>
          <button onClick={handleShareLinkedIn} className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold border-[1.5px] border-[#e5e0d0] bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 transition-all cursor-pointer">
            <Share2 size={15} /> LinkedIn
          </button>
          <button onClick={handlePrint} className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[13px] font-semibold border-[1.5px] border-[#e5e0d0] bg-white text-slate-700 hover:border-blue-600 hover:text-blue-700 transition-all cursor-pointer">
            <Printer size={15} /> Cetak
          </button>
          <button onClick={handleDownload} disabled={isDownloading} className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap flex-shrink-0">
            <Download size={15} /> {isDownloading ? 'Memproses...' : 'Unduh PDF'}
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 w-full max-w-[1000px] mx-auto px-5 py-9">
        <div className="cert-frame">
          <div className="cert">
            <div className="cert-bg" />
            <img src="/logo-square-no-teks.svg" alt="" className="cert-watermark" />
            <div className="cert-inner">
              <h1>SERTIFIKAT KELULUSAN</h1>
              <div className="h1-en">Certificate of Completion</div>
              <div className="rule" />
              <div className="given">Diberikan secara resmi dan sah kepada</div>
              <div className="given-en">Officially awarded to</div>
              <div className="cname">{cert.user.name}</div>
              <p className="desc">Atas keberhasilan menyelesaikan seluruh program pembelajaran pada kelas</p>
              <p className="desc-en">For successfully completing the entire learning program</p>
              <div className="course">{cert.course.title}</div>
              <div className="org">Diselenggarakan oleh <b>{tenantName}</b></div>
              <div className="org-en">Organized by <b>{tenantName}</b></div>
              <div className="cert-foot">
                <div className="text-left">
                  <div className="lbl">No. Seri Sertifikat</div>
                  <div className="lbl-en">Certificate No.</div>
                  <div className="val">{cert.certificateNumber}</div>
                  <div className="date">Diterbitkan: {formattedDate}<br /><i>Issued: {formattedDateEn}</i></div>
                </div>
                <div className="qrbox">
                  <div className="qr"><QRCodeSVG value={verifyUrl} size={68} /></div>
                  <small>Pindai untuk verifikasi<br /><span style={{ textTransform: 'none', letterSpacing: '.06em', fontWeight: 600 }}>Scan to verify</span></small>
                </div>
                <div className="stamp">
                  <ShieldCheck size={24} color="#5c430a" />
                  <span style={{ fontSize: 8, letterSpacing: '.18em', color: '#5c430a', fontWeight: 800, textAlign: 'center', lineHeight: 1.6, marginTop: 2 }}>OFFICIAL<br />VERIFIED</span>
                </div>
                <div className="sign">
                  <div className="sig">{tenantName}</div>
                  <div className="line" />
                  <div className="role">Penyelenggara Program Kelas<br /><span style={{ letterSpacing: '.1em' }}>Class Program Organizer</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rincian Kredensial */}
        <div className="print-hide bg-white border border-[#e8e0cd] rounded-[20px] mt-6 mb-11 overflow-hidden" style={{ boxShadow: '0 12px 32px rgba(0,0,0,.06)' }}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-3.5 px-5 sm:px-7 pt-5 sm:pt-6">
            <div className="flex items-center gap-3.5">
              <span className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'linear-gradient(135deg,#EFF6FF,#DBEAFE)' }}>
                <GraduationCap size={22} className="text-blue-700" />
              </span>
              <div>
                <h3 className="text-[18px] font-extrabold tracking-tight whitespace-nowrap">Rincian Kredensial</h3>
                <p className="text-[13px] text-slate-500">Data sertifikat yang tercatat di sistem IndoAcademy</p>
              </div>
            </div>
            <span className="self-start sm:self-auto sm:ml-auto inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-extrabold px-3.5 py-2 rounded-full whitespace-nowrap">
              <BadgeCheck size={14} /> Valid Permanen
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 mt-5 border-t border-[#f0ead9]">
            <div className="px-7 py-5 border-b sm:border-b-0 sm:border-r border-[#f0ead9]">
              <div className="text-[11px] tracking-[0.1em] uppercase text-[#a09a88] font-bold mb-2">Nama Penerima</div>
              <div className="text-[17px] font-extrabold tracking-tight">{cert.user.name}</div>
            </div>
            <div className="px-7 py-5 border-b sm:border-b-0 sm:border-r border-[#f0ead9]">
              <div className="text-[11px] tracking-[0.1em] uppercase text-[#a09a88] font-bold mb-2">Penyelenggara</div>
              <div className="text-[17px] font-extrabold tracking-tight text-blue-700">{tenantName}</div>
            </div>
            <div className="px-7 py-5">
              <div className="text-[11px] tracking-[0.1em] uppercase text-[#a09a88] font-bold mb-2">Tanggal Kelulusan</div>
              <div className="text-[17px] font-extrabold tracking-tight">{formattedDate}</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
