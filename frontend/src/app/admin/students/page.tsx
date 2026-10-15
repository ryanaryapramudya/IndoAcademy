'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import { 
  Users, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Download, 
  UserCheck, 
  AlertCircle, 
  BookOpen, 
  Layers, 
  Filter,
  ShieldAlert,
  Upload,
  X,
  FileText
} from 'lucide-react';

interface CourseEnrollment {
  id: string;
  status: string;
  progressPercent: number;
  enrolledAt: string;
  course: {
    id: string;
    title: string;
  };
  batch?: {
    id: string;
    name: string;
  };
}

interface Learner {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'pending' | 'suspended';
  avatarPath?: string | null;
  createdAt: string;
  courseEnrollments: CourseEnrollment[];
}

export default function AdminLearnersPage() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Import CSV state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [batches, setBatches] = useState<Array<{ id: string; name: string }>>([]);
  const [importBatchId, setImportBatchId] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    created: number;
    skipped: Array<{ email: string; reason: string }>;
  } | null>(null);

  // Tambah siswa manual state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addBatchId, setAddBatchId] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Enroll ke batch state
  const [enrollLearner, setEnrollLearner] = useState<Learner | null>(null);
  const [enrollBatchId, setEnrollBatchId] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const fetchLearners = async () => {
    try {
      setLoading(true);
      const res = await api.get('/auth/admin/students');
      setLearners(res.data || []);
    } catch (err: any) {
      console.error('Gagal memuat siswa:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLearners();
  }, []);

  const handleUpdateStatus = async (learnerId: string, name: string, status: 'active' | 'suspended') => {
    try {
      setActionLoading(learnerId);
      await api.put(`/auth/users/${learnerId}/status`, { status });
      setMessage({
        type: 'success',
        text: `Status siswa ${name} berhasil diubah menjadi ${status === 'active' ? 'Aktif' : 'Nonaktif/Ditolak'}.`,
      });
      await fetchLearners();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal mengubah status siswa',
      });
    } finally {
      setActionLoading(null);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (learners.length === 0) return;

    const headers = ['ID', 'Nama', 'Email', 'Status', 'Kelas Terdaftar', 'Batch', 'Progres Rata-rata', 'Tanggal Daftar'];
    const rows = learners.map((s) => {
      const courses = s.courseEnrollments.map((e) => e.course.title).join('; ');
      const batches = s.courseEnrollments.map((e) => e.batch?.name || '-').join('; ');
      const avgProgress = s.courseEnrollments.length
        ? Math.round(s.courseEnrollments.reduce((acc, curr) => acc + curr.progressPercent, 0) / s.courseEnrollments.length) + '%'
        : '0%';
      return [
        `"${s.id}"`,
        `"${s.name}"`,
        `"${s.email}"`,
        `"${s.status}"`,
        `"${courses}"`,
        `"${batches}"`,
        `"${avgProgress}"`,
        `"${new Date(s.createdAt).toLocaleDateString('id-ID')}"`,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `eduflow-siswa-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import CSV siswa
  const openImportModal = async () => {
    setImportModalOpen(true);
    setImportResult(null);
    setImportError(null);
    try {
      const res = await api.get('/batches');
      setBatches(res.data || []);
    } catch (err) {
      console.error('Gagal memuat batch:', err);
      setBatches([]);
    }
  };

  const closeImportModal = () => {
    setImportModalOpen(false);
    setImportFile(null);
    setImportPassword('');
    setImportBatchId('');
    setImportResult(null);
    setImportError(null);
  };

  const openAddModal = async () => {
    setAddModalOpen(true);
    setAddError(null);
    try {
      const res = await api.get('/batches');
      setBatches(res.data || []);
    } catch (err) {
      console.error('Gagal memuat batch:', err);
      setBatches([]);
    }
  };

  const closeAddModal = () => {
    setAddModalOpen(false);
    setAddName('');
    setAddEmail('');
    setAddPassword('');
    setAddBatchId('');
    setAddError(null);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    if (!addName.trim()) {
      setAddError('Nama siswa wajib diisi.');
      return;
    }
    if (!addEmail.trim()) {
      setAddError('Email siswa wajib diisi.');
      return;
    }
    if (!addPassword || addPassword.length < 8) {
      setAddError('Password minimal 8 karakter.');
      return;
    }
    try {
      setAdding(true);
      await api.post('/auth/admin/students', {
        name: addName.trim(),
        email: addEmail.trim(),
        password: addPassword,
        batchId: addBatchId || undefined,
      });
      setMessage({ type: 'success', text: `Siswa ${addName.trim()} berhasil ditambahkan.` });
      closeAddModal();
      await fetchLearners();
    } catch (err: any) {
      setAddError(err.response?.data?.message || 'Gagal menambahkan siswa.');
    } finally {
      setAdding(false);
    }
  };

  const openEnrollModal = async (learner: Learner) => {
    setEnrollLearner(learner);
    setEnrollBatchId('');
    setEnrollError(null);
    try {
      const res = await api.get('/batches');
      setBatches(res.data || []);
    } catch (err) {
      console.error('Gagal memuat batch:', err);
      setBatches([]);
    }
  };

  const closeEnrollModal = () => {
    setEnrollLearner(null);
    setEnrollBatchId('');
    setEnrollError(null);
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError(null);
    if (!enrollLearner) return;
    if (!enrollBatchId) {
      setEnrollError('Pilih batch/angkatan terlebih dahulu.');
      return;
    }
    try {
      setEnrolling(true);
      await api.post(`/auth/admin/students/${enrollLearner.id}/enroll`, { batchId: enrollBatchId });
      setMessage({ type: 'success', text: `${enrollLearner.name} berhasil di-enroll ke batch terpilih.` });
      closeEnrollModal();
      await fetchLearners();
    } catch (err: any) {
      setEnrollError(err.response?.data?.message || 'Gagal enroll siswa ke batch.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleDownloadTemplate = () => {
    const csv = 'name,email\nContoh Nama,contoh@email.com\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'template-import-siswa.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportResult(null);
    if (!importBatchId) {
      setImportError('Pilih batch/angkatan terlebih dahulu.');
      return;
    }
    if (!importPassword || importPassword.length < 8) {
      setImportError('Password default minimal 8 karakter.');
      return;
    }
    if (!importFile) {
      setImportError('Pilih file CSV terlebih dahulu.');
      return;
    }
    try {
      setImporting(true);
      const form = new FormData();
      form.append('file', importFile);
      form.append('batchId', importBatchId);
      form.append('defaultPassword', importPassword);
      const res = await api.post('/auth/admin/learners/import', form);
      setImportResult(res.data);
      await fetchLearners();
    } catch (err: any) {
      setImportError(err.response?.data?.message || 'Gagal mengimpor CSV. Periksa format file dan coba lagi.');
    } finally {
      setImporting(false);
    }
  };

  const filteredActiveLearners = learners.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-10">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
                <Users size={24} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Manajemen Siswa Bootcamp
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">
                  Verifikasi pendaftar baru, pantau partisipasi batch, dan kelola status belajar siswa.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={openAddModal}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20"
            >
              <UserCheck size={15} />
              <span>Tambah Siswa</span>
            </button>
            <button
              onClick={openImportModal}
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border border-slate-200"
            >
              <Upload size={15} />
              <span>Import CSV</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border border-slate-200"
            >
              <Download size={15} />
              <span>Ekspor Data (CSV)</span>
            </button>
          </div>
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

          <div className="space-y-4">
            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
              <div className="relative w-full sm:w-80">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama atau email siswa..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter size={15} className="text-slate-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-indigo-500"
                >
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="suspended">Nonaktif (Suspended)</option>
                </select>
              </div>
            </div>

            {/* Learners Table */}
            <div className="bg-white border border-slate-200/90 rounded-3xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-4 px-6">Siswa</th>
                      <th className="py-4 px-6">Status</th>
                      <th className="py-4 px-6">Kelas & Batch Terdaftar</th>
                      <th className="py-4 px-6">Progres Belajar</th>
                      <th className="py-4 px-6 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                          Memuat direktori siswa...
                        </td>
                      </tr>
                    ) : filteredActiveLearners.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                          Tidak ada siswa yang sesuai kriteria pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredActiveLearners.map((learner) => {
                        const totalEnrollments = learner.courseEnrollments.length;
                        const avgProgress = totalEnrollments
                          ? Math.round(
                              learner.courseEnrollments.reduce((acc, curr) => acc + curr.progressPercent, 0) /
                                totalEnrollments
                            )
                          : 0;

                        return (
                          <tr key={learner.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-4 px-6">
                              <div className="font-extrabold text-slate-900 text-sm">{learner.name}</div>
                              <div className="text-slate-500 text-[11px] font-medium">{learner.email}</div>
                            </td>
                            <td className="py-4 px-6">
                              {learner.status === 'active' ? (
                                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold text-[10px]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  Aktif
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full font-bold text-[10px]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                  Nonaktif
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              {totalEnrollments === 0 ? (
                                <span className="text-slate-400 font-medium">Belum mendaftar kelas</span>
                              ) : (
                                <div className="space-y-1">
                                  {learner.courseEnrollments.slice(0, 2).map((enrollment, idx) => (
                                    <div key={idx} className="flex items-center gap-1.5">
                                      <BookOpen size={12} className="text-indigo-500" />
                                      <span className="font-bold text-slate-800">{enrollment.course.title}</span>
                                      {enrollment.batch && (
                                        <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-semibold">
                                          {enrollment.batch.name}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                  {totalEnrollments > 2 && (
                                    <span className="text-[10px] text-slate-400 font-bold block">
                                      +{totalEnrollments - 2} kelas lainnya
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <div className="w-32 space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-bold">
                                  <span>{avgProgress}% Selesai</span>
                                </div>
                                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      avgProgress === 100
                                        ? 'bg-emerald-500'
                                        : avgProgress > 50
                                        ? 'bg-indigo-600'
                                        : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${avgProgress}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-right">
                              <button
                                onClick={() => openEnrollModal(learner)}
                                className="mr-2 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-xs font-bold border border-indigo-200 transition-colors cursor-pointer"
                              >
                                Enroll Batch
                              </button>
                              {learner.status === 'active' ? (
                                <button
                                  disabled={actionLoading === learner.id}
                                  onClick={() => handleUpdateStatus(learner.id, learner.name, 'suspended')}
                                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold border border-rose-200 transition-colors cursor-pointer"
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button
                                  disabled={actionLoading === learner.id}
                                  onClick={() => handleUpdateStatus(learner.id, learner.name, 'active')}
                                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-bold border border-emerald-200 transition-colors cursor-pointer"
                                >
                                  Aktifkan
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        {/* IMPORT CSV MODAL */}
        {importModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Import Siswa via CSV</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Siswa yang diimpor langsung aktif dan terdaftar ke semua kursus di batch terpilih.
                  </p>
                </div>
                <button
                  onClick={closeImportModal}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {importError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {importResult ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                    <div className="text-2xl font-black text-emerald-700">
                      {importResult.created} berhasil
                      {importResult.skipped.length > 0 && (
                        <span className="text-amber-600">, {importResult.skipped.length} dilewati</span>
                      )}
                    </div>
                    <p className="text-xs text-emerald-700/80 font-semibold mt-1">Import selesai.</p>
                  </div>
                  {importResult.skipped.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                        Dilewati
                      </h4>
                      <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                        {importResult.skipped.map((s, i) => (
                          <div key={i} className="px-4 py-2.5 text-xs">
                            <div className="font-bold text-slate-800">{s.email}</div>
                            <div className="text-slate-500 font-medium">{s.reason}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <button
                    onClick={closeImportModal}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              ) : (
                <form onSubmit={handleImportSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Batch / Angkatan *
                    </label>
                    <select
                      value={importBatchId}
                      onChange={(e) => setImportBatchId(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-indigo-500"
                    >
                      <option value="">— Pilih batch —</option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Password Default *
                    </label>
                    <input
                      type="password"
                      value={importPassword}
                      onChange={(e) => setImportPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder="Minimal 8 karakter — dipakai semua siswa yang diimpor"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      File CSV *
                    </label>
                    <input
                      type="file"
                      accept=".csv"
                      required
                      onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium file:mr-3 file:px-3 file:py-1.5 file:rounded-xl file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-bold file:text-xs file:cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="mt-2 text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText size={13} />
                      <span>Unduh template CSV</span>
                    </button>
                    <p className="text-[11px] text-slate-400 font-medium mt-1">
                      Format: header <span className="font-bold">name,email</span>, satu siswa per baris.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={importing}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20"
                  >
                    <Upload size={15} />
                    <span>{importing ? 'Mengimpor...' : 'Impor Sekarang'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* TAMBAH SISWA MODAL */}
        {addModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Tambah Siswa Manual</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Siswa langsung aktif. Pilih batch untuk auto-enroll ke semua kursus di batch tersebut.
                  </p>
                </div>
                <button onClick={closeAddModal} className="p-2 text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {addError && (
                <div className="p-3 rounded-2xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700">
                  {addError}
                </div>
              )}

              <form onSubmit={handleAddSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Lengkap *</label>
                  <input
                    type="text"
                    value={addName}
                    onChange={(e) => setAddName(e.target.value)}
                    required
                    placeholder="Nama siswa"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Email *</label>
                  <input
                    type="email"
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                    required
                    placeholder="siswa@email.com"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Password *</label>
                  <input
                    type="password"
                    value={addPassword}
                    onChange={(e) => setAddPassword(e.target.value)}
                    required
                    minLength={8}
                    placeholder="Minimal 8 karakter"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Batch / Angkatan <span className="font-medium text-slate-400">(opsional)</span>
                  </label>
                  <select
                    value={addBatchId}
                    onChange={(e) => setAddBatchId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-indigo-500"
                  >
                    <option value="">— Tanpa batch —</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={adding}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20"
                >
                  <UserCheck size={15} />
                  <span>{adding ? 'Menambahkan...' : 'Tambah Siswa'}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ENROLL BATCH MODAL */}
        {enrollLearner && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Enroll ke Batch</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {enrollLearner.name} akan terdaftar ke semua kursus di batch terpilih. Memilih batch baru = pindah batch.
                  </p>
                </div>
                <button onClick={closeEnrollModal} className="p-2 text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {enrollError && (
                <div className="p-3 rounded-2xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700">
                  {enrollError}
                </div>
              )}

              <form onSubmit={handleEnrollSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Batch / Angkatan *</label>
                  <select
                    value={enrollBatchId}
                    onChange={(e) => setEnrollBatchId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-indigo-500"
                  >
                    <option value="">— Pilih batch —</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={enrolling}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-indigo-600/20"
                >
                  <Layers size={15} />
                  <span>{enrolling ? 'Memproses...' : 'Enroll Sekarang'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
