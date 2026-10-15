import React, { useState } from 'react';
import { Star, X, Trophy, Loader2, CheckCircle2 } from 'lucide-react';
import api from '@/lib/api';

export interface MyReview {
  rating: number;
  comment: string;
  isApproved: boolean;
}

interface Props {
  courseId: string;
  courseTitle: string;
  hasCertificate: boolean;
  existingReview: MyReview | null;
  // 'celebration': muncul otomatis saat 100% (2 step: ulasan -> klaim sertifikat)
  // 'review': dibuka manual via tombol (1 step: ulasan saja)
  mode: 'celebration' | 'review';
  onClose: () => void;
  onSubmitted: () => void;
  onClaimed: (verificationToken: string) => void;
}

export default function CelebrationReviewModal({
  courseId,
  courseTitle,
  hasCertificate,
  existingReview,
  mode,
  onClose,
  onSubmitted,
  onClaimed,
}: Props) {
  const [step, setStep] = useState<'review' | 'certificate'>('review');
  const [rating, setRating] = useState(existingReview?.rating ?? 0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState(existingReview?.comment ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState('');

  const goToCertStep = () => {
    if (mode === 'celebration' && hasCertificate) {
      setStep('certificate');
    } else {
      onClose();
    }
  };

  const submitReview = async () => {
    if (rating === 0) {
      setError('Pilih jumlah bintang terlebih dahulu');
      return;
    }
    if (!comment.trim()) {
      setError('Tulis sedikit cerita pengalaman belajarmu');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api.post('/reviews', { courseId, rating, comment: comment.trim() });
      onSubmitted();
      goToCertStep();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengirim ulasan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const claimCertificate = async () => {
    setClaiming(true);
    setError('');
    try {
      const res = await api.post(`/certificates/claim/${courseId}`);
      onClaimed(res.data.verificationToken);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengklaim sertifikat. Silakan coba lagi.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl relative max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center absolute top-5 right-5 cursor-pointer"
          aria-label="Tutup"
        >
          <X size={16} />
        </button>

        {step === 'review' ? (
          <>
            {mode === 'celebration' && (
              <div className="text-5xl mb-3 text-center">🎉</div>
            )}
            <h3 className="text-xl font-extrabold text-slate-900 text-center">
              {mode === 'celebration'
                ? 'Selamat! Kamu Menyelesaikan Kelas Ini'
                : existingReview
                  ? 'Ubah Ulasanmu'
                  : 'Beri Ulasan'}
            </h3>
            <p className="text-sm text-slate-500 font-medium text-center mt-2 mb-5 leading-relaxed">
              {mode === 'celebration'
                ? 'Bagaimana pengalaman belajarmu? Ulasanmu membantu siswa lain memilih kelas yang tepat.'
                : `Bagikan pengalamanmu mengikuti "${courseTitle}".`}
            </p>

            <div className="flex justify-center gap-2 mb-5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(s)}
                  onMouseEnter={() => setHoverRating(s)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                  aria-label={`${s} bintang`}
                >
                  <Star
                    size={38}
                    className={
                      s <= (hoverRating || rating)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200'
                    }
                  />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ceritakan pengalaman belajarmu... (mis. materi paling membantu, gaya penyampaian instruktur)"
              className="w-full border-[1.5px] border-slate-200 rounded-2xl p-4 text-sm min-h-[110px] resize-y focus:outline-none focus:border-blue-500 mb-4"
            />

            {error && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 mb-4">
                {error}
              </p>
            )}

            <div className="flex items-center justify-center gap-3">
              {mode === 'celebration' && (
                <button
                  onClick={goToCertStep}
                  className="px-5 py-3 text-sm font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Lewati
                </button>
              )}
              <button
                onClick={submitReview}
                disabled={submitting}
                className="px-8 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-extrabold rounded-full shadow-lg shadow-blue-600/25 transition-all cursor-pointer flex items-center gap-2"
              >
                {submitting && <Loader2 size={15} className="animate-spin" />}
                {existingReview ? 'Simpan Perubahan' : 'Kirim Ulasan'}
              </button>
            </div>

            <p className="text-[11px] text-slate-400 font-medium text-center mt-4 leading-relaxed">
              Ulasan bersifat sukarela dan ditinjau admin sebelum tampil publik.
              {mode === 'celebration' && ' Sertifikat tidak dikunci di balik ulasan.'}
            </p>
          </>
        ) : (
          <>
            <div className="text-5xl mb-3 text-center">🏆</div>
            <h3 className="text-xl font-extrabold text-slate-900 text-center">
              Terima Kasih!
            </h3>
            <p className="text-sm text-slate-500 font-medium text-center mt-2 mb-5 leading-relaxed">
              Kelas selesai 100%. Sertifikat kelulusanmu sudah siap diterbitkan.
            </p>

            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 mb-5">
              <div className="text-xs text-slate-400 font-semibold">Sertifikat Kelulusan</div>
              <div className="text-[15px] font-extrabold text-slate-900 mt-1 leading-snug">{courseTitle}</div>
              <div className="text-xs text-slate-400 font-medium mt-1">Diterbitkan oleh EduFlow &bull; Terverifikasi publik</div>
            </div>

            {error && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 mb-4">
                {error}
              </p>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={onClose}
                className="px-5 py-3 text-sm font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Nanti saja
              </button>
              <button
                onClick={claimCertificate}
                disabled={claiming}
                className="px-8 py-3 text-white text-sm font-extrabold rounded-full shadow-lg transition-all cursor-pointer flex items-center gap-2 disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg,#d97706,#b45309)', boxShadow: '0 8px 20px rgba(217,119,6,.35)' }}
              >
                {claiming ? <Loader2 size={15} className="animate-spin" /> : <Trophy size={15} />}
                Klaim Sertifikat
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
