'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import { 
  Layers, 
  Plus, 
  Calendar, 
  Users, 
  MessageCircle, 
  ExternalLink, 
  Trash2, 
  CheckCircle2, 
  AlertCircle,
  BookOpen,
  Copy
} from 'lucide-react';

interface CourseOption {
  id: string;
  title: string;
}

interface Batch {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  groupChatUrl?: string | null;
  courses: Array<{
    id: string;
    title: string;
  }>;
  // DEPRECATED (backend lama): course: { id: string; title: string };
  _count: {
    courseEnrollments: number;
  };
}

export default function AdminBatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [groupChatUrl, setGroupChatUrl] = useState('');

  // Duplicate modal state
  const [dupBatch, setDupBatch] = useState<Batch | null>(null);
  const [dupName, setDupName] = useState('');
  const [dupStart, setDupStart] = useState('');
  const [dupEnd, setDupEnd] = useState('');
  const [dupSubmitting, setDupSubmitting] = useState(false);

  // Tambah kursus ke batch state
  const [addCourseBatch, setAddCourseBatch] = useState<Batch | null>(null);
  const [addCourseId, setAddCourseId] = useState('');
  const [addingCourse, setAddingCourse] = useState(false);
  const [addCourseError, setAddCourseError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [batchesRes, coursesRes] = await Promise.all([
        api.get('/batches'),
        api.get('/courses'),
      ]);
      setBatches(batchesRes.data || []);
      setCourses(coursesRes.data || []);
    } catch (err: any) {
      console.error('Gagal memuat batch/kursus:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddCourseModal = (batch: Batch) => {
    setAddCourseBatch(batch);
    setAddCourseId('');
    setAddCourseError(null);
  };

  const closeAddCourseModal = () => {
    setAddCourseBatch(null);
    setAddCourseId('');
    setAddCourseError(null);
  };

  const handleAddCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddCourseError(null);
    if (!addCourseBatch || !addCourseId) {
      setAddCourseError('Pilih kursus terlebih dahulu.');
      return;
    }
    try {
      setAddingCourse(true);
      await api.post(`/batches/${addCourseBatch.id}/courses`, { courseId: addCourseId });
      setMessage({ type: 'success', text: 'Kursus berhasil ditambahkan ke batch.' });
      closeAddCourseModal();
      await loadData();
    } catch (err: any) {
      setAddCourseError(err.response?.data?.message || 'Gagal menambahkan kursus ke batch.');
    } finally {
      setAddingCourse(false);
    }
  };

  const toggleCourse = (id: string) => {
    setCourseIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || courseIds.length === 0 || !startDate || !endDate) {
      setMessage({ type: 'error', text: 'Mohon isi semua kolom yang wajib diisi (pilih minimal 1 kursus).' });
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/batches', {
        name,
        courseIds,
        startDate,
        endDate,
        groupChatUrl: groupChatUrl.trim() || undefined,
      });

      setMessage({ type: 'success', text: `Batch "${name}" berhasil dibuat dan disimpan ke database!` });
      setName('');
      setCourseIds([]);
      setStartDate('');
      setEndDate('');
      setGroupChatUrl('');
      await loadData();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal menyimpan batch baru',
      });
    } finally {
      setSubmitting(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  const handleDelete = async (batchId: string, batchName: string) => {
    if (!confirm(`Yakin ingin menghapus angkatan "${batchName}"?`)) return;

    try {
      await api.delete(`/batches/${batchId}`);
      setMessage({ type: 'success', text: `Batch "${batchName}" berhasil dihapus.` });
      await loadData();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal menghapus batch',
      });
    }
  };

  const openDuplicateModal = (batch: Batch) => {
    setDupBatch(batch);
    setDupName(`${batch.name} (Salinan)`);
    setDupStart('');
    setDupEnd('');
  };

  const handleDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dupBatch || !dupName || !dupStart || !dupEnd) {
      setMessage({ type: 'error', text: 'Mohon isi nama dan tanggal batch duplikat.' });
      return;
    }
    try {
      setDupSubmitting(true);
      await api.post(`/batches/${dupBatch.id}/duplicate`, {
        name: dupName,
        startDate: dupStart,
        endDate: dupEnd,
      });
      setMessage({ type: 'success', text: `Batch "${dupName}" berhasil diduplikat beserta kursusnya.` });
      setDupBatch(null);
      await loadData();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal menduplikat batch',
      });
    } finally {
      setDupSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-10">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-2xl">
                <Layers size={24} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Manajemen Angkatan (Batch) Bootcamp
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">
                  Atur jadwal periode pembelajaran, kelas terhubung, dan grup chat resmi angkatan.
                </p>
              </div>
            </div>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Batch List */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Layers size={18} className="text-indigo-600" />
              <span>Daftar Angkatan Terdaftar ({batches.length})</span>
            </h2>

            <div className="bg-white border border-slate-200/90 rounded-3xl shadow-sm overflow-hidden">
              {loading ? (
                <div className="py-12 text-center text-slate-400 font-medium">Memuat data batch...</div>
              ) : batches.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                    <Layers size={24} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">Belum ada batch terdaftar</h4>
                  <p className="text-xs text-slate-500">Gunakan formulir di samping untuk membuat angkatan baru.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {batches.map((batch) => {
                    const now = new Date();
                    const start = new Date(batch.startDate);
                    const end = new Date(batch.endDate);
                    const isUpcoming = now < start;
                    const isCompleted = now > end;
                    const isActive = !isUpcoming && !isCompleted;
                    const batchCourses = batch.courses || [];

                    return (
                      <div key={batch.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2.5">
                            <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">{batch.name}</h3>
                            {isActive && (
                              <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Berjalan
                              </span>
                            )}
                            {isUpcoming && (
                              <span className="text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                                Akan Datang
                              </span>
                            )}
                            {isCompleted && (
                              <span className="text-[10px] font-black bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                                Selesai
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 font-medium">
                            <span className="flex items-start gap-1 font-bold text-indigo-600">
                              <BookOpen size={13} className="mt-0.5 flex-shrink-0" />
                              {batchCourses.length > 0 ? (
                                <span className="flex flex-wrap items-center gap-1">
                                  {batchCourses.slice(0, 3).map((c) => (
                                    <span key={c.id} className="px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-md text-[10px] font-bold">
                                      {c.title}
                                    </span>
                                  ))}
                                  {batchCourses.length > 3 && (
                                    <span className="text-[10px] font-bold text-slate-400">+{batchCourses.length - 3}</span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-slate-400">Belum ada kursus</span>
                              )}
                            </span>
                            <span>&bull;</span>
                            <span className="flex items-center gap-1">
                              <Calendar size={13} />
                              {new Date(batch.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} -{' '}
                              {new Date(batch.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                            <span>&bull;</span>
                            <span className="flex items-center gap-1">
                              <Users size={13} />
                              {batch._count?.courseEnrollments ?? 0} Siswa
                            </span>
                          </div>

                          {batch.groupChatUrl && (
                            <a
                              href={batch.groupChatUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-emerald-600 font-bold hover:underline mt-1"
                            >
                              <MessageCircle size={14} />
                              <span>Grup Diskusi Batch</span>
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            onClick={() => openAddCourseModal(batch)}
                            className="p-2 text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                            title="Tambah Kursus ke Batch"
                          >
                            <BookOpen size={16} />
                          </button>
                          <button
                            onClick={() => openDuplicateModal(batch)}
                            className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl transition-colors cursor-pointer"
                            title="Duplikat Batch"
                          >
                            <Copy size={16} />
                          </button>
                          <button
                            onClick={() => handleDelete(batch.id, batch.name)}
                            className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                            title="Hapus Batch"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Form Create Batch */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Plus size={18} className="text-indigo-600" />
              <span>Buat Angkatan Baru</span>
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Angkatan (Batch) *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Batch 4 - Fullstack Web"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kursus yang Terhubung * <span className="font-medium text-slate-400">(pilih minimal 1)</span>
                </label>
                {courses.length === 0 ? (
                  <p className="text-xs text-slate-400 font-medium border border-slate-200 rounded-2xl p-3 bg-slate-50">
                    Belum ada kursus. Buat kursus dulu di halaman Courses.
                  </p>
                ) : (
                  <div className="max-h-44 overflow-y-auto space-y-1 border border-slate-200 rounded-2xl p-2 bg-slate-50">
                    {courses.map((c) => (
                      <label
                        key={c.id}
                        className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-white cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={courseIds.includes(c.id)}
                          onChange={() => toggleCourse(c.id)}
                          className="w-4 h-4 accent-indigo-600 flex-shrink-0"
                        />
                        <span className="text-xs font-bold text-slate-700">{c.title}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Selesai *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Link Grup Chat (WhatsApp/Discord)
                </label>
                <input
                  type="url"
                  placeholder="https://chat.whatsapp.com/..."
                  value={groupChatUrl}
                  onChange={(e) => setGroupChatUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-md shadow-indigo-600/20 cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Menyimpan...' : 'Rilis Angkatan Baru'}
              </button>
            </form>
          </div>
        </div>
      </div>
      {dupBatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setDupBatch(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Duplikat Batch</h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Menyalin &quot;{dupBatch.name}&quot; beserta {(dupBatch.courses || []).length} kursus terhubung ke angkatan baru.
              </p>
            </div>
            <form onSubmit={handleDuplicate} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Batch Baru *</label>
                <input
                  type="text"
                  required
                  value={dupName}
                  onChange={(e) => setDupName(e.target.value)}
                  placeholder="Contoh: Batch 5 - Fullstack Web"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Mulai *</label>
                  <input
                    type="date"
                    required
                    value={dupStart}
                    onChange={(e) => setDupStart(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Selesai *</label>
                  <input
                    type="date"
                    required
                    value={dupEnd}
                    onChange={(e) => setDupEnd(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDupBatch(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={dupSubmitting}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {dupSubmitting ? 'Menduplikat...' : 'Duplikat Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAMBAH KURSUS KE BATCH MODAL */}
      {addCourseBatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={closeAddCourseModal}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Tambah Kursus ke Batch</h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Menambahkan kursus ke &quot;{addCourseBatch.name}&quot;. Siswa di batch ini TIDAK otomatis ter-enroll — gunakan halaman Siswa untuk enroll.
              </p>
            </div>

            {addCourseError && (
              <div className="p-3 rounded-2xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700">
                {addCourseError}
              </div>
            )}

            <form onSubmit={handleAddCourseSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Kursus *</label>
                <select
                  value={addCourseId}
                  onChange={(e) => setAddCourseId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-indigo-500"
                >
                  <option value="">— Pilih kursus —</option>
                  {courses
                    .filter((c) => !(addCourseBatch.courses || []).some((bc) => bc.id === c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeAddCourseModal}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addingCourse}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {addingCourse ? 'Menambahkan...' : 'Tambah Kursus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
