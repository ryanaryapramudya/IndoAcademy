"use client";
import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '@/lib/api';
import { Clock, XCircle, MinusCircle, PlayCircle, RotateCcw, Target, List, ChevronDown, HelpCircle } from 'lucide-react';

// Runner kuis inline di lesson — implementasi mockup kuis-interaktif-mockup.html (full).
// Struktur mengikuti mockup persis:
// - Layar awal = SATU kartu: header biru menyatu dengan bodi putih (singlecard).
// - Layar main/loading/error = headcard biru terpisah + kartu-kartu putih (jeda 20px).
// - Header biru dirender runner (kartu header player di CoursePageClient sudah dihapus).
// - Jumlah soal dari questionsCount (backend: _count di list kuis; tanpa schema baru).
// - Status hasil mengikuti struktur mockup (label + skor 56px + status 16px), teksnya
//   disesuaikan ke passingGrade API (mockup berdataset KKM 100%, produksi bisa 75%).

interface RunnerAnswer {
  id: string;
  answerText: string;
}

interface RunnerQuestion {
  id: string;
  questionText: string;
  questionType: string;
  points: number;
  answers: RunnerAnswer[];
}

interface PlayQuiz {
  id: string;
  title: string;
  timer: number | null;
  passingGrade: number;
  maxAttempts: number;
  questions: RunnerQuestion[];
}

interface RunnerQuizMeta {
  id: string;
  title: string;
  timer?: number | null;
  passingGrade: number;
  maxAttempts: number;
  dueDate?: string | null;
  latePolicy?: string;
  questionsCount?: number;
  allowRetryAfterComplete?: boolean;
}

interface RunnerAttempt {
  quizId: string;
  score: number;
  isPassed: boolean;
  status: string;
  submittedAt?: string | null;
  isLate?: boolean;
  // Ada di runtime (findLearnerAttempts mengembalikan row penuh), tapi tidak dideklarasi
  // di state player — opsional supaya tidak memaksa perubahan tipe di player.
  id?: string;
  attemptNumber?: number;
  createdAt?: string | null;
}

interface AttemptResult {
  id: string;
  score: number;
  isPassed: boolean;
  isLate?: boolean;
}

interface ReviewAnswer {
  id: string;
  answerText: string;
  isCorrect: boolean;
}

interface ReviewDetail {
  questionId: string;
  selectedAnswerId: string | null;
  textAnswer: string | null;
  isCorrect: boolean;
  question: {
    id: string;
    questionText: string;
    questionType: string;
    explanation: string | null;
    answers: ReviewAnswer[];
  };
  selectedAnswer: { id: string; answerText: string } | null;
}

interface Review {
  id: string;
  score: number;
  isPassed: boolean;
  isLate?: boolean;
  quiz: { title: string; passingGrade: number };
  details: ReviewDetail[];
}

interface LessonQuizRunnerProps {
  quiz: RunnerQuizMeta;
  attempts: RunnerAttempt[];
  isDarkMode: boolean;
  onAttemptsChange: (attempts: RunnerAttempt[]) => void;
  lessonCompleted?: boolean;
  onQuizComplete?: () => void;
}

