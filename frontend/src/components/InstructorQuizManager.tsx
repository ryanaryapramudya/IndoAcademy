'use client';

import React, { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Plus, Trash2, X, Clock, Target, RotateCcw,
  ClipboardList, ChevronDown, ChevronUp, Check,
} from 'lucide-react';

interface Quiz {
  id: string;
  title: string;
  timer: number | null;
  passingGrade: number;
  maxAttempts: number;
  courseId: string;
  course?: { id: string; title: string };
}

interface Course {
  id: string;
  title: string;
}

interface AnswerForm {
  answerText: string;
  isCorrect: boolean;
}

interface QuestionForm {
  questionText: string;
  questionType: 'multiple_choice' | 'checkbox' | 'true_false' | 'essay';
  points: number;
  explanation: string;
  answers: AnswerForm[];
}

const QUESTION_TYPES = [
  { value: 'multiple_choice', label: 'Pilihan ganda' },
  { value: 'checkbox', label: 'Pilihan ganda (bisa >1)' },
  { value: 'true_false', label: 'Benar / Salah' },
  { value: 'essay', label: 'Essay' },
];

function errMsg(err: any): string {
  const m = err?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (typeof m === 'string') return m;
  return 'Terjadi kesalahan. Coba lagi.';
}

function blankQuestion(): QuestionForm {
  return {
    questionText: '',
    questionType: 'multiple_choice',
    points: 10,
    explanation: '',
    answers: [
      { answerText: '', isCorrect: false },
      { answerText: '', isCorrect: false },
    ],
  };
}

