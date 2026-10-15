'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import { 
  GraduationCap, 
  Plus, 
  UserPlus, 
  CheckCircle2, 
  AlertCircle, 
  Mail, 
  Award, 
  BookOpen, 
  Search,
  X
} from 'lucide-react';

interface Instructor {
  id: string;
  name: string;
  email: string;
  avatarPath?: string | null;
  expertise?: string | null;
  bio?: string | null;
  status: string;
  createdAt: string;
}

export default function AdminInstructorsPage() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [expertise, setExpertise] = useState('');
  const [bio, setBio] = useState('');

  const fetchInstructors = async () => {
    try {
      setLoading(true);
      const res = await api.get('/auth/admin/mentors');
      setInstructors(res.data || []);
    } catch (err: any) {
      console.error('Gagal mengambil daftar instructor:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstructors();
  }, []);

  const handleCreateInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) return;
    if (password.length < 8) {
      setMessage({ type: 'error', text: 'Password minimal 8 karakter.' });
      setTimeout(() => setMessage(null), 4000);
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/auth/admin/mentors', {
        name,
        email,
        password,
        expertise: expertise || undefined,
        bio: bio || undefined,
      });

      setMessage({ type: 'success', text: `Instruktur ${name} berhasil didaftarkan!` });
      setShowModal(false);
      setName('');
      setEmail('');
      setPassword('');
      setExpertise('');
      setBio('');
      await fetchInstructors();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Gagal menambahkan instruktur',
      });
    } finally {
      setSubmitting(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  const filteredInstructors = instructors.filter((m) =>
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (m.expertise && m.expertise.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-10">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-2xl">
                <GraduationCap size={24} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Manajemen Mentor & Instruktur
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">
                  Daftarkan instruktur baru untuk mengampu materi kelas dan memberikan feedback tugas siswa.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowModal(true)}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2 cursor-pointer"
            >
              <UserPlus size={16} />
              <span>Tambah Mentor Baru</span>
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

        {/* Search Bar */}
        <div className="flex items-center justify-between bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari instruktur berdasarkan nama, email, atau keahlian..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-emerald-500"
            />
          </div>
          <span className="text-xs font-bold text-slate-500 hidden sm:inline">
            Total Terdaftar: {instructors.length} Mentor
          </span>
        </div>

        {/* Instructors Grid */}
        {loading ? (
          <div className="py-16 text-center text-slate-400 font-medium">Memuat data instruktur...</div>
        ) : filteredInstructors.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-3xl border border-slate-200/90 p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <GraduationCap size={24} />
            </div>
            <h4 className="text-base font-bold text-slate-800">Belum ada instruktur terdaftar</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Klik tombol &quot;Tambah Mentor Baru&quot; di atas untuk mendaftarkan instruktur pertama di bootcamp Anda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredInstructors.map((instructor) => (
              <div
                key={instructor.id}
                className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-black text-lg flex items-center justify-center shadow-md shadow-emerald-500/20 flex-shrink-0">
                      {instructor.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">{instructor.name}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                        <Mail size={12} />
                        <span>{instructor.email}</span>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    Aktif
                  </span>
                </div>

                {instructor.expertise && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">Keahlian</span>
                    <div className="flex flex-wrap gap-1.5">
                      {instructor.expertise.split(',').map((skill, i) => (
                        <span
                          key={i}
                          className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg"
                        >
                          {skill.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {instructor.bio && (
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed font-normal">
                    {instructor.bio}
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-medium">
                  <span>Bergabung {new Date(instructor.createdAt).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}</span>
                  <span className="font-bold text-indigo-600">Instruktur Resmi</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal Tambah Instructor */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-5 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                    <UserPlus size={20} />
                  </div>
                  <h3 className="font-black text-slate-900 text-lg">Tambah Mentor Baru</h3>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateInstructor} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap Mentor *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Budi Santoso, S.Kom."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Email Mentor *</label>
                  <input
                    type="email"
                    required
                    placeholder="instruktur@institusi.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kata Sandi Awal (Default: Password123)
                  </label>
                  <input
                    type="password"
                    placeholder="Minimal 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Spesialisasi / Keahlian (Pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    placeholder="Next.js, NestJS, Cloud Architecture, DevOps"
                    value={expertise}
                    onChange={(e) => setExpertise(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Biografi Singkat</label>
                  <textarea
                    rows={3}
                    placeholder="Pengalaman karir dan latar belakang mengajar..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-emerald-500 resize-none"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold transition-all cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? 'Mendaftarkan...' : 'Simpan Mentor'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
