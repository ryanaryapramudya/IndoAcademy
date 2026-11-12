'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import LexkitEditor from '@/components/LexkitEditor';
import { formatCourseLevel } from '@/lib/formatLevel';
import {
  IconBookGradient,
  IconLearnersGradient,
  IconLayersGradient,
  IconClipboardReview,
  IconSparkleRadiant,
  IconGlobePublish,
  IconFolderDraft,
  IconVideoLesson,
  IconQuizTarget,
} from '@/components/PremiumIcons';
import {
  BookOpen,
  Plus,
  Edit3,
  Trash2,
  Folder,
  Video,
  FileText,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Sparkles,
  Globe,
  Layers,
  Tag,
  Lock,
  Eye,
  Upload,
  Star,
  Search,
  CheckCircle2,
  HelpCircle,
  CheckSquare,
  Archive,
  ShieldCheck,
  Target,
  Clock,
  Users,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Type,
  Link2,
  PenTool,
  Award,
  RotateCcw,
} from 'lucide-react';

interface Category {
  id: string;
  name: string;
}

interface Lesson {
  id: string;
  title: string;
  slug: string;
  type: string;
  description?: string;
  content?: string;
  videoYoutubeId?: string;
  duration: number;
  order: number;
}

interface Section {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
}

type CourseVisibility = 'public' | 'tenant' | 'private';

interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  level: string;
  estimatedDuration?: number;
  categoryId: string | null;
  thumbnailPath?: string;
  visibility?: CourseVisibility;
  _count?: {
    courseEnrollments?: number;
    enrollments?: number;
  };
  learningObjectives?: string[];
  prerequisites?: string[];
  category?: Category;
  sections?: Section[];
}

function resolveFileUrl(path?: string | null): string {
  if (!path) return '';
  return path.startsWith('http')
    ? path
    : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001'}${path}`;
}