export default function InstructorQuizManager() {
  const { user, loading: authLoading } = useAuth();

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [timer, setTimer] = useState('');
  const [passingGrade, setPassingGrade] = useState('75');
  const [maxAttempts, setMaxAttempts] = useState('3');
  const [questions, setQuestions] = useState<QuestionForm[]>([blankQuestion()]);

  const fetchData = async () => {
    try {
      const [qRes, cRes] = await Promise.all([api.get('/quizzes'), api.get('/courses')]);
      setQuizzes(qRes.data || []);
      const list = Array.isArray(cRes.data) ? cRes.data : cRes.data?.data || [];
      setCourses(list.map((c: any) => ({ id: c.id, title: c.title })));
    } catch (err: any) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user && ['instructor', 'tenant_admin'].includes(user.role)) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const updateQuestion = (qi: number, patch: Partial<QuestionForm>) => {
    setQuestions((prev) => prev.map((q, i) => (i === qi ? { ...q, ...patch } : q)));
  };

  const changeType = (qi: number, t: QuestionForm['questionType']) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qi) return q;
        if (t === 'true_false') {
          return { ...q, questionType: t, answers: [{ answerText: 'Benar', isCorrect: false }, { answerText: 'Salah', isCorrect: false }] };
        }
        if (t === 'essay') {
          return { ...q, questionType: t, answers: [] };
        }
        if (q.questionType === 'essay' || q.questionType === 'true_false') {
          return { ...q, questionType: t, answers: [{ answerText: '', isCorrect: false }, { answerText: '', isCorrect: false }] };
        }
        return { ...q, questionType: t, answers: q.answers.map((a) => ({ ...a, isCorrect: false })) };
      })
    );
  };

  const toggleCorrect = (qi: number, ai: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qi) return q;
        const single = q.questionType === 'multiple_choice' || q.questionType === 'true_false';
        return {
          ...q,
          answers: q.answers.map((a, j) => ({ ...a, isCorrect: single ? j === ai && !a.isCorrect : j === ai ? !a.isCorrect : a.isCorrect })),
        };
      })
    );
  };

  const validateForm = (): string | null => {
    if (!title.trim()) return 'Judul kuis wajib diisi.';
    if (!courseId) return 'Pilih course untuk kuis ini.';
    if (questions.length === 0) return 'Tambahkan minimal 1 soal.';
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) return `Soal ${i + 1}: teks soal wajib diisi.`;
      if (q.questionType === 'essay') continue;
      const filled = q.answers.filter((a) => a.answerText.trim() !== '');
      if (filled.length < 2) return `Soal ${i + 1}: minimal 2 pilihan jawaban.`;
      const correct = filled.filter((a) => a.isCorrect).length;
      if ((q.questionType === 'multiple_choice' || q.questionType === 'true_false') && correct !== 1) {
        return `Soal ${i + 1}: harus ada tepat 1 jawaban benar.`;
      }
      if (q.questionType === 'checkbox' && correct < 1) {
        return `Soal ${i + 1}: minimal 1 jawaban benar.`;
      }
    }
    return null;
  };

  const handleSubmit = async () => {
    const v = validateForm();
    if (v) {
      setFormError(v);
      return;
    }
    setFormError('');
    setFormSuccess('');
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        courseId,
        timer: timer ? parseInt(timer, 10) : undefined,
        passingGrade: parseInt(passingGrade, 10) || 75,
        maxAttempts: parseInt(maxAttempts, 10) || 3,
        questions: questions.map((q, i) => ({
          questionText: q.questionText.trim(),
          questionType: q.questionType,
          points: q.points || 10,
          explanation: q.explanation.trim() || undefined,
          order: i,
          answers: q.questionType === 'essay' ? [] : q.answers.filter((a) => a.answerText.trim() !== '').map((a) => ({ answerText: a.answerText.trim(), isCorrect: a.isCorrect })),
        })),
      };
      await api.post('/quizzes', payload);
      setFormSuccess('Kuis berhasil dibuat.');
      setTitle('');
      setCourseId('');
      setTimer('');
      setPassingGrade('75');
      setMaxAttempts('3');
      setQuestions([blankQuestion()]);
      setShowForm(false);
      fetchData();
    } catch (err: any) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, quizTitle: string) => {
    if (!window.confirm(`Hapus kuis "${quizTitle}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      await api.delete(`/quizzes/${id}`);
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
    } catch (err: any) {
      alert(errMsg(err));
    }
  };

  return (
      <div>
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">Kelola Kuis</h3>
            <p className="text-slate-500 text-sm mt-1">Buat dan kelola kuis untuk course yang kamu ampu.</p>
          </div>
          <button
            onClick={() => { setShowForm((s) => !s); setFormError(''); setFormSuccess(''); }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Tutup Form' : 'Buat Kuis'}
          </button>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-4 text-sm mb-5">{error}</div>}
        {formSuccess && <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl p-4 text-sm mb-5">{formSuccess}</div>}

        {showForm && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
            <h2 className="font-bold text-slate-900 mb-4">Kuis Baru</h2>
            {formError && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm mb-4">{formError}</div>}

            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Judul Kuis</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="cth: Kuis Bab 1 — Pengenalan"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Course</label>
                <select value={courseId} onChange={(e) => setCourseId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
                  <option value="">— Pilih course —</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Timer (menit, opsional)</label>
                <input value={timer} onChange={(e) => setTimer(e.target.value.replace(/[^0-9]/g, ''))} placeholder="cth: 30"
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Batas Lulus</label>
                <input value={passingGrade} onChange={(e) => setPassingGrade(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Maks. Percobaan</label>
                <input value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
            </div>

            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 text-sm">Soal ({questions.length})</h3>
              <button onClick={() => setQuestions((p) => [...p, blankQuestion()])}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800">
                <Plus className="w-3.5 h-3.5" /> Tambah Soal
              </button>
            </div>

            <div className="space-y-4">
              {questions.map((q, qi) => (
                <div key={qi} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-extrabold text-slate-500">SOAL {qi + 1}</span>
                    <button onClick={() => setQuestions((p) => p.filter((_, i) => i !== qi))}
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-500 hover:text-red-700">
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  </div>
                  <textarea value={q.questionText} onChange={(e) => updateQuestion(qi, { questionText: e.target.value })}
                    rows={2} placeholder="Tulis soal..."
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                  <div className="grid sm:grid-cols-3 gap-3 mb-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tipe</label>
                      <select value={q.questionType} onChange={(e) => changeType(qi, e.target.value as QuestionForm['questionType'])}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
                        {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Poin</label>
                      <input value={q.points} onChange={(e) => updateQuestion(qi, { points: parseInt(e.target.value.replace(/[^0-9]/g, ''), 10) || 0 })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Pembahasan (opsional)</label>
                      <input value={q.explanation} onChange={(e) => updateQuestion(qi, { explanation: e.target.value })} placeholder="Penjelasan jawaban..."
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                    </div>
                  </div>

                  {q.questionType !== 'essay' && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        Jawaban — tandai yang benar {q.questionType === 'checkbox' ? '(bisa lebih dari satu)' : '(tepat satu)'}
                      </span>
                      {q.answers.map((a, ai) => (
                        <div key={ai} className="flex items-center gap-2">
                          <button
                            onClick={() => toggleCorrect(qi, ai)}
                            title="Tandai sebagai jawaban benar"
                            className={`flex-shrink-0 w-8 h-8 rounded-lg border flex items-center justify-center transition ${a.isCorrect ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 text-transparent hover:border-emerald-400'}`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <input
                            value={a.answerText}
                            onChange={(e) => setQuestions((prev) => prev.map((qq, i) => i === qi ? { ...qq, answers: qq.answers.map((aa, j) => j === ai ? { ...aa, answerText: e.target.value } : aa) } : qq))}
                            placeholder={`Pilihan ${ai + 1}`}
                            disabled={q.questionType === 'true_false'}
                            className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                          />
                          {q.questionType !== 'true_false' && (
                            <button
                              onClick={() => setQuestions((prev) => prev.map((qq, i) => i === qi ? { ...qq, answers: qq.answers.filter((_, j) => j !== ai) } : qq))}
                              className="flex-shrink-0 text-slate-300 hover:text-red-500 transition"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      {q.questionType !== 'true_false' && (
                        <button
                          onClick={() => updateQuestion(qi, { answers: [...q.answers, { answerText: '', isCorrect: false }] })}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 mt-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Tambah Pilihan
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button onClick={handleSubmit} disabled={saving}
              className="w-full mt-5 py-3 rounded-2xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition disabled:opacity-60">
              {saving ? 'Menyimpan...' : 'Simpan Kuis'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
          </div>
        ) : quizzes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <ClipboardList className="w-7 h-7 text-indigo-500" />
            </div>
            <h2 className="font-bold text-slate-900 mb-1">Belum ada kuis</h2>
            <p className="text-slate-500 text-sm">Klik "Buat Kuis" untuk membuat kuis pertama.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {quizzes.map((q) => (
              <div key={q.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <button
                  onClick={() => setExpanded((p) => ({ ...p, [q.id]: !p[q.id] }))}
                  className="w-full flex items-center justify-between gap-4 text-left"
                >
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                      {q.course?.title || 'Course'}
                    </div>
                    <h3 className="font-bold text-slate-900">{q.title}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 mt-1.5">
                      <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{q.timer ? `${q.timer} mnt` : 'Tanpa timer'}</span>
                      <span className="inline-flex items-center gap-1"><Target className="w-3.5 h-3.5" />Lulus ≥ {q.passingGrade}</span>
                      <span className="inline-flex items-center gap-1"><RotateCcw className="w-3.5 h-3.5" />{q.maxAttempts}x</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(q.id, q.title); }}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      title="Hapus kuis"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {expanded[q.id] ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                  </div>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
  );
}