function errMsg(err: any): string {
  const m = err?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  return 'Terjadi kesalahan. Coba lagi.';
}

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function fmtDate(d?: string | null): string {
  if (!d) return '—';
  const t = new Date(d);
  if (Number.isNaN(t.getTime())) return '—';
  return t.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function LessonQuizRunner({ quiz, attempts, isDarkMode, onAttemptsChange, lessonCompleted, onQuizComplete }: LessonQuizRunnerProps) {
  const [playQuiz, setPlayQuiz] = useState<PlayQuiz | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [essays, setEssays] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'playing' | 'submitting' | 'error'>('idle');
  const [error, setError] = useState('');
  const [lastResult, setLastResult] = useState<AttemptResult | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [cur, setCur] = useState(0);
  const [reviewCur, setReviewCur] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showAttempts, setShowAttempts] = useState(false);
  const [showNextNote, setShowNextNote] = useState(false);
  const submittedRef = useRef(false);

  const cardCls = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200/80 text-slate-900';
  const subCls = isDarkMode ? 'text-slate-300' : 'text-slate-600';
  const metaCls = isDarkMode ? 'text-slate-400' : 'text-slate-500';
  const trackCls = isDarkMode ? 'bg-slate-800' : 'bg-[#e2e8f0]';
  const warnCls = isDarkMode ? 'bg-amber-950/50 border-amber-900 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-800';
  const btnBase = 'px-7 py-3.5 text-base font-extrabold rounded-full transition cursor-pointer';
  const blueBtn = 'bg-[#2B4BFF] text-white shadow-[0_8px_20px_rgba(43,75,255,0.35)] hover:bg-[#1f3ad1]';
  const ghostBtn = 'bg-white text-slate-900 border-[1.5px] border-slate-300 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700';
  const greenBtn = 'bg-[#16a34a] text-white shadow-[0_8px_20px_rgba(22,163,74,0.35)] hover:bg-[#15803d]';

  const used = attempts.length;
  const quotaLeft = quiz.maxAttempts > 0 ? quiz.maxAttempts - used : Number.POSITIVE_INFINITY;
  const quotaExhausted = quotaLeft <= 0;
  const inProgress = attempts.find((a) => a.status === 'in_progress');
  // Attempt berjalan yang dilanjutkan tombol "Lanjutkan": yang TERBARU (createdAt
  // terbaru, tie-break attemptNumber terbesar). Jawaban lama tidak tersimpan di
  // server, jadi lanjutkan = menjawab ulang dari awal pada attempt yang sama.
  const runningAttempt = attempts
    .filter((a) => a.status === 'in_progress')
    .sort((a, b) => {
      const t = new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      return t !== 0 ? t : (b.attemptNumber ?? 0) - (a.attemptNumber ?? 0);
    })[0];
  const lastDone = attempts
    .filter((a) => a.status === 'completed')
    .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime())[0];
  const last = lastResult ?? lastDone;
  const passed = last?.isPassed === true;
  const reviewAttemptId = lastResult?.id ?? lastDone?.id ?? null;
  const lessonDone = Boolean(lessonCompleted) || completed;
  const retryAfterCompleteLocked = lessonDone && quiz.allowRetryAfterComplete === false;
  const dueText = quiz.dueDate
    ? new Date(quiz.dueDate).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : null;
  const lateText = quiz.latePolicy === 'reject'
    ? 'Jawaban terlambat ditolak.'
    : 'Jawaban terlambat tetap diterima dan ditandai Terlambat.';
  const sortedAttempts = [...attempts].sort((a, b) => (a.attemptNumber ?? 0) - (b.attemptNumber ?? 0));

  const doSubmit = useCallback(
    async (currentQuiz: PlayQuiz, currentAttemptId: string, sel: Record<string, string[]>, esc: Record<string, string>) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setPhase('submitting');
      try {
        const answers: { questionId: string; selectedAnswerId?: string; textAnswer?: string }[] = [];
        for (const q of currentQuiz.questions) {
          if (q.questionType === 'checkbox') {
            const picked = sel[q.id] || [];
            if (picked.length === 0) {
              answers.push({ questionId: q.id });
            } else {
              for (const aId of picked) answers.push({ questionId: q.id, selectedAnswerId: aId });
            }
          } else if (q.questionType === 'essay') {
            answers.push({ questionId: q.id, textAnswer: esc[q.id] || '' });
          } else {
            answers.push({ questionId: q.id, selectedAnswerId: (sel[q.id] || [])[0] });
          }
        }
        const res = await api.post(`/quizzes/attempts/${currentAttemptId}/submit`, { answers });
        // Hasil digabung ke layar awal (bukan layar hasil terpisah): skor/isPassed dari server.
        setLastResult(res.data as AttemptResult);
        setReview(null);
        setShowReview(false);
        setReviewCur(0);
        setPhase('idle');
        setPlayQuiz(null);
        setAttemptId(null);
        setSelections({});
        setEssays({});
        setSecondsLeft(null);
        submittedRef.current = false;
        api.get('/quizzes/attempts/student')
          .then((r) => { onAttemptsChange(r.data || []); })
          .catch(() => {});
      } catch (err: any) {
        submittedRef.current = false;
        setError(errMsg(err));
        setPhase('error');
      }
    },
    [onAttemptsChange]
  );

  useEffect(() => {
    if (secondsLeft === null || phase !== 'playing') return;
    if (secondsLeft <= 0) {
      if (playQuiz && attemptId) doSubmit(playQuiz, attemptId, selections, essays);
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => (s !== null ? s - 1 : s)), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, phase, playQuiz, attemptId, selections, essays, doSubmit]);

  const toggleSelect = (questionId: string, answerId: string, multi: boolean) => {
    setSelections((prev) => {
      const cur = prev[questionId] || [];
      if (multi) {
        return { ...prev, [questionId]: cur.includes(answerId) ? cur.filter((x) => x !== answerId) : [...cur, answerId] };
      }
      return { ...prev, [questionId]: [answerId] };
    });
  };

  const handleStart = async () => {
    setError('');
    setPhase('loading');
    setCur(0);
    setShowReview(false);
    try {
      const quizRes = await api.get(`/quizzes/${quiz.id}/play`);
      const q: PlayQuiz = quizRes.data as PlayQuiz;
      setPlayQuiz(q);
      const startRes = await api.post(`/quizzes/${quiz.id}/start`);
      setAttemptId(startRes.data.id as string);
      if (q.timer && q.timer > 0) {
        setSecondsLeft(q.timer * 60);
      } else {
        setSecondsLeft(null);
      }
      submittedRef.current = false;
      setPhase('playing');
    } catch (err: any) {
      setError(errMsg(err));
      setPhase('error');
    }
  };

  // Lanjutkan attempt yang sedang berjalan: TANPA POST /start baru (kuota tidak
  // bertambah, tidak menambah attempt). Soal di-fetch ulang, jawaban mulai kosong,
  // timer diulang dari awal (server tidak menegakkan timer).
  const handleResume = async () => {
    const target = runningAttempt;
    if (!target?.id) return;
    setError('');
    setPhase('loading');
    setCur(0);
    setSelections({});
    setEssays({});
    setShowReview(false);
    try {
      const quizRes = await api.get(`/quizzes/${quiz.id}/play`);
      const q: PlayQuiz = quizRes.data as PlayQuiz;
      setPlayQuiz(q);
      setAttemptId(target.id);
      if (q.timer && q.timer > 0) {
        setSecondsLeft(q.timer * 60);
      } else {
        setSecondsLeft(null);
      }
      submittedRef.current = false;
      setPhase('playing');
    } catch (err: any) {
      setError(errMsg(err));
      setPhase('error');
    }
  };

  const backToIdle = () => {
    submittedRef.current = false;
    setPhase('idle');
    setPlayQuiz(null);
    setAttemptId(null);
    setSelections({});
    setEssays({});
    setSecondsLeft(null);
    setShowReview(false);
    setReviewError('');
    setError('');
  };

  const toggleReview = async () => {
    if (showReview) {
      setShowReview(false);
      return;
    }
    if (review && review.id === reviewAttemptId) {
      setShowReview(true);
      return;
    }
    if (!reviewAttemptId) return;
    setReviewLoading(true);
    setReviewError('');
    try {
      const res = await api.get(`/quizzes/attempts/${reviewAttemptId}/review`);
      setReview(res.data as Review);
      setReviewCur(0);
      setShowReview(true);
    } catch (err: any) {
      setReviewError(errMsg(err));
    } finally {
      setReviewLoading(false);
    }
  };

  const markComplete = () => {
    setCompleted(true);
    if (onQuizComplete) onQuizComplete();
  };

  const headerInner = (
    <>
      <div className="flex items-center justify-center gap-3">
        <HelpCircle className="h-11 w-11 flex-none text-white" strokeWidth={2} />
        <h1 className="m-0 text-[32px] font-black leading-tight tracking-[-0.5px]">Kuis</h1>
      </div>
      <p className="mt-2.5 text-center text-base font-medium leading-[1.5] opacity-95">Jawab dengan baik dan benar, penilaian otomatis oleh server</p>
    </>
  );
  const headerTop = <div className="bg-[#2B4BFF] px-7 py-8 text-white">{headerInner}</div>;
  const headerCard = <div className="rounded-3xl bg-[#2B4BFF] px-7 py-8 text-white shadow-[0_10px_30px_rgba(43,75,255,0.30)]">{headerInner}</div>;

  if (phase === 'idle') {
    return (
      <div className={`overflow-hidden rounded-3xl border shadow-sm ${cardCls}`}>
        {headerTop}
        <div className="p-7">
          <div className={`rounded-2xl border px-[18px] py-[6px] ${isDarkMode ? 'bg-slate-800/60 border-slate-800' : 'bg-[#f8fafc] border-slate-200'}`}>
            {quiz.questionsCount !== undefined && (
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-[13px] text-base last:border-b-0 dark:border-slate-800">
                <span className={`flex items-center gap-2.5 font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}><List size={18} className="flex-none text-slate-400" /> Jumlah soal</span>
                <span className="font-extrabold">{quiz.questionsCount} soal</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-[13px] text-base last:border-b-0 dark:border-slate-800">
              <span className={`flex items-center gap-2.5 font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}><Clock size={18} className="flex-none text-slate-400" /> Waktu pengerjaan</span>
              <span className="font-extrabold">{quiz.timer ? `${quiz.timer} menit` : 'Tanpa batas waktu'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-[13px] text-base last:border-b-0 dark:border-slate-800">
              <span className={`flex items-center gap-2.5 font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}><Target size={18} className="flex-none text-slate-400" /> Batas lolos</span>
              <span className="font-extrabold">{quiz.passingGrade}%</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-[13px] text-base last:border-b-0 dark:border-slate-800">
              <span className={`flex items-center gap-2.5 font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}><RotateCcw size={18} className="flex-none text-slate-400" /> Percobaan</span>
              <span className="font-extrabold">{quiz.maxAttempts > 0 ? `Maks. ${quiz.maxAttempts}x · Terpakai ${used}` : 'Tanpa batas'}</span>
            </div>
            {dueText && (
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-[13px] text-base last:border-b-0 dark:border-slate-800">
                <span className={`flex items-center gap-2.5 font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}><Clock size={18} className="flex-none text-slate-400" /> Tenggat</span>
                <span className="font-extrabold text-right">{dueText} · {lateText}</span>
              </div>
            )}
          </div>

          <div className={`mt-6 overflow-hidden rounded-[14px] border ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
            <button
              type="button"
              onClick={() => setShowAttempts((v) => !v)}
              className={`flex w-full items-center justify-between px-[18px] py-[14px] text-base font-extrabold transition cursor-pointer ${isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-50'}`}
            >
              <span>Detail Percobaan</span>
              <span className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#2B4BFF]/10 px-2.5 py-1 text-[13px] font-extrabold text-[#2B4BFF]">{attempts.length} percobaan</span>
                <ChevronDown size={18} className={`text-[#2B4BFF] transition-transform ${showAttempts ? 'rotate-180' : ''}`} />
              </span>
            </button>
            {showAttempts && (
              <div>
                {sortedAttempts.length === 0 ? (
                  <p className="border-t border-slate-200 px-[18px] py-[13px] text-sm text-slate-500 dark:border-slate-800">Belum ada percobaan.</p>
                ) : sortedAttempts.map((a, idx) => {
                  const n = a.attemptNumber ?? idx + 1;
                  const done = a.status === 'completed';
                  return (
                    <div key={a.id ?? `${a.quizId}-${idx}`} className="flex items-center justify-between gap-3 border-t border-slate-200 px-[18px] py-[13px] dark:border-slate-800">
                      <div>
                        <p className="text-base font-extrabold">Percobaan {n}</p>
                        <p className={`mt-0.5 text-sm font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{done ? fmtDate(a.submittedAt) : `Dimulai ${fmtDate(a.createdAt)}`}</p>
                      </div>
                      {done ? (
                        <div className="text-center">
                          <p className="mb-1 text-base font-extrabold">Skor {Math.round(a.score)}</p>
                          <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-extrabold whitespace-nowrap ${a.isPassed ? 'bg-[#dcfce7] text-[#16a34a]' : 'bg-[#fee2e2] text-[#dc2626]'}`}>
                            {a.isPassed ? 'Lulus' : 'Belum lulus'}
                          </span>
                          {a.isLate && (
                            <span className="ml-1 inline-flex items-center rounded-full bg-[#fef3c7] px-2.5 py-1 text-[13px] font-extrabold whitespace-nowrap text-[#b45309]">Terlambat</span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#fef3c7] px-2.5 py-1 text-[13px] font-extrabold whitespace-nowrap text-[#b45309]">Sedang berjalan</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {inProgress && (
            <div className={`mt-4 rounded-xl border px-4 py-3 text-xs font-bold ${warnCls}`}>
              {runningAttempt && !last
                ? 'Ada percobaan yang belum selesai. Lanjutkan percobaan tersebut — jawaban sebelumnya tidak tersimpan, jadi kamu menjawab ulang dari awal.'
                : 'Ada percobaan yang belum selesai. Percobaan itu tetap dihitung dalam kuota — memulai yang baru akan membuat percobaan tambahan.'}
            </div>
          )}

          {last && (
            <div className="mt-6 border-t border-slate-200 pt-6 text-center dark:border-slate-800">
              <p className={`m-0 text-sm font-extrabold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>HASIL TERAKHIR</p>
              <p className="my-2 text-[56px] font-black leading-none tracking-[-0.03em]">{Math.round(last.score)}</p>
              <p className={`m-0 text-base font-extrabold ${passed ? 'text-[#16a34a] dark:text-green-400' : 'text-[#dc2626] dark:text-red-400'}`}>
                {passed ? `Lulus! Melewati batas ${quiz.passingGrade}%.` : `Belum lulus. Batas kelulusan ${quiz.passingGrade}%.`}
              </p>
              {last.isLate && (
                <p className="mt-2">
                  <span className="inline-flex items-center rounded-full bg-[#fef3c7] px-2.5 py-1 text-[13px] font-extrabold whitespace-nowrap text-[#b45309]">Terlambat</span>
                </p>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {passed && reviewAttemptId && (
              <button onClick={toggleReview} disabled={reviewLoading} className={`inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-default ${btnBase} ${greenBtn}`}>
                {reviewLoading ? 'Memuat...' : showReview ? 'Sembunyikan Jawaban' : 'Lihat Jawaban'}
              </button>
            )}
            {runningAttempt && !last ? (
              <button onClick={handleResume} className={`inline-flex items-center gap-2 ${btnBase} ${blueBtn}`}>
                <PlayCircle size={16} /> Lanjutkan
              </button>
            ) : !quotaExhausted && (
              last ? (
                retryAfterCompleteLocked ? null : (
                  <button onClick={handleStart} className={`inline-flex items-center gap-2 ${btnBase} ${ghostBtn}`}>
                    <RotateCcw size={15} /> Coba Lagi
                  </button>
                )
              ) : (
                <button onClick={handleStart} className={`inline-flex items-center gap-2 ${btnBase} ${blueBtn}`}>
                  <PlayCircle size={16} /> Mulai Kuis
                </button>
              )
            )}
            {lessonDone ? (
              <button disabled className={`px-7 py-3.5 text-base font-extrabold rounded-full opacity-40 cursor-not-allowed ${blueBtn}`}>✓ Complete</button>
            ) : passed ? (
              <button onClick={markComplete} className={`${btnBase} ${blueBtn}`}>Complete</button>
            ) : null}
          </div>
          {quotaExhausted && !passed && !lessonDone && !(runningAttempt && !last) && (
            <p className={`mt-4 text-center text-xs font-bold ${metaCls}`}>Kuota percobaan habis ({used}/{quiz.maxAttempts}).</p>
          )}
          {reviewError && (
            <p className={`mt-4 text-center text-sm font-bold ${isDarkMode ? 'text-red-300' : 'text-red-600'}`}>{reviewError}</p>
          )}

          {lessonDone && (
            <div className="mt-5 text-center">

              <button onClick={() => setShowNextNote(true)} className={`${btnBase} ${blueBtn}`}>Lanjut ke Materi Berikutnya →</button>
              {showNextNote && (
                <p className="mt-3 text-[13px] text-slate-500">Di player nyata: otomatis pindah ke materi berikutnya, kecuali materi itu terkunci gating tugas.</p>
              )}
            </div>
          )}

          {showReview && review && (
            <div className="mt-6">
              <div className="mb-[10px] flex items-center gap-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
                <span>Pertanyaan {reviewCur + 1} dari {review.details.length}</span>
              </div>
              <div className={`h-2 overflow-hidden rounded-full ${trackCls}`}>
                <div className="h-full rounded-full bg-[#2B4BFF] transition-all" style={{ width: `${review.details.length ? ((reviewCur + 1) / review.details.length) * 100 : 0}%` }} />
              </div>
              {(() => {
                const d = review.details[reviewCur];
                if (!d) return null;
                return (
                  <div className="mt-4 text-left">
                    <div className="mb-[14px] flex items-center justify-between gap-3">
                      <span className="inline-block rounded-full bg-[#2B4BFF] px-[18px] py-2 text-sm font-extrabold text-white">Pertanyaan {reviewCur + 1}</span>
                      {d.isCorrect ? (
                        <span className="inline-flex items-center rounded-full bg-[#dcfce7] px-3 py-[5px] text-[13px] font-extrabold whitespace-nowrap text-[#15803d] dark:bg-emerald-950 dark:text-emerald-300">✓ Benar</span>
                      ) : d.question.questionType === 'essay' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400"><MinusCircle className="h-3.5 w-3.5" /> Essay — dinilai manual</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#fee2e2] px-3 py-[5px] text-[13px] font-extrabold whitespace-nowrap text-[#dc2626] dark:bg-red-950 dark:text-red-300">✗ Salah</span>
                      )}
                    </div>
                    <div className="mb-6 text-[30px] font-black leading-[1.25] tracking-[-0.02em] [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_p]:leading-[1.25] [&_table]:w-full [&_table]:border-collapse [&_table]:text-base [&_table]:font-normal [&_th]:border [&_td]:border [&_th]:border-slate-300 [&_td]:border-slate-300 [&_th]:px-3 [&_td]:px-3 [&_th]:py-2 [&_td]:py-2 [&_th]:bg-slate-100 [&_th]:text-left [&_th]:font-bold [&_td]:align-top dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700 dark:[&_th]:bg-slate-800" dangerouslySetInnerHTML={{ __html: d.question.questionText || '' }} />
                    {d.question.questionType === 'essay' ? (
                      <div className={`mt-3 rounded-xl border px-4 py-3 text-sm ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Jawabanmu</span>
                        {d.textAnswer || <span className="italic text-slate-400">Tidak dijawab</span>}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {d.question.answers.map((a) => {
                          const isUserPick = d.selectedAnswerId === a.id;
                          const isPickCorrect = isUserPick && a.isCorrect;
                          const isPickWrong = isUserPick && !a.isCorrect;
                          const rowCls = isPickCorrect
                            ? (isDarkMode ? 'border-emerald-500 bg-emerald-950/50 font-bold text-slate-100' : 'border-[#16a34a] bg-[#f0fdf4] font-bold text-slate-900')
                            : isPickWrong
                              ? (isDarkMode ? 'border-red-400 bg-red-950/50 font-bold text-slate-100' : 'border-[#dc2626] bg-[#fef2f2] font-bold text-slate-900')
                              : a.isCorrect
                                ? (isDarkMode ? 'border-emerald-500 bg-emerald-950/50 text-slate-100' : 'border-[#16a34a] bg-[#f0fdf4] text-slate-900')
                                : (isDarkMode ? 'border-slate-700 bg-slate-900 text-slate-400' : 'border-[#e2e8f0] bg-white text-slate-900');
                          const radioCls = isUserPick
                            ? (a.isCorrect ? 'border-[#16a34a] dark:border-emerald-500' : 'border-[#dc2626] dark:border-red-400')
                            : 'border-[#cbd5e1] dark:border-slate-600';
                          const dotCls = a.isCorrect ? 'bg-[#16a34a] dark:bg-emerald-500' : 'bg-[#dc2626] dark:bg-red-400';
                          return (
                            <div key={a.id} className={`flex items-center gap-3.5 rounded-[14px] border-[1.5px] px-[18px] py-4 text-base font-medium ${rowCls}`}>
                              <span className={`flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full border-2 ${radioCls}`}>
                                {isUserPick && <span className={`block h-[11px] w-[11px] rounded-full ${dotCls}`} />}
                              </span>
                              <span>{a.answerText}</span>
                              {isPickCorrect && <span className="ml-auto text-xs font-extrabold whitespace-nowrap text-[#15803d] dark:text-emerald-400">Jawabanmu ✓</span>}
                              {isPickWrong && <span className="ml-auto text-xs font-extrabold whitespace-nowrap text-[#dc2626] dark:text-red-400">Jawabanmu</span>}
                              {!isUserPick && a.isCorrect && <span className="ml-auto text-xs font-extrabold whitespace-nowrap text-[#15803d] dark:text-emerald-400">Jawaban benar ✓</span>}
                            </div>
                          );
                        })}
                        {!d.selectedAnswerId && (
                          <p className="text-[11px] italic text-slate-400">Kamu tidak menjawab soal ini.</p>
                        )}
                      </div>
                    )}
                    {d.question.explanation && (
                      <div className="mt-[14px] rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-[14px] text-left text-sm leading-[1.6] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <b className="mb-1 block">Pembahasan</b>
                        {d.question.explanation}
                      </div>
                    )}
                  </div>
                );
              })()}
              <div className="mt-4 flex justify-between gap-3">
                <button
                  onClick={() => setReviewCur((c) => Math.max(0, c - 1))}
                  style={{ visibility: reviewCur === 0 ? 'hidden' : 'visible' }}
                  className={`${btnBase} ${ghostBtn}`}
                >
                  ← Sebelumnya
                </button>
                <button
                  onClick={() => setReviewCur((c) => Math.min(review.details.length - 1, c + 1))}
                  style={{ visibility: reviewCur >= review.details.length - 1 ? 'hidden' : 'visible' }}
                  className={`${btnBase} ${blueBtn}`}
                >
                  Selanjutnya →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'loading') {
    return (
      <div className="space-y-5">
        {headerCard}
        <div className={`flex flex-col items-center justify-center gap-3 rounded-3xl border p-8 shadow-sm ${cardCls}`}>
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#2B4BFF]" />
          <p className={`text-sm ${subCls}`}>Menyiapkan kuis...</p>
        </div>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="space-y-5">
        {headerCard}
        <div className={`rounded-3xl border p-6 text-center shadow-sm sm:p-8 ${cardCls}`}>
          <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${isDarkMode ? 'bg-red-950/60' : 'bg-red-50'}`}>
            <XCircle className="h-7 w-7 text-red-500" />
          </div>
          <h3 className="mb-2 font-bold">Terjadi kendala</h3>
          <p className={`mb-6 text-sm ${subCls}`}>{error}</p>
          <button
            onClick={backToIdle}
            className={`${btnBase} ${blueBtn}`}
          >
            Kembali
          </button>
        </div>
      </div>
    );
  }

  if ((phase === 'playing' || phase === 'submitting') && playQuiz) {
    const total = playQuiz.questions.length;
    const q = total ? playQuiz.questions[Math.min(cur, total - 1)] : null;
    const answeredCount = playQuiz.questions.filter((qq) => (selections[qq.id]?.length || 0) > 0 || (essays[qq.id] || '').trim() !== '').length;
    const timerPillCls = secondsLeft !== null && secondsLeft < 300
      ? (isDarkMode ? 'bg-red-950/60 text-red-300' : 'bg-red-50 text-red-600')
      : (isDarkMode ? 'bg-[#2B4BFF]/25 text-white' : 'bg-[#2B4BFF]/10 text-[#2B4BFF]');
    const currentAnswered = q ? ((selections[q.id]?.length || 0) > 0 || (essays[q.id] || '').trim() !== '') : true;
    return (
      <div className="space-y-5">
        {headerCard}
        <div className={`sticky top-4 z-10 rounded-3xl border p-7 shadow-sm ${cardCls}`}>
          <div className="flex items-center gap-3">
            <div className="flex flex-1 items-center justify-between gap-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
              <span>Pertanyaan {total ? cur + 1 : 0} dari {total}</span>
              <span>{answeredCount} / {total} dijawab</span>
            </div>
            {secondsLeft !== null && (
              <div className={`inline-flex flex-none items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${timerPillCls}`}>
                <Clock className="h-4 w-4" />
                {fmtTime(secondsLeft)}
              </div>
            )}
          </div>
          <div className="mt-[10px] h-2 overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-slate-800">
            <div className="h-full rounded-full bg-[#2B4BFF] transition-all" style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }} />
          </div>
        </div>

        {q && (
          <div className={`rounded-3xl border p-7 shadow-sm ${cardCls}`}>
            <span className="mb-[18px] inline-block rounded-full bg-[#2B4BFF] px-[18px] py-2 text-sm font-extrabold text-white">
              Pertanyaan {cur + 1}
            </span>
            <div className="mb-6 text-[30px] font-black leading-[1.25] tracking-[-0.02em] [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_p]:leading-[1.25] [&_table]:w-full [&_table]:border-collapse [&_table]:text-base [&_table]:font-normal [&_th]:border [&_td]:border [&_th]:border-slate-300 [&_td]:border-slate-300 [&_th]:px-3 [&_td]:px-3 [&_th]:py-2 [&_td]:py-2 [&_th]:bg-slate-100 [&_th]:text-left [&_th]:font-bold [&_td]:align-top dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700 dark:[&_th]:bg-slate-800" dangerouslySetInnerHTML={{ __html: q.questionText || '' }} />

            {q.questionType === 'essay' ? (
              <textarea
                value={essays[q.id] || ''}
                onChange={(e) => setEssays((p) => ({ ...p, [q.id]: e.target.value }))}
                rows={4}
                placeholder="Tulis jawabanmu di sini..."
                className={`w-full rounded-xl border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2B4BFF] focus:border-transparent ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500' : 'border-slate-200'}`}
              />
            ) : (
              <div className="space-y-3">
                {q.answers.map((a) => {
                  const picked = (selections[q.id] || []).includes(a.id);
                  const isCheckbox = q.questionType === 'checkbox';
                  const labelCls = picked
                    ? (isDarkMode ? 'border-[#2B4BFF] bg-[#2B4BFF]/25 font-bold text-white' : 'border-[#2B4BFF] bg-[#eef2ff] font-bold text-slate-900')
                    : (isDarkMode ? 'border-slate-700 bg-slate-900 hover:border-slate-600 text-slate-200' : 'border-[#e2e8f0] bg-white hover:border-[#cbd5e1] text-slate-900');
                  return (
                    <label
                      key={a.id}
                      className={`flex cursor-pointer items-center gap-3.5 rounded-[14px] border-[1.5px] px-[18px] py-4 text-base font-medium transition ${labelCls}`}
                    >
                      <input
                        type={isCheckbox ? 'checkbox' : 'radio'}
                        name={`q-${q.id}`}
                        checked={picked}
                        onChange={() => toggleSelect(q.id, a.id, isCheckbox)}
                        className="sr-only"
                      />
                      <span className={`flex h-[22px] w-[22px] flex-none items-center justify-center border-2 ${isCheckbox ? 'rounded-md' : 'rounded-full'} ${picked ? 'border-[#2B4BFF] bg-[#2B4BFF] text-white' : 'border-[#cbd5e1] dark:border-slate-600'}`}>
                        {picked && (isCheckbox ? (
                          <span className="text-[13px] font-black leading-none">✓</span>
                        ) : (
                          <span className="block h-[11px] w-[11px] rounded-full bg-white" />
                        ))}
                      </span>
                      <span>{a.answerText}</span>
                    </label>
                  );
                })}
                {q.questionType === 'checkbox' && (
                  <p className="text-[11px] text-slate-400">Bisa pilih lebih dari satu jawaban.</p>
                )}
              </div>
            )}
            <div className="mt-6 flex justify-between gap-3">
              <button
                onClick={() => setCur((c) => Math.max(0, c - 1))}
                style={{ visibility: cur === 0 ? 'hidden' : 'visible' }}
                className={`${btnBase} ${ghostBtn}`}
              >
                ← Sebelumnya
              </button>
              {total && cur < total - 1 ? (
                <button
                  onClick={() => setCur((c) => Math.min(total - 1, c + 1))}
                  disabled={!currentAnswered}
                  className={`disabled:opacity-40 disabled:cursor-not-allowed ${btnBase} ${blueBtn}`}
                >
                  Selanjutnya →
                </button>
              ) : (
                <button
                  onClick={() => attemptId && doSubmit(playQuiz, attemptId, selections, essays)}
                  disabled={phase === 'submitting'}
                  className={`disabled:opacity-60 ${btnBase} ${blueBtn}`}
                >
                  {phase === 'submitting' ? 'Mengirim jawaban...' : 'Kumpulkan Jawaban'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
