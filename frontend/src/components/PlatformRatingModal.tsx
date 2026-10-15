import React, { useEffect, useState } from 'react';
import { Heart, X, Star, Lock, Check } from 'lucide-react';
import api from '@/lib/api';

const LABELS = ['', 'Buruk', 'Kurang', 'Cukup', 'Bagus', 'Luar biasa!'];

interface Props {
  onSubmitted: () => void;
  onDismissed: () => void;
}

export default function PlatformRatingModal({ onSubmitted, onDismissed }: Props) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Kunci scroll background + tutup dengan Escape
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void handleDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismiss = async () => {
    try {
      await api.post('/platform-rating/dismiss');
    } catch {
      /* abaikan - tetap tutup modal */
    }
    onDismissed();
  };

  const handleSubmit = async () => {
    if (rating < 1 || sending) return;
    setSending(true);
    try {
      await api.post('/platform-rating', { rating, comment: comment.trim() || undefined });
      setSent(true);
      setTimeout(onSubmitted, 2200);
    } catch {
      setSending(false);
    }
  };

  const lit = hover || rating;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <style>{`@keyframes pr-pop{from{opacity:0;transform:scale(.96) translateY(10px)}to{opacity:1;transform:none}}`}</style>
      <div className="absolute inset-0 bg-[#0B2447]/50 backdrop-blur-[2px]" onClick={() => void handleDismiss()} />
      <div
        className="relative w-full max-w-[440px] bg-white rounded-3xl shadow-2xl p-6 sm:p-8 max-h-[90dvh] overflow-y-auto"
        style={{ animation: 'pr-pop .35s cubic-bezier(.2,.9,.3,1.15)' }}
        role="dialog"
        aria-modal="true"
        aria-label="Rating aplikasi IndoAcademy"
      >
        {!sent ? (
          <>
            <button
              onClick={() => void handleDismiss()}
              aria-label="Tutup"
              className="absolute top-3 right-3 w-11 h-11 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 flex items-center justify-center transition"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
            <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3.5 py-1.5 mb-4">
              <Heart size={15} />
              Terima kasih sudah bergabung!
            </span>
            <h3 className="text-xl font-extrabold text-[#0B2447] tracking-tight leading-[1.5] mb-2">
              Bagaimana pengalamanmu memakai platform IndoAcademy?
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed mb-5">
              Bagikan ulasanmu mengenai performa aplikasi ini, mulai dari kemudahan navigasi, kecepatan sistem,
              hingga kelengkapan fiturnya.
            </p>
            <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setRating(i)}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(0)}
                  className="p-1.5 transition-transform hover:scale-110"
                  aria-label={`${i} bintang`}
                >
                  <Star size={36} fill={lit >= i ? '#F59E0B' : '#E2E8F0'} strokeWidth={0} />
                </button>
              ))}
            </div>
            <p className="text-center text-[13px] font-bold text-amber-500 h-5 mb-3">{LABELS[lit]}</p>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Ceritakan lebih detail (opsional)&#8230;"
              className="w-full border-[1.5px] border-slate-200 rounded-2xl p-3 text-base sm:text-sm min-h-[84px] outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 resize-y mb-4 text-slate-800 placeholder:text-slate-300"
            />
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                onClick={() => void handleDismiss()}
                className="sm:flex-[.6] rounded-2xl py-3.5 text-sm font-bold text-slate-500 hover:bg-slate-100 transition"
              >
                Nanti Saja
              </button>
              <button
                onClick={() => void handleSubmit()}
                disabled={rating < 1 || sending}
                className="sm:flex-1 rounded-2xl py-3.5 text-sm font-extrabold text-white bg-gradient-to-br from-blue-600 to-blue-800 shadow-lg shadow-blue-600/30 hover:-translate-y-px transition disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
              >
                {sending ? 'Mengirim…' : 'Kirim Rating'}
              </button>
            </div>
            <p className="mt-4 text-center text-xs text-slate-300 flex items-center justify-center gap-1.5">
              <Lock size={13} /> Penilaian ini hanya muncul sekali
            </p>
          </>
        ) : (
          <div className="text-center py-4">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <Check size={30} className="text-green-600" strokeWidth={2.5} />
            </div>
            <h4 className="text-lg font-extrabold text-[#0B2447] mb-2">Terima kasih!</h4>
            <p className="text-sm text-slate-500 leading-relaxed">
              Masukanmu sangat berarti untuk membuat IndoAcademy lebih baik.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
