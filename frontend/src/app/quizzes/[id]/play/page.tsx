'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import { Clock, CheckCircle2, XCircle, ArrowLeft, FileText } from 'lucide-react';

interface Answer {
  id: string;
  answerText: string;
}

interface Question {
  id: string;
  questionText: string;
  questionType: string;
  points: number;
  answers: Answer[];
}

interface Quiz {
  id: string;
  title: string;
  timer: number | null;
  passingGrade: number;
  maxAttempts: number;
  questions: Question[];
}

interface AttemptResult {
  id: string;
  score: number;
  isPassed: boolean;
  isLate?: boolean;
}

function errMsg(err: any): string {
  const m = err?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  return 'Terjadi kesalahan. Coba lagi.';
}

export default function QuizPlayPage() {
  const params = useParams();
  const router = useRouter();
  const quizId = params.id as string;

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [essays, setEssays] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [phase, setPhase] = useState<'loading' | 'playing' | 'submitting' | 'result' | 'error'>('loading');
  const [error, setError] = useState('');
  const [result, setResult] = useState<AttemptResult | null>(null);
  const submittedRef = useRef(false);

  const doSubmit = useCallback(
    async (qid: string, currentQuiz: Quiz, currentAttemptId: string, sel: Record<string, string[]>, esc: Record<string, string>) => {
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
        setResult(res.data);
        setPhase('result');
      } catch (err: any) {
        submittedRef.current = false;
        setError(errMsg(err));
        setPhase('error');
      }
    },
    []
  );

  useEffect(() => {
    const init = async () => {
      try {
        const quizRes = await api.get(`/quizzes/${quizId}/play`);
        const q: Quiz = quizRes.data;
        setQuiz(q);
        const startRes = await api.post(`/quizzes/${quizId}/start`);
        setAttemptId(startRes.data.id);
        if (q.timer && q.timer > 0) {
          setSecondsLeft(q.timer * 60);
        }
        setPhase('playing');
      } catch (err: any) {
        setError(errMsg(err));
        setPhase('error');
      }
    };
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizId]);

  useEffect(() => {
    if (secondsLeft === null || phase !== 'playing') return;
    if (secondsLeft <= 0) {
      if (quiz && attemptId) doSubmit(quizId, quiz, attemptId, selections, essays);
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => (s !== null ? s - 1 : s)), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, phase, quiz, attemptId, quizId, selections, essays, doSubmit]);

  const toggleSelect = (questionId: string, answerId: string, multi: boolean) => {
    setSelections((prev) => {
      const cur = prev[questionId] || [];
      if (multi) {
        return { ...prev, [questionId]: cur.includes(answerId) ? cur.filter((x) => x !== answerId) : [...cur, answerId] };
      }
      return { ...prev, [questionId]: [answerId] };
    });
  };

  const fmtTime = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  };

  const answeredCount = quiz ? quiz.questions.filter((q) => (selections[q.id]?.length || 0) > 0 || (essays[q.id] || '').trim() !== '').length : 0;

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto px-4 py-8">
        {phase === 'loading' && (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
            <p className="text-sm text-slate-500">Menyiapkan kuis...</p>
          </div>
        )}

        {phase === 'error' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-50 flex items-center justify-center">
              <XCircle className="w-7 h-7 text-red-500" />
            </div>
            <h2 className="font-bold text-slate-900 mb-2">Tidak bisa memulai kuis</h2>
            <p className="text-slate-500 text-sm mb-6">{error}</p>
            <div className="flex gap-3 justify-center">
              <Link href="/quizzes" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition">
                <ArrowLeft className="w-4 h-4" /> Kembali
              </Link>
              <button onClick={() => router.refresh()} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition">
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        {(phase === 'playing' || phase === 'submitting') && quiz && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-5 sticky top-4 z-10">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <h1 className="font-extrabold text-slate-900 tracking-tight">{quiz.title}</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {answeredCount}/{quiz.questions.length} soal terjawab · Lulus ≥ {quiz.passingGrade}
                  </p>
                </div>
                {secondsLeft !== null && (
                  <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm ${secondsLeft < 300 ? 'bg-red-50 text-red-600' : 'bg-indigo-50 text-indigo-600'}`}>
                    <Clock className="w-4 h-4" />
                    {fmtTime(secondsLeft)}
                  </div>
                )}
              </div>
              <div className="mt-3 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${quiz.questions.length ? (answeredCount / quiz.questions.length) * 100 : 0}%` }} />
              </div>
            </div>

            <div className="space-y-4">
              {quiz.questions.map((q, idx) => (
                <div key={q.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-start gap-3 mb-4">
                    <span className="flex-shrink-0 w-8 h-8 rounded-xl bg-indigo-600 text-white text-sm font-extrabold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div className="font-semibold text-slate-900 leading-relaxed pt-1 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_table]:w-full [&_table]:border-collapse [&_table]:text-base [&_table]:font-normal [&_th]:border [&_td]:border [&_th]:border-slate-300 [&_td]:border-slate-300 [&_th]:px-3 [&_td]:px-3 [&_th]:py-2 [&_td]:py-2 [&_th]:bg-slate-100 [&_th]:text-left [&_th]:font-bold [&_td]:align-top dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700 dark:[&_th]:bg-slate-800" dangerouslySetInnerHTML={{ __html: q.questionText || '' }} />
                  </div>

                  {q.questionType === 'essay' ? (
                    <textarea
                      value={essays[q.id] || ''}
                      onChange={(e) => setEssays((p) => ({ ...p, [q.id]: e.target.value }))}
                      rows={4}
                      placeholder="Tulis jawabanmu di sini..."
                      className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  ) : (
                    <div className="space-y-2">
                      {q.answers.map((a) => {
                        const picked = (selections[q.id] || []).includes(a.id);
                        return (
                          <label
                            key={a.id}
                            className={`flex items-center gap-3 border rounded-xl px-4 py-3 text-sm cursor-pointer transition ${picked ? 'border-indigo-500 bg-indigo-50 font-semibold text-indigo-900' : 'border-slate-200 hover:border-slate-300 text-slate-700'}`}
                          >
                            <input
                              type={q.questionType === 'checkbox' ? 'checkbox' : 'radio'}
                              name={`q-${q.id}`}
                              checked={picked}
                              onChange={() => toggleSelect(q.id, a.id, q.questionType === 'checkbox')}
                              className="w-4 h-4 accent-indigo-600"
                            />
                            <span>{a.answerText}</span>
                          </label>
                        );
                      })}
                      {q.questionType === 'checkbox' && (
                        <p className="text-[11px] text-slate-400">Bisa pilih lebih dari satu jawaban.</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => attemptId && doSubmit(quizId, quiz, attemptId, selections, essays)}
              disabled={phase === 'submitting'}
              className="w-full mt-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition disabled:opacity-60"
            >
              {phase === 'submitting' ? 'Mengirim jawaban...' : 'Kumpulkan Jawaban'}
            </button>
            <p className="text-center text-xs text-slate-400 mt-3">
              Jawaban dinilai otomatis oleh server setelah dikumpulkan.
            </p>
          </>
        )}

        {phase === 'result' && result && quiz && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
            <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${result.isPassed ? 'bg-emerald-50' : 'bg-amber-50'}`}>
              {result.isPassed ? <CheckCircle2 className="w-9 h-9 text-emerald-500" /> : <FileText className="w-9 h-9 text-amber-500" />}
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 mb-1">Skor: {Math.round(result.score)}</h2>
            <p className={`font-bold text-sm mb-2 ${result.isPassed ? 'text-emerald-600' : 'text-amber-600'}`}>
              {result.isPassed ? `Lulus! Melewati batas ${quiz.passingGrade}.` : `Belum lulus. Batas kelulusan ${quiz.passingGrade}.`}
            </p>
            {result.isLate && (
              <p className="mb-2">
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-black uppercase tracking-wider">
                  Terlambat
                </span>
              </p>
            )}
            <p className="text-slate-500 text-sm mb-8">{quiz.title}</p>
            <div className="flex gap-3 justify-center flex-wrap">
              <Link
                href={`/quizzes/attempts/${result.id}/review`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition"
              >
                Lihat Pembahasan
              </Link>
              <Link href="/quizzes" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition">
                <ArrowLeft className="w-4 h-4" /> Daftar Kuis
              </Link>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
