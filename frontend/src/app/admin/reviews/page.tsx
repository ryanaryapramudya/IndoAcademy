'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';

interface Review {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  user: {
    name: string;
    email: string;
  };
  course: {
    title: string;
  };
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPendingReviews = async () => {
    try {
      setLoading(true);
      const response = await api.get('/reviews/pending');
      setReviews(response.data || []);
    } catch (err: any) {
      console.error('Gagal mengambil daftar ulasan pending:', err);
      setReviews([]);
      setMessage({ type: 'error', text: 'Gagal memuat daftar ulasan. Silakan coba lagi.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingReviews();
  }, []);

  const handleApprove = async (id: string, name: string) => {
    try {
      await api.put(`/reviews/${id}/approve`);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      setMessage({ type: 'success', text: `Ulasan dari ${name} berhasil disetujui.` });
    } catch (err: any) {
      console.error('Gagal menyetujui ulasan:', err);
      const msg = err.response?.data?.message;
      setMessage({ type: 'error', text: `Gagal menyetujui ulasan: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}` });
    }
  };

  const handleReject = async (id: string, name: string) => {
    try {
      await api.delete(`/reviews/${id}`);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      setMessage({ type: 'success', text: `Ulasan dari ${name} berhasil ditolak & dihapus.` });
    } catch (err: any) {
      console.error('Gagal menolak ulasan:', err);
      const msg = err.response?.data?.message;
      setMessage({ type: 'error', text: `Gagal menolak ulasan: ${Array.isArray(msg) ? msg.join(', ') : msg || 'Terjadi kesalahan'}` });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.969 0 1.371 1.24.588 1.81l-3.97 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.971-2.888a1 1 0 00-1.175 0l-3.97 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.97-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Moderasi Ulasan Siswa</h1>
            </div>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
              Setujui atau tolak ulasan ulasan rating siswa sebelum ditampilkan secara publik di Landing Page.
            </p>
          </div>
        </div>

        {message && (
          <div className={`p-4 rounded-xl text-sm font-bold border flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
            <span>{message.text}</span>
            <button onClick={() => setMessage(null)} className="font-black text-slate-500 hover:text-slate-700">✕</button>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Ulasan Menunggu Persetujuan ({reviews.length})</span>
          </h2>

          {loading ? (
            <div className="p-12 bg-white border border-slate-200/90 rounded-2xl text-center text-slate-500">
              <svg className="animate-spin h-8 w-8 text-indigo-600 mx-auto mb-3" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Memuat ulasan...
            </div>
          ) : reviews.length === 0 ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-12 text-center space-y-3 max-w-md mx-auto shadow-sm">
              <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.969 0 1.371 1.24.588 1.81l-3.97 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.971-2.888a1 1 0 00-1.175 0l-3.97 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.97-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Semua Ulasan Bersih!</h3>
              <p className="text-slate-500 text-xs leading-relaxed font-medium">
                Tidak ada ulasan bintang baru dari siswa yang sedang menunggu moderasi persetujuan saat ini.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm space-y-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                    <div>
                      <span className="text-xs font-bold text-indigo-600 block">{rev.course.title}</span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-extrabold text-slate-900 text-sm">{rev.user.name}</span>
                        <span className="text-xs text-slate-400">({rev.user.email})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200 self-start sm:self-center">
                      {[...Array(5)].map((_, i) => (
                        <svg
                          key={i}
                          className={`w-4 h-4 ${i < rev.rating ? 'text-amber-500' : 'text-slate-300'}`}
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.922-.755 1.688-1.538 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.783.57-1.838-.197-1.538-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      ))}
                      <span className="text-xs font-black text-amber-700 ml-1">{rev.rating}.0</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 font-medium italic leading-relaxed">
                    "{rev.comment}"
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                    <span className="text-[11px] text-slate-400 font-medium">
                      Dikirim pada {new Date(rev.createdAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleReject(rev.id, rev.user.name)}
                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-all border border-rose-200 cursor-pointer min-h-[40px]"
                      >
                        Tolak & Hapus
                      </button>
                      <button
                        onClick={() => handleApprove(rev.id, rev.user.name)}
                        className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-500/20 cursor-pointer min-h-[40px]"
                      >
                        Setujui Ulasan
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
