'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { formatCourseLevel } from '@/lib/formatLevel';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import {
  BookOpen,
  Video,
  FileText,
  HelpCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  Check,
  Play,
  Award,
} from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  slug: string;
  type: string;
  duration: number;
  isPreview: boolean;
}

interface Section {
  id: string;
  title: string;
  lessons: Lesson[];
}

interface CourseDetail {
  id: string;
  tenantId: string;
  title: string;
  slug: string;
  description: string | null;
  level: string;
  estimatedDuration: number;
  prerequisites: string[] | null;
  learningObjectives: string[] | null;
  trailerYoutubeId?: string | null;
  sections: Section[];
}

export default function CourseDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const courseSlug = params.courseSlug as string;
  
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [openSections, setOpenSections] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    const fetchCourseDetail = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
        const res = await axios.get(`${apiUrl}/public/tenants/slug/${slug}/courses/${courseSlug}`);
        setCourse(res.data);
        
        // Secara default buka section pertama
        if (res.data.sections && res.data.sections.length > 0) {
          setOpenSections({ [res.data.sections[0].id]: true });
        }
      } catch (err) {
        console.error('Gagal memuat detail kelas:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    if (slug && courseSlug) {
      fetchCourseDetail();
    }
  }, [slug, courseSlug]);

  const toggleSection = (sectionId: string) => {
    setOpenSections(prev => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <svg className="animate-spin h-8 w-8 text-indigo-500" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }

  if (error || !course) {
    return (
      <main className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-rose-500 mb-2">Kelas Tidak Ditemukan</h1>
        <p className="text-slate-400 mb-6 max-w-md">Kelas yang Anda cari tidak tersedia atau belum dipublikasikan oleh Mentor.</p>
        <Link href={`/b/${slug}`} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg">
          Kembali ke Beranda
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Header Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 sticky top-0 z-50 backdrop-blur-md px-6 md:px-12 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href={`/b/${slug}`} className="text-xs font-bold text-slate-400 hover:text-white transition-colors flex items-center gap-2">
            <span>← Kembali ke Akademi</span>
          </Link>
          <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full uppercase tracking-wider">
            Akses Bebas Gratis
          </span>
        </div>
      </header>

      {/* Main Grid Layout */}
      <main className="max-w-6xl mx-auto py-12 px-6 md:px-12 grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
        {/* Left: Course Details */}
        <div className="lg:col-span-2 space-y-10">
          <div className="space-y-4">
            <span className="px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-xs font-bold uppercase tracking-wider">
              {formatCourseLevel(course.level)}
            </span>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight">
              {course.title}
            </h1>
            {course.description ? (
              <div
                className="text-slate-300 text-sm md:text-base leading-relaxed font-medium prose prose-invert max-w-none"
                dangerouslySetInnerHTML={{ __html: course.description }}
              />
            ) : (
              <p className="text-slate-300 text-sm md:text-base leading-relaxed font-medium">
                Pahami materi terstruktur ini secara komprehensif mulai dari dasar hingga tingkat lanjut.
              </p>
            )}
          </div>

          {/* Poin Utama Kelas */}
          {course.learningObjectives && course.learningObjectives.length > 0 && (
            <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-3xl space-y-4 shadow-xl">
              <h2 className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                <span>Poin Utama Kelas</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs md:text-sm text-slate-300 font-medium pt-1">
                {course.learningObjectives.map((obj, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} strokeWidth={3.5} />
                    </div>
                    <span className="leading-snug text-slate-200">{obj}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Target Kelas */}
          {course.prerequisites && course.prerequisites.length > 0 && (
            <div className="bg-slate-900/60 border border-slate-800 p-6 md:p-8 rounded-3xl space-y-4 shadow-xl">
              <h2 className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                <span>Target Kelas</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs md:text-sm text-slate-300 font-medium pt-1">
                {course.prerequisites.map((req, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} strokeWidth={3.5} />
                    </div>
                    <span className="leading-snug text-slate-200">{req}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Syllabus Section */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-white">Silabus Kurikulum Belajar</h2>
            <div className="space-y-3">
              {course.sections.map((section, idx) => {
                const isOpen = openSections[section.id];
                return (
                  <div key={section.id} className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden">
                    <button
                      onClick={() => toggleSection(section.id)}
                      className="w-full flex items-center justify-between p-5 text-left font-bold text-sm md:text-base text-white hover:bg-slate-800/20 transition-all cursor-pointer"
                    >
                      <div className="flex gap-3">
                        <span className="text-indigo-400 font-extrabold">Section {idx + 1}</span>
                        <span>{section.title}</span>
                      </div>
                      <svg
                        className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-800/80 bg-slate-950/40 divide-y divide-slate-850/60 px-5">
                        {section.lessons.map((lesson) => (
                          <div key={lesson.id} className="py-4 flex justify-between items-center gap-4 text-xs md:text-sm text-slate-300">
                            <div className="flex items-center gap-3">
                              <span className="text-slate-400">
                                {lesson.type === 'video' ? (
                                  <Video size={16} className="text-indigo-400" />
                                ) : lesson.type === 'assignment' ? (
                                  <FileText size={16} className="text-amber-400" />
                                ) : lesson.type === 'quiz' ? (
                                  <HelpCircle size={16} className="text-purple-400" />
                                ) : (
                                  <BookOpen size={16} className="text-sky-400" />
                                )}
                              </span>
                              <span className="font-semibold text-white">{lesson.title}</span>
                            </div>
                            <div className="flex items-center gap-4 flex-shrink-0">
                              <span className="text-slate-500 text-xs font-bold inline-flex items-center gap-1">
                                <Clock size={13} /> {Math.round(lesson.duration / 60)} mnt
                              </span>
                              {lesson.isPreview && (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-400 font-bold uppercase tracking-wide">
                                  Preview Gratis
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Enrollment Widget & Trailer */}
        <div className="space-y-6">
          {course.trailerYoutubeId && (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-200 flex items-center gap-2 uppercase tracking-wide">
                  <Play size={14} className="text-rose-500 fill-rose-500" />
                  <span>Trailer & Cuplikan Kelas</span>
                </span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-md">
                  Preview
                </span>
              </div>
              <div className="relative aspect-video w-full rounded-xl overflow-hidden shadow-lg bg-black border border-slate-700/80">
                <iframe
                  src={`https://www.youtube.com/embed/${course.trailerYoutubeId}`}
                  title="Trailer Kelas"
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div>
              <span className="text-emerald-400 text-xs font-extrabold uppercase tracking-wider block">Akses Pembelajaran</span>
              <div className="text-3xl font-black text-white mt-1 flex items-center gap-2">
                <span>100% GRATIS</span>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800/80 text-xs md:text-sm text-slate-300 font-medium">
              <div className="flex justify-between">
                <span className="text-slate-500">Estimasi Waktu:</span>
                <span className="font-bold text-white">{Math.round(course.estimatedDuration / 60)} Jam Belajar</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tingkatan:</span>
                <span className="font-bold text-white uppercase">{formatCourseLevel(course.level)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sertifikat Kelulusan:</span>
                <span className="font-bold text-white">Ya, Tersedia</span>
              </div>
            </div>

            {joinError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-3 rounded-xl text-xs font-bold">
                {joinError}
              </div>
            )}
            <button
              onClick={async () => {
                if (!isAuthenticated) {
                  router.push(`/register?next=${encodeURIComponent(`/b/${slug}/kelas/${courseSlug}`)}`);
                  return;
                }
                try {
                  setJoining(true);
                  setJoinError(null);
                  await api.post(`/courses/${course.id}/self-enroll`);
                  router.push('/dashboard');
                } catch (err: any) {
                  setJoinError(err.response?.data?.message || 'Gagal mengikuti kelas.');
                } finally {
                  setJoining(false);
                }
              }}
              disabled={joining}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-xl py-3 px-4 font-bold text-sm shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all text-center block cursor-pointer"
            >
              {joining ? 'Memproses...' : 'Ikuti Kelas Gratis'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