export default function InstructorCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'published' | 'draft'>('all');

  // Modal & Form State Kelas
  const [showCourseModal, setShowCourseModal] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      return action === 'create' || action === 'edit';
    }
    return false;
  });
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [isManualSlug, setIsManualSlug] = useState(false);
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('beginner');
  const [categoryId, setCategoryId] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState<number>(12);

  // Poin Utama Kelas & Target Kelas
  const [learningObjectives, setLearningObjectives] = useState<string[]>([]);
  const [targetAudience, setTargetAudience] = useState<string[]>([]);

  // Multi-photo Upload (Max 6, Photo 1 = Thumbnail)
  const [photos, setPhotos] = useState<string[]>([]);

  // Status (Draft / Published / Archived)
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft');
  const [visibility, setVisibility] = useState<'public' | 'tenant' | 'private'>('public');

  const [formSubmitting, setFormSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Syllabus / Kurikulum Editor State
  const [activeCourseIdFromUrl, setActiveCourseIdFromUrl] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('courseId');
    }
    return null;
  });
  const [activeCourseForSyllabus, setActiveCourseForSyllabus] = useState<Course | null>(null);
  const [syllabusLoading, setSyllabusLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return Boolean(params.get('courseId'));
    }
    return false;
  });

  // Duration formatting helper
  const formatDurationDisplay = (minutes: number) => {
    if (!minutes || minutes <= 0) return '0 Menit';
    if (minutes < 60) return `${minutes} Menit`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (m === 0) return `${h} Jam`;
    return `${h} Jam ${m} Menit`;
  };

  // Form State Bab (Section)
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('editSectionId');
    }
    return null;
  });
  const [editingSectionTitle, setEditingSectionTitle] = useState('');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections(prev => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // Drag and drop & Reorder State
  const [draggedLesson, setDraggedLesson] = useState<{ sectionId: string; lessonId: string; index: number } | null>(null);
  const [dragOverLessonId, setDragOverLessonId] = useState<string | null>(null);

  const handleReorderLessons = async (sectionId: string, sourceIndex: number, targetIndex: number) => {
    if (sourceIndex === targetIndex || !activeCourseForSyllabus) return;

    const section = activeCourseForSyllabus.sections?.find(s => s.id === sectionId);
    if (!section || !section.lessons) return;

    const reorderedLessons = Array.from(section.lessons);
    const [movedLesson] = reorderedLessons.splice(sourceIndex, 1);
    reorderedLessons.splice(targetIndex, 0, movedLesson);

    // Optimistic UI update
    setActiveCourseForSyllabus(prev => {
      if (!prev || !prev.sections) return prev;
      return {
        ...prev,
        sections: prev.sections.map(s => {
          if (s.id === sectionId) {
            return { ...s, lessons: reorderedLessons };
          }
          return s;
        }),
      };
    });

    try {
      await api.put('/lessons/reorder', {
        lessonIds: reorderedLessons.map(l => l.id),
      });
    } catch (err) {
      console.error('Gagal memperbarui urutan materi:', err);
      setMessage({ type: 'error', text: 'Gagal memperbarui urutan materi.' });
      if (activeCourseForSyllabus?.id) {
        fetchSyllabusDetails(activeCourseForSyllabus.id);
      }
    }
  };

  const handleMoveLesson = (sectionId: string, lessonIndex: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? lessonIndex - 1 : lessonIndex + 1;
    const section = activeCourseForSyllabus?.sections?.find(s => s.id === sectionId);
    if (!section || !section.lessons) return;
    if (targetIndex < 0 || targetIndex >= section.lessons.length) return;
    handleReorderLessons(sectionId, lessonIndex, targetIndex);
  };

  const handleMoveSection = async (sectionIndex: number, direction: 'up' | 'down') => {
    if (!activeCourseForSyllabus || !activeCourseForSyllabus.sections) return;
    const targetIndex = direction === 'up' ? sectionIndex - 1 : sectionIndex + 1;
    if (targetIndex < 0 || targetIndex >= activeCourseForSyllabus.sections.length) return;

    const reorderedSections = Array.from(activeCourseForSyllabus.sections);
    const [movedSection] = reorderedSections.splice(sectionIndex, 1);
    reorderedSections.splice(targetIndex, 0, movedSection);

    setActiveCourseForSyllabus(prev => {
      if (!prev) return prev;
      return { ...prev, sections: reorderedSections };
    });

    try {
      await api.put('/lessons/sections/reorder', {
        sectionIds: reorderedSections.map(s => s.id),
      });
    } catch (err) {
      console.error('Gagal memperbarui urutan bab:', err);
      setMessage({ type: 'error', text: 'Gagal memperbarui urutan bab.' });
      if (activeCourseForSyllabus?.id) {
        fetchSyllabusDetails(activeCourseForSyllabus.id);
      }
    }
  };

  // Form State Materi (Lesson)
  const [activeAddLessonSectionId, setActiveAddLessonSectionId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('addLessonSectionId');
    }
    return null;
  });
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSlug, setLessonSlug] = useState('');
  const [lessonType, setLessonType] = useState('video');
  const [lessonDescription, setLessonDescription] = useState('');
  const [lessonContent, setLessonContent] = useState('');
  const [lessonYoutubeId, setLessonYoutubeId] = useState('');
  const [lessonDuration, setLessonDuration] = useState(10); // default 10 menit
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-type-dropdown]')) {
        setIsTypeDropdownOpen(false);
      }
    };
    if (isTypeDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isTypeDropdownOpen]);

  const LESSON_TYPE_OPTIONS = [
    {
      id: 'video',
      label: 'Video',
      icon: Video,
      color: 'text-rose-600',
      bg: 'bg-rose-50 border-rose-200/80',
    },
    {
      id: 'text',
      label: 'Artikel',
      icon: FileText,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 border-emerald-200/80',
    },
    {
      id: 'essay',
      label: 'Essay',
      icon: PenTool,
      color: 'text-blue-600',
      bg: 'bg-blue-50 border-blue-200/80',
    },
    {
      id: 'link',
      label: 'Tautan',
      icon: Link2,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50 border-indigo-200/80',
    },
    {
      id: 'quiz',
      label: 'Pilihan Ganda',
      icon: HelpCircle,
      color: 'text-purple-600',
      bg: 'bg-purple-50 border-purple-200/80',
    },
  ];

  const getCurrentLessonTypeId = () => {
    if (lessonType === 'video') return 'video';
    if (lessonType === 'text') return 'text';
    if (lessonType === 'quiz') return 'quiz';
    if (lessonType === 'assignment') {
      if (assignmentSubmissionType === 'url') return 'link';
      return 'essay';
    }
    return 'video';
  };

  const handleSelectLessonType = (typeId: string) => {
    if (typeId === 'video') {
      setLessonType('video');
    } else if (typeId === 'text') {
      setLessonType('text');
    } else if (typeId === 'quiz') {
      setLessonType('quiz');
    } else if (typeId === 'essay') {
      setLessonType('assignment');
      setAssignmentSubmissionType('text');
    } else if (typeId === 'link') {
      setLessonType('assignment');
      setAssignmentSubmissionType('url');
    }
    setIsTypeDropdownOpen(false);
  };

  // Quiz Specific State
  const [quizPassingGrade, setQuizPassingGrade] = useState<number>(75);
  const [quizTimerMinutes, setQuizTimerMinutes] = useState<number>(15);
  const [quizTimerEnabled, setQuizTimerEnabled] = useState<boolean>(true);
  const [quizAllowRetake, setQuizAllowRetake] = useState<boolean>(true);
  const [quizAllowRetryAfterComplete, setQuizAllowRetryAfterComplete] = useState<boolean>(true);
  const [quizMaxAttempts, setQuizMaxAttempts] = useState<number>(0); // 0 = Tanpa Batas, 1 = 1x, N = Nx
  const [quizDueDateEnabled, setQuizDueDateEnabled] = useState<boolean>(false);
  const [quizDueDate, setQuizDueDate] = useState<string>('');
  const [quizLatePolicy, setQuizLatePolicy] = useState<'accept-marked' | 'reject'>('accept-marked');
  const editLessonQuizReqRef = React.useRef(0);
  const [quizQuestions, setQuizQuestions] = useState<
    Array<{
      id?: string;
      questionText: string;
      options: string[];
      optionIds?: (string | null)[];
      correctOptionIndex: number;
      explanation?: string;
    }>
  >([]);


  const handleAddQuizQuestion = () => {
    setQuizQuestions(prev => [
      ...prev,
      {
        questionText: '',
        options: ['', '', '', ''],
        correctOptionIndex: 0,
        explanation: '',
      },
    ]);
  };

  const handleRemoveQuizQuestion = (index: number) => {
    setQuizQuestions(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateQuizQuestion = (index: number, field: string, value: any) => {
    setQuizQuestions(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      return updated;
    });
  };

  const handleUpdateQuizOption = (qIndex: number, oIndex: number, value: string) => {
    setQuizQuestions(prev => {
      const updated = [...prev];
      const options = [...updated[qIndex].options];
      options[oIndex] = value;
      updated[qIndex] = { ...updated[qIndex], options };
      return updated;
    });
  };

  const editorRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lessonContent === '' && editorRef.current) {
      editorRef.current.innerHTML = '';
    }
  }, [lessonContent]);

  // Helper Slugify
  const slugify = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    if (!isManualSlug) {
      setSlug(slugify(val));
    }
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const formatted = rawVal
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-');
    setSlug(formatted);
    if (formatted.trim() === '') {
      setIsManualSlug(false);
      if (title.trim()) {
        setSlug(slugify(title));
      }
    } else {
      setIsManualSlug(true);
    }
  };

  // Handlers for Key Points (Learning Objectives)
  const handleAddObjective = () => {
    setLearningObjectives(prev => [...prev, '']);
  };

  const handleUpdateObjective = (index: number, val: string) => {
    setLearningObjectives(prev => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const handleRemoveObjective = (index: number) => {
    setLearningObjectives(prev => prev.filter((_, i) => i !== index));
  };

  // Handlers for Target Kelas
  const handleAddAudience = () => {
    setTargetAudience(prev => [...prev, '']);
  };

  const handleUpdateAudience = (index: number, val: string) => {
    setTargetAudience(prev => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const handleRemoveAudience = (index: number) => {
    setTargetAudience(prev => prev.filter((_, i) => i !== index));
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingCourse(null);
    setTitle('');
    setSlug('');
    setIsManualSlug(false);
    setDescription('');
    setLearningObjectives([]);
    setTargetAudience([]);
    setLevel('beginner');
    setStatus('draft');
    setVisibility('public');
    setPhotos([]);
    setEstimatedDuration(12);
    setCategoryId('');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('action', 'create');
      url.searchParams.delete('editCourseId');
      url.searchParams.delete('courseId');
      window.history.pushState({}, '', url.toString());
    }
    setShowCourseModal(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (course: Course) => {
    setEditingCourse(course);
    setTitle(course.title);
    setSlug(course.slug);
    setIsManualSlug(true);
    setDescription(course.description || '');
    setLearningObjectives(
      Array.isArray(course.learningObjectives) ? (course.learningObjectives as string[]) : []
    );
    setTargetAudience(
      Array.isArray(course.prerequisites) ? (course.prerequisites as string[]) : []
    );
    setLevel(course.level || 'beginner');
    setCategoryId(course.categoryId || '');
    setEstimatedDuration(Math.round((course.estimatedDuration || 720) / 60) || 12);
    // Photos, Trailer & Status
    setPhotos(course.thumbnailPath ? [course.thumbnailPath] : []);
    setStatus(course.visibility === 'private' ? 'draft' : 'published');
    const existingVisibility = course.visibility;
    setVisibility(existingVisibility === 'public' || existingVisibility === 'tenant' || existingVisibility === 'private' ? existingVisibility : 'private');

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('action', 'edit');
      url.searchParams.set('editCourseId', course.id);
      url.searchParams.delete('courseId');
      window.history.pushState({}, '', url.toString());
    }
    setShowCourseModal(true);
  };

  const handleCloseCourseModal = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('action');
      url.searchParams.delete('editCourseId');
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    }
    setShowCourseModal(false);
    setEditingCourse(null);
  };

  // Upload handler for up to 6 photos
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remaining = 6 - photos.length;
    if (remaining <= 0) {
      alert('Maksimal 6 foto yang dapat diunggah.');
      return;
    }

    const newPhotos: string[] = [];
    const count = Math.min(files.length, remaining);
    for (let i = 0; i < count; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        if (uploadEvent.target?.result) {
          newPhotos.push(uploadEvent.target.result as string);
          if (newPhotos.length === count) {
            setPhotos((prev) => [...prev, ...newPhotos]);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMovePhoto = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= photos.length) return;
    setPhotos((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return updated;
    });
  };

  const handleSetPrimaryPhoto = (index: number) => {
    if (index === 0) return;
    setPhotos((prev) => {
      const next = [...prev];
      const target = next[index];
      next.splice(index, 1);
      next.unshift(target);
      return next;
    });
  };

  const fetchCourses = async () => {
    try {
      const response = await api.get('/courses');
      setCourses(response.data);
    } catch (err) {
      console.error('Gagal mengambil daftar kelas:', err);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/courses/categories');
      setCategories(response.data);
    } catch (err) {
      console.error('Gagal mengambil daftar kategori:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchCourses(), fetchCategories()]);
    setLoading(false);
  };

  useEffect(() => {
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const targetCid = params?.get('courseId');
    const action = params?.get('action');
    const editId = params?.get('editCourseId');

    // 1. Prioritas utama: jika ada courseId dari URL, LANGSUNG load silabus sekarang juga
    if (targetCid) {
      fetchSyllabusDetails(targetCid);
    } else if (action === 'create') {
      handleOpenCreateModal();
    } else if (action === 'edit' && editId) {
      api.get(`/courses/${editId}`).then(res => {
        if (res.data) handleOpenEditModal(res.data);
      }).catch(console.error);
    }

    // 2. Load daftar kelas & kategori secara asynchronous di latar belakang
    loadData();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const cid = params.get('courseId');
      const action = params.get('action');
      const editId = params.get('editCourseId');
      const addLessonSecId = params.get('addLessonSectionId');
      const editLessonIdParam = params.get('editLessonId');
      const editSecId = params.get('editSectionId');

      if (cid) {
        setActiveCourseIdFromUrl(cid);
        fetchSyllabusDetails(cid);
      } else if (action === 'create') {
        handleOpenCreateModal();
      } else if (action === 'edit' && editId) {
        api.get(`/courses/${editId}`).then(res => {
          if (res.data) handleOpenEditModal(res.data);
        }).catch(console.error);
      } else {
        setActiveCourseIdFromUrl(null);
        setActiveCourseForSyllabus(null);
        setShowCourseModal(false);
      }

      setActiveAddLessonSectionId(addLessonSecId);
      setEditingLessonId(editLessonIdParam);
      setEditingSectionId(editSecId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // --- SYLLABUS API CALLS ---
  const fetchSyllabusDetails = async (courseId: string) => {
    setSyllabusLoading(true);
    try {
      const response = await api.get(`/courses/${courseId}`);
      setActiveCourseForSyllabus(response.data);
      setActiveCourseIdFromUrl(courseId);
      if (typeof window !== 'undefined') {
        localStorage.setItem('eduflow_instructor_active_course_id', courseId);

        // Periksa apakah ada editLessonId / addLessonSectionId / editSectionId dari URL untuk di-restore
        const params = new URLSearchParams(window.location.search);
        const targetEditLessonId = params.get('editLessonId');
        if (targetEditLessonId && response.data?.sections) {
          let matchedLesson: Lesson | undefined;
          let matchedSectionId: string | undefined;
          for (const sec of response.data.sections) {
            const found = sec.lessons?.find((l: Lesson) => l.id === targetEditLessonId);
            if (found) {
              matchedLesson = found;
              matchedSectionId = sec.id;
              break;
            }
          }
          if (matchedLesson) {
            if (matchedSectionId) {
              setCollapsedSections(prev => ({ ...prev, [matchedSectionId!]: false }));
            }
            handleStartEditLesson(matchedLesson);
            setTimeout(() => {
              const el = document.getElementById(`lesson-editor-${targetEditLessonId}`);
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 300);
          }
        }

        const targetAddSecId = params.get('addLessonSectionId');
        if (targetAddSecId) {
          setActiveAddLessonSectionId(targetAddSecId);
          setCollapsedSections(prev => ({ ...prev, [targetAddSecId]: false }));
          setTimeout(() => {
            const el = document.getElementById(`add-lesson-form-${targetAddSecId}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300);
        }

        const targetEditSecId = params.get('editSectionId');
        if (targetEditSecId && response.data?.sections) {
          const sec = response.data.sections.find((s: Section) => s.id === targetEditSecId);
          if (sec) {
            setEditingSectionId(sec.id);
            setEditingSectionTitle(sec.title);
          }
        }
      }
    } catch (err: any) {
      console.error('Gagal mengambil detail silabus:', err);
      setMessage({ type: 'error', text: 'Gagal memuat silabus kurikulum. Kelas mungkin telah dihapus atau Anda tidak memiliki akses.' });
      setActiveCourseIdFromUrl(null);
      setActiveCourseForSyllabus(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('eduflow_instructor_active_course_id');
        const url = new URL(window.location.href);
        url.searchParams.delete('courseId');
        url.searchParams.delete('addLessonSectionId');
        url.searchParams.delete('editLessonId');
        url.searchParams.delete('editSectionId');
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
      }
    } finally {
      setSyllabusLoading(false);
    }
  };

  const handleOpenSyllabus = (course: Course) => {
    setActiveCourseIdFromUrl(course.id);
    setActiveCourseForSyllabus(course);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('courseId', course.id);
      url.searchParams.delete('action');
      url.searchParams.delete('editCourseId');
      window.history.pushState({}, '', url.toString());
      localStorage.setItem('eduflow_instructor_active_course_id', course.id);
    }
    fetchSyllabusDetails(course.id);
  };

  const handleCloseSyllabus = () => {
    setActiveCourseIdFromUrl(null);
    setActiveCourseForSyllabus(null);
    setMessage(null);
    setActiveAddLessonSectionId(null);
    setEditingLessonId(null);
    setEditingSectionId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('courseId');
      url.searchParams.delete('addLessonSectionId');
      url.searchParams.delete('editLessonId');
      url.searchParams.delete('editSectionId');
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
      localStorage.removeItem('eduflow_instructor_active_course_id');
    }
  };

  // --- SECTION CRUD HANDLERS ---
  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim() || !activeCourseForSyllabus) return;

    try {
      const order = (activeCourseForSyllabus.sections?.length || 0) + 1;
      await api.post('/lessons/sections', {
        courseId: activeCourseForSyllabus.id,
        title: newSectionTitle,
        order,
      });
      setNewSectionTitle('');
      setMessage({ type: 'success', text: `Bab "${newSectionTitle}" berhasil ditambahkan!` });
      fetchSyllabusDetails(activeCourseForSyllabus.id);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Gagal menambahkan bab.' });
    }
  };

  const handleStartEditSection = (section: Section) => {
    setEditingSectionId(section.id);
    setEditingSectionTitle(section.title);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('editSectionId', section.id);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleCancelEditSection = () => {
    setEditingSectionId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('editSectionId');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSaveSectionTitle = async (sectionId: string) => {
    if (!editingSectionTitle.trim() || !activeCourseForSyllabus) return;

    try {
      await api.put(`/lessons/sections/${sectionId}`, {
        title: editingSectionTitle,
      });
      setEditingSectionId(null);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('editSectionId');
        window.history.replaceState({}, '', url.toString());
      }
      setMessage({ type: 'success', text: 'Nama bab berhasil diperbarui!' });
      fetchSyllabusDetails(activeCourseForSyllabus.id);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Gagal memperbarui nama bab.' });
    }
  };

  const handleDeleteSection = async (sectionId: string, sectionTitle: string) => {
    if (!activeCourseForSyllabus || !confirm(`Apakah Anda yakin ingin menghapus bab "${sectionTitle}" beserta seluruh materinya?`)) return;

    try {
      await api.delete(`/lessons/sections/${sectionId}`);
      setMessage({ type: 'success', text: `Bab "${sectionTitle}" berhasil dihapus.` });
      fetchSyllabusDetails(activeCourseForSyllabus.id);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Gagal menghapus bab.' });
    }
  };

  const [assignmentSubmissionType, setAssignmentSubmissionType] = useState<string>('url');
  const [assignmentRubric, setAssignmentRubric] = useState<string>('');
  const [assignmentRubrics, setAssignmentRubrics] = useState<string[]>([]);
  const [assignmentMaxScore, setAssignmentMaxScore] = useState<number>(100);
  const [assignmentAllowResubmit, setAssignmentAllowResubmit] = useState<boolean>(true);
  const [assignmentMaxAttempts, setAssignmentMaxAttempts] = useState<number>(0); // 0 = Unlimited (Nonaktif), 1 = 1x, N = Nx (Aktif)
  const [assignmentDueDateEnabled, setAssignmentDueDateEnabled] = useState<boolean>(false);
  const [assignmentDueDate, setAssignmentDueDate] = useState<string>('');
  const [assignmentRequireGrading, setAssignmentRequireGrading] = useState<boolean>(false);
  const [assignmentLatePolicy, setAssignmentLatePolicy] = useState<'accept-marked' | 'reject'>('accept-marked');

  const handleAddRubric = () => {
    setAssignmentRubrics(prev => [...prev, '']);
  };

  const handleUpdateRubric = (index: number, val: string) => {
    setAssignmentRubrics(prev => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const handleRemoveRubric = (index: number) => {
    setAssignmentRubrics(prev => prev.filter((_, i) => i !== index));
  };

  // --- LESSON CRUD HANDLERS ---
  const [editingLessonId, setEditingLessonId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('editLessonId');
    }
    return null;
  });

  const handleStartAddLesson = (sectionId: string) => {
    setActiveAddLessonSectionId(sectionId);
    setEditingLessonId(null);
    setLessonTitle('');
    setLessonSlug('');
    setLessonType('video');
    setLessonDescription('');
    setLessonContent('');
    setLessonYoutubeId('');
    setLessonDuration(10);
    setQuizQuestions([]);
    setQuizDueDateEnabled(false);
    setQuizDueDate('');
    setQuizLatePolicy('accept-marked');
    setAssignmentRubrics([]);
    setAssignmentRubric('');
    setAssignmentDueDateEnabled(false);
    setAssignmentDueDate('');
    setAssignmentRequireGrading(false);
    setAssignmentLatePolicy('accept-marked');
    setCollapsedSections(prev => ({ ...prev, [sectionId]: false }));

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('addLessonSectionId', sectionId);
      url.searchParams.delete('editLessonId');
      url.searchParams.delete('editSectionId');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleCancelAddLesson = () => {
    setActiveAddLessonSectionId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('addLessonSectionId');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleCancelEditLesson = () => {
    setEditingLessonId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('editLessonId');
      window.history.replaceState({}, '', url.toString());
    }
  };

  // Format ISO -> nilai input datetime-local (waktu lokal, bukan UTC)
  const toDatetimeLocalValue = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const getLessonContentPayload = () => {
    if (lessonType === 'text') return lessonContent;
    if (lessonType === 'assignment') {
      const filteredRubrics = assignmentRubrics.map(r => r.trim()).filter(Boolean);
      return JSON.stringify({
        instructions: lessonContent,
        submissionType: assignmentSubmissionType,
        rubric: filteredRubrics.length > 0 ? filteredRubrics : (assignmentRubric || ''),
        maxScore: assignmentMaxScore,
        allowResubmit: assignmentMaxAttempts !== 1,
        maxAttempts: assignmentMaxAttempts,
        dueDate: assignmentDueDateEnabled && assignmentDueDate ? new Date(assignmentDueDate).toISOString() : null,
        requireGrading: assignmentRequireGrading,
        latePolicy: assignmentLatePolicy,
      });
    }
    if (lessonType === 'quiz') {
      return JSON.stringify({
        instructions: lessonContent,
        passingGrade: quizPassingGrade,
        timerMinutes: quizTimerEnabled ? quizTimerMinutes : null,
        allowRetake: quizMaxAttempts !== 1,
        maxAttempts: quizMaxAttempts,
        allowRetryAfterComplete: quizAllowRetryAfterComplete,
        dueDate: quizDueDateEnabled && quizDueDate ? new Date(quizDueDate).toISOString() : null,
        latePolicy: quizLatePolicy,
        questions: quizQuestions,
      });
    }
    return undefined;
  };

  const handleStartEditLesson = (lesson: Lesson) => {
    setEditingLessonId(lesson.id);
    setActiveAddLessonSectionId(null);
    setLessonTitle(lesson.title);
    setLessonSlug(lesson.slug);
    setLessonType(lesson.type);
    setLessonDescription(lesson.description || '');
    setLessonYoutubeId(lesson.videoYoutubeId || '');
    setLessonDuration(Math.round((lesson.duration || 600) / 60) || 10);
    setMessage(null);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('editLessonId', lesson.id);
      url.searchParams.delete('addLessonSectionId');
      url.searchParams.delete('editSectionId');
      window.history.replaceState({}, '', url.toString());
    }

    // Parse Quiz & Assignment payload
    if (lesson.type === 'quiz') {
      setQuizQuestions([]);
      setQuizDueDateEnabled(false);
      setQuizDueDate('');
      setQuizLatePolicy('accept-marked');
      if (lesson.content) {
        try {
          const parsed = JSON.parse(lesson.content);
          // Fallback legacy: lesson lama yang content-nya masih berisi soal
          if (parsed.questions && Array.isArray(parsed.questions)) setQuizQuestions(parsed.questions);
          if (parsed.passingGrade) setQuizPassingGrade(parsed.passingGrade);
          if (parsed.timerMinutes) {
            setQuizTimerMinutes(parsed.timerMinutes);
            setQuizTimerEnabled(true);
          } else {
            setQuizTimerEnabled(false);
          }
          if (parsed.allowRetake !== undefined) setQuizAllowRetake(parsed.allowRetake);
          if (parsed.allowRetryAfterComplete !== undefined) setQuizAllowRetryAfterComplete(Boolean(parsed.allowRetryAfterComplete));
          if (parsed.maxAttempts !== undefined) {
            setQuizMaxAttempts(Number(parsed.maxAttempts));
          } else if (parsed.allowRetake === false) {
            setQuizMaxAttempts(1);
          } else {
            setQuizMaxAttempts(0);
          }
          if (parsed.dueDate) {
            setQuizDueDateEnabled(true);
            setQuizDueDate(toDatetimeLocalValue(parsed.dueDate));
          }
          setQuizLatePolicy(parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked');
          setLessonContent(parsed.instructions || '');
        } catch (e) {
          setLessonContent(lesson.content);
          setQuizQuestions([]);
        }
      }
      // D2: muat soal dari Quiz row tertaut (sumber kebenaran baru). Bila
      // tidak ada Quiz row (lesson lama sebelum backfill), nilai fallback
      // legacy di atas dipertahankan. Guard reqId mencegah fetch lesson lama
      // menimpa form lesson lain yang dibuka berurutan cepat.
      const quizReqId = ++editLessonQuizReqRef.current;
      api.get(`/quizzes/by-lesson/${lesson.id}`)
        .then((res) => {
          if (quizReqId !== editLessonQuizReqRef.current) return;
          const q = res.data;
          if (!q) return;
          if (Array.isArray(q.questions)) {
            setQuizQuestions(q.questions.map((qq: any) => ({
              id: qq.id,
              questionText: qq.questionText,
              options: (qq.answers ?? []).map((a: any) => a.answerText),
              optionIds: (qq.answers ?? []).map((a: any) => a.id),
              correctOptionIndex: Math.max(0, (qq.answers ?? []).findIndex((a: any) => a.isCorrect)),
              explanation: qq.explanation || '',
            })));
          }
          if (q.passingGrade) setQuizPassingGrade(q.passingGrade);
          if (q.timer) {
            setQuizTimerMinutes(q.timer);
            setQuizTimerEnabled(true);
          } else {
            setQuizTimerEnabled(false);
          }
          if (q.maxAttempts !== undefined && q.maxAttempts !== null) {
            setQuizMaxAttempts(Number(q.maxAttempts));
            setQuizAllowRetake(Number(q.maxAttempts) !== 1);
            if (q.allowRetryAfterComplete !== undefined && q.allowRetryAfterComplete !== null) setQuizAllowRetryAfterComplete(Boolean(q.allowRetryAfterComplete));
          }
          if (q.dueDate) {
            setQuizDueDateEnabled(true);
            setQuizDueDate(toDatetimeLocalValue(q.dueDate));
          } else {
            setQuizDueDateEnabled(false);
            setQuizDueDate('');
          }
          setQuizLatePolicy(q.latePolicy === 'reject' ? 'reject' : 'accept-marked');
        })
        .catch(() => { /* tidak ada Quiz row / gagal fetch: pakai fallback legacy */ });
    } else if (lesson.type === 'assignment' && lesson.content) {
      try {
        const parsed = JSON.parse(lesson.content);
        if (parsed.submissionType) setAssignmentSubmissionType(parsed.submissionType);
        if (parsed.rubric) {
          if (Array.isArray(parsed.rubric)) {
            setAssignmentRubrics(parsed.rubric);
            setAssignmentRubric(parsed.rubric.join('\n'));
          } else if (typeof parsed.rubric === 'string') {
            const lines = parsed.rubric.split('\n').map((s: string) => s.trim()).filter(Boolean);
            setAssignmentRubrics(lines.length > 0 ? lines : (parsed.rubric ? [parsed.rubric] : []));
            setAssignmentRubric(parsed.rubric);
          }
        } else {
          setAssignmentRubrics([]);
          setAssignmentRubric('');
        }
        if (parsed.maxScore !== undefined) setAssignmentMaxScore(parsed.maxScore);
        if (parsed.maxAttempts !== undefined) {
          setAssignmentMaxAttempts(Number(parsed.maxAttempts));
          setAssignmentAllowResubmit(Number(parsed.maxAttempts) !== 1);
        } else if (parsed.allowResubmit === false) {
          setAssignmentMaxAttempts(1);
          setAssignmentAllowResubmit(false);
        } else {
          setAssignmentMaxAttempts(0);
          setAssignmentAllowResubmit(true);
        }
        if (parsed.dueDate) {
          setAssignmentDueDateEnabled(true);
          setAssignmentDueDate(toDatetimeLocalValue(parsed.dueDate));
        } else {
          setAssignmentDueDateEnabled(false);
          setAssignmentDueDate('');
        }
        setAssignmentRequireGrading(parsed.requireGrading === true);
        setAssignmentLatePolicy(parsed.latePolicy === 'reject' ? 'reject' : 'accept-marked');
        setLessonContent(parsed.instructions || '');
      } catch (e) {
        setLessonContent(lesson.content);
      }
    } else {
      setLessonContent(lesson.content || '');
    }
  };

  const handleSaveEditLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLessonId || !lessonTitle.trim() || !lessonSlug.trim() || !activeCourseForSyllabus) return;
    if (lessonType === 'assignment' && assignmentDueDateEnabled && !assignmentDueDate) {
      setMessage({ type: 'error', text: 'Tenggat pengumpulan wajib diisi saat Batas Waktu aktif.' });
      return;
    }
    if (lessonType === 'quiz' && quizDueDateEnabled && !quizDueDate) {
      setMessage({ type: 'error', text: 'Tenggat kuis wajib diisi saat Tenggat Kuis aktif.' });
      return;
    }

    const payload = {
      title: lessonTitle,
      slug: lessonSlug,
      type: lessonType,
      description: lessonDescription || undefined,
      content: getLessonContentPayload(),
      videoYoutubeId: lessonType === 'video' ? lessonYoutubeId : undefined,
      duration: (Number(lessonDuration) || 10) * 60,
    };

    try {
      await api.put(`/lessons/${editingLessonId}`, payload);
      setMessage({ type: 'success', text: `Materi "${lessonTitle}" berhasil diperbarui!` });

      // Reset form
      setEditingLessonId(null);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('editLessonId');
        window.history.replaceState({}, '', url.toString());
      }
      setLessonTitle('');
      setLessonSlug('');
      setLessonType('video');
      setLessonDescription('');
      setLessonContent('');
      setLessonYoutubeId('');
      setLessonDuration(10);
      setAssignmentRubrics([]);
      setAssignmentRubric('');
      setQuizQuestions([]);

      fetchSyllabusDetails(activeCourseForSyllabus.id);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Gagal memperbarui materi.' });
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAddLessonSectionId || !lessonTitle.trim() || !lessonSlug.trim() || !activeCourseForSyllabus) return;
    if (lessonType === 'assignment' && assignmentDueDateEnabled && !assignmentDueDate) {
      setMessage({ type: 'error', text: 'Tenggat pengumpulan wajib diisi saat Batas Waktu aktif.' });
      return;
    }
    if (lessonType === 'quiz' && quizDueDateEnabled && !quizDueDate) {
      setMessage({ type: 'error', text: 'Tenggat kuis wajib diisi saat Tenggat Kuis aktif.' });
      return;
    }

    const section = activeCourseForSyllabus.sections?.find(s => s.id === activeAddLessonSectionId);
    const order = (section?.lessons?.length || 0) + 1;

    const payload = {
      sectionId: activeAddLessonSectionId,
      title: lessonTitle,
      slug: lessonSlug,
      type: lessonType,
      description: lessonDescription || undefined,
      content: getLessonContentPayload(),
      videoYoutubeId: lessonType === 'video' ? (lessonYoutubeId || undefined) : undefined,
      duration: (Number(lessonDuration) || 10) * 60,
      order,
    };

    try {
      await api.post('/lessons', payload);
      setMessage({ type: 'success', text: `Modul "${lessonTitle}" berhasil ditambahkan!` });

      // Reset form
      setLessonTitle('');
      setLessonSlug('');
      setLessonType('video');
      setLessonDescription('');
      setLessonContent('');
      setLessonYoutubeId('');
      setLessonDuration(10);
      setAssignmentRubrics([]);
      setAssignmentRubric('');
      setQuizQuestions([]);
      setActiveAddLessonSectionId(null);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('addLessonSectionId');
        window.history.replaceState({}, '', url.toString());
      }

      // Refresh syllabus list immediately
      fetchSyllabusDetails(activeCourseForSyllabus.id);

    } catch (err: any) {
      const errorText = err.response?.data?.message || 'Gagal menambahkan modul.';
      setMessage({ type: 'error', text: Array.isArray(errorText) ? errorText.join(', ') : errorText });
    }
  };

  const handleDeleteLesson = async (lessonId: string, lessonTitle: string) => {
    if (!activeCourseForSyllabus || !confirm(`Apakah Anda yakin ingin menghapus materi "${lessonTitle}"?`)) return;

    try {
      await api.delete(`/lessons/${lessonId}`);
      setMessage({ type: 'success', text: `Materi "${lessonTitle}" berhasil dihapus.` });
      fetchSyllabusDetails(activeCourseForSyllabus.id);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Gagal menghapus materi.' });
    }
  };

  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus kelas "${courseTitle}"?`)) return;

    try {
      await api.delete(`/courses/${courseId}`);
      setMessage({ type: 'success', text: `Kelas "${courseTitle}" berhasil dihapus.` });
      fetchCourses();
    } catch (err: any) {
      const errorText = err.response?.data?.message || 'Gagal menghapus kelas.';
      setMessage({ type: 'error', text: errorText });
    }
  };

  const handleSubmitCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !slug) return;

    setFormSubmitting(true);
    setMessage(null);

    const thumbnailPath = photos.length > 0 ? photos[0] : undefined;

    const filteredObjectives = learningObjectives.map(s => s.trim()).filter(Boolean);
    const filteredAudience = targetAudience.map(s => s.trim()).filter(Boolean);

    const payload: any = {
      title,
      slug,
      description,
      learningObjectives: filteredObjectives,
      prerequisites: filteredAudience,
      level,
      estimatedDuration: editingCourse ? (editingCourse.estimatedDuration || 0) : 0,
      categoryId: categoryId || null,
      thumbnailPath,
      visibility: status === 'published' ? visibility : 'private',
    };

    try {
      if (editingCourse) {
        await api.put(`/courses/${editingCourse.id}`, payload);
        setMessage({ type: 'success', text: `Kelas "${title}" berhasil diperbarui!` });
      } else {
        await api.post('/courses', payload);
        setMessage({ type: 'success', text: `Kelas "${title}" berhasil ditambahkan!` });
      }
      handleCloseCourseModal();
      fetchCourses();
    } catch (err: any) {
      const errorText = err.response?.data?.message || 'Gagal menyimpan kelas.';
      setMessage({ type: 'error', text: Array.isArray(errorText) ? errorText.join(', ') : errorText });
    } finally {
      setFormSubmitting(false);
    }
  };

  // Render Silabus Mode (Sedang Memuat dari URL/Storage)
  if (activeCourseIdFromUrl && !activeCourseForSyllabus && syllabusLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6 w-full mx-auto animate-pulse pb-16">
          <div className="bg-gradient-to-r from-white via-blue-50/30 to-indigo-50/30 border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-100/70 shrink-0" />
              <div className="space-y-2.5">
                <div className="h-7 w-64 bg-slate-200 rounded-xl" />
                <div className="h-4 w-96 max-w-full bg-slate-100 rounded-lg" />
              </div>
            </div>
            <div className="h-10 w-28 bg-slate-100 rounded-full shrink-0" />
          </div>
          <div className="bg-white border border-slate-200 rounded-3xl p-8 space-y-4">
            <div className="h-6 w-48 bg-slate-200 rounded-xl" />
            <div className="h-24 bg-slate-50 border border-slate-100 rounded-2xl" />
            <div className="h-24 bg-slate-50 border border-slate-100 rounded-2xl" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Render Silabus Mode (Aktif)
  if (activeCourseForSyllabus) {
    const totalSections = activeCourseForSyllabus.sections?.length || 0;
    const totalLessons = activeCourseForSyllabus.sections?.reduce((acc, sec) => acc + (sec.lessons?.length || 0), 0) || 0;
    const totalDurationSeconds = activeCourseForSyllabus.sections?.reduce((acc, sec) => {
      return acc + (sec.lessons?.reduce((lAcc, l) => lAcc + (l.duration || 0), 0) || 0);
    }, 0) || 0;
    const totalMinutes = Math.round(totalDurationSeconds / 60);

    return (
      <DashboardLayout>
        <div className="space-y-6 w-full mx-auto">
          {/* Top Header & Course Overview Card */}
          <div className="bg-gradient-to-r from-white via-blue-50/30 to-indigo-50/30 border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-[0_4px_25px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 ring-4 ring-blue-100/60 shrink-0">
                <Layers size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {activeCourseForSyllabus.title}
                </h1>
                <p className="text-slate-600 text-sm sm:text-base font-medium mt-1">
                  Kelola kurikulum, susun modul bab, video pembelajaran, tugas, dan kuis untuk kelas ini.
                </p>
              </div>
            </div>

            <button
              onClick={handleCloseSyllabus}
              className="px-5 py-2.5 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 font-extrabold text-xs sm:text-sm rounded-full border border-slate-200 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2 self-start sm:self-auto group shrink-0 active:scale-95"
            >
              <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform text-slate-500 group-hover:text-slate-900" />
              <span>Kembali</span>
            </button>
          </div>

          {/* Feedback Message Alert */}
          {message && (
            <div className={`p-4 rounded-2xl text-sm font-bold border flex items-center justify-between shadow-sm animate-in fade-in ${message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}>
              <div className="flex items-center gap-2.5">
                {message.type === 'success' ? (
                  <CheckCircle2 size={18} className="text-emerald-600" />
                ) : (
                  <X size={18} className="text-rose-600" />
                )}
                <span>{message.text}</span>
              </div>
              <button onClick={() => setMessage(null)} className="font-black text-slate-500 hover:text-slate-700 cursor-pointer p-1">✕</button>
            </div>
          )}

          {/* Main Syllabus Canvas (Focused Full-Width) */}
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Layers size={16} className="text-blue-600" />
                <span>Daftar Bab & Materi</span>
              </h2>
            </div>

            {syllabusLoading ? (
              <div className="p-16 bg-white border border-slate-200/90 rounded-3xl text-center text-slate-500 font-bold shadow-sm">
                <div className="w-10 h-10 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin mx-auto mb-3" />
                Memuat silabus kelas...
              </div>
            ) : !activeCourseForSyllabus.sections || activeCourseForSyllabus.sections.length === 0 ? (
              <div className="p-16 text-center bg-white border border-slate-200/90 rounded-3xl text-slate-500 text-sm font-medium shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-4">
                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto border border-blue-100 shadow-sm">
                  <Folder size={32} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-slate-900">Kurikulum Kelas Masih Kosong</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">Mulai susun struktur kurikulum dengan menambahkan bab pertama di bawah ini.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {activeCourseForSyllabus.sections.map((section, sIdx) => {
                  const isCollapsed = !!collapsedSections[section.id];
                  const sectionDurationMinutes = Math.round(
                    (section.lessons?.reduce((acc, l) => acc + (l.duration || 600), 0) || 0) / 60
                  );
                  const cleanSectionTitle = section.title.replace(/^(?:(?:bab|modul)\s*\d+[\s.:-]*|\d+[\s.:-]+)/i, '').trim() || section.title;

                  return (
                    <div key={section.id} className="bg-white border border-slate-200/90 rounded-3xl shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden transition-all hover:border-slate-300 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)]">

                      {/* Section Title Header Bar */}
                      <div className="bg-white px-6 sm:px-8 py-5 sm:py-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        {editingSectionId === section.id ? (
                          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3 animate-in fade-in duration-200">
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                autoFocus
                                value={editingSectionTitle}
                                onChange={(e) => setEditingSectionTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveSectionTitle(section.id);
                                  if (e.key === 'Escape') handleCancelEditSection();
                                }}
                                placeholder="Nama bab/modul..."
                                className="w-full h-12 bg-white border-2 border-blue-500 focus:border-blue-600 rounded-xl px-4 text-slate-900 text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 shadow-2xs transition-all"
                              />
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleSaveSectionTitle(section.id)}
                                className="h-12 px-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white text-sm font-black rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                              >
                                <Check size={17} className="stroke-[3]" />
                                <span>Simpan</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEditSection}
                                className="h-12 px-5 bg-white hover:bg-slate-100 active:scale-95 text-slate-600 text-sm font-bold rounded-xl border border-slate-200 shadow-2xs transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                              >
                                <X size={17} />
                                <span>Batal</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => toggleSectionCollapse(section.id)}
                            className="flex items-center gap-4 cursor-pointer select-none group/title flex-1 min-w-0"
                          >
                            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center shadow-md shadow-blue-500/25 ring-4 ring-blue-100 group-hover/title:scale-105 group-hover/title:shadow-lg group-hover/title:shadow-blue-500/35 transition-all shrink-0">
                              <ChevronDown
                                size={22}
                                strokeWidth={3}
                                className={`transition-transform duration-300 ease-out text-white ${isCollapsed ? '-rotate-90' : 'rotate-0'}`}
                              />
                            </div>

                            <div className="min-w-0">
                              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight group-hover/title:text-blue-600 transition-colors">
                                {sIdx + 1}. {cleanSectionTitle}
                              </h3>
                              <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
                                <span>{section.lessons?.length || 0} Materi</span>
                                {sectionDurationMinutes > 0 && (
                                  <>
                                    <span className="mx-2 text-slate-300">•</span>
                                    <span>
                                      {sectionDurationMinutes >= 60
                                        ? `${Math.floor(sectionDurationMinutes / 60)} Jam ${sectionDurationMinutes % 60} Menit`
                                        : `${sectionDurationMinutes} Menit`}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        )}

                        {editingSectionId !== section.id && (
                          <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
                            {(activeCourseForSyllabus.sections?.length || 0) > 1 && (
                              <div className="h-11 px-1 bg-slate-50 border border-slate-200/90 rounded-2xl flex items-center gap-0.5 shadow-2xs">
                                <button
                                  type="button"
                                  disabled={sIdx === 0}
                                  onClick={() => handleMoveSection(sIdx, 'up')}
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-white transition-all ${sIdx === 0 ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-95 shadow-2xs'
                                    }`}
                                  title="Pindahkan Bab ke Atas"
                                >
                                  <ChevronUp size={16} />
                                </button>
                                <button
                                  type="button"
                                  disabled={sIdx === (activeCourseForSyllabus.sections?.length || 1) - 1}
                                  onClick={() => handleMoveSection(sIdx, 'down')}
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-white transition-all ${sIdx === (activeCourseForSyllabus.sections?.length || 1) - 1 ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-95 shadow-2xs'
                                    }`}
                                  title="Pindahkan Bab ke Bawah"
                                >
                                  <ChevronDown size={16} />
                                </button>
                              </div>
                            )}

                            <button
                              onClick={() => handleStartEditSection(section)}
                              className="h-11 px-4.5 bg-blue-50/80 hover:bg-blue-100 text-blue-700 hover:text-blue-800 text-xs sm:text-sm font-extrabold rounded-2xl border border-blue-200 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                            >
                              <Edit3 size={16} className="text-blue-600" />
                              <span>Ubah</span>
                            </button>
                            <button
                              onClick={() => handleDeleteSection(section.id, section.title)}
                              className="h-11 px-4.5 bg-rose-50/80 hover:bg-rose-100 text-rose-600 hover:text-rose-700 text-xs sm:text-sm font-extrabold rounded-2xl border border-rose-200 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                            >
                              <Trash2 size={16} className="text-rose-500" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Collapsible Content: Lessons List & Add Lesson Button */}
                      {!isCollapsed && (
                        <div className="divide-y divide-slate-100 animate-in fade-in duration-200">
                          {!section.lessons || section.lessons.length === 0 ? (
                            <div className="p-10 text-center space-y-2 bg-slate-50/30">
                              <p className="text-sm font-bold text-slate-700">Belum ada materi pelajaran di bab ini.</p>
                              <p className="text-xs text-slate-400">Klik tombol di bawah untuk menambahkan materi pertama ke bab ini.</p>
                            </div>
                          ) : (
                            section.lessons.map((lesson, lIdx) => {
                              const isItemDragging = draggedLesson?.lessonId === lesson.id;
                              const isItemDragOver = dragOverLessonId === lesson.id && draggedLesson?.lessonId !== lesson.id;
                              const cleanLessonTitle = lesson.title.replace(/^(?:(?:materi|lesson)\s*\d+(?:\.\d+)?[\s.:-]*|\d+(?:\.\d+)?[\s.:-]+)/i, '').trim() || lesson.title;

                              return (
                                <div
                                  key={lesson.id}
                                  draggable={true}
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData('text/plain', lesson.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                    setDraggedLesson({ sectionId: section.id, lessonId: lesson.id, index: lIdx });
                                  }}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                    if (draggedLesson && draggedLesson.sectionId === section.id && dragOverLessonId !== lesson.id) {
                                      setDragOverLessonId(lesson.id);
                                    }
                                  }}
                                  onDragLeave={() => {
                                    if (dragOverLessonId === lesson.id) {
                                      setDragOverLessonId(null);
                                    }
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    if (draggedLesson && draggedLesson.sectionId === section.id && draggedLesson.index !== lIdx) {
                                      handleReorderLessons(section.id, draggedLesson.index, lIdx);
                                    }
                                    setDraggedLesson(null);
                                    setDragOverLessonId(null);
                                  }}
                                  onDragEnd={() => {
                                    setDraggedLesson(null);
                                    setDragOverLessonId(null);
                                  }}
                                  className={`transition-all relative ${isItemDragging
                                    ? 'opacity-40 bg-blue-50/60 scale-[0.99] border-dashed border-2 border-blue-400'
                                    : isItemDragOver
                                      ? 'border-t-2 border-t-blue-600 bg-blue-50/40'
                                      : ''
                                    }`}
                                >
                                  <div className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-8 py-3.5 bg-white hover:bg-blue-50/30 transition-all">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                      {/* Drag Handle Grip Icon & Quick Reorder Buttons */}
                                      <div className="flex items-center gap-1 shrink-0">
                                        <div
                                          className="text-slate-400 hover:text-blue-600 cursor-grab active:cursor-grabbing shrink-0 transition-colors p-1.5 rounded-lg hover:bg-blue-50 active:scale-95"
                                          title="Klik & tahan untuk menggeser posisi materi"
                                        >
                                          <GripVertical size={16} />
                                        </div>

                                        <div className="flex flex-col -space-y-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                          <button
                                            type="button"
                                            disabled={lIdx === 0}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleMoveLesson(section.id, lIdx, 'up');
                                            }}
                                            className={`p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-all ${lIdx === 0 ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-90'
                                              }`}
                                            title="Pindahkan ke Atas"
                                          >
                                            <ChevronUp size={12} />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={lIdx === (section.lessons?.length || 1) - 1}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleMoveLesson(section.id, lIdx, 'down');
                                            }}
                                            className={`p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-all ${lIdx === (section.lessons?.length || 1) - 1 ? 'opacity-20 cursor-not-allowed' : 'cursor-pointer active:scale-90'
                                              }`}
                                            title="Pindahkan ke Bawah"
                                          >
                                            <ChevronDown size={12} />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Lesson Type Icon */}
                                      {(() => {
                                        const isLink = lesson.type === 'assignment' && lesson.content?.includes('"submissionType":"url"');
                                        return (
                                          <div className={`w-9 h-9 rounded-full flex items-center justify-center shadow-2xs group-hover:scale-110 transition-transform shrink-0 ${lesson.type === 'video'
                                            ? 'bg-rose-50 border border-rose-200/80 text-rose-600'
                                            : isLink
                                              ? 'bg-indigo-50 border border-indigo-200/80 text-indigo-600'
                                              : lesson.type === 'assignment'
                                                ? 'bg-blue-50 border border-blue-200/80 text-blue-600'
                                                : lesson.type === 'quiz'
                                                  ? 'bg-purple-50 border border-purple-200/80 text-purple-600'
                                                  : 'bg-emerald-50 border border-emerald-200/80 text-emerald-600'
                                            }`}>
                                            {lesson.type === 'video' ? (
                                              <Video size={16} />
                                            ) : isLink ? (
                                              <Link2 size={16} />
                                            ) : lesson.type === 'assignment' ? (
                                              <PenTool size={16} />
                                            ) : lesson.type === 'quiz' ? (
                                              <HelpCircle size={16} />
                                            ) : (
                                              <FileText size={16} />
                                            )}
                                          </div>
                                        );
                                      })()}

                                      {/* Title */}
                                      <div className="min-w-0">
                                        <span className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors truncate block">
                                          {sIdx + 1}.{lIdx + 1} {cleanLessonTitle}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                                      <button
                                        onClick={() => handleStartEditLesson(lesson)}
                                        className="h-8 px-3.5 bg-blue-50/80 hover:bg-blue-100 text-blue-700 hover:text-blue-800 border border-blue-200/90 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95 shadow-2xs"
                                      >
                                        <Edit3 size={13} className="text-blue-600" />
                                        <span>Ubah</span>
                                      </button>
                                      <button
                                        onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                                        className="h-8 px-3.5 bg-rose-50/80 hover:bg-rose-100 text-rose-600 hover:text-rose-700 border border-rose-200/90 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95 shadow-2xs"
                                      >
                                        <Trash2 size={13} className="text-rose-500" />
                                        <span>Hapus</span>
                                      </button>
                                    </div>
                                  </div>

                                  {/* Form Edit Inline Materi */}
                                  {editingLessonId === lesson.id && (
                                    <div id={`lesson-editor-${lesson.id}`} className="p-6 sm:p-8 bg-slate-50/70 border-t border-b border-blue-200">
                                      <form onSubmit={handleSaveEditLesson} className="bg-white border border-blue-200/90 p-6 sm:p-8 rounded-3xl space-y-6 shadow-sm animate-in fade-in duration-150">
                                        {/* Header */}
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                          <div className="flex items-center gap-3.5">
                                            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black shrink-0 shadow-2xs">
                                              <Edit3 size={20} />
                                            </div>
                                            <h4 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-wide">
                                              Ubah Materi Pembelajaran
                                            </h4>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={handleCancelEditLesson}
                                            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-all active:scale-95"
                                          >
                                            ✕ Batal
                                          </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Type size={15} className="text-blue-500" />
                                              <span>Judul Materi</span>
                                            </label>
                                            <input
                                              type="text"
                                              required
                                              value={lessonTitle}
                                              onChange={(e) => {
                                                setLessonTitle(e.target.value);
                                                setLessonSlug(slugify(e.target.value));
                                              }}
                                              placeholder="Contoh: Pengenalan Komponen..."
                                              className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-sm sm:text-base font-semibold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Link2 size={15} className="text-slate-400" />
                                              <span>Slug URL</span>
                                            </label>
                                            <input
                                              type="text"
                                              required
                                              value={lessonSlug}
                                              onChange={(e) => setLessonSlug(e.target.value)}
                                              className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>

                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Layers size={15} className="text-indigo-500" />
                                              <span>Tipe Materi</span>
                                            </label>
                                            <div className="relative" data-type-dropdown>
                                              <button
                                                type="button"
                                                onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                                                className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-2.5 text-slate-900 text-sm sm:text-base font-bold flex items-center justify-between shadow-2xs cursor-pointer transition-all active:scale-[0.99] focus:ring-4 focus:ring-blue-500/15"
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  {(() => {
                                                    const currentId = getCurrentLessonTypeId();
                                                    const opt = LESSON_TYPE_OPTIONS.find((t) => t.id === currentId) || LESSON_TYPE_OPTIONS[0];
                                                    const IconComp = opt.icon;
                                                    return (
                                                      <>
                                                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${opt.bg} ${opt.color}`}>
                                                          <IconComp size={16} />
                                                        </div>
                                                        <span className="truncate text-slate-900 font-extrabold">{opt.label}</span>
                                                      </>
                                                    );
                                                  })()}
                                                </div>
                                                <ChevronDown
                                                  size={18}
                                                  className={`text-slate-400 transition-transform duration-200 shrink-0 ml-2 ${isTypeDropdownOpen ? 'rotate-180 text-blue-600' : ''}`}
                                                />
                                              </button>

                                              {isTypeDropdownOpen && (
                                                <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 z-40 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                                                  {LESSON_TYPE_OPTIONS.map((t) => {
                                                    const isSelected = t.id === getCurrentLessonTypeId();
                                                    const IconComp = t.icon;
                                                    return (
                                                      <button
                                                        key={t.id}
                                                        type="button"
                                                        onClick={() => handleSelectLessonType(t.id)}
                                                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-all ${isSelected
                                                          ? 'bg-blue-50 text-blue-900 font-black ring-1 ring-blue-200/80'
                                                          : 'hover:bg-slate-50 text-slate-700 font-bold'
                                                          }`}
                                                      >
                                                        <div className="flex items-center gap-2.5">
                                                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${t.bg} ${t.color}`}>
                                                            <IconComp size={16} />
                                                          </div>
                                                          <span className="text-sm">{t.label}</span>
                                                        </div>
                                                        {isSelected && <Check size={16} className="text-blue-600 stroke-[3] shrink-0" />}
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                              )}
                                            </div>
                                          </div>

                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Clock size={15} className="text-emerald-500" />
                                              <span>Estimasi Durasi</span>
                                            </label>
                                            <div className="relative">
                                              <input
                                                type="number"
                                                required
                                                min={1}
                                                value={lessonDuration}
                                                onChange={(e) => setLessonDuration(Number(e.target.value))}
                                                className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl pl-4.5 pr-20 py-3 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                              />
                                              <span className="absolute right-4.5 top-1/2 -translate-y-1/2 text-sm sm:text-base font-bold text-slate-900 pointer-events-none">
                                                Menit
                                              </span>
                                            </div>
                                          </div>
                                        </div>

                                        <div className="space-y-2.5">
                                          <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                            <FileText size={15} className="text-slate-400" />
                                            <span>Deskripsi Materi</span>
                                          </label>
                                          <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                            <LexkitEditor
                                              value={lessonDescription}
                                              onChange={(html) => setLessonDescription(html)}
                                              className="bg-white"
                                              placeholder="Tuliskan deskripsi atau ringkasan materi ini..."
                                            />
                                          </div>
                                        </div>

                                        {lessonType === 'video' ? (
                                          <div>
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <Video size={15} className="text-rose-500" />
                                              <span>YouTube Video ID</span>
                                            </label>
                                            <input
                                              type="text"
                                              value={lessonYoutubeId}
                                              onChange={(e) => setLessonYoutubeId(e.target.value)}
                                              placeholder="Contoh: dQw4w9WgXcQ atau https://youtu.be/..."
                                              className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>
                                        ) : lessonType === 'assignment' ? (
                                          <div className="space-y-6">
                                            {/* Instruksi Tugas */}
                                            <div className="space-y-2">
                                              <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                                                <FileText size={15} className="text-blue-600" />
                                                <span>Instruksi Tugas</span>
                                              </label>
                                              <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                                <LexkitEditor
                                                  value={lessonContent}
                                                  onChange={(html) => setLessonContent(html)}
                                                  className="bg-white"
                                                  placeholder={
                                                    assignmentSubmissionType === 'url'
                                                      ? 'Tulis instruksi tugas dan panduan tautan yang harus dikumpulkan siswa...'
                                                      : 'Tulis pertanyaan atau instruksi tugas essay di sini...'
                                                  }
                                                />
                                              </div>
                                            </div>

                                            {/* Baris 1: Grid 3 Kolom Parameter Tugas (Maksimal Nilai & Batasi Pengumpulan) */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                              {/* Kolom 1: Maksimal Nilai */}
                                              <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Target size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Maksimal Nilai
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    Batas skor tertinggi yang dapat diperoleh siswa.
                                                  </p>
                                                </div>
                                                <div className="relative">
                                                  <input
                                                    type="number"
                                                    min={10}
                                                    max={100}
                                                    value={assignmentMaxScore}
                                                    onChange={(e) => setAssignmentMaxScore(Number(e.target.value))}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                                    Poin
                                                  </span>
                                                </div>
                                              </div>

                                              {/* Kolom 2: Batas Pengumpulan Tugas */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                        Batas Pengumpulan
                                                      </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">
                                                      {assignmentMaxAttempts > 0
                                                        ? 'Batas pengumpulan tugas siswa.'
                                                        : 'Bebas tanpa batasan kuota.'}
                                                    </p>
                                                  </div>

                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      if (assignmentMaxAttempts === 0) {
                                                        setAssignmentMaxAttempts(1);
                                                        setAssignmentAllowResubmit(false);
                                                      } else {
                                                        setAssignmentMaxAttempts(0);
                                                        setAssignmentAllowResubmit(true);
                                                      }
                                                    }}
                                                    className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentMaxAttempts > 0
                                                      ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                      : 'bg-slate-300 ring-1 ring-slate-300'
                                                      }`}
                                                    aria-label="Toggle Batas Pengumpulan Tugas"
                                                  >
                                                    <div
                                                      className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                    />
                                                  </button>
                                                </div>

                                                {assignmentMaxAttempts > 0 ? (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                                    <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                                    <div className="flex items-center gap-1.5">
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentMaxAttempts(Math.max(1, assignmentMaxAttempts - 1))}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        -
                                                      </button>
                                                      <input
                                                        type="number"
                                                        min={1}
                                                        max={99}
                                                        value={assignmentMaxAttempts}
                                                        onChange={(e) => setAssignmentMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                        className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentMaxAttempts(assignmentMaxAttempts + 1)}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        +
                                                      </button>
                                                      <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                        Kali
                                                      </span>
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                    <span>Status Pengumpulan:</span>
                                                    <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                      Tidak Terbatas
                                                    </span>
                                                  </div>
                                                )}
                                              </div>

                                              {/* Kolom 3: Harus Dinilai Dulu (Gating Tugas) */}
                                                                                        <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
                                                                                          <div className="flex items-start justify-between gap-3">
                                                                                            <div>
                                                                                              <div className="flex items-center gap-2">
                                                                                                <Lock size={16} className="text-blue-600" />
                                                                                                <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                                                                  Harus Dinilai Dulu
                                                                                                </span>
                                                                                              </div>
                                                                                              <p className="text-xs text-slate-500 font-medium mt-1">
                                                                                                Siswa baru bisa membuka materi berikutnya setelah instruktur menilai & menyetujui (ACC) tugas ini.
                                                                                              </p>
                                                                                            </div>
                                                                                            <button
                                                                                              type="button"
                                                                                              onClick={() => setAssignmentRequireGrading(!assignmentRequireGrading)}
                                                                                              className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentRequireGrading
                                                                                                ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                                                                : 'bg-slate-300 ring-1 ring-slate-300'
                                                                                              }`}
                                                                                              aria-label="Toggle Harus Dinilai Dulu"
                                                                                            >
                                                                                              <div
                                                                                                className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentRequireGrading ? 'translate-x-5' : 'translate-x-0'
                                                                                                }`}
                                                                                              />
                                                                                            </button>
                                                                                          </div>
                                                                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                                                            <span>Status Gating:</span>
                                                                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                                                              {assignmentRequireGrading ? 'Aktif — Materi Berikutnya Terkunci' : 'Nonaktif'}
                                                                                            </span>
                                                                                          </div>
                                                                                        </div>
                                            </div>
                                                                                        {/* Batas Waktu (Tenggat Pengumpulan) */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <Clock size={16} className="text-blue-600" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                        Batas Waktu
                                                      </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">
                                                      {assignmentDueDateEnabled
                                                        ? 'Tenggat pengumpulan tugas siswa.'
                                                        : 'Tanpa tenggat pengumpulan.'}
                                                    </p>
                                                  </div>
                                            
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setAssignmentDueDateEnabled(!assignmentDueDateEnabled);
                                                    }}
                                                    className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentDueDateEnabled
                                                      ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                      : 'bg-slate-300 ring-1 ring-slate-300'
                                                      }`}
                                                    aria-label="Toggle Batas Waktu Tugas"
                                                  >
                                                    <div
                                                      className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                    />
                                                  </button>
                                                </div>
                                            
                                                {assignmentDueDateEnabled ? (
                                                  <div className="animate-in fade-in duration-150">
                                                    <input
                                                      type="datetime-local"
                                                      value={assignmentDueDate}
                                                      onChange={(e) => setAssignmentDueDate(e.target.value)}
                                                      className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                    />
                                                  </div>
                                                ) : (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                    <span>Status Tenggat:</span>
                                                    <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                      Tanpa Tenggat
                                                    </span>
                                                  </div>
                                                )}
                                                {assignmentDueDateEnabled && (
                                                  <div className="animate-in fade-in duration-150 space-y-2">
                                                    <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                                    <div className="grid grid-cols-2 gap-2">
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentLatePolicy('accept-marked')}
                                                        className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                      >
                                                        Terima & tandai Terlambat
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => setAssignmentLatePolicy('reject')}
                                                        className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                      >
                                                        Tolak pengumpulan
                                                      </button>
                                                    </div>
                                                    <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                                      {assignmentLatePolicy === 'reject'
                                                        ? 'Pengumpulan lewat tenggat ditolak. Resubmit revisi dari instruktur tetap diizinkan.'
                                                        : 'Pengumpulan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                                    </p>
                                                  </div>
                                                )}</div>
                                                                                        {/* Baris 2: Rubrik Penilaian (Full-Width Card - Model Poin Utama & Target Kelas) */}
                                            <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
                                              <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                                                <div className="flex items-center gap-2.5">
                                                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                                    <Award size={18} />
                                                  </div>
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                        Rubrik Penilaian
                                                      </h4>
                                                      <span className="text-[11px] font-bold text-slate-400 lowercase">(opsional)</span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                                                      Kriteria acuan dan bobot penilaian untuk tugas ini.
                                                    </p>
                                                  </div>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={handleAddRubric}
                                                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                                >
                                                  <Plus size={15} strokeWidth={2.5} />
                                                  <span>Tambah Poin</span>
                                                </button>
                                              </div>

                                              {assignmentRubrics.length === 0 ? (
                                                <div className="p-4 sm:p-5 rounded-2xl border border-dashed border-slate-200 bg-white text-xs sm:text-sm text-slate-500 font-medium text-center">
                                                  Belum ada poin rubrik penilaian.
                                                </div>
                                              ) : (
                                                <div className="space-y-2.5">
                                                  {assignmentRubrics.map((rubric, idx) => (
                                                    <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                                                      <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 ml-1 font-black text-xs">
                                                        {idx + 1}
                                                      </div>
                                                      <input
                                                        type="text"
                                                        value={rubric}
                                                        onChange={(e) => handleUpdateRubric(idx, e.target.value)}
                                                        placeholder={`Contoh: ${idx === 0
                                                          ? 'Kelengkapan fitur utama & fungsionalitas berjalan baik (40%)'
                                                          : idx === 1
                                                            ? 'Kerapian struktur kode dan dokumentasi (30%)'
                                                            : 'Desain responsif dan estetika antarmuka (30%)'
                                                          }`}
                                                        className="w-full py-2 px-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => handleRemoveRubric(idx)}
                                                        className="w-8 h-8 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                                                        title="Hapus poin rubrik ini"
                                                      >
                                                        <X size={16} strokeWidth={2.5} />
                                                      </button>
                                                    </div>
                                                  ))}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        ) : lessonType === 'quiz' ? (
                                          <div className="space-y-6">
                                            {/* Baris 1: Grid 3 Kolom Parameter Kuis */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                              {/* Kolom 1: Passing Grade (%) */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Target size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Passing Grade
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    Batas skor minimum kelulusan kuis.
                                                  </p>
                                                </div>
                                                <div className="relative">
                                                  <input
                                                    type="number"
                                                    min={10}
                                                    max={100}
                                                    value={quizPassingGrade}
                                                    onChange={(e) => setQuizPassingGrade(Number(e.target.value))}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-12 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                                    %
                                                  </span>
                                                </div>
                                              </div>

                                              {/* Kolom 3: Batasi Kesempatan Mengulang */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                        Batas Pengerjaan
                                                      </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">
                                                      {quizMaxAttempts > 0
                                                        ? 'Batas pengerjaan kuis siswa.'
                                                        : 'Bebas tanpa batasan kuota.'}
                                                    </p>
                                                  </div>

                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      if (quizMaxAttempts === 0) {
                                                        setQuizMaxAttempts(3);
                                                        setQuizAllowRetake(true);
                                                      } else {
                                                        setQuizMaxAttempts(0);
                                                        setQuizAllowRetake(true);
                                                      }
                                                    }}
                                                    className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizMaxAttempts > 0
                                                      ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                      : 'bg-slate-300 ring-1 ring-slate-300'
                                                      }`}
                                                    aria-label="Toggle Batasi Kesempatan Kuis"
                                                  >
                                                    <div
                                                      className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                        }`}
                                                    />
                                                  </button>
                                                </div>

                                                {quizMaxAttempts > 0 ? (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                                    <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                                    <div className="flex items-center gap-1.5">
                                                      <button
                                                        type="button"
                                                        onClick={() => setQuizMaxAttempts(Math.max(1, quizMaxAttempts - 1))}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        -
                                                      </button>
                                                      <input
                                                        type="number"
                                                        min={1}
                                                        max={99}
                                                        value={quizMaxAttempts}
                                                        onChange={(e) => setQuizMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                        className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => setQuizMaxAttempts(quizMaxAttempts + 1)}
                                                        className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                                      >
                                                        +
                                                      </button>
                                                      <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                        Kali
                                                      </span>
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                    <span>Status Percobaan:</span>
                                                    <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                      Tidak Terbatas
                                                    </span>
                                                  </div>
                                                )}
                                              </div>
                                              {/* Mengulang Setelah Selesai */}
                                              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3 sm:col-span-2">
                                                <div className="flex items-start justify-between gap-3">
                                                  <div>
                                                    <div className="flex items-center gap-2">
                                                      <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">Mengulang Setelah Selesai</span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 font-medium mt-1">{quizAllowRetryAfterComplete ? 'Siswa boleh mencoba lagi setelah lesson selesai.' : 'Tombol Coba Lagi hilang setelah lesson selesai.'}</p>
                                                  </div>
                                                  <button type="button" onClick={() => setQuizAllowRetryAfterComplete(!quizAllowRetryAfterComplete)} className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizAllowRetryAfterComplete ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20' : 'bg-slate-300 ring-1 ring-slate-300'}`} aria-label="Toggle Mengulang Setelah Selesai">
                                                    <div className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizAllowRetryAfterComplete ? 'translate-x-5' : 'translate-x-0'}`} />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>

                                            {/* Batas Waktu (Menit) */}
                                            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                              <div className="flex items-start justify-between gap-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Clock size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Batas Waktu
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    {quizTimerEnabled
                                                      ? 'Durasi pengerjaan kuis siswa.'
                                                      : 'Tanpa batas waktu pengerjaan.'}
                                                  </p>
                                                </div>

                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (!quizTimerEnabled) {
                                                      setQuizTimerEnabled(true);
                                                      if (!quizTimerMinutes) setQuizTimerMinutes(15);
                                                    } else {
                                                      setQuizTimerEnabled(false);
                                                    }
                                                  }}
                                                  className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizTimerEnabled
                                                    ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                    : 'bg-slate-300 ring-1 ring-slate-300'
                                                    }`}
                                                  aria-label="Toggle Batas Waktu Kuis"
                                                >
                                                  <div
                                                    className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizTimerEnabled ? 'translate-x-5' : 'translate-x-0'
                                                      }`}
                                                  />
                                                </button>
                                              </div>

                                              {quizTimerEnabled ? (
                                                <div className="relative animate-in fade-in duration-150">
                                                  <input
                                                    type="number"
                                                    min={0}
                                                    value={quizTimerMinutes}
                                                    onChange={(e) => setQuizTimerMinutes(Number(e.target.value))}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                                    Menit
                                                  </span>
                                                </div>
                                              ) : (
                                                <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                  <span>Status Batas Waktu:</span>
                                                  <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                    Tidak Terbatas
                                                  </span>
                                                </div>
                                              )}
                                            </div>

                                            {/* Tenggat Kuis */}
                                            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                              <div className="flex items-start justify-between gap-3">
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <Clock size={16} className="text-blue-600" />
                                                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                      Tenggat Kuis
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-1">
                                                    {quizDueDateEnabled
                                                      ? 'Tenggat pengerjaan kuis siswa.'
                                                      : 'Tanpa tenggat kuis.'}
                                                  </p>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setQuizDueDateEnabled(!quizDueDateEnabled);
                                                  }}
                                                  className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizDueDateEnabled
                                                    ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                    : 'bg-slate-300 ring-1 ring-slate-300'
                                                    }`}
                                                  aria-label="Toggle Tenggat Kuis"
                                                >
                                                  <div
                                                    className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                                      }`}
                                                  />
                                                </button>
                                              </div>
                                              {quizDueDateEnabled ? (
                                                <div className="animate-in fade-in duration-150">
                                                  <input
                                                    type="datetime-local"
                                                    value={quizDueDate}
                                                    onChange={(e) => setQuizDueDate(e.target.value)}
                                                    className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                                  />
                                                </div>
                                              ) : (
                                                <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                  <span>Status Tenggat:</span>
                                                  <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                    Tanpa Tenggat
                                                  </span>
                                                </div>
                                              )}
                                              {quizDueDateEnabled && (
                                                <div className="animate-in fade-in duration-150 space-y-2">
                                                  <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                                  <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                      type="button"
                                                      onClick={() => setQuizLatePolicy('accept-marked')}
                                                      className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                    >
                                                      Terima & tandai Terlambat
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => setQuizLatePolicy('reject')}
                                                      className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                                    >
                                                      Tolak pengumpulan
                                                    </button>
                                                  </div>
                                                  <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                                    {quizLatePolicy === 'reject'
                                                      ? 'Pengerjaan lewat tenggat ditolak dan attempt tidak tercatat.'
                                                      : 'Pengerjaan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                                  </p>
                                                </div>
                                              )}
                                            </div>

                                            {/* Baris 2: Header Daftar Pertanyaan Kuis */}
                                            <div className="flex items-center justify-between gap-3 pt-2">
                                              <div className="flex items-center gap-2.5">
                                                <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                                  <HelpCircle size={18} />
                                                </div>
                                                <div>
                                                  <div className="flex items-center gap-2">
                                                    <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                      Daftar Pertanyaan Kuis
                                                    </h4>
                                                    <span className="text-xs font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
                                                      {quizQuestions.length} Soal
                                                    </span>
                                                  </div>
                                                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                                                    Soal pilihan ganda beserta pilihan jawaban dan kunci jawaban.
                                                  </p>
                                                </div>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={handleAddQuizQuestion}
                                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                              >
                                                <Plus size={15} strokeWidth={2.5} />
                                                <span>Tambah Soal</span>
                                              </button>
                                            </div>

                                            {/* Daftar Kartu Soal */}
                                            {quizQuestions.length === 0 ? (
                                              <div className="p-8 sm:p-10 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 text-center space-y-3.5">
                                                <div className="w-13 h-13 rounded-2xl bg-blue-50 border border-blue-100/80 text-blue-600 flex items-center justify-center mx-auto shadow-2xs">
                                                  <HelpCircle size={26} />
                                                </div>
                                                <div className="space-y-1">
                                                  <h5 className="text-sm sm:text-base font-black text-slate-800">
                                                    Belum Ada Pertanyaan Kuis
                                                  </h5>
                                                  <p className="text-xs sm:text-sm text-slate-400 font-medium max-w-sm mx-auto">
                                                    Daftar pertanyaan masih kosong. Klik tombol di bawah untuk mulai menambahkan soal pilihan ganda.
                                                  </p>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={handleAddQuizQuestion}
                                                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                                                >
                                                  <Plus size={16} strokeWidth={2.5} />
                                                  <span>Tambah Soal Pertama</span>
                                                </button>
                                              </div>
                                            ) : (
                                              <div className="space-y-4">
                                                {quizQuestions.map((q, qIdx) => (
                                                  <div
                                                    key={qIdx}
                                                    className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs hover:border-slate-300 transition-all"
                                                  >
                                                    {/* Header Soal */}
                                                    <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                                                      <div className="flex items-center gap-2.5">
                                                        <span className="w-7 h-7 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                                          {qIdx + 1}
                                                        </span>
                                                        <span className="text-sm font-extrabold text-slate-900">
                                                          Pertanyaan #{qIdx + 1}
                                                        </span>
                                                      </div>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleRemoveQuizQuestion(qIdx)}
                                                        className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                                                      >
                                                        <Trash2 size={13} />
                                                        <span>Hapus Soal</span>
                                                      </button>
                                                    </div>

                                                    {/* Input Teks Pertanyaan (Rich Text) */}
                                                    <div>
                                                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                        Teks Pertanyaan <span className="text-rose-500">*</span>
                                                      </label>
                                                      <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                                        <LexkitEditor
                                                          value={q.questionText}
                                                          onChange={(html) => handleUpdateQuizQuestion(qIdx, 'questionText', html)}
                                                          className="bg-white"
                                                          placeholder="Tuliskan butir pertanyaan kuis di sini..."
                                                        />
                                                      </div>
                                                    </div>

                                                    {/* Grid Pilihan Jawaban */}
                                                    <div className="space-y-2.5">
                                                      <div className="flex items-center justify-between">
                                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                                                          Pilihan Jawaban
                                                        </label>
                                                        <span className="text-3xs text-slate-600 font-semibold tracking-wide">
                                                          Klik bulatan/kartu untuk memilih kunci jawaban benar
                                                        </span>
                                                      </div>

                                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                        {['A', 'B', 'C', 'D'].map((letter, optIdx) => {
                                                          const isCorrect = q.correctOptionIndex === optIdx;
                                                          return (
                                                            <div
                                                              key={optIdx}
                                                              onClick={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                              className={`flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${isCorrect
                                                                ? 'bg-emerald-50/60 border-emerald-500 ring-2 ring-emerald-500/20'
                                                                : 'bg-white border-slate-200/90 hover:border-slate-300'
                                                                }`}
                                                            >
                                                              <input
                                                                type="radio"
                                                                name={`quiz-correct-edit-${qIdx}`}
                                                                checked={isCorrect}
                                                                onChange={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                                className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                                                              />
                                                              <span
                                                                className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${isCorrect
                                                                  ? 'bg-emerald-600 text-white'
                                                                  : 'bg-slate-100 text-slate-600'
                                                                  }`}
                                                              >
                                                                {letter}
                                                              </span>
                                                              <input
                                                                type="text"
                                                                required
                                                                value={q.options[optIdx] || ''}
                                                                onChange={(e) => handleUpdateQuizOption(qIdx, optIdx, e.target.value)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                placeholder={`Pilihan ${letter}`}
                                                                className="w-full bg-transparent text-slate-900 text-xs sm:text-sm font-semibold focus:outline-none placeholder:text-slate-400"
                                                              />
                                                              {isCorrect && (
                                                                <span className="shrink-0 text-3xs font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                                                  Kunci
                                                                </span>
                                                              )}
                                                            </div>
                                                          );
                                                        })}
                                                      </div>
                                                    </div>

                                                    {/* Input Penjelasan / Pembahasan */}
                                                    <div>
                                                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                        Pembahasan / Penjelasan Jawaban <span className="text-slate-400 font-normal normal-case">(opsional)</span>
                                                      </label>
                                                      <input
                                                        type="text"
                                                        value={q.explanation || ''}
                                                        onChange={(e) => handleUpdateQuizQuestion(qIdx, 'explanation', e.target.value)}
                                                        placeholder="Berikan penjelasan singkat mengapa jawaban tersebut benar..."
                                                        className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs placeholder:text-slate-400"
                                                      />
                                                    </div>
                                                  </div>
                                                ))}

                                                {/* Tombol Tambah Soal Tambahan di Bagian Bawah */}
                                                <button
                                                  type="button"
                                                  onClick={handleAddQuizQuestion}
                                                  className="w-full py-3.5 border-2 border-dashed border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 rounded-2xl text-slate-500 hover:text-blue-600 font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                                                >
                                                  <Plus size={16} strokeWidth={2.5} />
                                                  <span>Tambah Soal Berikutnya</span>
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="space-y-2.5">
                                            <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                              <FileText size={15} className="text-emerald-600" />
                                              <span>Konten Teks Artikel</span>
                                            </label>
                                            <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                              <LexkitEditor
                                                value={lessonContent}
                                                onChange={(html) => setLessonContent(html)}
                                                className="bg-white"
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {/* Footer Action Bar */}
                                        <div className="flex items-center justify-end gap-3.5 pt-4 border-t border-slate-100">
                                          <button
                                            type="button"
                                            onClick={handleCancelEditLesson}
                                            className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-700 font-bold text-sm sm:text-base rounded-2xl border border-slate-200 shadow-2xs transition-all cursor-pointer active:scale-95"
                                          >
                                            Batal
                                          </button>
                                          <button
                                            type="submit"
                                            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm sm:text-base rounded-2xl shadow-md shadow-blue-500/25 cursor-pointer active:scale-95 transition-all inline-flex items-center gap-2.5"
                                          >
                                            <Check size={18} className="stroke-[3]" />
                                            <span>Simpan</span>
                                          </button>
                                        </div>
                                      </form>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                          {/* Inline Form Tambah Materi ke Bab ini */}
                          {activeAddLessonSectionId === section.id ? (
                            <div id={`add-lesson-form-${section.id}`} className="p-6 sm:p-8 bg-slate-50/70 border-t border-dashed border-blue-200">
                              <form onSubmit={handleAddLesson} className="bg-white border border-blue-200 p-6 sm:p-7 rounded-3xl space-y-5 shadow-sm animate-in fade-in duration-150">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                  <div className="flex items-center gap-3.5">
                                    <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black shrink-0 shadow-2xs">
                                      <Plus size={20} />
                                    </div>
                                    <h4 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-wide">
                                      {lessonType === 'assignment' ? 'Buat Tugas Praktik Baru' : lessonType === 'quiz' ? 'Buat Kuis Baru' : 'Buat Materi Pembelajaran Baru'}
                                    </h4>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleCancelAddLesson}
                                    className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-all active:scale-95"
                                  >
                                    ✕ Batal
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Type size={15} className="text-blue-500" />
                                      <span>Judul Materi</span>
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={lessonTitle}
                                      onChange={(e) => {
                                        setLessonTitle(e.target.value);
                                        setLessonSlug(slugify(e.target.value));
                                      }}
                                      placeholder={lessonType === 'assignment' ? 'Tugas: Relasi DB Prisma ORM' : 'Contoh: Pengenalan Komponen...'}
                                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-sm sm:text-base font-semibold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Link2 size={15} className="text-slate-400" />
                                      <span>Slug URL</span>
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={lessonSlug}
                                      onChange={(e) => setLessonSlug(e.target.value)}
                                      placeholder="pengenalan-komponen"
                                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Layers size={15} className="text-indigo-500" />
                                      <span>Tipe Materi</span>
                                    </label>
                                    <div className="relative" data-type-dropdown>
                                      <button
                                        type="button"
                                        onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                                        className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-2.5 text-slate-900 text-sm sm:text-base font-bold flex items-center justify-between shadow-2xs cursor-pointer transition-all active:scale-[0.99] focus:ring-4 focus:ring-blue-500/15"
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          {(() => {
                                            const currentId = getCurrentLessonTypeId();
                                            const opt = LESSON_TYPE_OPTIONS.find((t) => t.id === currentId) || LESSON_TYPE_OPTIONS[0];
                                            const IconComp = opt.icon;
                                            return (
                                              <>
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${opt.bg} ${opt.color}`}>
                                                  <IconComp size={16} />
                                                </div>
                                                <span className="truncate text-slate-900 font-extrabold">{opt.label}</span>
                                              </>
                                            );
                                          })()}
                                        </div>
                                        <ChevronDown
                                          size={18}
                                          className={`text-slate-400 transition-transform duration-200 shrink-0 ml-2 ${isTypeDropdownOpen ? 'rotate-180 text-blue-600' : ''}`}
                                        />
                                      </button>

                                      {isTypeDropdownOpen && (
                                        <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-1.5 z-40 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                                          {LESSON_TYPE_OPTIONS.map((t) => {
                                            const isSelected = t.id === getCurrentLessonTypeId();
                                            const IconComp = t.icon;
                                            return (
                                              <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => handleSelectLessonType(t.id)}
                                                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-all ${isSelected
                                                  ? 'bg-blue-50 text-blue-900 font-black ring-1 ring-blue-200/80'
                                                  : 'hover:bg-slate-50 text-slate-700 font-bold'
                                                  }`}
                                              >
                                                <div className="flex items-center gap-2.5">
                                                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${t.bg} ${t.color}`}>
                                                    <IconComp size={16} />
                                                  </div>
                                                  <span className="text-sm">{t.label}</span>
                                                </div>
                                                {isSelected && <Check size={16} className="text-blue-600 stroke-[3] shrink-0" />}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Clock size={15} className="text-emerald-500" />
                                      <span>Estimasi Durasi</span>
                                    </label>
                                    <div className="relative">
                                      <input
                                        type="number"
                                        required
                                        min={1}
                                        value={lessonDuration}
                                        onChange={(e) => setLessonDuration(Number(e.target.value))}
                                        className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl pl-4.5 pr-20 py-3 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                      />
                                      <span className="absolute right-4.5 top-1/2 -translate-y-1/2 text-sm sm:text-base font-bold text-slate-900 pointer-events-none">
                                        Menit
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-2.5">
                                  <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                    <FileText size={15} className="text-slate-400" />
                                    <span>Deskripsi Materi</span>
                                  </label>
                                  <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                    <LexkitEditor
                                      value={lessonDescription}
                                      onChange={(html) => setLessonDescription(html)}
                                      className="bg-white"
                                      placeholder="Tuliskan deskripsi atau ringkasan materi ini..."
                                    />
                                  </div>
                                </div>

                                {lessonType === 'video' ? (
                                  <div>
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <Video size={15} className="text-rose-500" />
                                      <span>YouTube Video ID</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={lessonYoutubeId}
                                      onChange={(e) => setLessonYoutubeId(e.target.value)}
                                      placeholder="Contoh: dQw4w9WgXcQ atau https://youtu.be/..."
                                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-4.5 py-3 text-slate-900 text-xs sm:text-sm font-mono focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                    />
                                  </div>
                                ) : lessonType === 'assignment' ? (
                                  <div className="space-y-6">
                                    {/* Instruksi Tugas */}
                                    <div className="space-y-2">
                                      <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                                        <FileText size={15} className="text-blue-600" />
                                        <span>Instruksi Tugas</span>
                                      </label>
                                      <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                        <LexkitEditor
                                          value={lessonContent}
                                          onChange={(html) => setLessonContent(html)}
                                          className="bg-white"
                                          placeholder={
                                            assignmentSubmissionType === 'url'
                                              ? 'Tulis instruksi tugas dan panduan tautan yang harus dikumpulkan siswa...'
                                              : 'Tulis pertanyaan atau instruksi tugas essay di sini...'
                                          }
                                        />
                                      </div>
                                    </div>

                                    {/* Grid 3 Kolom Parameter Tugas (Maksimal Nilai & Batasi Pengumpulan) */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                      {/* Kolom 1: Maksimal Nilai */}
                                      <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Target size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Maksimal Nilai
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            Batas skor tertinggi yang dapat diperoleh siswa.
                                          </p>
                                        </div>
                                        <div className="relative">
                                          <input
                                            type="number"
                                            min={10}
                                            max={100}
                                            value={assignmentMaxScore}
                                            onChange={(e) => setAssignmentMaxScore(Number(e.target.value))}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                            Poin
                                          </span>
                                        </div>
                                      </div>

                                      {/* Kolom 2: Batas Pengumpulan Tugas */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                Batas Pengumpulan
                                              </span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">
                                              {assignmentMaxAttempts > 0
                                                ? 'Batas pengumpulan tugas siswa.'
                                                : 'Bebas tanpa batasan kuota.'}
                                            </p>
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (assignmentMaxAttempts === 0) {
                                                setAssignmentMaxAttempts(1);
                                                setAssignmentAllowResubmit(false);
                                              } else {
                                                setAssignmentMaxAttempts(0);
                                                setAssignmentAllowResubmit(true);
                                              }
                                            }}
                                            className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentMaxAttempts > 0
                                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                              : 'bg-slate-300 ring-1 ring-slate-300'
                                              }`}
                                            aria-label="Toggle Batas Pengumpulan Tugas"
                                          >
                                            <div
                                              className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                }`}
                                            />
                                          </button>
                                        </div>

                                        {assignmentMaxAttempts > 0 ? (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                            <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentMaxAttempts(Math.max(1, assignmentMaxAttempts - 1))}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                -
                                              </button>
                                              <input
                                                type="number"
                                                min={1}
                                                max={99}
                                                value={assignmentMaxAttempts}
                                                onChange={(e) => setAssignmentMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentMaxAttempts(assignmentMaxAttempts + 1)}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                +
                                              </button>
                                              <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                Kali
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                            <span>Status Pengumpulan:</span>
                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                              Tidak Terbatas
                                            </span>
                                          </div>
                                        )}
                                      </div>

                                      {/* Kolom 3: Harus Dinilai Dulu (Gating Tugas) */}
                                                                        <div className="bg-slate-50/70 p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
                                                                          <div className="flex items-start justify-between gap-3">
                                                                            <div>
                                                                              <div className="flex items-center gap-2">
                                                                                <Lock size={16} className="text-blue-600" />
                                                                                <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                                                  Harus Dinilai Dulu
                                                                                </span>
                                                                              </div>
                                                                              <p className="text-xs text-slate-500 font-medium mt-1">
                                                                                Siswa baru bisa membuka materi berikutnya setelah instruktur menilai & menyetujui (ACC) tugas ini.
                                                                              </p>
                                                                            </div>
                                                                            <button
                                                                              type="button"
                                                                              onClick={() => setAssignmentRequireGrading(!assignmentRequireGrading)}
                                                                              className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentRequireGrading
                                                                                ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                                                                : 'bg-slate-300 ring-1 ring-slate-300'
                                                                              }`}
                                                                              aria-label="Toggle Harus Dinilai Dulu"
                                                                            >
                                                                              <div
                                                                                className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentRequireGrading ? 'translate-x-5' : 'translate-x-0'
                                                                                }`}
                                                                              />
                                                                            </button>
                                                                          </div>
                                                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                                                            <span>Status Gating:</span>
                                                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                                                              {assignmentRequireGrading ? 'Aktif — Materi Berikutnya Terkunci' : 'Nonaktif'}
                                                                            </span>
                                                                          </div>
                                                                        </div>
                                    </div>
                                                                        {/* Batas Waktu (Tenggat Pengumpulan) */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <Clock size={16} className="text-blue-600" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                Batas Waktu
                                              </span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">
                                              {assignmentDueDateEnabled
                                                ? 'Tenggat pengumpulan tugas siswa.'
                                                : 'Tanpa tenggat pengumpulan.'}
                                            </p>
                                          </div>
                                    
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setAssignmentDueDateEnabled(!assignmentDueDateEnabled);
                                            }}
                                            className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${assignmentDueDateEnabled
                                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                              : 'bg-slate-300 ring-1 ring-slate-300'
                                              }`}
                                            aria-label="Toggle Batas Waktu Tugas"
                                          >
                                            <div
                                              className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${assignmentDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                                }`}
                                            />
                                          </button>
                                        </div>
                                    
                                        {assignmentDueDateEnabled ? (
                                          <div className="animate-in fade-in duration-150">
                                            <input
                                              type="datetime-local"
                                              value={assignmentDueDate}
                                              onChange={(e) => setAssignmentDueDate(e.target.value)}
                                              className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                            />
                                          </div>
                                        ) : (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                            <span>Status Tenggat:</span>
                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                              Tanpa Tenggat
                                            </span>
                                          </div>
                                        )}
                                        {assignmentDueDateEnabled && (
                                          <div className="animate-in fade-in duration-150 space-y-2">
                                            <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                            <div className="grid grid-cols-2 gap-2">
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentLatePolicy('accept-marked')}
                                                className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                              >
                                                Terima & tandai Terlambat
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setAssignmentLatePolicy('reject')}
                                                className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${assignmentLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                              >
                                                Tolak pengumpulan
                                              </button>
                                            </div>
                                            <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                              {assignmentLatePolicy === 'reject'
                                                ? 'Pengumpulan lewat tenggat ditolak. Resubmit revisi dari instruktur tetap diizinkan.'
                                                : 'Pengumpulan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                            </p>
                                          </div>
                                        )}</div>
                                                                        {/* Rubrik Penilaian (Full-Width Card - Model Poin Utama & Target Kelas) */}
                                    <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
                                      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                                        <div className="flex items-center gap-2.5">
                                          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                            <Award size={18} />
                                          </div>
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                Rubrik Penilaian
                                              </h4>
                                              <span className="text-[11px] font-bold text-slate-400 lowercase">(opsional)</span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                              Kriteria acuan dan bobot penilaian untuk tugas ini.
                                            </p>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={handleAddRubric}
                                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                        >
                                          <Plus size={15} strokeWidth={2.5} />
                                          <span>Tambah Poin</span>
                                        </button>
                                      </div>

                                      {assignmentRubrics.length === 0 ? (
                                        <div className="p-4 sm:p-5 rounded-2xl border border-dashed border-slate-200 bg-white text-xs sm:text-sm text-slate-500 font-medium text-center">
                                          Belum ada poin rubrik penilaian.
                                        </div>
                                      ) : (
                                        <div className="space-y-2.5">
                                          {assignmentRubrics.map((rubric, idx) => (
                                            <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
                                              <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 ml-1 font-black text-xs">
                                                {idx + 1}
                                              </div>
                                              <input
                                                type="text"
                                                value={rubric}
                                                onChange={(e) => handleUpdateRubric(idx, e.target.value)}
                                                placeholder={`Contoh: ${idx === 0
                                                  ? 'Kelengkapan fitur utama & fungsionalitas berjalan baik (40%)'
                                                  : idx === 1
                                                    ? 'Kerapian struktur kode dan dokumentasi (30%)'
                                                    : 'Desain responsif dan estetika antarmuka (30%)'
                                                  }`}
                                                className="w-full py-2 px-2 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveRubric(idx)}
                                                className="w-8 h-8 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                                                title="Hapus poin rubrik ini"
                                              >
                                                <X size={16} strokeWidth={2.5} />
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ) : lessonType === 'quiz' ? (
                                  <div className="space-y-6">
                                    {/* Baris 1: Grid 3 Kolom Parameter Kuis */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                      {/* Kolom 1: Passing Grade (%) */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Target size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Passing Grade
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            Batas skor minimum kelulusan kuis.
                                          </p>
                                        </div>
                                        <div className="relative">
                                          <input
                                            type="number"
                                            min={10}
                                            max={100}
                                            value={quizPassingGrade}
                                            onChange={(e) => setQuizPassingGrade(Number(e.target.value))}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-12 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                            %
                                          </span>
                                        </div>
                                      </div>

                                      {/* Kolom 3: Batasi Kesempatan Mengulang */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                              <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                                Batas Pengerjaan
                                              </span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">
                                              {quizMaxAttempts > 0
                                                ? 'Batas pengerjaan kuis siswa.'
                                                : 'Bebas tanpa batasan kuota.'}
                                            </p>
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (quizMaxAttempts === 0) {
                                                setQuizMaxAttempts(3);
                                                setQuizAllowRetake(true);
                                              } else {
                                                setQuizMaxAttempts(0);
                                                setQuizAllowRetake(true);
                                              }
                                            }}
                                            className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizMaxAttempts > 0
                                              ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                              : 'bg-slate-300 ring-1 ring-slate-300'
                                              }`}
                                            aria-label="Toggle Batasi Kesempatan Kuis"
                                          >
                                            <div
                                              className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizMaxAttempts > 0 ? 'translate-x-5' : 'translate-x-0'
                                                }`}
                                            />
                                          </button>
                                        </div>

                                        {quizMaxAttempts > 0 ? (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-3 flex items-center justify-between shadow-2xs animate-in fade-in duration-150">
                                            <span className="text-xs font-bold text-slate-600">Jumlah Kuota:</span>
                                            <div className="flex items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => setQuizMaxAttempts(Math.max(1, quizMaxAttempts - 1))}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                -
                                              </button>
                                              <input
                                                type="number"
                                                min={1}
                                                max={99}
                                                value={quizMaxAttempts}
                                                onChange={(e) => setQuizMaxAttempts(Math.max(1, Number(e.target.value)))}
                                                className="w-10 bg-transparent text-center text-sm font-black text-slate-900 focus:outline-none"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => setQuizMaxAttempts(quizMaxAttempts + 1)}
                                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                                              >
                                                +
                                              </button>
                                              <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md ml-0.5">
                                                Kali
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                            <span>Status Percobaan:</span>
                                            <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                              Tidak Terbatas
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                      {/* Mengulang Setelah Selesai */}
                                      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3 sm:col-span-2">
                                        <div className="flex items-start justify-between gap-3">
                                          <div>
                                            <div className="flex items-center gap-2">
                                              <RotateCcw size={16} className="text-blue-600 shrink-0" />
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">Mengulang Setelah Selesai</span>
                                            </div>
                                            <p className="text-xs text-slate-500 font-medium mt-1">{quizAllowRetryAfterComplete ? 'Siswa boleh mencoba lagi setelah lesson selesai.' : 'Tombol Coba Lagi hilang setelah lesson selesai.'}</p>
                                          </div>
                                          <button type="button" onClick={() => setQuizAllowRetryAfterComplete(!quizAllowRetryAfterComplete)} className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizAllowRetryAfterComplete ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20' : 'bg-slate-300 ring-1 ring-slate-300'}`} aria-label="Toggle Mengulang Setelah Selesai">
                                            <div className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizAllowRetryAfterComplete ? 'translate-x-5' : 'translate-x-0'}`} />
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Batas Waktu (Menit) */}
                                    <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                      <div className="flex items-start justify-between gap-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Clock size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Batas Waktu
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            {quizTimerEnabled
                                              ? 'Durasi pengerjaan kuis siswa.'
                                              : 'Tanpa batas waktu pengerjaan.'}
                                          </p>
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (!quizTimerEnabled) {
                                              setQuizTimerEnabled(true);
                                              if (!quizTimerMinutes) setQuizTimerMinutes(15);
                                            } else {
                                              setQuizTimerEnabled(false);
                                            }
                                          }}
                                          className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizTimerEnabled
                                            ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                            : 'bg-slate-300 ring-1 ring-slate-300'
                                            }`}
                                          aria-label="Toggle Batas Waktu Kuis"
                                        >
                                          <div
                                            className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizTimerEnabled ? 'translate-x-5' : 'translate-x-0'
                                              }`}
                                          />
                                        </button>
                                      </div>

                                      {quizTimerEnabled ? (
                                        <div className="relative animate-in fade-in duration-150">
                                          <input
                                            type="number"
                                            min={0}
                                            value={quizTimerMinutes}
                                            onChange={(e) => setQuizTimerMinutes(Number(e.target.value))}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl pl-4 pr-16 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500 pointer-events-none">
                                            Menit
                                          </span>
                                        </div>
                                      ) : (
                                        <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                          <span>Status Batas Waktu:</span>
                                          <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                            Tidak Terbatas
                                          </span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Tenggat Kuis */}
                                    <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-3">
                                      <div className="flex items-start justify-between gap-3">
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <Clock size={16} className="text-blue-600" />
                                            <span className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                                              Tenggat Kuis
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-1">
                                            {quizDueDateEnabled
                                              ? 'Tenggat pengerjaan kuis siswa.'
                                              : 'Tanpa tenggat kuis.'}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setQuizDueDateEnabled(!quizDueDateEnabled);
                                          }}
                                          className={`w-12 h-7 rounded-full p-0.5 transition-all duration-300 ease-out relative flex-shrink-0 cursor-pointer shadow-inner ${quizDueDateEnabled
                                            ? 'bg-blue-600 shadow-blue-500/25 ring-2 ring-blue-400/20'
                                            : 'bg-slate-300 ring-1 ring-slate-300'
                                            }`}
                                          aria-label="Toggle Tenggat Kuis"
                                        >
                                          <div
                                            className={`w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.18)] transform transition-all duration-300 cubic-bezier(0.34, 1.56, 0.64, 1) ${quizDueDateEnabled ? 'translate-x-5' : 'translate-x-0'
                                              }`}
                                          />
                                        </button>
                                      </div>
                                      {quizDueDateEnabled ? (
                                        <div className="animate-in fade-in duration-150">
                                          <input
                                            type="datetime-local"
                                            value={quizDueDate}
                                            onChange={(e) => setQuizDueDate(e.target.value)}
                                            className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                                          />
                                        </div>
                                      ) : (
                                        <div className="h-[46px] bg-white border border-slate-200 rounded-xl px-4 flex items-center justify-between text-xs font-bold text-slate-500 shadow-2xs">
                                          <span>Status Tenggat:</span>
                                          <span className="text-[11px] font-black text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md uppercase tracking-wider">
                                            Tanpa Tenggat
                                          </span>
                                        </div>
                                      )}
                                      {quizDueDateEnabled && (
                                        <div className="animate-in fade-in duration-150 space-y-2">
                                          <span className="text-xs font-bold text-slate-500">Jika terlambat:</span>
                                          <div className="grid grid-cols-2 gap-2">
                                            <button
                                              type="button"
                                              onClick={() => setQuizLatePolicy('accept-marked')}
                                              className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'accept-marked' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                            >
                                              Terima & tandai Terlambat
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setQuizLatePolicy('reject')}
                                              className={`px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all ${quizLatePolicy === 'reject' ? 'bg-blue-600 text-white shadow-blue-500/25' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300'}`}
                                            >
                                              Tolak pengumpulan
                                            </button>
                                          </div>
                                          <p className="text-[11px] leading-relaxed text-slate-500 font-medium">
                                            {quizLatePolicy === 'reject'
                                              ? 'Pengerjaan lewat tenggat ditolak dan attempt tidak tercatat.'
                                              : 'Pengerjaan lewat tenggat tetap diterima dan ditandai Terlambat.'}
                                          </p>
                                        </div>
                                      )}
                                    </div>

                                    {/* Baris 2: Header Daftar Pertanyaan Kuis */}
                                    <div className="flex items-center justify-between gap-3 pt-2">
                                      <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                          <HelpCircle size={18} />
                                        </div>
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <h4 className="text-sm sm:text-base font-black text-slate-900">
                                              Daftar Pertanyaan Kuis
                                            </h4>
                                            <span className="text-xs font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
                                              {quizQuestions.length} Soal
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                                            Soal pilihan ganda beserta pilihan jawaban dan kunci jawaban.
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={handleAddQuizQuestion}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0 active:scale-95"
                                      >
                                        <Plus size={15} strokeWidth={2.5} />
                                        <span>Tambah Soal</span>
                                      </button>
                                    </div>

                                    {/* Daftar Kartu Soal */}
                                    {quizQuestions.length === 0 ? (
                                      <div className="p-8 sm:p-10 rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 text-center space-y-3.5">
                                        <div className="w-13 h-13 rounded-2xl bg-blue-50 border border-blue-100/80 text-blue-600 flex items-center justify-center mx-auto shadow-2xs">
                                          <HelpCircle size={26} />
                                        </div>
                                        <div className="space-y-1">
                                          <h5 className="text-sm sm:text-base font-black text-slate-800">
                                            Belum Ada Pertanyaan Kuis
                                          </h5>
                                          <p className="text-xs sm:text-sm text-slate-400 font-medium max-w-sm mx-auto">
                                            Daftar pertanyaan masih kosong. Klik tombol di bawah untuk mulai menambahkan soal pilihan ganda.
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={handleAddQuizQuestion}
                                          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-2 active:scale-95"
                                        >
                                          <Plus size={16} strokeWidth={2.5} />
                                          <span>Tambah Soal Pertama</span>
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-4">
                                        {quizQuestions.map((q, qIdx) => (
                                          <div
                                            key={qIdx}
                                            className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs hover:border-slate-300 transition-all"
                                          >
                                            {/* Header Soal */}
                                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                                              <div className="flex items-center gap-2.5">
                                                <span className="w-7 h-7 rounded-xl bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                                  {qIdx + 1}
                                                </span>
                                                <span className="text-sm font-extrabold text-slate-900">
                                                  Pertanyaan #{qIdx + 1}
                                                </span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveQuizQuestion(qIdx)}
                                                className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                                              >
                                                <Trash2 size={13} />
                                                <span>Hapus Soal</span>
                                              </button>
                                            </div>

                                            {/* Input Teks Pertanyaan (Rich Text) */}
                                            <div>
                                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                Teks Pertanyaan <span className="text-rose-500">*</span>
                                              </label>
                                              <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                                <LexkitEditor
                                                  value={q.questionText}
                                                  onChange={(html) => handleUpdateQuizQuestion(qIdx, 'questionText', html)}
                                                  className="bg-white"
                                                  placeholder="Tuliskan butir pertanyaan kuis di sini..."
                                                />
                                              </div>
                                            </div>

                                            {/* Grid Pilihan Jawaban */}
                                            <div className="space-y-2.5">
                                              <div className="flex items-center justify-between">
                                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                                                  Pilihan Jawaban
                                                </label>
                                                <span className="text-3xs text-slate-600 font-semibold tracking-wide">
                                                  Klik bulatan/kartu untuk memilih kunci jawaban benar
                                                </span>
                                              </div>

                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {['A', 'B', 'C', 'D'].map((letter, optIdx) => {
                                                  const isCorrect = q.correctOptionIndex === optIdx;
                                                  return (
                                                    <div
                                                      key={optIdx}
                                                      onClick={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                      className={`flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${isCorrect
                                                        ? 'bg-emerald-50/60 border-emerald-500 ring-2 ring-emerald-500/20'
                                                        : 'bg-white border-slate-200/90 hover:border-slate-300'
                                                        }`}
                                                    >
                                                      <input
                                                        type="radio"
                                                        name={`quiz-correct-add-${qIdx}`}
                                                        checked={isCorrect}
                                                        onChange={() => handleUpdateQuizQuestion(qIdx, 'correctOptionIndex', optIdx)}
                                                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                                                      />
                                                      <span
                                                        className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${isCorrect
                                                          ? 'bg-emerald-600 text-white'
                                                          : 'bg-slate-100 text-slate-600'
                                                          }`}
                                                      >
                                                        {letter}
                                                      </span>
                                                      <input
                                                        type="text"
                                                        required
                                                        value={q.options[optIdx] || ''}
                                                        onChange={(e) => handleUpdateQuizOption(qIdx, optIdx, e.target.value)}
                                                        onClick={(e) => e.stopPropagation()}
                                                        placeholder={`Pilihan ${letter}`}
                                                        className="w-full bg-transparent text-slate-900 text-xs sm:text-sm font-semibold focus:outline-none placeholder:text-slate-400"
                                                      />
                                                      {isCorrect && (
                                                        <span className="shrink-0 text-3xs font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                                          Kunci
                                                        </span>
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>

                                            {/* Input Penjelasan / Pembahasan */}
                                            <div>
                                              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                                                Pembahasan / Penjelasan Jawaban <span className="text-slate-400 font-normal normal-case">(opsional)</span>
                                              </label>
                                              <input
                                                type="text"
                                                value={q.explanation || ''}
                                                onChange={(e) => handleUpdateQuizQuestion(qIdx, 'explanation', e.target.value)}
                                                placeholder="Berikan penjelasan singkat mengapa jawaban tersebut benar..."
                                                className="w-full bg-white hover:border-slate-300 focus:border-blue-600 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs placeholder:text-slate-400"
                                              />
                                            </div>
                                          </div>
                                        ))}

                                        {/* Tombol Tambah Soal Tambahan di Bagian Bawah */}
                                        <button
                                          type="button"
                                          onClick={handleAddQuizQuestion}
                                          className="w-full py-3.5 border-2 border-dashed border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 rounded-2xl text-slate-500 hover:text-blue-600 font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                                        >
                                          <Plus size={16} strokeWidth={2.5} />
                                          <span>Tambah Soal Berikutnya</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="space-y-2.5">
                                    <label className="block text-xs sm:text-sm font-extrabold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-2">
                                      <FileText size={15} className="text-emerald-600" />
                                      <span>Konten Teks Artikel</span>
                                    </label>
                                    <div className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-2xs">
                                      <LexkitEditor
                                        value={lessonContent}
                                        onChange={(html) => setLessonContent(html)}
                                        className="bg-white"
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* Footer Action Bar */}
                                <div className="flex items-center justify-end gap-3.5 pt-4 border-t border-slate-100">
                                  <button
                                    type="button"
                                    onClick={handleCancelAddLesson}
                                    className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-700 font-bold text-sm sm:text-base rounded-2xl border border-slate-200 shadow-2xs transition-all cursor-pointer active:scale-95"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="submit"
                                    className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-sm sm:text-base rounded-2xl shadow-md shadow-blue-500/25 cursor-pointer active:scale-95 transition-all inline-flex items-center gap-2.5"
                                  >
                                    <Plus size={18} className="stroke-[3]" />
                                    <span>Tambah</span>
                                  </button>
                                </div>
                              </form>
                            </div>
                          ) : (
                            <div className="p-4 sm:p-5 bg-slate-50/40 border-t border-slate-100 flex items-center justify-center">
                              <button
                                type="button"
                                onClick={() => handleStartAddLesson(section.id)}
                                className="px-6 py-3 bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-black rounded-full shadow-md shadow-blue-500/25 hover:shadow-lg hover:shadow-blue-500/35 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-2.5 border border-blue-500/30"
                              >
                                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-white">
                                  <Plus size={14} className="stroke-[3]" />
                                </div>
                                <span>Tambah Materi</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Add Bab Form Card */}
            <form
              id="add-section-form"
              onSubmit={handleAddSection}
              className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-3xl p-6 sm:p-7 transition-all shadow-2xs space-y-4"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
                  <Plus size={20} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 uppercase tracking-wide">Tambah Bab Baru</h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">Buat bab berikutnya untuk mengelompokkan materi silabus kelas</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <input
                  id="new-section-input"
                  type="text"
                  required
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder="Contoh: Bab 2 - Routing & Server Components..."
                  className="flex-1 w-full bg-slate-50/70 hover:bg-white focus:bg-white border border-slate-200 focus:border-blue-600 rounded-2xl px-5 h-13 sm:h-14 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs placeholder:text-slate-400 placeholder:font-medium"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto px-7 sm:px-8 h-13 sm:h-14 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white rounded-2xl font-black text-xs sm:text-sm shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 transition-all cursor-pointer inline-flex items-center justify-center gap-2.5 shrink-0"
                >
                  <Plus size={18} className="stroke-[3]" />
                  <span>Tambah Bab</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Render Form Buat / Edit Kelas Mode (Halaman Penuh / Tab View, Bukan Modal)
  if (showCourseModal) {
    const isEditMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('action') === 'edit';
    if (isEditMode && !editingCourse) {
      return (
        <DashboardLayout>
          <div className="space-y-7 w-full mx-auto pb-16">
            <div className="bg-white border border-slate-200/90 rounded-3xl p-16 text-center shadow-sm">
              <div className="w-10 h-10 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin mx-auto mb-3" />
              <p className="text-slate-600 font-bold text-sm">Memuat formulir edit informasi kelas...</p>
            </div>
          </div>
        </DashboardLayout>
      );
    }

    return (
      <DashboardLayout>
        <div className="space-y-7 w-full mx-auto pb-16">

          {/* 1. TOP HEADER: Clean, Full-Width Banner with Subtle Gradient Accent & Custom SVG */}
          <div className="bg-gradient-to-r from-white via-blue-50/30 to-indigo-50/30 border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-[0_4px_25px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 ring-4 ring-blue-100/60 shrink-0">
                {editingCourse ? (
                  <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M11 4H4C3.44772 4 3 4.44772 3 5V19C3 19.5523 3.44772 20 4 20H18C18.5523 20 19 19.5523 19 19V12" stroke="white" strokeWidth="2" strokeLinecap="round" />
                    <path d="M18.5 2.5C19.3284 1.67157 20.6716 1.67157 21.5 2.5C22.3284 3.32843 22.3284 4.67157 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z" fill="white" fillOpacity="0.9" stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 3L2 8.5L12 14L22 8.5L12 3Z" fill="white" fillOpacity="0.95" />
                    <path d="M6 10.7V15.5C6 17.5 8.7 19.5 12 19.5C15.3 19.5 18 17.5 18 15.5V10.7L12 14L6 10.7Z" fill="white" fillOpacity="0.75" />
                    <path d="M22 8.5V15" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="1 3" />
                  </svg>
                )}
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {editingCourse ? 'Edit Informasi Kelas' : 'Tambah Kelas Baru'}
                </h1>
                <p className="text-slate-600 text-sm sm:text-base font-medium mt-1">
                  {editingCourse
                    ? 'Lengkapi formulir di bawah untuk memperbarui data kurikulum dan materi kelas.'
                    : 'Lengkapi formulir di bawah untuk menambahkan kelas dan kurikulum baru ke sistem pembelajaran.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCloseCourseModal}
              className="px-5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 font-extrabold text-xs sm:text-sm rounded-full border border-rose-200 shadow-2xs transition-all cursor-pointer inline-flex items-center gap-2 self-start sm:self-auto group shrink-0 active:scale-95"
            >
              <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform text-rose-600" />
              <span>Kembali</span>
            </button>
          </div>

          {/* Feedback Alert Message */}
          {message && (
            <div
              className={`p-5 rounded-2xl text-sm sm:text-base font-bold border flex items-center justify-between shadow-sm animate-in fade-in ${message.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
            >
              <div className="flex items-center gap-3">
                {message.type === 'success' ? (
                  <div className="w-9 h-9 rounded-full bg-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={22} strokeWidth={2.5} />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-full bg-rose-200 text-rose-800 flex items-center justify-center shrink-0">
                    <X size={22} strokeWidth={2.5} />
                  </div>
                )}
                <span>{message.text}</span>
              </div>
              <button
                onClick={() => setMessage(null)}
                className="font-black text-slate-600 hover:text-slate-900 cursor-pointer p-1 text-lg"
              >
                ✕
              </button>
            </div>
          )}

          {/* 2. MAIN FORM CONTAINER */}
          <form onSubmit={handleSubmitCourse} className="space-y-7">

            {/* SECTION 1: Informasi Dasar Kelas */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  1. Informasi Dasar Kelas
                </h3>
                <span className="px-3.5 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-sm font-black uppercase tracking-wide">
                  Wajib Diisi *
                </span>
              </div>

              {/* Judul Kelas */}
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                  Judul Kelas <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={handleTitleChange}
                  placeholder="Contoh: Intensive English Speaking & Communication Mastery"
                  className="w-full bg-slate-50/90 hover:bg-slate-50 focus:bg-white border border-slate-300 focus:border-blue-600 rounded-2xl px-5 py-4 text-slate-900 text-base font-bold placeholder:text-slate-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all shadow-2xs"
                />
                <div className="flex items-center justify-between text-sm text-slate-600 font-medium px-1">
                  <span>Buat judul yang jelas, menarik, dan langsung mencerminkan materi kelas.</span>
                  <span className="font-bold text-slate-700">{title.length} karakter</span>
                </div>
              </div>

              {/* Slug URL Unik */}
              <div className="space-y-2">
                <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                  Slug URL Kelas <span className="text-rose-600">*</span>
                </label>

                <div className="flex rounded-2xl border border-slate-300 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/15 transition-all shadow-2xs bg-white">
                  <span className="bg-slate-200/90 px-5 py-4 text-sm font-mono font-black text-slate-700 border-r border-slate-300 select-none flex items-center shrink-0">
                    /kelas/
                  </span>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={handleSlugChange}
                    placeholder="intensive-english-speaking"
                    className="w-full bg-slate-50/70 hover:bg-slate-50 focus:bg-white px-5 py-4 text-sm sm:text-base font-mono font-bold text-slate-900 transition-all focus:outline-none placeholder:text-slate-500"
                  />
                </div>
                <span className="text-sm text-slate-600 font-medium block px-1">
                  ⚡ Terisi otomatis dari judul kelas (dapat langsung diedit manual untuk kustomisasi link URL).
                </span>
              </div>

              {/* Deskripsi Materi (Lexkit Rich Text Editor) */}
              <div className="space-y-2">
                <div>
                  <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                    Deskripsi Ringkas Kurikulum
                  </label>
                </div>
                <div className="rounded-2xl border border-slate-300 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/15 transition-all shadow-2xs bg-white">
                  <LexkitEditor
                    value={description}
                    onChange={(html) => setDescription(html)}
                    placeholder="Jelaskan ringkasan kurikulum, target capaian, dan kemampuan yang akan dipelajari siswa setelah menyelesaikan kelas ini..."
                    className="min-h-[160px] bg-white"
                  />
                </div>
                <span className="text-xs sm:text-sm text-slate-500 font-medium block px-1">
                  ⚡ Anda dapat menggunakan format tebal, miring, daftar poin/angka, dan link pada deskripsi kurikulum.
                </span>
              </div>
            </div>

            {/* SECTION 2: Poin Utama & Target Kelas */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  2. Poin Utama & Target Kelas
                </h3>
                <span className="px-3.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-sm font-black uppercase tracking-wide">
                  Direkomendasikan
                </span>
              </div>

              <div className="space-y-6">

                {/* Sub-card 1: Poin Utama Kelas */}
                <div className="bg-gradient-to-br from-blue-50/70 via-white to-slate-50/50 border border-blue-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between gap-3 border-b border-blue-100/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
                          <path d="M9 12.5L11 14.5L15.5 9.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-base font-black text-slate-900">
                          Poin Utama Kelas
                        </h4>
                        <p className="text-sm text-slate-600 font-medium mt-1">
                          Materi atau kemampuan kunci yang akan dikuasai siswa.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddObjective}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Plus size={16} strokeWidth={3} />
                      <span>Tambah Poin</span>
                    </button>
                  </div>

                  {learningObjectives.length === 0 ? (
                    <div className="p-5 rounded-xl border-2 border-dashed border-blue-200 bg-white/70 text-sm sm:text-base text-slate-600 font-semibold text-center">
                      Belum ada poin utama kelas.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {learningObjectives.map((obj, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-300 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20">
                          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 ml-1">
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M5 13L9 17L19 7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </div>
                          <input
                            type="text"
                            value={obj}
                            onChange={(e) => handleUpdateObjective(idx, e.target.value)}
                            placeholder={`Contoh: ${idx === 0
                              ? 'Memahami konsep dasar dan alur kerja dari nol'
                              : idx === 1
                                ? 'Mampu mempraktikkan materi ke studi kasus nyata'
                                : 'Menguasai strategi tingkat lanjut'
                              }`}
                            className="w-full py-2 px-2 text-base font-bold text-slate-900 placeholder:text-slate-500 focus:outline-none bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveObjective(idx)}
                            className="w-8 h-8 rounded-xl hover:bg-rose-100 text-slate-500 hover:text-rose-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                            title="Hapus poin ini"
                          >
                            <X size={16} strokeWidth={2.5} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sub-card 2: Target Kelas */}
                <div className="bg-gradient-to-br from-indigo-50/70 via-white to-slate-50/50 border border-indigo-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between gap-3 border-b border-indigo-100/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M16 21V19C16 17.3431 14.6569 16 13 16H7C5.34315 16 4 17.3431 4 19V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          <circle cx="10" cy="8" r="4" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
                          <path d="M20 21V19C19.9984 17.8288 19.3364 16.7641 18.28 16.23M16 4.2C17.07 4.67 17.82 5.75 17.82 7C17.82 8.25 17.07 9.33 16 9.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-base font-black text-slate-900">
                          Target Kelas
                        </h4>
                        <p className="text-sm text-slate-600 font-medium mt-1">
                          Profil atau latar belakang siswa yang paling cocok.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddAudience}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm rounded-xl shadow-md shadow-indigo-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Plus size={16} strokeWidth={3} />
                      <span>Tambah Target</span>
                    </button>
                  </div>

                  {targetAudience.length === 0 ? (
                    <div className="p-5 rounded-xl border-2 border-dashed border-indigo-200 bg-white/70 text-sm sm:text-base text-slate-600 font-semibold text-center">
                      Belum ada target kelas.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {targetAudience.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 bg-white p-1.5 rounded-2xl border border-slate-300 shadow-2xs focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-500/20">
                          <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 ml-1">
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M5 13L9 17L19 7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </div>
                          <input
                            type="text"
                            value={item}
                            onChange={(e) => handleUpdateAudience(idx, e.target.value)}
                            placeholder={`Contoh: ${idx === 0
                              ? 'Pemula yang ingin belajar materi secara terarah'
                              : idx === 1
                                ? 'Praktisi yang ingin meningkatkan keahlian spesifik'
                                : 'Mahasiswa yang mempersiapkan karir'
                              }`}
                            className="w-full py-2 px-2 text-base font-bold text-slate-900 placeholder:text-slate-500 focus:outline-none bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveAudience(idx)}
                            className="w-8 h-8 rounded-xl hover:bg-rose-100 text-slate-500 hover:text-rose-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer mr-1"
                            title="Hapus target ini"
                          >
                            <X size={16} strokeWidth={2.5} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* SECTION 3: Kategori & Level Kelas */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-7">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  3. Kategori & Level Kelas
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Kategori Bidang */}
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                    Kategori Bidang Keahlian
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full bg-slate-50 hover:bg-white border border-slate-300 rounded-2xl px-5 py-4 text-slate-900 text-sm sm:text-base font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-600 transition-all cursor-pointer shadow-2xs"
                  >
                    <option value="">— Tanpa Kategori —</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                {/* Estimasi Durasi Belajar */}
                <div className="space-y-2">
                  <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                    Estimasi Durasi Belajar
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={(() => {
                        let totalMinutes = 0;
                        if (editingCourse?.sections && editingCourse.sections.length > 0) {
                          const totalSeconds = editingCourse.sections.reduce((acc, sec) => {
                            return acc + (sec.lessons?.reduce((lAcc, l) => lAcc + (l.duration || 0), 0) || 0);
                          }, 0);
                          totalMinutes = Math.round(totalSeconds / 60);
                        }
                        if (totalMinutes === 0 && editingCourse?.estimatedDuration) {
                          totalMinutes = editingCourse.estimatedDuration;
                        }
                        return formatDurationDisplay(totalMinutes);
                      })()}
                      className="w-full bg-slate-100 border border-slate-300 rounded-2xl px-5 py-4 text-slate-800 text-sm sm:text-base font-bold cursor-not-allowed select-none shadow-2xs"
                    />
                  </div>
                  <p className="text-sm text-slate-600 font-medium px-1">
                    ⚡ Otomatis terkalkulasi dari akumulasi durasi materi di silabus.
                  </p>
                </div>
              </div>

              {/* Tingkat Kesulitan (Level) 3 Cards Selector */}
              <div className="space-y-3 pt-2">
                <label className="block text-sm font-black text-slate-800 uppercase tracking-wide">
                  Tingkat Kesulitan (Level) <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    {
                      id: 'beginner',
                      name: 'Pemula',
                      desc: 'Mulai dari materi dasar tanpa prasyarat rumit',
                      activeClass: 'bg-emerald-50 border-2 border-emerald-500 shadow-md shadow-emerald-500/10 ring-4 ring-emerald-500/15 text-emerald-950',
                      checkBg: 'bg-emerald-600 border-emerald-600 text-white',
                      icon: (
                        <svg className="w-5 h-5 text-emerald-600" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M12 22V12M12 12C12 7.02944 16.0294 3 21 3C21 8 17 12 12 12ZM12 12C12 8 8 4 3 4C3 9 7.02944 12 12 12Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ),
                    },
                    {
                      id: 'intermediate',
                      name: 'Menengah',
                      desc: 'Memahami konsep pokok & dasar materi pembelajaran',
                      activeClass: 'bg-blue-50 border-2 border-blue-500 shadow-md shadow-blue-500/10 ring-4 ring-blue-500/15 text-blue-950',
                      checkBg: 'bg-blue-600 border-blue-600 text-white',
                      icon: (
                        <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M12 2C10.5 4.5 9 7 9 10C9 13 11 14.5 12 17C13 14.5 15 13 15 10C15 7 13.5 4.5 12 2Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" />
                          <path d="M12 22C6.47715 22 2 17.5228 2 12C2 8.5 4 6 5.5 4.5C5.5 8 7 10.5 9 12C9 9 11 7 12 5C13 7 15 9 15 12C17 10.5 18.5 8 18.5 4.5C20 6 22 8.5 22 12C22 17.5228 17.5228 22 12 22Z" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.8" />
                        </svg>
                      ),
                    },
                    {
                      id: 'advanced',
                      name: 'Mahir',
                      desc: 'Penerapan lanjutan, strategi spesifik & profesional',
                      activeClass: 'bg-purple-50 border-2 border-purple-500 shadow-md shadow-purple-500/10 ring-4 ring-purple-500/15 text-purple-950',
                      checkBg: 'bg-purple-600 border-purple-600 text-white',
                      icon: (
                        <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M2 19H22V21H2V19ZM3 6L7 11L12 4L17 11L21 6L20 17H4L3 6Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                          <circle cx="12" cy="4" r="1.5" fill="currentColor" />
                          <circle cx="3" cy="6" r="1.5" fill="currentColor" />
                          <circle cx="21" cy="6" r="1.5" fill="currentColor" />
                        </svg>
                      ),
                    },
                  ].map((lvl) => {
                    const isSelected = level === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setLevel(lvl.id)}
                        className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${isSelected
                          ? lvl.activeClass
                          : 'bg-slate-50/80 border-slate-200/90 hover:bg-slate-100/70 hover:border-slate-300 text-slate-800'
                          }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            {lvl.icon}
                            <span className="text-sm font-black uppercase tracking-wide">
                              {lvl.name}
                            </span>
                          </div>
                          <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${isSelected ? lvl.checkBg : 'border-slate-300 bg-white'
                            }`}>
                            {isSelected && <Check size={12} strokeWidth={3} />}
                          </div>
                        </div>
                        <p className="text-sm sm:text-base font-medium text-slate-600 leading-snug">
                          {lvl.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* SECTION 4: Media & Sampul Kelas */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  4. Media & Sampul Kelas
                </h3>
                <span className="px-3.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-sm font-black">
                  {photos.length}/6 Foto Terunggah
                </span>
              </div>

              {/* Upload Dropzone */}
              {photos.length < 6 && (
                <label className="flex flex-col items-center justify-center p-8 sm:p-10 border-2 border-dashed border-blue-300 hover:border-blue-600 bg-gradient-to-b from-blue-50/40 via-slate-50/30 to-indigo-50/20 hover:bg-blue-50/60 rounded-2xl cursor-pointer transition-all group">
                  <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-3 group-hover:scale-110 transition-transform shadow-md shadow-blue-500/25">
                    <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M7 16C4.23858 16 2 13.7614 2 11C2 8.41012 3.96229 6.27988 6.5 6.035C7.29 3.69 9.45 2 12 2C15.14 2 17.74 4.41 17.97 7.51C20.25 7.84 22 9.77 22 12.1C22 14.81 19.81 17 17.1 17H16M12 12V21M12 12L9 15M12 12L15 15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span className="text-base font-black text-slate-900">Unggah Gambar Cover Kelas</span>
                  <span className="text-sm sm:text-base font-medium text-slate-600 mt-1.5">Format PNG, JPG, WEBP rasio 16:9 hingga 6 foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}

              {/* Photo Grid Preview */}
              {photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-1">
                  {photos.map((url, idx) => (
                    <div
                      key={idx}
                      className={`relative group rounded-2xl overflow-hidden border ${idx === 0
                        ? 'border-2 border-emerald-500 shadow-md ring-4 ring-emerald-500/20'
                        : 'border-slate-300'
                        }`}
                    >
                      <img src={resolveFileUrl(url)} alt={`Cover ${idx + 1}`} className="w-full h-36 object-cover" />

                      {idx === 0 ? (
                        <div className="absolute top-2 left-2 bg-emerald-600 text-white text-xs font-black px-2.5 py-1 rounded-full shadow-sm inline-flex items-center gap-1">
                          <Star size={12} fill="currentColor" /> THUMBNAIL UTAMA
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryPhoto(idx)}
                          className="absolute top-2 left-2 bg-slate-900/85 hover:bg-slate-900 text-white text-xs font-extrabold px-3 py-1 rounded-full backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          Jadikan Utama
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="absolute top-2 right-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black w-8 h-8 rounded-full flex items-center justify-center shadow-md transition-all cursor-pointer"
                        title="Hapus foto ini"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <span className="text-sm sm:text-base text-slate-600 font-medium block px-1">
                ⚡ Foto pertama (dengan badge hijau) otomatis dijadikan gambar cover kartu kelas di katalog siswa.
              </span>

            </div>

            {/* SECTION 5: Status Publikasi Kelas */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  5. Status Publikasi Kelas
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setStatus('draft')}
                  className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${status === 'draft'
                    ? 'bg-amber-50 border-2 border-amber-500 shadow-md shadow-amber-500/10 ring-4 ring-amber-500/15'
                    : 'bg-slate-50/80 border-slate-200/90 hover:bg-amber-50/40 hover:border-amber-300'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black uppercase text-amber-800 flex items-center gap-2">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M6 2H18M6 22H18M7 2V6C7 8 9 10 12 10C15 10 17 8 17 6V2M7 22V18C7 16 9 14 12 14C15 14 17 16 17 18V22" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span>Draft</span>
                    </span>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${status === 'draft' ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-300 bg-white'
                      }`}>
                      {status === 'draft' && <Check size={12} strokeWidth={3} />}
                    </div>
                  </div>
                  <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                    Hanya instruktur pengampu yang dapat melihat dan menyusun modul silabus kelas.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setStatus('published')}
                  className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${status === 'published'
                    ? 'bg-emerald-50 border-2 border-emerald-500 shadow-md shadow-emerald-500/10 ring-4 ring-emerald-500/15'
                    : 'bg-slate-50/80 border-slate-200/90 hover:bg-emerald-50/40 hover:border-emerald-300'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black uppercase text-emerald-800 flex items-center gap-2">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" />
                        <path d="M3.6 9H20.4M3.6 15H20.4M12 3C14.5 6 15.5 9 15.5 12C15.5 15 14.5 18 12 21C9.5 18 8.5 15 8.5 12C8.5 9 9.5 6 12 3Z" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                      <span>Published</span>
                    </span>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${status === 'published' ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                      }`}>
                      {status === 'published' && <Check size={12} strokeWidth={3} />}
                    </div>
                  </div>
                  <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                    Kelas aktif dipublikasikan dan langsung dapat diakses oleh seluruh siswa terdaftar.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setStatus('archived')}
                  className={`p-6 rounded-2xl text-left transition-all border cursor-pointer flex flex-col justify-between space-y-3.5 ${status === 'archived'
                    ? 'bg-rose-50 border-2 border-rose-500 shadow-md shadow-rose-500/10 ring-4 ring-rose-500/15'
                    : 'bg-slate-50/80 border-slate-200/90 hover:bg-rose-50/40 hover:border-rose-300'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black uppercase text-rose-800 flex items-center gap-2">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <rect x="3" y="3" width="18" height="5" rx="1.5" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="2" />
                        <path d="M4 8V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M10 12H14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                      </svg>
                      <span>Archived</span>
                    </span>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${status === 'archived' ? 'bg-rose-600 border-rose-600 text-white' : 'border-slate-300 bg-white'
                      }`}>
                      {status === 'archived' && <Check size={12} strokeWidth={3} />}
                    </div>
                  </div>
                  <p className="text-sm sm:text-base font-medium text-slate-600 leading-relaxed">
                    Kelas diarsipkan dan tidak ditampilkan pada daftar katalog aktif siswa.
                  </p>
                </button>
              </div>
              <div className="pt-2">
                <label className="block text-sm font-black text-slate-900 mb-2">
                  Visibilitas Kelas <span className="text-slate-400 font-semibold">(berlaku saat status Published)</span>
                </label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'tenant' | 'private')}
                  className="w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="public">🌍 Umum — tampil di katalog publik & bisa diikuti siapa saja</option>
                  <option value="tenant">🏫 Siswa — hanya murid sekolah ini yang bisa melihat & mengikuti</option>
                  <option value="private">🔒 Tersembunyi — hanya via batch/undangan admin</option>
                </select>
                <p className="text-xs text-slate-500 font-medium mt-2">
                  {visibility === 'public' && 'Kelas muncul di katalog publik /kelas-terbuka dan tombol "Ikuti Kelas" aktif untuk umum.'}
                  {visibility === 'tenant' && 'Kelas hanya bisa diakses murid institusi ini lewat batch atau didaftarkan admin (belum ada katalog sekolah).'}
                  {visibility === 'private' && 'Kelas tidak tampil di katalog mana pun; murid hanya bisa masuk lewat batch atau didaftarkan admin.'}
                </p>
              </div>
            </div>

            {/* SECTION 6: Bottom Action Bar (Tetap di Bawah) */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.03)] flex flex-col-reverse sm:flex-row items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleCloseCourseModal}
                className="w-full sm:w-auto px-9 py-4 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 active:scale-[0.99] border border-rose-200 font-black text-base rounded-full shadow-2xs transition-all cursor-pointer text-center inline-flex items-center justify-center gap-2"
              >
                <X size={18} strokeWidth={2.5} />
                <span>Batal</span>
              </button>

              <button
                type="submit"
                disabled={formSubmitting}
                className="w-full sm:w-auto px-10 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.99] text-white font-black text-base rounded-full shadow-lg shadow-blue-500/25 transition-all cursor-pointer inline-flex items-center justify-center gap-2.5"
              >
                {formSubmitting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M5 13L9 17L19 7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M18 2L19 4L21 5L19 6L18 8L17 6L15 5L17 4L18 2Z" fill="currentColor" />
                  </svg>
                )}
                <span>
                  {formSubmitting
                    ? 'Menyimpan...'
                    : editingCourse
                      ? 'Simpan'
                      : 'Buat Kelas'}
                </span>
              </button>
            </div>

          </form>
        </div>
      </DashboardLayout>
    );
  }

  // Main Course Management Mode
  const filteredCourses = courses.filter((c) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      c.title.toLowerCase().includes(query) ||
      (c.category?.name || '').toLowerCase().includes(query) ||
      c.slug.toLowerCase().includes(query);

    const isPublished = (c.visibility || 'public') !== 'private';
    if (filterTab === 'published') return matchesSearch && isPublished;
    if (filterTab === 'draft') return matchesSearch && !isPublished;
    return matchesSearch;
  });

  const totalPublishedCount = courses.filter((c) => (c.visibility || 'public') !== 'private').length;
  const totalDraftCount = courses.filter((c) => (c.visibility || 'public') === 'private').length;
  const totalAllLearners = courses.reduce(
    (acc, c) => acc + (c._count?.courseEnrollments || c._count?.enrollments || 0),
    0
  );

  // 4 Bento Stat Cards with Custom Crisp Vector SVG Icons
  const bentoStats = [
    {
      label: 'Total Kelas Diampu',
      value: `${courses.length}`,
      sub: 'Semua kurikulum kelas',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center relative shadow-lg shadow-blue-500/25 ring-4 ring-blue-50">
          <IconBookGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
          </div>
        </div>
      ),
    },
    {
      label: 'Kelas Dipublish',
      value: `${totalPublishedCount}`,
      sub: 'Aktif diakses siswa',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-400 text-white flex items-center justify-center relative shadow-lg shadow-emerald-500/25 ring-4 ring-emerald-50">
          <IconGlobePublish size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <CheckCircle2 size={11} strokeWidth={3} />
          </div>
        </div>
      ),
    },
    {
      label: 'Kelas Draft',
      value: `${totalDraftCount}`,
      sub: 'Dalam penyusunan silabus',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-400 text-white flex items-center justify-center relative shadow-lg shadow-amber-500/25 ring-4 ring-amber-50">
          <IconFolderDraft size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-amber-400 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <Clock size={11} strokeWidth={3} className="text-amber-950" />
          </div>
        </div>
      ),
    },
    {
      label: 'Total Siswa Terdaftar',
      value: `${totalAllLearners}`,
      sub: 'Akumulasi seluruh kelas',
      icon: (
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-sky-500 via-blue-500 to-cyan-400 text-white flex items-center justify-center relative shadow-lg shadow-sky-500/25 ring-4 ring-sky-50">
          <IconLearnersGradient size={26} className="text-white drop-shadow-sm" />
          <div className="w-4 h-4 rounded-full bg-blue-500 text-white flex items-center justify-center absolute top-0 right-0 border-2 border-white shadow-xs">
            <IconSparkleRadiant size={11} className="text-white" />
          </div>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8 pb-16">
        {/* 1. PAGE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Manajemen Materi Kelas
            </h2>
            <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
              Kelola kurikulum, susun bab materi video & kuis, dan pantau publikasi modul pembelajaran Anda
            </p>
          </div>

          <button
            onClick={handleOpenCreateModal}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 inline-flex items-center gap-2 transition-all transform hover:scale-[1.02] cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Buat Kelas Baru</span>
          </button>
        </div>

        {/* 2. 4 BENTO STAT CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {bentoStats.map((stat, i) => (
            <div
              key={i}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-blue-100/70 shadow-[0_10px_30px_rgba(37,99,235,0.03)] hover:shadow-md hover:border-blue-200 transition-all flex items-center gap-4 sm:gap-5 group"
            >
              <div className="flex-shrink-0 group-hover:scale-105 transition-transform">{stat.icon}</div>
              <div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight tracking-tight">
                  {stat.value}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">{stat.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Feedback Alert Message */}
        {message && (
          <div
            className={`p-4 rounded-2xl text-sm font-bold border flex items-center justify-between shadow-sm animate-in fade-in ${message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
          >
            <div className="flex items-center gap-2">
              {message.type === 'success' ? (
                <CheckCircle2 size={18} className="text-emerald-600" />
              ) : (
                <X size={18} className="text-rose-600" />
              )}
              <span>{message.text}</span>
            </div>
            <button
              onClick={() => setMessage(null)}
              className="font-black text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* 3. SECTION: DAFTAR KURIKULUM & KELAS (SEARCH & FILTER TABS) */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Daftar Kurikulum Kelas
              </h3>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                Susun modul materi, video pembelajaran, dan kuis interaktif pada masing-masing kelas
              </p>
            </div>

            {/* Controls: Search Bar & Segmented Tabs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Search Box */}
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul kelas..."
                  className="w-full sm:w-56 bg-white border border-slate-200/90 rounded-2xl pl-9 pr-4 py-2 text-xs sm:text-sm font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-xs transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Filter Tabs (Responsive Segmented Pills) */}
              <div className="flex items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/70 overflow-x-auto max-w-full">
                <button
                  onClick={() => setFilterTab('all')}
                  className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${filterTab === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                    }`}
                >
                  Semua ({courses.length})
                </button>
                <button
                  onClick={() => setFilterTab('published')}
                  className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${filterTab === 'published' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                    }`}
                >
                  Dipublish ({totalPublishedCount})
                </button>
                <button
                  onClick={() => setFilterTab('draft')}
                  className={`whitespace-nowrap px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer ${filterTab === 'draft' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-700 hover:text-slate-950'
                    }`}
                >
                  Draft ({totalDraftCount})
                </button>
              </div>
            </div>
          </div>

          {/* Course Cards Grid */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-4">
              <div className="w-12 h-12 rounded-full border-4 border-blue-600/20 border-t-blue-600 animate-spin" />
              <span className="text-slate-700 text-sm font-bold">Memuat daftar kelas...</span>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-blue-100 shadow-sm space-y-4">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
                <BookOpen size={28} />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black text-slate-900">Tidak ada kelas ditemukan</h4>
                <p className="text-xs sm:text-sm font-semibold text-slate-500 max-w-sm mx-auto">
                  {searchQuery
                    ? `Tidak ada hasil untuk kata kunci "${searchQuery}". Coba kata kunci lain.`
                    : 'Belum ada kelas yang dibuat. Mulai buat kurikulum kelas pertama Anda sekarang!'}
                </p>
              </div>
              <button
                onClick={handleOpenCreateModal}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold shadow-md shadow-blue-500/20 inline-flex items-center gap-2 cursor-pointer transition-all hover:scale-105"
              >
                <Plus size={15} />
                <span>Buat Kelas Sekarang</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {filteredCourses.map((course) => {
                const lessonCount =
                  course.sections?.reduce((acc, s) => acc + (s.lessons?.length || 0), 0) || 0;
                const sectionCount = course.sections?.length || 0;
                const isPublic = (course.visibility || 'public') !== 'private';
                const enrollmentsCount =
                  course._count?.courseEnrollments || course._count?.enrollments || 0;

                return (
                  <div
                    key={course.id}
                    className="bg-white rounded-3xl p-6 sm:p-7 border border-blue-100/70 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:border-blue-200 hover:shadow-md transition-all flex flex-col justify-between space-y-6 group"
                  >
                    {/* Header: Badges & Thumbnail */}
                    <div className="space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-3.5 py-1 rounded-full bg-blue-50 text-blue-700 font-extrabold text-xs border border-blue-100 uppercase tracking-wide">
                            {course.category?.name || 'Umum'}
                          </span>
                          <span className="text-xs font-bold text-slate-600">
                            &bull; {formatCourseLevel(course.level)}
                          </span>
                        </div>

                        {/* Status Badge */}
                        <div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${isPublic
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${isPublic ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                                }`}
                            />
                            <span>{isPublic ? 'Published' : 'Draft'}</span>
                          </span>
                        </div>
                      </div>

                      {/* Course Title & Slug */}
                      <div>
                        <h4 className="text-lg sm:text-xl font-black text-slate-900 leading-snug group-hover:text-blue-600 transition-colors">
                          {course.title}
                        </h4>
                        <div className="text-xs font-bold text-slate-400 font-mono mt-0.5">
                          /{course.slug}
                        </div>
                      </div>

                      {/* Course Description */}
                      <p className="text-slate-700 text-xs sm:text-sm font-medium line-clamp-2 leading-relaxed">
                        {course.description
                          ? course.description.replace(/<[^>]*>?/gm, '')
                          : 'Kurikulum materi terstruktur untuk menguasai keterampilan industri teknologi modern.'}
                      </p>
                    </div>

                    {/* Meta Info & Actions Bar */}
                    <div className="space-y-4 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="text-slate-700 font-semibold truncate max-w-[75%]">
                          Kurikulum:{' '}
                          <strong className="text-blue-600 font-bold">
                            {sectionCount} Bab &bull; {lessonCount} Modul
                          </strong>
                        </span>
                        <span className="text-slate-950 font-black text-xs sm:text-sm">
                          {enrollmentsCount} Siswa Terdaftar
                        </span>
                      </div>

                      {/* Progress Bar (Kelengkapan Silabus) */}
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-600 h-full rounded-full transition-all duration-500 ease-out"
                          style={{
                            width: `${Math.min(100, Math.max(15, sectionCount * 25))}%`,
                          }}
                        />
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {/* Primary Button: Kelola Silabus */}
                        <button
                          onClick={() => handleOpenSyllabus(course)}
                          className="flex-1 py-2.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 group/btn cursor-pointer"
                        >
                          <Layers size={16} />
                          <span>Kelola Silabus</span>
                          <ArrowRight
                            size={14}
                            className="group-hover/btn:translate-x-1 transition-transform"
                          />
                        </button>

                        {/* Secondary Button: Pratinjau Kelas */}
                        <a
                          href={`/kelas/${course.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          title="Pratinjau Materi Kelas"
                        >
                          <Eye size={15} />
                          <span className="hidden sm:inline">Pratinjau</span>
                        </a>

                        {/* Edit Info Button */}
                        <button
                          onClick={() => handleOpenEditModal(course)}
                          className="px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          title="Edit Informasi Kelas"
                        >
                          <Edit3 size={15} />
                          <span className="hidden sm:inline">Edit</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => handleDeleteCourse(course.id, course.title)}
                          className="p-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition-all inline-flex items-center justify-center cursor-pointer border border-rose-100"
                          title="Hapus Kelas"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
