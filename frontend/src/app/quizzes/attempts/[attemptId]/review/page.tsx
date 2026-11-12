'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import { CheckCircle2, XCircle, ArrowLeft, BookOpen, MinusCircle } from 'lucide-react';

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

function errMsg(err: any): string {
  const m = err?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  return 'Terjadi kesalahan. Coba lagi.';
}

export default function QuizReviewPage() {
  const params = useParams();
  const attemptId = params.attemptId as string;

  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchReview = async () => {
      try {
        const res = await api.get(`/quizzes/attempts/${attemptId}/review`);
        setReview(res.data);
      } catch (err: any) {
        setError(errMsg(err));
      } finally {
        setLoading(false);
      }
    };
    fetchReview();
  }, [attemptId]);

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Link href="/quizzes" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-slate-800 mb-6 transition">
          <ArrowLeft className="w-4 h-4" /> Daftar Kuis
        </Link>

        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-5 text-sm">{error}</div>
        )}

        {!loading && !error && review && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">Pembahasan: {review.quiz.title}</h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-sm text-slate-500">Skor {Math.round(review.score)}</span>
                <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${review.isPassed ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                  {review.isPassed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  {review.isPassed ? `Lulus (≥ ${review.quiz.passingGrade})` : `Belum lulus (≥ ${review.quiz.passingGrade})`}
                </span>
                {review.isLate && (
                  <span className="inline-flex items-center text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-700">
                    Terlambat
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {review.details.map((d, idx) => (
                <div key={d.questionId} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-start gap-3 mb-4">
                    <span className={`flex-shrink-0 w-8 h-8 rounded-xl text-white text-sm font-extrabold flex items-center justify-center ${d.isCorrect ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                      {idx + 1}
                    </span>
                    <div className="pt-1">
                      <div className="font-semibold text-slate-900 leading-relaxed [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_table]:w-full [&_table]:border-collapse [&_table]:text-base [&_table]:font-normal [&_th]:border [&_td]:border [&_th]:border-slate-300 [&_td]:border-slate-300 [&_th]:px-3 [&_td]:px-3 [&_th]:py-2 [&_td]:py-2 [&_th]:bg-slate-100 [&_th]:text-left [&_th]:font-bold [&_td]:align-top dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700 dark:[&_th]:bg-slate-800" dangerouslySetInnerHTML={{ __html: d.question.questionText || '' }} />
                      <span className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-bold">
                        {d.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" /> Benar</span>
                        ) : d.question.questionType === 'essay' ? (
                          <span className="inline-flex items-center gap-1 text-slate-400"><MinusCircle className="w-3.5 h-3.5" /> Essay — dinilai manual</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-500"><XCircle className="w-3.5 h-3.5" /> Salah</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {d.question.questionType === 'essay' ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Jawabanmu</span>
                      {d.textAnswer || <span className="italic text-slate-400">Tidak dijawab</span>}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {d.question.answers.map((a) => {
                        const isUserPick = d.selectedAnswerId === a.id;
                        const cls = a.isCorrect
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                          : isUserPick
                            ? 'border-red-400 bg-red-50 text-red-900'
                            : 'border-slate-200 text-slate-500';
                        return (
                          <div key={a.id} className={`flex items-center gap-3 border rounded-xl px-4 py-2.5 text-sm ${cls}`}>
                            {a.isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                            ) : isUserPick ? (
                              <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-slate-300 flex-shrink-0" />
                            )}
                            <span className={a.isCorrect || isUserPick ? 'font-semibold' : ''}>{a.answerText}</span>
                            {a.isCorrect && (
                              <span className="ml-auto text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">Kunci</span>
                            )}
                            {isUserPick && !a.isCorrect && (
                              <span className="ml-auto text-[10px] font-extrabold uppercase tracking-wider text-red-400">Pilihanmu</span>
                            )}
                          </div>
                        );
                      })}
                      {!d.selectedAnswerId && (
                        <p className="text-[11px] text-slate-400 italic">Kamu tidak menjawab soal ini.</p>
                      )}
                    </div>
                  )}

                  {d.question.explanation && (
                    <div className="mt-4 bg-indigo-50/60 border border-indigo-100 rounded-xl px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-indigo-500 mb-1">
                        <BookOpen className="w-3.5 h-3.5" /> Pembahasan
                      </span>
                      <p className="text-sm text-slate-700 leading-relaxed">{d.question.explanation}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
