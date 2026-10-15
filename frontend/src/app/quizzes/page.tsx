'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import { Clock, Target, RotateCcw, Play, ClipboardList } from 'lucide-react';

interface Quiz {
  id: string;
  title: string;
  timer: number | null;
  passingGrade: number;
  maxAttempts: number;
  courseId: string;
  course?: { id: string; title: string };
}

function errMsg(err: any): string {
  const m = err?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  return 'Terjadi kesalahan. Coba lagi.';
}

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        const res = await api.get('/quizzes');
        setQuizzes(res.data || []);
      } catch (err: any) {
        setError(errMsg(err));
      } finally {
        setLoading(false);
      }
    };
    fetchQuizzes();
  }, []);

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Kuis Saya</h1>
          <p className="text-slate-500 text-sm mt-1">
            Kuis dari kelas yang kamu ikuti. Kerjakan dengan jujur — soal dinilai otomatis oleh server.
          </p>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-5 text-sm">
            {error}
          </div>
        )}

        {!loading && !error && quizzes.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <ClipboardList className="w-7 h-7 text-indigo-500" />
            </div>
            <h2 className="font-bold text-slate-900 mb-1">Belum ada kuis</h2>
            <p className="text-slate-500 text-sm">
              Kuis akan muncul di sini setelah kamu terdaftar di kelas yang memiliki kuis.
            </p>
            <Link
              href="/kelas"
              className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition"
            >
              Lihat Kelas Saya
            </Link>
          </div>
        )}

        {!loading && !error && quizzes.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {quizzes.map((q) => (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500 mb-1">
                  {q.course?.title || 'Kuis'}
                </div>
                <h2 className="font-bold text-slate-900 text-lg leading-snug mb-3">{q.title}</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-slate-500 mb-4">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    {q.timer ? `${q.timer} menit` : 'Tanpa batas waktu'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Target className="w-4 h-4" />
                    Lulus ≥ {q.passingGrade}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <RotateCcw className="w-4 h-4" />
                    {q.maxAttempts}x percobaan
                  </span>
                </div>
                <Link
                  href={`/quizzes/${q.id}/play`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition"
                >
                  <Play className="w-4 h-4" />
                  Mulai Kuis
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
