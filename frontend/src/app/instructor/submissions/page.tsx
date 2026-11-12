'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import LexkitEditor from '@/components/LexkitEditor';
import {
  FileText,
  CheckCircle2,
  Clock,
  ExternalLink,
  Send,
  AlertCircle,
  Copy,
  Check,
  Search,
  BookOpen,
  Sparkles,
  Link2,
  PenTool,
  RotateCcw,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Award,
  Star,
  User,
  GraduationCap,
  Download
} from 'lucide-react';

interface Course {
  id?: string;
  title?: string;
}

interface Assignment {
  id?: string;
  title: string;
  maxGrade?: number;
  submissionType?: string;
  course?: Course;
}

interface Learner {
  id?: string;
  name: string;
  email: string;
  avatarPath?: string | null;
}

interface Submission {
  id: string;
  assignmentId: string;
  userId: string;
  textAnswer: string | null;
  linkUrl: string | null;
  filePath: string | null;
  submittedAt: string;
  grade: number | null;
  mentorFeedback: string | null;
  status: 'pending' | 'graded' | 'revision_required';
  isLate?: boolean;
  assignment: Assignment;
  user: Learner;
}

export default function InstructorSubmissionsPage() {
  const [activeTab, setActiveTab] = useState<'pending' | 'graded'>('pending');
  const [pendingSubmissions, setPendingSubmissions] = useState<Submission[]>([]);
  const [gradedSubmissions, setGradedSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form Grading State (View Switch Mode: When activeSubmission is non-null, show Workspace View)
  const [activeSubmission, setActiveSubmission] = useState<Submission | null>(null);
  const [grade, setGrade] = useState<number>(90);
  const [instructorFeedback, setInstructorFeedback] = useState<string>('');
  // LexkitEditor hanya memuat nilai awal sekali per mount — naikkan key ini untuk memuat ulang isi editor (mis. saat template diklik)
  const [feedbackEditorKey, setFeedbackEditorKey] = useState(0);
  const [submissionStatus, setSubmissionStatus] = useState<'graded' | 'revision_required'>('graded');
  const [gradingSubmitting, setGradingSubmitting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Quick feedback templates
  const quickFeedbacks = [
    { label: 'Kerja Bagus 🚀', text: 'Kerja luar biasa! Hasil pengerjaan sangat rapi, bersih, dan sesuai dengan seluruh instruksi tugas.' },
    { label: 'Sangat Memuaskan 💯', text: 'Sangat memuaskan! Implementasi kode sangat modular dan arsitektur tertata dengan sangat baik.' },
    { label: 'Perlu Error Handling ⚠️', text: 'Struktur dasar sudah baik, namun perhatikan penanganan error exception dan validasi input pengguna.' },
    { label: 'Lengkapi Dokumentasi 📝', text: 'Harap lengkapi file README dengan instruksi cara instalasi dependensi dan menjalankan aplikasi.' },
  ];

  const quickScores = [100, 95, 90, 85, 80, 75];

  const handleSelectSubmission = (sub: Submission) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('submissionId', sub.id);
      window.history.pushState({}, '', url.toString());
    }
    setActiveSubmission(sub);
    setGrade(typeof sub.grade === 'number' ? sub.grade : 90);
    setInstructorFeedback(sub.mentorFeedback || 'Kerja bagus! Struktur pengerjaan tugas sudah sangat baik.');
    setSubmissionStatus(sub.status === 'revision_required' ? 'revision_required' : 'graded');
    setMessage(null);
  };

  const fetchSubmissionsData = async () => {
    try {
      setLoading(true);
      const [pendingRes, gradedRes] = await Promise.all([
        api.get('/assignments/submissions/pending'),
        api.get('/assignments/submissions?status=graded'),
      ]);

      const pending = Array.isArray(pendingRes.data) ? pendingRes.data : [];
      const graded = Array.isArray(gradedRes.data) ? gradedRes.data : [];

      setPendingSubmissions(pending);
      setGradedSubmissions(graded);

      // Auto-select if URL has submissionId
      if (typeof window !== 'undefined') {
        const subId = new URLSearchParams(window.location.search).get('submissionId');
        if (subId) {
          const found = pending.find((s: Submission) => s.id === subId) || graded.find((s: Submission) => s.id === subId);
          if (found) {
            handleSelectSubmission(found);
            if (graded.some((s: Submission) => s.id === subId)) {
              setActiveTab('graded');
            }
          }
        }
      }
    } catch (err) {
      console.error('Gagal mengambil data submissions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissionsData();
  }, []);

  const handleBackToList = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('submissionId');
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    }
    setActiveSubmission(null);
    setGrade(90);
    setInstructorFeedback('');
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Navigation between submissions in the queue
  const currentList = activeTab === 'pending' ? pendingSubmissions : gradedSubmissions;
  const currentIndex = activeSubmission ? currentList.findIndex((s) => s.id === activeSubmission.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < currentList.length - 1;

  const handlePrevSubmission = () => {
    if (hasPrev) {
      handleSelectSubmission(currentList[currentIndex - 1]);
    }
  };

  const handleNextSubmission = () => {
    if (hasNext) {
      handleSelectSubmission(currentList[currentIndex + 1]);
    }
  };

  const handleSubmitGrade = async (e: React.FormEvent, andNext = false) => {
    e.preventDefault();
    if (!activeSubmission) return;

    if (grade < 0 || grade > 100) {
      setMessage({ type: 'error', text: 'Skor nilai harus berada di antara 0 sampai 100.' });
      return;
    }

    if (!instructorFeedback.replace(/<[^>]*>/g, '').trim()) {
      setMessage({ type: 'error', text: 'Catatan & masukan mentor (feedback) wajib diisi.' });
      return;
    }

    setGradingSubmitting(true);
    setMessage(null);

    try {
      const payload = {
        grade: Number(grade),
        mentorFeedback: instructorFeedback.trim(),
        status: submissionStatus,
      };

      await api.put(`/assignments/submissions/${activeSubmission.id}/grade`, payload);
      const updatedSubmission: Submission = {
        ...activeSubmission,
        grade: Number(grade),
        mentorFeedback: instructorFeedback.trim(),
        status: submissionStatus,
      };

      // Update state
      setPendingSubmissions((prev) => prev.filter((s) => s.id !== activeSubmission.id));
      setGradedSubmissions((prev) => [updatedSubmission, ...prev.filter((s) => s.id !== activeSubmission.id)]);

      setMessage({
        type: 'success',
        text: `Tugas siswa ${activeSubmission.user.name} berhasil dinilai dengan skor ${grade} (${submissionStatus === 'graded' ? 'Lulus / Graded' : 'Perlu Revisi'})!`,
      });

      if (andNext && hasNext) {
        handleSelectSubmission(currentList[currentIndex + 1]);
      } else {
        handleBackToList();
      }
    } catch (err: unknown) {
      console.error('Gagal menyimpan nilai:', err);
      const apiError = err as { response?: { data?: { message?: string } } };
      setMessage({
        type: 'error',
        text: apiError?.response?.data?.message || 'Gagal menyimpan penilaian. Mohon periksa koneksi Anda.',
      });
    } finally {
      setGradingSubmitting(false);
    }
  };

  // Filter list by search query
  const filteredSubmissions = currentList.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.user.name.toLowerCase().includes(q) ||
      s.user.email.toLowerCase().includes(q) ||
      s.assignment.title.toLowerCase().includes(q)
    );
  });

  const avgGrade = gradedSubmissions.length > 0
    ? Math.round(gradedSubmissions.reduce((acc, s) => acc + (s.grade || 0), 0) / gradedSubmissions.length)
    : 0;

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-16 max-w-7xl mx-auto">
        {/* ============================================================ */}
        {/* VIEW 2: DEDICATED FULL-SCREEN WORKSPACE KOREKSI (PILIHAN A)  */}
        {/* ============================================================ */}
        {activeSubmission ? (
          <div className="space-y-6 animate-fadeIn">
            {/* Top Navigation & Progress Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-blue-100 rounded-3xl p-5 sm:p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackToList}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer hover:scale-105 active:scale-95"
                >
                  <ArrowLeft size={16} />
                  <span>Kembali ke Daftar Antrean</span>
                </button>

                <div className="h-5 w-[1px] bg-slate-200 hidden sm:block" />

                <span className="text-xs font-bold text-slate-500 hidden sm:inline">
                  {activeTab === 'pending' ? 'Antrean Koreksi' : 'Riwayat Penilaian'}
                </span>
              </div>

              {/* Progress & Next/Prev Controls */}
              <div className="flex items-center gap-2 self-end sm:self-center">
                {currentIndex >= 0 && (
                  <span className="text-xs font-black text-blue-700 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-100 mr-1">
                    Tugas {currentIndex + 1} dari {currentList.length}
                  </span>
                )}

                <button
                  type="button"
                  onClick={handlePrevSubmission}
                  disabled={!hasPrev}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-bold text-xs transition-all cursor-pointer flex items-center gap-1"
                  title="Siswa Sebelumnya"
                >
                  <ChevronLeft size={16} />
                  <span className="hidden md:inline">Sebelumnya</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextSubmission}
                  disabled={!hasNext}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 font-bold text-xs transition-all cursor-pointer flex items-center gap-1"
                  title="Siswa Berikutnya"
                >
                  <span className="hidden md:inline">Berikutnya</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Alert Message if any */}
            {message && (
              <div
                className={`p-4 rounded-2xl text-xs font-bold border flex items-center justify-between shadow-xs transition-all ${
                  message.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{message.text}</span>
                </div>
                <button
                  onClick={() => setMessage(null)}
                  className="font-black text-slate-400 hover:text-slate-600 cursor-pointer ml-4"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Learner & Assignment Highlight Header Card */}
            <div className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-400 text-white font-black text-xl flex items-center justify-center shadow-lg shadow-blue-500/20 flex-shrink-0">
                    {activeSubmission.user.name ? activeSubmission.user.name.charAt(0).toUpperCase() : 'S'}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-black text-slate-900">{activeSubmission.user.name}</h2>
                      <span className="text-xs bg-slate-100 text-slate-600 font-bold px-2.5 py-0.5 rounded-lg border border-slate-200">
                        {activeSubmission.user.email}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold flex-wrap">
                      <span className="text-blue-600 font-bold">Modul: {activeSubmission.assignment.title}</span>
                      <span>•</span>
                      <span>
                        Dikirim pada: {new Date(activeSubmission.submittedAt).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })}
                      </span>
                      {activeSubmission.isLate && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-md border border-amber-200">
                          Terlambat
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {activeSubmission.grade !== null && (
                  <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 px-5 py-3 rounded-2xl self-start md:self-center">
                    <Award size={24} className="text-emerald-600" />
                    <div>
                      <span className="text-[10px] uppercase font-black tracking-wider text-emerald-800 block">Nilai Saat Ini</span>
                      <span className="text-lg font-black text-emerald-700">{activeSubmission.grade} / 100 Poin</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Main Workspace: 2-Column Grid (Left: Learner Submission Content | Right: Grading Form) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Kolom Kiri: Hasil Pengerjaan Siswa (Lega: 7 Kolom) */}
              <div className="lg:col-span-7 space-y-6">
                {/* Tautan Link URL Siswa */}
                {activeSubmission.linkUrl && (
                  <div className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <Link2 size={16} className="text-blue-600" />
                        <span>Tautan Proyek / Repository Siswa</span>
                      </h3>

                      <button
                        type="button"
                        onClick={() => handleCopyLink(activeSubmission.linkUrl!)}
                        className="text-xs text-blue-600 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedLink ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        <span>{copiedLink ? 'Tersalin!' : 'Salin Tautan'}</span>
                      </button>
                    </div>

                    <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-3">
                      <p className="text-xs font-mono font-bold text-slate-800 break-all leading-relaxed">
                        {activeSubmission.linkUrl}
                      </p>

                      <a
                        href={activeSubmission.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-blue-500/20 cursor-pointer hover:scale-105 active:scale-95"
                      >
                        <span>Buka Link Tautan di Tab Baru</span>
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                )}

                {/* Jawaban Essay Siswa */}
                {activeSubmission.textAnswer && (
                  <div className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <PenTool size={16} className="text-purple-600" />
                        <span>Jawaban Teks / Essay Siswa</span>
                      </h3>
                      <span className="text-[11px] font-bold text-slate-400">Format Essay</span>
                    </div>

                    {/* Render sebagai TEKS BIASA (bukan HTML) — mencegah stored XSS dari jawaban learner */}
                    <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-800 font-medium leading-relaxed max-h-[500px] overflow-y-auto break-words whitespace-pre-wrap">
                      {activeSubmission.textAnswer}
                    </div>
                  </div>
                )}

                {/* File Lampiran Siswa */}
                {activeSubmission.filePath && (
                  <div className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                      <FileText size={16} className="text-blue-600" />
                      <span>File Lampiran Siswa</span>
                    </h3>
                    <a
                      href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001'}${activeSubmission.filePath}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-all"
                    >
                      <Download size={14} /> Unduh / Lihat File
                    </a>
                  </div>
                )}

                {!activeSubmission.linkUrl && !activeSubmission.textAnswer && !activeSubmission.filePath && (
                  <div className="bg-white border border-blue-100 rounded-3xl p-8 text-center text-slate-500 shadow-xs">
                    <FileText size={24} className="mx-auto mb-2 text-slate-400" />
                    <p className="text-xs font-bold">Tidak ada konten teks, link URL, atau file yang dilampirkan siswa.</p>
                  </div>
                )}
              </div>

              {/* Kolom Kanan: Form Penilaian & Feedback Mentor (5 Kolom) */}
              <div className="lg:col-span-5 space-y-6">
                <form
                  onSubmit={(e) => handleSubmitGrade(e, false)}
                  className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 sticky top-6"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-blue-600" />
                      <h3 className="text-base font-black text-slate-900">Form Penilaian Instruktur</h3>
                    </div>
                    <span className="text-xs font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                      Maks 100 Poin
                    </span>
                  </div>

                  {/* Input Skor Nilai */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                        Nilai Grade (Skor 0 - 100)
                      </label>
                      <span className="text-sm font-black text-blue-600">{grade} Poin</span>
                    </div>

                    <input
                      type="number"
                      required
                      min={0}
                      max={100}
                      value={grade}
                      onChange={(e) => setGrade(Number(e.target.value))}
                      className="w-full bg-white border border-slate-300 rounded-2xl px-5 py-3.5 text-slate-900 font-black text-lg focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-xs"
                    />

                    {/* Quick Score Chips */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-bold text-slate-400 block">Pilih Cepat Skor:</span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {quickScores.map((score) => (
                          <button
                            key={score}
                            type="button"
                            onClick={() => setGrade(score)}
                            className={`px-3 py-1.5 text-xs font-black rounded-xl transition-all cursor-pointer ${
                              grade === score
                                ? 'bg-blue-600 text-white shadow-xs scale-105'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Catatan & Feedback Mentor */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                      Catatan & Masukan Mentor (Feedback)
                    </label>
                    <div className="rounded-2xl border border-slate-300 overflow-hidden focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/30 transition-all shadow-xs bg-white">
                      <LexkitEditor
                        key={`${activeSubmission?.id ?? 'none'}-${feedbackEditorKey}`}
                        value={instructorFeedback}
                        onChange={(html) => setInstructorFeedback(html)}
                        placeholder="Tuliskan ulasan apresiasi atau catatan yang perlu diperbaiki oleh siswa..."
                        className="min-h-[140px] bg-white"
                      />
                    </div>

                    {/* Quick Feedback Chips */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-bold text-slate-400 block">Template Ulasan Cepat:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {quickFeedbacks.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => { setInstructorFeedback(item.text); setFeedbackEditorKey((k) => k + 1); }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-[11px] font-bold rounded-lg transition-all cursor-pointer border border-slate-200/60"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Keputusan Status */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700">
                      Status Kelulusan Tugas
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSubmissionStatus('graded')}
                        className={`p-3 rounded-2xl border text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          submissionStatus === 'graded'
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-700 ring-2 ring-emerald-500/20'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 size={16} />
                        <span>Selesai & Lulus</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSubmissionStatus('revision_required')}
                        className={`p-3 rounded-2xl border text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          submissionStatus === 'revision_required'
                            ? 'bg-amber-50 border-amber-400 text-amber-800 ring-2 ring-amber-500/20'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <AlertCircle size={16} />
                        <span>Perlu Revisi</span>
                      </button>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2.5 pt-3">
                    <button
                      type="submit"
                      disabled={gradingSubmitting}
                      className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-2xl py-3.5 px-4 font-black text-xs shadow-lg shadow-blue-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <Send size={15} />
                      <span>{gradingSubmitting ? 'Menyimpan Nilai...' : 'Simpan Nilai'}</span>
                    </button>

                    {hasNext && (
                      <button
                        type="button"
                        onClick={(e) => handleSubmitGrade(e, true)}
                        disabled={gradingSubmitting}
                        className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-2xl py-3 px-4 font-black text-xs shadow-md transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                      >
                        <span>Simpan & Lanjut ke Siswa Berikutnya</span>
                        <ChevronRight size={15} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleBackToList}
                      className="w-full py-2.5 text-slate-500 hover:text-slate-800 font-bold text-xs transition-all cursor-pointer text-center"
                    >
                      Batal & Kembali
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================ */
          /* VIEW 1: DAFTAR TUGAS FULL-WIDTH & LAPANG                     */
          /* ============================================================ */
          <div className="space-y-8 animate-fadeIn">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-blue-100 rounded-3xl p-6 sm:p-8 shadow-xs">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-gradient-to-tr from-blue-600 to-sky-400 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 flex-shrink-0">
                  <FileText size={26} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Koreksi & Grading Tugas Siswa</h1>
                    <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 font-bold text-xs rounded-full border border-blue-100">
                      Portal Instruktur
                    </span>
                  </div>
                  <p className="text-slate-500 text-xs sm:text-sm font-semibold mt-0.5">
                    Periksa hasil pengerjaan Link Tautan (GitHub/Demo) & Essay siswa, lalu berikan skor grade (0-100) dan ulasan feedback.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={fetchSubmissionsData}
                  disabled={loading}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw size={14} className={loading ? 'animate-spin' : ''} />
                  <span>Segarkan</span>
                </button>
              </div>
            </div>

            {/* Stat Cards Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-blue-100 rounded-3xl p-6 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 flex-shrink-0">
                  <Clock size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Antrean Menunggu</span>
                  <p className="text-2xl font-black text-slate-900">{pendingSubmissions.length} Tugas</p>
                </div>
              </div>

              <div className="bg-white border border-blue-100 rounded-3xl p-6 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 flex-shrink-0">
                  <CheckCircle2 size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Sudah Selesai Dinilai</span>
                  <p className="text-2xl font-black text-slate-900">{gradedSubmissions.length} Tugas</p>
                </div>
              </div>

              <div className="bg-white border border-blue-100 rounded-3xl p-6 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 flex-shrink-0">
                  <Star size={22} />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Rata-Rata Nilai</span>
                  <p className="text-2xl font-black text-slate-900">
                    {gradedSubmissions.length > 0 ? `${avgGrade} Poin` : '-'}
                  </p>
                </div>
              </div>
            </div>

            {/* Alert Notification */}
            {message && (
              <div
                className={`p-4 rounded-2xl text-xs font-bold border flex items-center justify-between shadow-xs transition-all ${
                  message.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{message.text}</span>
                </div>
                <button
                  onClick={() => setMessage(null)}
                  className="font-black text-slate-400 hover:text-slate-600 cursor-pointer ml-4"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Full-width Submissions Table & Filter Section */}
            <div className="space-y-4">
              {/* Tabs & Search Bar */}
              <div className="bg-white border border-blue-100 rounded-3xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex p-1 bg-slate-100 rounded-2xl gap-1 self-start">
                  <button
                    type="button"
                    onClick={() => setActiveTab('pending')}
                    className={`px-5 py-2.5 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                      activeTab === 'pending'
                        ? 'bg-white text-blue-600 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Clock size={15} />
                    <span>Antrean Koreksi</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                        activeTab === 'pending'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {pendingSubmissions.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('graded')}
                    className={`px-5 py-2.5 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                      activeTab === 'graded'
                        ? 'bg-white text-emerald-600 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <CheckCircle2 size={15} />
                    <span>Sudah Dinilai</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                        activeTab === 'graded'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {gradedSubmissions.length}
                    </span>
                  </button>
                </div>

                {/* Search Input */}
                <div className="relative w-full sm:max-w-sm">
                  <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama siswa, email, atau judul tugas..."
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Submissions List Container (Full Width) */}
              {loading ? (
                <div className="p-16 bg-white border border-blue-100 rounded-3xl text-center text-slate-500 shadow-xs space-y-3">
                  <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-slate-600">Memuat data pengumpulan tugas siswa...</p>
                </div>
              ) : filteredSubmissions.length === 0 ? (
                <div className="bg-white border border-blue-100 rounded-3xl p-16 text-center space-y-3 shadow-xs">
                  <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto border border-blue-100">
                    {activeTab === 'pending' ? <CheckCircle2 size={30} /> : <BookOpen size={30} />}
                  </div>
                  <h3 className="text-base font-black text-slate-900">
                    {activeTab === 'pending'
                      ? 'Semua Tugas Sudah Dikoreksi!'
                      : 'Belum Ada Riwayat Tugas yang Dinilai'}
                  </h3>
                  <p className="text-slate-500 text-xs font-medium max-w-md mx-auto leading-relaxed">
                    {activeTab === 'pending'
                      ? 'Tidak ada tugas siswa yang sedang menunggu penilaian Anda saat ini. Tugas baru akan otomatis muncul di sini.'
                      : 'Tugas yang telah Anda beri nilai akan masuk ke dalam tab riwayat ini.'}
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-blue-100 rounded-3xl shadow-xs overflow-hidden divide-y divide-slate-100">
                  {filteredSubmissions.map((sub) => {
                    const hasLink = !!sub.linkUrl;
                    const hasText = !!sub.textAnswer;

                    return (
                      <div
                        key={sub.id}
                        className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:bg-blue-50/30 transition-all"
                      >
                        {/* Learner Profile & Meta */}
                        <div className="flex items-start gap-4 min-w-0 flex-1">
                          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-400 text-white font-black text-sm flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/20">
                            {sub.user.name ? sub.user.name.charAt(0).toUpperCase() : 'S'}
                          </div>

                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="font-black text-slate-900 text-sm sm:text-base truncate">
                                {sub.user.name}
                              </span>
                              <span className="text-[11px] bg-slate-100 text-slate-600 font-bold px-2.5 py-0.5 rounded-lg border border-slate-200">
                                {sub.user.email}
                              </span>
                            </div>

                            <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                              {sub.assignment.title}
                            </h4>

                            <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold text-slate-400 pt-0.5">
                              <span>
                                Dikirim: {new Date(sub.submittedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                              {sub.isLate && (
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-md border border-amber-200">
                                  Terlambat
                                </span>
                              )}
                              <span>•</span>
                              <span className="inline-flex items-center gap-1.5">
                                {hasLink && (
                                  <span className="px-2 py-0.5 bg-sky-50 text-sky-700 font-bold rounded-md border border-sky-100 inline-flex items-center gap-1">
                                    <Link2 size={11} /> Link Tautan
                                  </span>
                                )}
                                {hasText && (
                                  <span className="px-2 py-0.5 bg-purple-50 text-purple-700 font-bold rounded-md border border-purple-100 inline-flex items-center gap-1">
                                    <PenTool size={11} /> Essay
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Status, Grade & Action Button */}
                        <div className="flex items-center gap-4 self-end md:self-center flex-shrink-0">
                          {sub.grade !== null ? (
                            <div className="text-right">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Skor Nilai</span>
                              <span className="text-base font-black text-emerald-600 px-3 py-1 bg-emerald-50 rounded-xl border border-emerald-200 inline-block mt-0.5">
                                {sub.grade} / 100
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-xl">
                              Belum Dinilai
                            </span>
                          )}

                          <button
                            type="button"
                            id={`btn-grade-${sub.id}`}
                            onClick={() => handleSelectSubmission(sub)}
                            className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-md shadow-blue-500/20 cursor-pointer flex items-center gap-2 hover:scale-105 active:scale-95"
                          >
                            <FileText size={15} />
                            <span>{sub.status === 'graded' ? 'Koreksi Ulang' : 'Beri Nilai Siswa'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
