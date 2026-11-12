'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import Link from 'next/link';
import { formatCourseLevel } from '@/lib/formatLevel';
import CategoryManager from '@/components/CategoryManager';
import { useAuth } from '@/context/AuthContext';
import { 
  BookOpen, 
  ExternalLink, 
  Users, 
  Layers, 
  Clock, 
  Sparkles, 
  Search, 
  Plus,
  PlayCircle
} from 'lucide-react';

interface CourseItem {
  id: string;
  title: string;
  slug: string;
  description?: string;
  level: string;
  estimatedDuration: number;
  visibility: string;
  category?: {
    name: string;
  };
  sections?: Array<{
    id: string;
    lessons: Array<any>;
  }>;
  _count?: {
    courseEnrollments: number;
  };
}

export default function AdminCoursesPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const res = await api.get('/courses');
      setCourses(res.data || []);
    } catch (err: any) {
      console.error('Gagal mengambil daftar kursus:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const filteredCourses = courses.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.category?.name && c.category.name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto pb-10">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-2xl">
                <BookOpen size={24} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Katalog Kursus Bootcamp
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">
                  Daftar seluruh silabus, kurikulum pembelajaran, dan materi yang diselenggarakan oleh institusi Anda.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/instructor/courses"
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2 cursor-pointer"
            >
              <Plus size={16} />
              <span>Buka Curriculum Builder</span>
            </Link>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center justify-between bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari kursus atau kategori..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:outline-indigo-500"
            />
          </div>
          <span className="text-xs font-bold text-slate-500 hidden sm:inline">
            Total: {courses.length} Kursus
          </span>
        </div>

        {/* Kelola Kategori Bidang Keahlian (master global — super_admin) */}
        {user?.role === 'super_admin' && <CategoryManager />}

        {/* Courses Grid */}
        {loading ? (
          <div className="py-16 text-center text-slate-400 font-medium">Memuat katalog kursus...</div>
        ) : filteredCourses.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-3xl border border-slate-200/90 p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <BookOpen size={24} />
            </div>
            <h4 className="text-base font-bold text-slate-800">Belum ada kursus terdaftar</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Buat materi dan kurikulum pertama menggunakan tombol &quot;Buka Curriculum Builder&quot;.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const totalLessons = course.sections
                ? course.sections.reduce((acc, sec) => acc + (sec.lessons?.length || 0), 0)
                : 0;

              return (
                <div
                  key={course.id}
                  className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-xl">
                        {course.category?.name || 'Program Bootcamp'}
                      </span>
                      <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-xl">
                        {formatCourseLevel(course.level)}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-slate-900 text-base leading-snug line-clamp-2">
                      {course.title}
                    </h3>

                    {course.description && (
                      <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                        {course.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium pt-2">
                      <span className="flex items-center gap-1">
                        <Layers size={13} className="text-slate-400" />
                        {course.sections?.length || 0} Modul ({totalLessons} Materi)
                      </span>
                      <span>&bull;</span>
                      <span className="flex items-center gap-1">
                        <Users size={13} className="text-slate-400" />
                        {course._count?.courseEnrollments || 0} Siswa
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Link
                      href={`/courses/${course.id}`}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5"
                    >
                      <PlayCircle size={14} />
                      <span>Masuk Kelas</span>
                    </Link>

                    <Link
                      href="/instructor/courses"
                      className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-extrabold transition-colors flex items-center gap-1"
                    >
                      <span>Edit Silabus</span>
                      <ExternalLink size={12} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
