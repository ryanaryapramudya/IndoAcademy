"use client";

import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { NotificationProvider } from '@/components/NotificationContext';
import NotificationBell from '@/components/NotificationBell';
import SearchModal from '@/components/SearchModal';
import api from '@/lib/api';
import Link from 'next/link';
import LexkitEditor from '@/components/LexkitEditor';
import CourseDiscussion from '@/components/CourseDiscussion';
import CelebrationReviewModal, { MyReview } from '@/components/CelebrationReviewModal';
import CourseDetailView from '@/components/CourseDetailView';
import LessonQuizRunner from '@/components/LessonQuizRunner';
import {
  FileText,
  HelpCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Archive,
  Image as ImageIcon,
  Sparkles,
  BookOpen,
  Video,
  ArrowLeft,
  Send,
  Upload,
  Layers,
  Search,
  Settings,
  Download,
  MessageSquare,
  MessagesSquare,
  PlayCircle,
  ChevronDown,
  ChevronUp,
  Menu,
  Moon,
  AlignLeft,
  Info,
  Link2,
  PenTool,
  Globe,
  Edit3,
  Lock,
  X,
  RotateCcw,
  AlertCircle,
  Award,
  Star,
  LogOut,
} from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  slug: string;
  type: string;
  description: string | null;
  videoYoutubeId: string | null;
  content: string | null;
  duration: number;
  isPreview: boolean;
  order: number;
}

interface Section {
  id: string;
  title: string;
  lessons: Lesson[];
}

interface Course {
  id: string;
  title: string;
  sections: Section[];
  hasCertificate?: boolean;
  isEnrolled?: boolean;
}

interface Note {
  id: string;
  videoTimestamp: number;
  noteText: string;
}

interface CourseReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: { name: string };
}

interface UserInfo {
  id: string;
  name: string;
  role: string;
}

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: any;
  }
}

function CoursePageClient() {
  const { id: courseId } = useParams();
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  
  const [course, setCourse] = useState<Course | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [showPlayer, setShowPlayer] = useState(false);
  const [playerCheckDone, setPlayerCheckDone] = useState(false);

  // Auto-buka player jika datang dari tombol "Lanjut Belajar" (via sessionStorage)
  // URL selalu bersih: /kelas/{slug} tanpa param
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let autoOpen = false;
    try { autoOpen = sessionStorage.getItem('autoOpenPlayer') === '1'; } catch {}
    if (!autoOpen) {
      setPlayerCheckDone(true);
      return;
    }
    if (authLoading || !course) return;
    if (!showPlayer) {
      const isEnrolled = (course as any)?.isEnrolled;
      if (isEnrolled) {
        setShowPlayer(true);
      }
      try { sessionStorage.removeItem('autoOpenPlayer'); } catch {}
    }
    setPlayerCheckDone(true);
  }, [showPlayer, course, authLoading, user]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dark Mode & Sidebar Toggle state
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  // Navbar ala dashboard: search modal, avatar dropdown, logout modal
  const [searchOpen, setSearchOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isClosingLogout, setIsClosingLogout] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  // Section Accordion State (Menyimpan daftar ID section yang terbuka)
  const [openSectionIds, setOpenSectionIds] = useState<string[]>([]);
  // Completed Lessons State (Menyimpan ID modul yang sudah diselesaikan)
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);

  // --- GATING TUGAS "HARUS DINILAI DULU" ---
  // Status submission siswa sendiri per assignment (lesson id -> status),
  // dimuat sekali dari endpoint my-submissions saat course dimuat.
  const [mySubmissionStatus, setMySubmissionStatus] = useState<Record<string, string>>({});
  const [mySubmissionsLoaded, setMySubmissionsLoaded] = useState(false);

  // Flag requireGrading dibaca dari lesson.content (JSON tugas) — content
  // sudah sampai ke player untuk semua lesson via payload course, jadi
  // tidak perlu endpoint baru untuk flag-nya.
  const parseRequireGrading = (lesson: Lesson): boolean => {
    if (!lesson || lesson.type !== 'assignment' || !lesson.content) return false;
    try {
      const parsed = JSON.parse(lesson.content);
      return parsed?.requireGrading === true;
    } catch {
      return false;
    }
  };

  // Kembalikan tugas gated yang memblokir lesson ini (null = tidak terkunci).
  // Aturan: setiap tugas gated yang belum 'graded' mengunci SEMUA lesson
  // setelahnya; lesson yang sudah selesai tidak dikunci retroaktif; hanya
  // role learner yang terkunci (preview instruktur/admin & guest tidak diubah).
  const getGateBlocker = (lesson: Lesson): Lesson | null => {
    if (!course || !lesson || !mySubmissionsLoaded) return null;
    if (user?.role !== 'learner') return null;
    if (completedLessonIds.includes(lesson.id)) return null;
    const all = course.sections.flatMap((s) => s.lessons || []);
    const idx = all.findIndex((l) => l.id === lesson.id);
    if (idx < 0) return null;
    for (let i = 0; i < idx; i++) {
      const prev = all[i];
      if (parseRequireGrading(prev) && mySubmissionStatus[prev.id] !== 'graded') {
        return prev;
      }
    }
    return null;
  };

  // Bila materi aktif ternyata terkunci gating (mis. dari localStorage/DB
  // sebelum peta status termuat), pindahkan ke materi terbuka pertama.
  useEffect(() => {
    if (!mySubmissionsLoaded || !course || !activeLesson) return;
    if (!getGateBlocker(activeLesson)) return;
    const all = course.sections.flatMap((s) => s.lessons || []);
    const firstOpen = all.find((l) => !getGateBlocker(l));
    if (firstOpen && firstOpen.id !== activeLesson.id) setActiveLesson(firstOpen);
  }, [mySubmissionsLoaded, course?.id]);

  // Buka semua section secara default saat data course dimuat
  useEffect(() => {
    if (course && course.sections && course.sections.length > 0) {
      setOpenSectionIds(course.sections.map(s => s.id));
    }
  }, [course?.id]);
  // Tutup dropdown avatar saat klik di luar; "/" membuka pencarian (ala dashboard)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) setAvatarOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !searchOpen) {
        const el = document.activeElement as HTMLElement | null;
        const tag = el?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !el?.isContentEditable) {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [searchOpen]);

  const handleOpenLogoutModal = () => {
    setIsClosingLogout(false);
    setShowLogoutModal(true);
  };

  const handleCloseLogoutModal = () => {
    setIsClosingLogout(true);
    setTimeout(() => {
      setShowLogoutModal(false);
      setIsClosingLogout(false);
    }, 400);
  };

  const toggleSection = (sectionId: string) => {
    setOpenSectionIds(prev => 
      prev.includes(sectionId) 
        ? prev.filter(id => id !== sectionId)
        : [...prev, sectionId]
    );
  };

  // Daftar kuis backend-driven untuk course ini (pengganti kuis client-side)
  const [quizzes, setQuizzes] = useState<Array<{ id: string; title: string; timer?: number | null; passingGrade: number; maxAttempts: number; lessonId?: string | null; dueDate?: string | null; latePolicy?: string; questionsCount?: number; allowRetryAfterComplete?: boolean }>>([]);
  const [quizAttempts, setQuizAttempts] = useState<Array<{ quizId: string; score: number; isPassed: boolean; status: string; submittedAt?: string | null; isLate?: boolean }>>([]);
  const [quizzesLoading, setQuizzesLoading] = useState(false);

  useEffect(() => {
    if (!course?.id || !user) return;
    let cancelled = false;
    setQuizzesLoading(true);
    api.get(`/quizzes?courseId=${course.id}`)
      .then((res) => { if (!cancelled) setQuizzes(res.data || []); })
      .catch(() => { if (!cancelled) setQuizzes([]); })
      .finally(() => { if (!cancelled) setQuizzesLoading(false); });
    api.get('/quizzes/attempts/student')
      .then((res) => { if (!cancelled) setQuizAttempts(res.data || []); })
      .catch(() => { if (!cancelled) setQuizAttempts([]); });
    return () => { cancelled = true; };
  }, [course?.id]);

  // Tabs state
  const [activeTab, setActiveTab] = useState<'deskripsi' | 'about' | 'catatan' | 'tugas' | 'diskusi'>('deskripsi');
  
  // Notes state
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [claimMessage, setClaimMessage] = useState<string | null>(null);

  // Ulasan course yang sudah di-approve (endpoint publik)
  const [reviews, setReviews] = useState<CourseReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  // Modal perayaan 100% + ulasan
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationMode, setCelebrationMode] = useState<'celebration' | 'review'>('celebration');
  const [myReview, setMyReview] = useState<MyReview | null>(null);
  const prevCompletedRef = useRef<boolean | null>(null);

  // Ambil ulasan milik sendiri (untuk status "Ubah" vs "Beri")
  useEffect(() => {
    if (!courseId || !user) return;
    let isMounted = true;
    api.get(`/reviews/my/${courseId}`)
      .then((res) => { if (isMounted) setMyReview(res.data || null); })
      .catch(() => { if (isMounted) setMyReview(null); });
    return () => { isMounted = false; };
  }, [courseId]);

  const refreshMyReview = () => {
    if (!courseId) return;
    api.get(`/reviews/my/${courseId}`)
      .then((res) => setMyReview(res.data || null))
      .catch(() => {});
  };

  // Deteksi transisi ke 100% selesai -> tampilkan modal perayaan sekali saja per course.
  // Meng-cover semua jalur: teks, video manual, video auto-90%.
  useEffect(() => {
    if (!course?.sections || !courseId) return;
    const allLessons = course.sections.flatMap((s: any) => s.lessons || []);
    const isAllCompleted = allLessons.length > 0 && allLessons.every((l: any) => completedLessonIds.includes(l.id));
    if (prevCompletedRef.current === null) {
      prevCompletedRef.current = isAllCompleted;
      return;
    }
    if (isAllCompleted && !prevCompletedRef.current) {
      const flag = `celebration_shown_${courseId}`;
      if (!localStorage.getItem(flag)) {
        localStorage.setItem(flag, '1');
        setCelebrationMode('celebration');
        setShowCelebration(true);
      }
    }
    prevCompletedRef.current = isAllCompleted;
  }, [course, completedLessonIds, courseId]);

  useEffect(() => {
    if (!courseId) return;
    let isMounted = true;
    const fetchReviews = async () => {
      try {
        setReviewsLoading(true);
        const res = await api.get(`/reviews/course/${courseId}`);
        if (isMounted) setReviews(res.data || []);
      } catch (err) {
        console.error('Gagal memuat ulasan:', err);
        if (isMounted) setReviews([]);
      } finally {
        if (isMounted) setReviewsLoading(false);
      }
    };
    fetchReviews();
    return () => { isMounted = false; };
  }, [courseId]);

  // Assignment State (Link URL & Essay Only - No server file storage)
  const [assignmentSubmission, setAssignmentSubmission] = useState<any>(null);
  const [assignmentFormLinkUrl, setAssignmentFormLinkUrl] = useState('');
  const [assignmentFormTextAnswer, setAssignmentFormTextAnswer] = useState('');
  const [assignmentSubmitting, setAssignmentSubmitting] = useState(false);
  const [assignmentMessage, setAssignmentMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);

  // Restore assignment submission on activeLesson change from server & fallback to localStorage
  useEffect(() => {
    if (activeLesson && activeLesson.type === 'assignment') {
      let isMounted = true;

      const fetchMySubmission = async () => {
        try {
          const res = await api.get(`/assignments/${activeLesson.id}/my-submission`);
          if (res.data && isMounted) {
            setAssignmentSubmission(res.data);
            setMySubmissionStatus((prev) => ({ ...prev, [activeLesson.id]: res.data.status }));
            setAssignmentFormLinkUrl(res.data.linkUrl || '');
            setAssignmentFormTextAnswer(res.data.textAnswer || '');
            localStorage.setItem(`assignment_submission_${activeLesson.id}`, JSON.stringify(res.data));
            return;
          }
        } catch (e) {
          // Fallback to local storage if network request fails
        }

        const saved = localStorage.getItem(`assignment_submission_${activeLesson.id}`);
        if (saved && isMounted) {
          try {
            const parsed = JSON.parse(saved);
            setAssignmentSubmission(parsed);
            setAssignmentFormLinkUrl(parsed.linkUrl || '');
            setAssignmentFormTextAnswer(parsed.textAnswer || '');
          } catch (e) {}
        } else if (isMounted) {
          setAssignmentSubmission(null);
          setAssignmentFormLinkUrl('');
          setAssignmentFormTextAnswer('');
        }
      };

      fetchMySubmission();
      return () => { isMounted = false; };
    }
  }, [activeLesson?.id]);

  const handleDirectSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson) return;
    if (!assignmentFormLinkUrl.trim() && !assignmentFormTextAnswer.trim()) {
      setAssignmentMessage({ type: 'error', text: 'Mohon isi setidaknya Tautan URL atau Jawaban Teks Essay.' });
      return;
    }

    setAssignmentSubmitting(true);
    setAssignmentMessage(null);

    const submissionPayload = {
      linkUrl: assignmentFormLinkUrl.trim() || null,
      textAnswer: assignmentFormTextAnswer.trim() || null,
      submittedAt: new Date().toISOString(),
      status: 'pending',
    };

    try {
      const res = await api.post(`/assignments/${activeLesson.id}/submit`, submissionPayload);
      const finalData = res.data || submissionPayload;
      localStorage.setItem(`assignment_submission_${activeLesson.id}`, JSON.stringify(finalData));
      setAssignmentSubmission(finalData);
      setMySubmissionStatus((prev) => ({ ...prev, [activeLesson.id]: (finalData as any).status || 'pending' }));
    } catch (err: any) {
      const rawMsg = err?.response?.data?.message;
      const serverMessage = Array.isArray(rawMsg) ? rawMsg.join(', ') : rawMsg;
      if (serverMessage) {
        // Penolakan server (mis. batas percobaan tercapai) WAJIB tampil —
        // jangan ditelan jadi sukses lokal.
        setAssignmentMessage({ type: 'error', text: serverMessage });
        setAssignmentSubmitting(false);
        return;
      }
      console.warn('Simpan submission lokal:', err);
      localStorage.setItem(`assignment_submission_${activeLesson.id}`, JSON.stringify(submissionPayload));
      setAssignmentSubmission(submissionPayload);
    }

    setShowAssignmentForm(false);
    setAssignmentMessage({ type: 'success', text: 'Tugas praktik berhasil dikirimkan! Jawaban Anda sedang menunggu penilaian mentor.' });
    setAssignmentSubmitting(false);

    // Auto mark completed progress
    setCompletedLessonIds(prev => {
      const next = prev.includes(activeLesson.id) ? prev : [...prev, activeLesson.id];
      if (courseId) {
        localStorage.setItem(`completed_lessons_${courseId}`, JSON.stringify(next));
      }
      return next;
    });
  };

  // YouTube Player Ref
  const playerRef = useRef<any>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Restore completed lessons from localStorage on mount & courseId change
  useEffect(() => {
    if (courseId) {
      const saved = localStorage.getItem(`completed_lessons_${courseId}`);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setCompletedLessonIds(parsed);
          }
        } catch (e) {}
      }
    }
  }, [courseId]);

  // Sync completedLessonIds with localStorage
  useEffect(() => {
    if (courseId && completedLessonIds.length > 0) {
      localStorage.setItem(`completed_lessons_${courseId}`, JSON.stringify(completedLessonIds));
    }
  }, [courseId, completedLessonIds]);

  // Restore notes specifically for the current active lesson
  useEffect(() => {
    if (activeLesson?.id && courseId) {
      // If switched to a non-video lesson while on 'catatan' tab, reset to 'deskripsi'
      if (activeLesson.type !== 'video' && activeTab === 'catatan') {
        setActiveTab('deskripsi');
      }

      if (activeLesson.type === 'video') {
        const savedNotes = localStorage.getItem(`lesson_notes_${courseId}_${activeLesson.id}`);
        if (savedNotes) {
          try {
            const parsed = JSON.parse(savedNotes);
            if (Array.isArray(parsed)) {
              setNotes(parsed);
              return;
            }
          } catch (_) {}
        }
        setNotes([]);
      } else {
        setNotes([]);
      }
    }
  }, [activeLesson?.id, courseId]);

  // Load Course Syllabus — guest pakai endpoint publik
  useEffect(() => {
    if (authLoading) return;
    const fetchCourse = async () => {
      try {
        const endpoint = user ? `/courses/${courseId}` : `/courses/public/${courseId}`;
        const response = await api.get(endpoint);
        setCourse(response.data);

        // Peta status submission siswa untuk gating tugas (non-blocking;
        // gagal fetch = peta kosong = fail-closed setelah loaded).
        if (user?.role === 'learner' && courseId) {
          api.get(`/assignments/course/${courseId}/my-submissions`)
            .then((subRes) => { if (subRes.data) setMySubmissionStatus(subRes.data); })
            .catch(() => {})
            .finally(() => setMySubmissionsLoaded(true));
        } else {
          setMySubmissionsLoaded(true);
        }
        
        // Collect backend completed lesson progress
        const backendCompletedIds: string[] = [];
        response.data.sections?.forEach((sec: any) => {
          sec.lessons?.forEach((les: any) => {
            if (les.isCompleted || les.completed || les.userProgress?.[0]?.isCompleted) {
              backendCompletedIds.push(les.id);
            }
          });
        });

        // Merge with local storage to guarantee checkmarks never get lost
        let localSaved: string[] = [];
        if (courseId) {
          try {
            const raw = localStorage.getItem(`completed_lessons_${courseId}`);
            if (raw) localSaved = JSON.parse(raw);
          } catch (_) {}
        }

        const mergedCompleted = Array.from(new Set([...backendCompletedIds, ...localSaved]));
        if (mergedCompleted.length > 0) {
          setCompletedLessonIds(mergedCompleted);
          if (courseId) {
            localStorage.setItem(`completed_lessons_${courseId}`, JSON.stringify(mergedCompleted));
          }
        }

        // Kumpulkan seluruh materi kelas & cari materi yang paling terakhir diakses dari Server DB
        const allLessons: Lesson[] = [];
        let serverLatestLesson: Lesson | null = null;
        let latestProgressDate = 0;

        response.data.sections?.forEach((sec: any) => {
          sec.lessons?.forEach((les: any) => {
            allLessons.push(les);
            const userProg = les.userProgress?.[0];
            if (userProg) {
              const updatedAtTime = new Date(userProg.updatedAt || userProg.createdAt || 0).getTime();
              if (updatedAtTime > latestProgressDate) {
                latestProgressDate = updatedAtTime;
                serverLatestLesson = les;
              }
            }
          });
        });

        // Hirarki penentuan activeLesson: 1. URL Query, 2. Server DB latest, 3. LocalStorage, 4. Modul pertama
        const urlParams = new URLSearchParams(window.location.search);
        const targetLessonId = urlParams.get('lesson') || urlParams.get('lessonId');
        const savedLocalLessonId = localStorage.getItem(`active_lesson_${courseId}`);

        let matchedLesson = null;
        if (targetLessonId) {
          matchedLesson = allLessons.find((l: Lesson) => l.id === targetLessonId || l.slug === targetLessonId);
        }
        if (!matchedLesson && serverLatestLesson) {
          matchedLesson = serverLatestLesson;
        }
        if (!matchedLesson && savedLocalLessonId) {
          matchedLesson = allLessons.find((l: Lesson) => l.id === savedLocalLessonId || l.slug === savedLocalLessonId);
        }

        const initialLesson = matchedLesson || allLessons[0] || null;
        if (initialLesson) {
          setActiveLesson(initialLesson);
          // Buka accordion section materi yang sedang aktif
          response.data.sections?.forEach((sec: any) => {
            if (sec.lessons?.some((l: any) => l.id === initialLesson.id)) {
              setOpenSectionIds(prev => Array.from(new Set([...prev, sec.id])));
            }
          });
        }
      } catch (err: any) {
        // Fallback: kalau endpoint auth gagal 401, coba endpoint publik
        if (err.response?.status === 401 && user) {
          try {
            const pubRes = await api.get(`/courses/public/${courseId}`);
            setCourse(pubRes.data);
            setLoading(false);
            return;
          } catch (_) {}
        }
        console.error('Gagal mengambil materi kelas:', err);
        setError(err.response?.data?.message || 'Gagal memuat materi kelas.');
      } finally {
        setLoading(false);
      }
    };

    if (courseId && !authLoading) {
      fetchCourse();
    }
  }, [courseId, user, authLoading]);

  // Simpan posisi activeLesson ke Server DB, localStorage, & URL query agar persisten di server
  useEffect(() => {
    if (activeLesson?.id && courseId && user) {
      localStorage.setItem(`active_lesson_${courseId}`, activeLesson.id);
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.get('lesson') !== activeLesson.id) {
        currentUrl.searchParams.set('lesson', activeLesson.id);
        window.history.replaceState(null, '', currentUrl.toString());
      }

      // Sync posisi materi ke Server-Side DB
      api.post(`/lessons/${activeLesson.id}/progress`, {
        lastWatchedPosition: 0,
        isCompleted: completedLessonIds.includes(activeLesson.id),
      }).catch(() => {});
    }
  }, [activeLesson?.id, courseId]);

  // Load Notes for current Lesson
  useEffect(() => {
    if (activeLesson) {
      const loadNotes = async () => {
        try {
          setNotes([
            { id: '1', videoTimestamp: 45, noteText: 'Penjelasan penting konsep arsitektur REST API NestJS' },
            { id: '2', videoTimestamp: 120, noteText: 'Troubleshooting CORS di bagian bootstrap main.ts' },
          ]);
        } catch (err) {
          console.error(err);
        }
      };
      loadNotes();
    }
  }, [activeLesson]);

  // Load YouTube Player IFrame API (Fixed blank screen on re-click & tab switch)
  useEffect(() => {
    if (!activeLesson || activeLesson.type !== 'video' || !activeLesson.videoYoutubeId) {
      if (playerRef.current) {
        try {
          if (typeof playerRef.current.destroy === 'function') playerRef.current.destroy();
        } catch (e) {}
        playerRef.current = null;
      }
      return;
    }

    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }

    let timer: NodeJS.Timeout;

    const createPlayer = () => {
      const container = document.getElementById('youtube-player');
      if (!container) return;

      // Clean up previous player instance if any
      if (playerRef.current) {
        try {
          if (typeof playerRef.current.destroy === 'function') playerRef.current.destroy();
        } catch (e) {}
        playerRef.current = null;
      }

      try {
        playerRef.current = new window.YT.Player('youtube-player', {
          height: '100%',
          width: '100%',
          videoId: activeLesson.videoYoutubeId,
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            showinfo: 0,
            modestbranding: 1,
            disablekb: 0,
            fs: 1,
          },
          events: {
            onReady: () => {
              startProgressTracking();
            },
            onStateChange: (event: any) => {
              if (event.data === window.YT.PlayerState.ENDED) {
                handleMarkVideoCompleted();
              }
            },
          },
        });
      } catch (err) {
        console.error('Gagal inisialisasi YouTube player:', err);
      }
    };

    timer = setTimeout(() => {
      if (!window.YT || !window.YT.Player) {
        if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
          const tag = document.createElement('script');
          tag.src = 'https://www.youtube.com/iframe_api';
          const firstScriptTag = document.getElementsByTagName('script')[0];
          firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
        }

        window.onYouTubeIframeAPIReady = () => {
          createPlayer();
        };
      } else {
        createPlayer();
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [activeLesson?.id, activeLesson?.videoYoutubeId, activeLesson?.type]);

  const startProgressTracking = () => {
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);

    progressIntervalRef.current = setInterval(async () => {
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        const currentTime = Math.floor(playerRef.current.getCurrentTime());
        const duration = Math.floor(playerRef.current.getDuration());

        if (currentTime > 0 && duration > 0 && activeLesson) {
          try {
            await api.post(`/lessons/${activeLesson.id}/progress`, {
              lastWatchedPosition: currentTime,
              isCompleted: currentTime >= duration * 0.9,
            });
          } catch (err) {
            console.error('Gagal memperbarui progres:', err);
          }
        }
      }
    }, 10000);
  };

  const handleMarkVideoCompleted = async () => {
    if (!activeLesson) return;
    try {
      await api.post(`/lessons/${activeLesson.id}/progress`, {
        lastWatchedPosition: activeLesson.duration,
        isCompleted: true,
      });

      setCompletedLessonIds(prev => prev.includes(activeLesson.id) ? prev : [...prev, activeLesson.id]);

      if (course) {
        let foundActive = false;
        let nextLesson: Lesson | null = null;

        for (const section of course.sections) {
          for (const lesson of section.lessons) {
            if (foundActive) {
              nextLesson = lesson;
              break;
            }
            if (lesson.id === activeLesson.id) {
              foundActive = true;
            }
          }
          if (nextLesson) break;
        }

        if (nextLesson && !getGateBlocker(nextLesson)) {
          setActiveLesson(nextLesson);
        }
      }
    } catch (err) {
      console.error('Gagal menyelesaikan video:', err);
    }
  };

  const seekToTimestamp = (seconds: number) => {
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      playerRef.current.seekTo(seconds, true);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim() || !activeLesson?.id || !courseId) return;

    let currentSecs = 0;
    if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      try {
        currentSecs = Math.floor(playerRef.current.getCurrentTime());
      } catch (_) {}
    }

    const newNote: Note = {
      id: Date.now().toString(),
      videoTimestamp: currentSecs,
      noteText: newNoteText.trim(),
    };

    const updatedNotes = [...notes, newNote];
    setNotes(updatedNotes);
    localStorage.setItem(`lesson_notes_${courseId}_${activeLesson.id}`, JSON.stringify(updatedNotes));
    setNewNoteText('');
  };

  const handleDeleteNote = (noteId: string) => {
    if (!activeLesson?.id || !courseId) return;
    const updatedNotes = notes.filter(n => n.id !== noteId);
    setNotes(updatedNotes);
    localStorage.setItem(`lesson_notes_${courseId}_${activeLesson.id}`, JSON.stringify(updatedNotes));
  };

  const handleClaimCertificate = async () => {
    setClaimMessage('Membuka kredensial sertifikat...');
    try {
      const response = await api.post(`/certificates/claim/${courseId}`);
      router.push(`/wallet/${response.data.verificationToken}`);
    } catch (err: any) {
      setClaimMessage(err.response?.data?.message || 'Gagal mengklaim sertifikat. Pastikan semua modul telah selesai.');
    }
  };

  const handleMarkTextCompleted = async () => {
    if (!activeLesson) return;
    try {
      await api.post(`/lessons/${activeLesson.id}/progress`, {
        lastWatchedPosition: 0,
        isCompleted: true,
      });

      setCompletedLessonIds(prev => prev.includes(activeLesson.id) ? prev : [...prev, activeLesson.id]);

      if (course) {
        let foundActive = false;
        let nextLesson: Lesson | null = null;

        for (const section of course.sections) {
          for (const lesson of section.lessons) {
            if (foundActive) {
              nextLesson = lesson;
              break;
            }
            if (lesson.id === activeLesson.id) {
              foundActive = true;
            }
          }
          if (nextLesson) break;
        }

        if (nextLesson && !getGateBlocker(nextLesson)) {
          setActiveLesson(nextLesson);
        }
        // Modul terakhir selesai -> modal perayaan ditangani useEffect transisi 100%
      }
    } catch (err) {
      console.error('Gagal menyelesaikan materi:', err);
    }
  };

  // D2: tombol Complete manual untuk lesson kuis (paritas lesson teks).
  // TIDAK ada auto-selesai saat lulus — siswa menandai sendiri.
  // Sejak 2026-10-27: runner memiliki tombol Complete sendiri (hanya saat lolos);
  // tombol luar ini hanya fallback untuk lesson kuis TANPA kuis (lihat kondisi JSX).
  const handleMarkQuizCompleted = handleMarkTextCompleted;

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center space-y-3">
        <svg className="animate-spin h-10 w-10 text-blue-600" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <span className="text-xs font-bold text-slate-500">Menyiapkan Ruang Kelas Belajar...</span>
      </div>
    );
  }

  if (error || !course) {
    return (
      <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-rose-600 mb-2">Error Akses Materi</h1>
        <p className="text-slate-600 mb-6 max-w-md">{error}</p>
        <Link href="/kelas" className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20">          Kembali ke Daftar Kelas
        </Link>
      </main>
    );
  }

  // Tampilan detail publik untuk semua (guest, belum enroll, sudah enroll).
  // Yang sudah enroll bisa masuk ke player via tombol "Lanjut Belajar".
  if (course && !playerCheckDone) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-[#f8fafc] to-[#eff6ff] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-sky-400 flex items-center justify-center font-black text-white text-2xl shadow-lg shadow-blue-500/30 animate-pulse">E</div>
          <span className="text-slate-700 text-sm font-bold">Memuat Halaman...</span>
        </div>
      </div>
    );
  }
  if (course && !showPlayer && playerCheckDone) {
    return (
      <CourseDetailView
        course={course as any}
        reviews={reviews}
        reviewsLoading={reviewsLoading}
        onEnrolled={() => window.location.reload()}
        onEnterPlayer={course.isEnrolled ? () => setShowPlayer(true) : undefined}
      />
    );
  }

  // Hitung total modul & progres
  const allLessons: Lesson[] = [];
  course.sections.forEach(s => {
    if (s.lessons) allLessons.push(...s.lessons);
  });
  const currentLessonIndex = allLessons.findIndex(l => l.id === activeLesson?.id);
  const prevLesson = currentLessonIndex > 0 ? allLessons[currentLessonIndex - 1] : null;
  const nextLesson = currentLessonIndex >= 0 && currentLessonIndex < allLessons.length - 1 ? allLessons[currentLessonIndex + 1] : null;

  return (
    <div className={`min-h-screen flex flex-col h-screen overflow-hidden font-sans transition-colors duration-200 ${
      isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Top Header Navbar — ala dashboard */}
      <NotificationProvider>
      <header className="h-16 sm:h-20 border-b border-blue-100/80 bg-white/95 backdrop-blur-md flex items-center justify-between px-3.5 sm:px-6 lg:px-10 flex-shrink-0 sticky top-0 z-40 shadow-[0_4px_25px_rgba(37,99,235,0.03)] text-slate-900">
        {/* Left: Logo Icon & Dynamic Role Dashboard Link */}
        {(() => {
          const dashboardLink = user?.role === 'instructor' 
            ? '/instructor' 
            : user?.role === 'super_admin' || user?.role === 'tenant_admin' 
              ? '/admin' 
              : '/dashboard';

          return (
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <Link href="/" className="flex items-center group flex-shrink-0" aria-label="IndoAcademy">
                <img src="/logo-square-no-teks.svg"
                  alt="IndoAcademy"
                  className="h-10 w-10"
                />
              </Link>

              <Link
                href={dashboardLink}
                className="flex items-center gap-2 sm:gap-2.5 text-sm sm:text-base font-black transition-all group select-none text-slate-800 hover:text-blue-600"
              >
                <ArrowLeft size={18} strokeWidth={2.5} className="group-hover:-translate-x-1 transition-transform text-blue-600 flex-shrink-0" />
                <span className="whitespace-nowrap">Dashboard</span>
              </Link>
            </div>
          );
        })()}

        {/* Right Header Section — ala dashboard */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {/* Notification Bell (live) */}
          <NotificationBell />

          {/* Search Circle */}
          <button
            onClick={() => setSearchOpen(true)}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-blue-50/80 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors cursor-pointer border border-blue-100 shadow-2xs flex-shrink-0"
            aria-label="Pencarian"
          >
            <Search size={18} />
          </button>

          {/* Greeting & Avatar Dropdown */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 pl-2 sm:pl-3 border-l border-slate-200 flex-shrink-0">
            <span className="hidden md:inline text-xs sm:text-sm font-black text-slate-800">
              Halo, <span className="text-blue-600">{user?.name ? user.name.split(' ')[0] : 'Siswa'}</span>
            </span>
            <div className="relative flex-shrink-0" ref={avatarRef}>
              <button
                onClick={() => setAvatarOpen((o) => !o)}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md shadow-blue-500/30 ring-2 ring-blue-100 hover:ring-4 hover:ring-blue-200 transition-all overflow-hidden cursor-pointer"
                aria-label="Menu pengguna"
              >
                {user?.avatarPath ? (
                  <img
                    src={user.avatarPath.startsWith('http') ? user.avatarPath : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}${user.avatarPath}`}
                    alt={user?.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user?.name ? user.name.charAt(0).toUpperCase() : 'U'
                )}
              </button>
              {avatarOpen && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-60 bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 z-[100]">
                  <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                    <p className="text-sm font-extrabold text-slate-900 truncate">{user?.name}</p>
                    <p className="text-xs text-slate-400 truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => { setAvatarOpen(false); router.push('/profile'); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <Settings size={16} className="text-slate-400" />
                    Pengaturan
                  </button>
                  <button
                    onClick={() => { setAvatarOpen(false); handleOpenLogoutModal(); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                  >
                    <LogOut size={16} />
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Logout Confirmation Modal (ala dashboard) */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <div
            onClick={handleCloseLogoutModal}
            className={`fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300 ${
              isClosingLogout ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <div
            className={`relative bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-blue-100 text-center space-y-5 transform transition-all duration-300 ${
              isClosingLogout ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
              <LogOut size={26} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">Konfirmasi Keluar</h3>
              <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-relaxed">
                Apakah Anda yakin ingin keluar dari akun IndoAcademy Anda?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCloseLogoutModal}
                className="flex-1 py-2.5 sm:py-3 rounded-2xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex-1 py-2.5 sm:py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-rose-600/20 transition-all cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
      </NotificationProvider>

      {/* Main Split Screen */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Helper function untuk render daftar Section & Modul Silabus */}
        {(() => {
          const renderSectionList = () => (
            course.sections.map((section, sIdx) => {
              const lessons = section.lessons || [];
              const totalSecMins = lessons.reduce((acc, l) => acc + Math.round((l.duration || 600) / 60), 0);
              const videoCount = lessons.filter(l => l.type === 'video').length;
              const textCount = lessons.filter(l => l.type === 'text').length;
              const quizCount = lessons.filter(l => l.type === 'quiz').length;
              const assignmentCount = lessons.filter(l => l.type === 'assignment').length;

              const summaryParts: string[] = [];
              if (videoCount > 0) summaryParts.push(`${videoCount} video`);
              if (textCount > 0) summaryParts.push(`${textCount} bacaan`);
              if (quizCount > 0) summaryParts.push(`${quizCount} kuis`);
              if (assignmentCount > 0) summaryParts.push(`${assignmentCount} tugas`);

              const summaryText = summaryParts.length > 0 
                ? `${summaryParts.join(', ')} (${totalSecMins} menit)`
                : `${lessons.length} materi (${totalSecMins} menit)`;

              const isOpen = openSectionIds.includes(section.id);
              const rawTitle = section.title || '';
              const cleanSectionTitle = rawTitle.replace(/^\d+[\.\s\-]+/, '').trim() || rawTitle;

              return (
                <div key={section.id} className={`p-4 sm:p-5 rounded-3xl space-y-3.5 border transition-all ${
                  isDarkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-[#e9eef6] border-slate-200/50'
                }`}>
                  <div 
                    onClick={() => toggleSection(section.id)}
                    className="flex items-center justify-between px-1 cursor-pointer select-none group"
                  >
                    <div>
                      <h3 className={`text-sm sm:text-base font-black leading-snug ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                        {sIdx + 1}. {cleanSectionTitle}
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 mt-1">
                        {summaryText}
                      </p>
                    </div>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shadow-2xs transition-all flex-shrink-0 ${
                      isDarkMode ? 'bg-slate-700 text-slate-200' : 'bg-white text-slate-700'
                    }`}>
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </div>

                  {/* Lessons List inside Section */}
                  {isOpen && (
                    <div className="space-y-2.5 pt-1">
                      {section.lessons?.map((lesson) => {
                        const isActive = activeLesson?.id === lesson.id;
                        const isCompleted = completedLessonIds.includes(lesson.id);
                        const gateBlocker = getGateBlocker(lesson);
                        const mins = Math.round((lesson.duration || 600) / 60);

                        return (
                          <button
                            key={lesson.id}
                            onClick={() => {
                              if (gateBlocker) return;
                              setActiveLesson(lesson);
                              if (playerContainerRef.current) {
                                playerContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                              }
                            }}
                            title={gateBlocker ? `Terkunci — selesaikan tugas '${gateBlocker.title}' dan tunggu penilaian instruktur.` : lesson.title}
                            className={`w-full text-left flex items-center justify-between gap-3 p-3.5 px-4 rounded-3xl transition-all cursor-pointer group ${
                              isActive
                                ? isDarkMode 
                                  ? 'bg-blue-600 text-white shadow-md font-extrabold border border-blue-500' 
                                  : 'bg-blue-600 text-white shadow-md shadow-blue-500/25 font-extrabold'
                                : isDarkMode 
                                  ? 'bg-slate-800/90 text-slate-200 hover:border-slate-600 border border-slate-700/80 font-bold' 
                                  : 'bg-white text-slate-800 hover:border-slate-300 border border-slate-100 shadow-2xs font-bold'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                                isActive 
                                  ? 'bg-white/20 text-white' 
                                  : isDarkMode ? 'bg-slate-700 text-slate-200' : 'bg-slate-100 text-slate-700'
                              }`}>
                                {gateBlocker ? <Lock size={20} /> : (
                                  <>
                                    {lesson.type === 'video' && <PlayCircle size={20} />}
                                    {lesson.type === 'text' && <BookOpen size={20} />}
                                    {lesson.type === 'assignment' && <FileText size={20} />}
                                    {lesson.type === 'quiz' && <HelpCircle size={20} />}
                                  </>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <h4 className="text-xs sm:text-sm font-extrabold truncate group-hover:whitespace-normal group-hover:break-words leading-tight transition-all">
                                  {lesson.title}
                                </h4>
                                <span className={`text-[11px] font-semibold mt-0.5 block ${
                                  isActive ? 'text-slate-200' : 'text-slate-400'
                                }`}>
                                  {gateBlocker ? `Terkunci — selesaikan tugas '${gateBlocker.title}' dan tunggu penilaian instruktur.` : `${mins} menit`}
                                </span>
                              </div>
                            </div>

                            {/* Badge Centang Hijau: HANYA tampil jika modul sudah di-complete */}
                            {isCompleted && (
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <CheckCircle2 size={20} className={isActive ? 'text-emerald-400 fill-emerald-400/20' : 'text-emerald-500'} />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          );

          return (
            <>
              {/* 1. Left Area: Syllabus Navigation Sidebar (DESKTOP ONLY) */}
              {(() => {
                const allLessonsList = course.sections?.flatMap(s => s.lessons || []) || [];
                const totalLessonsCount = allLessonsList.length;
                const completedLessonsCount = allLessonsList.filter(l => completedLessonIds.includes(l.id)).length;
                const courseProgressPercent = totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : 0;

                return (
                  <aside className={`hidden lg:flex transition-all duration-300 border-r flex-col flex-shrink-0 overflow-hidden shadow-xs z-10 ${
                    isSidebarCollapsed 
                      ? 'w-0 p-0 border-0 opacity-0 pointer-events-none' 
                      : 'w-[350px] h-full opacity-100'
                  } ${
                    isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200/80 text-slate-900'
                  }`}>
                    {/* Top Control Bar in Sidebar */}
                    <div className={`p-5 border-b space-y-3.5 transition-colors ${
                      isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-white'
                    }`}>
                      <div className="flex items-center justify-between">
                        <button 
                          onClick={() => setIsSidebarCollapsed(true)}
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 ${
                            isDarkMode 
                              ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700' 
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                          }`}
                          title="Tutup Sidebar"
                        >
                          <AlignLeft size={19} strokeWidth={2.5} />
                        </button>
                        
                        {/* Baris Dark Mode */}
                        <div 
                          onClick={() => setIsDarkMode(!isDarkMode)}
                          className="flex items-center gap-2.5 cursor-pointer select-none"
                        >
                          <span className={`text-xs font-black tracking-tight ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                            Dark Mode
                          </span>
                          <div className={`w-12 h-7 rounded-full p-1 relative transition-all duration-300 ease-out shadow-inner ${
                            isDarkMode ? 'bg-blue-600 ring-2 ring-blue-400/20 shadow-blue-500/25' : 'bg-slate-300/90'
                          }`}>
                            <div className={`w-5 h-5 bg-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.18)] transform transition-all duration-300 ${
                              isDarkMode ? 'translate-x-5' : 'translate-x-0'
                            }`} />
                          </div>
                        </div>
                      </div>

                      {/* Realtime Course Progress Bar */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-xs font-black">
                          <span className={isDarkMode ? 'text-slate-300' : 'text-slate-700'}>
                            Progres Kelas ({completedLessonsCount}/{totalLessonsCount})
                          </span>
                          <span className="text-blue-600 font-black">{courseProgressPercent}%</span>
                        </div>
                        <div className={`w-full h-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                          <div 
                            className="bg-blue-600 h-full rounded-full transition-all duration-500"
                            style={{ width: `${courseProgressPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section Accordions & Lessons */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                      {renderSectionList()}
                    </div>
                  </aside>
                );
              })()}

              {/* Right Area: Player & Content (Full Width & Responsive on Mobile & Desktop) */}
              <div 
                ref={playerContainerRef}
                className={`flex-1 w-full p-3.5 sm:p-6 lg:p-8 overflow-y-auto space-y-6 transition-colors duration-200 ${
                  isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
                }`}
              >
                <div className="max-w-5xl mx-auto w-full space-y-6">
                  {/* Tombol Buka Sidebar Desktop saat Tersembunyi */}
                  {isSidebarCollapsed && (
                    <div className="hidden lg:block">
                      <button
                        onClick={() => setIsSidebarCollapsed(false)}
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all cursor-pointer shadow-xs hover:scale-105 active:scale-95 ${
                          isDarkMode 
                            ? 'bg-slate-900 border border-slate-800 text-slate-100 hover:bg-slate-800' 
                            : 'bg-white hover:bg-slate-100 text-slate-900 border border-slate-200/80 shadow-2xs'
                        }`}
                        title="Buka Sidebar Silabus"
                      >
                        <AlignLeft size={20} strokeWidth={2.5} />
                      </button>
                    </div>
                  )}
          {/* If Video Lesson */}
          {activeLesson?.type === 'video' && (
            <div className="relative w-full aspect-video rounded-3xl overflow-hidden shadow-2xl bg-black border border-slate-800 flex items-center justify-center">
              {activeLesson.videoYoutubeId ? (
                <div id="youtube-player" className="w-full h-full" />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                    <Video size={32} />
                  </div>
                  <p className="text-slate-400 text-sm font-semibold">Video belum tersedia untuk materi ini.</p>
                </div>
              )}
            </div>
          )}

          {/* If Text Lesson */}
          {activeLesson?.type === 'text' && (
            <div className={`w-full p-6 sm:p-10 rounded-3xl border shadow-sm space-y-6 transition-colors ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200/80 text-slate-900'
            }`}>
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                  <BookOpen size={24} />
                </div>
                <div>
                  <span className="px-3 py-1 bg-blue-500/10 text-blue-600 text-[11px] font-black rounded-full uppercase tracking-wider">Artikel Bacaan</span>
                  <h3 className="text-xl sm:text-2xl font-black tracking-tight mt-1">{activeLesson.title}</h3>
                </div>
              </div>

              <div className={`prose max-w-none text-xs sm:text-sm leading-relaxed space-y-5 ${
                isDarkMode ? 'prose-invert text-slate-200 prose-headings:text-white prose-p:text-slate-300 prose-strong:text-white' : 'text-slate-800 prose-headings:text-slate-900 prose-p:text-slate-700'
              }`}>
                {activeLesson.content ? (
                  <div dangerouslySetInnerHTML={{ __html: activeLesson.content }} />
                ) : (
                  <div className="space-y-4">
                    <p className="font-medium leading-relaxed">
                      {activeLesson.description || 'Tidak ada teks konten tambahan untuk materi bacaan ini.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* If Assignment Lesson (Link URL & Essay Only - No server storage overhead) */}
          {activeLesson?.type === 'assignment' && (() => {
            let assignmentData: any = {};
            if (activeLesson.content) {
              try {
                const parsed = JSON.parse(activeLesson.content);
                if (parsed && typeof parsed === 'object') assignmentData = parsed;
              } catch (_) {}
            }

            const rawInst = assignmentData.instructions || activeLesson.description || '';
            const instructions = typeof rawInst === 'string' && rawInst.trim()
              ? rawInst.replace(/<[^>]*>?/gm, '').trim()
              : 'Baca instruksi tugas praktik ini dengan seksama, lalu kirimkan tautan URL atau jawaban essay Anda untuk dinilai oleh mentor.';

            const maxScore = assignmentData.maxScore || 100;
            const subType = assignmentData.submissionType || 'both';
            const showLinkInput = subType === 'url' || subType === 'link' || subType === 'both' || subType === 'any';
            const showTextInput = subType === 'text' || subType === 'essay' || subType === 'both' || subType === 'any';
            const isSubmitted = !!assignmentSubmission;

            return (
              <div className={`w-full p-4 sm:p-8 rounded-2xl sm:rounded-3xl border shadow-xs space-y-5 sm:space-y-6 transition-colors ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-blue-100 text-slate-900'
              }`}>
                {/* Header Card */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4 sm:pb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center flex-shrink-0">
                      <FileText size={22} className="sm:w-7 sm:h-7" />
                    </div>
                    <div>
                      <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 bg-blue-50 text-blue-600 text-[10px] sm:text-[11px] font-black rounded-full uppercase tracking-wider">Tugas Praktik Evaluasi</span>
                      <h3 className="text-lg sm:text-2xl font-black tracking-tight mt-0.5 sm:mt-1 leading-snug">{activeLesson.title}</h3>
                    </div>
                  </div>

                  {isSubmitted && (
                    <div className="flex items-center gap-2 self-start sm:self-center">
                      {assignmentSubmission.status === 'graded' ? (
                        <span className="px-3.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-full text-xs font-black inline-flex items-center gap-1.5 shadow-xs">
                          <CheckCircle2 size={14} className="text-emerald-600" />
                          <span>Telah Dinilai ({assignmentSubmission.grade}/{maxScore})</span>
                        </span>
                      ) : assignmentSubmission.status === 'revision_required' ? (
                        <span className="px-3.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-300 rounded-full text-xs font-black inline-flex items-center gap-1.5 shadow-xs">
                          <AlertCircle size={14} className="text-amber-600" />
                          <span>Perlu Revisi</span>
                        </span>
                      ) : (
                        <span className="px-3.5 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-black inline-flex items-center gap-1.5 shadow-xs">
                          <Clock size={14} className="text-blue-600" />
                          <span>Menunggu Penilaian</span>
                        </span>
                      )}
                      {assignmentSubmission.isLate && (
                        <span className="px-3.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-300 rounded-full text-xs font-black inline-flex items-center gap-1.5 shadow-xs">
                          <Clock size={14} className="text-amber-600" />
                          <span>Terlambat</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Deskripsi & Instruksi */}
                <div className={`p-5 rounded-2xl border space-y-2 ${
                  isDarkMode ? 'bg-slate-800/50 border-slate-800' : 'bg-blue-50/50 border-blue-100'
                }`}>
                  <h4 className="text-xs font-black uppercase tracking-wider text-blue-600 flex items-center gap-1.5">
                    <Info size={14} className="text-blue-600" />
                    <span>Instruksi Pengerjaan:</span>
                  </h4>
                  <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-300">
                    {instructions}
                  </p>
                </div>

                {/* Info Grid Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={`p-4 rounded-2xl border ${
                    isDarkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200/60'
                  }`}>
                    <p className="text-[11px] font-bold text-slate-400">Skor Maksimal</p>
                    <p className="text-base font-black mt-0.5">{maxScore} Poin</p>
                  </div>
                  <div className={`p-4 rounded-2xl border ${
                    isDarkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200/60'
                  }`}>
                    <p className="text-[11px] font-bold text-slate-400">Format Pengumpulan</p>
                    <p className="text-xs font-black mt-1 text-blue-600 flex items-center gap-1.5">
                      {subType === 'url' || subType === 'link' ? (
                        <>
                          <Link2 size={13} className="text-blue-600" />
                          <span>Link URL / Tautan (GitHub, Figma, Deploy)</span>
                        </>
                      ) : subType === 'text' || subType === 'essay' ? (
                        <>
                          <PenTool size={13} className="text-blue-600" />
                          <span>Essay / Jawaban Teks</span>
                        </>
                      ) : (
                        <>
                          <Globe size={13} className="text-blue-600" />
                          <span>Link URL & Jawaban Essay</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Status Pengumpulan Jawaban Siswa */}
                {isSubmitted && (
                  <div className={`p-6 rounded-2xl border space-y-4 ${
                    assignmentSubmission.status === 'graded'
                      ? isDarkMode ? 'bg-emerald-950/20 border-emerald-800/60' : 'bg-emerald-50/60 border-emerald-200'
                      : assignmentSubmission.status === 'revision_required'
                      ? isDarkMode ? 'bg-amber-950/20 border-amber-800/60' : 'bg-amber-50/60 border-amber-200'
                      : isDarkMode ? 'bg-slate-800/40 border-slate-700' : 'bg-blue-50/40 border-blue-100'
                  }`}>
                    {/* Header Status & Score */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        {assignmentSubmission.status === 'graded' ? (
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400">
                            <Award size={18} className="text-emerald-600" />
                            <span>Tugas Selesai & Telah Dinilai Mentor</span>
                          </div>
                        ) : assignmentSubmission.status === 'revision_required' ? (
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-700 dark:text-amber-400">
                            <AlertCircle size={18} className="text-amber-600" />
                            <span>Tugas Perlu Revisi / Perbaikan</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-blue-700 dark:text-blue-400">
                            <Clock size={18} className="text-blue-600" />
                            <span>Sedang Menunggu Koreksi Mentor</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {typeof assignmentSubmission.grade === 'number' && (
                          <div className="px-3 py-1 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black rounded-xl shadow-xs flex items-center gap-1.5">
                            <Star size={13} fill="currentColor" />
                            <span>Skor Nilai: {assignmentSubmission.grade} / {maxScore}</span>
                          </div>
                        )}
                        <span className="text-[11px] font-semibold text-slate-400">
                          {assignmentSubmission.submittedAt ? new Date(assignmentSubmission.submittedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Baru saja'}
                        </span>
                      </div>
                    </div>

                    {/* Ulasan & Feedback dari Instructor */}
                    {assignmentSubmission.mentorFeedback && (
                      <div className={`p-4 rounded-xl border space-y-1.5 ${
                        isDarkMode ? 'bg-slate-900/80 border-slate-700 text-slate-200' : 'bg-white border-blue-100 shadow-xs text-slate-800'
                      }`}>
                        <div className="flex items-center gap-2 text-xs font-black text-blue-600 dark:text-blue-400">
                          <Sparkles size={14} />
                          <span>Catatan & Ulasan Feedback Mentor:</span>
                        </div>
                        <div
                          className={`text-xs sm:text-sm font-medium leading-relaxed prose max-w-none ${isDarkMode ? 'prose-invert' : ''}`}
                          dangerouslySetInnerHTML={{ __html: assignmentSubmission.mentorFeedback }}
                        />
                      </div>
                    )}

                    {/* Rincian Jawaban Siswa */}
                    <div className="space-y-2.5 text-xs font-medium pt-1">
                      <span className="text-[11px] font-black uppercase text-slate-400 tracking-wider block">
                        Hasil Pengerjaan yang Dikirim:
                      </span>

                      {assignmentSubmission.linkUrl && (
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-black text-slate-500 flex-shrink-0 flex items-center gap-1">
                            <Link2 size={13} className="text-blue-600" />
                            <span>Tautan Link:</span>
                          </span>
                          <a
                            href={assignmentSubmission.linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 font-bold underline truncate inline-flex items-center gap-1"
                          >
                            <span>{assignmentSubmission.linkUrl}</span>
                            <span className="text-[10px]">↗</span>
                          </a>
                        </div>
                      )}

                      {assignmentSubmission.textAnswer && (
                        <div>
                          <span className="font-black text-slate-500 block mb-1 flex items-center gap-1">
                            <PenTool size={13} className="text-purple-600" />
                            <span>Jawaban Teks / Essay:</span>
                          </span>
                          <div
                            className={`p-4 rounded-xl text-xs leading-relaxed prose max-w-none ${
                              isDarkMode ? 'bg-slate-900/60 text-slate-200 prose-invert' : 'bg-white text-slate-800 border border-slate-100 shadow-xs'
                            }`}
                            dangerouslySetInnerHTML={{ __html: assignmentSubmission.textAnswer }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Banner Pesan Sukses / Error */}
                {assignmentMessage && (
                  <div className={`p-4 rounded-2xl text-xs font-bold border flex items-center justify-between ${
                    assignmentMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}>
                    <span>{assignmentMessage.text}</span>
                    <button onClick={() => setAssignmentMessage(null)} className="text-slate-400 hover:text-slate-600 font-black cursor-pointer">✕</button>
                  </div>
                )}

                {/* Form Langsung di Halaman Course */}
                {(!isSubmitted || showAssignmentForm) && (
                  <form onSubmit={handleDirectSubmitAssignment} className={`p-6 rounded-2xl border space-y-4 ${
                    isDarkMode ? 'bg-slate-800/40 border-slate-800' : 'bg-blue-50/30 border-blue-100'
                  }`}>
                    <h4 className="text-sm font-black flex items-center gap-2 text-slate-900 dark:text-slate-100">
                      <Send size={16} className="text-blue-600" />
                      <span>{isSubmitted ? 'Revisi / Kirim Ulang Jawaban Tugas' : 'Form Pengumpulan Tugas Praktik'}</span>
                    </h4>

                    <div className="space-y-4">
                      {showLinkInput && (
                        <div>
                          <label className="block text-xs font-black uppercase text-slate-500 mb-1.5">
                            Tautan URL / Link (GitHub Repository / Figma / Demo URL)
                          </label>
                          <input
                            type="url"
                            placeholder="https://github.com/username/project"
                            value={assignmentFormLinkUrl}
                            onChange={(e) => setAssignmentFormLinkUrl(e.target.value)}
                            className={`w-full px-4 py-3 text-xs font-mono rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                              isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                            }`}
                          />
                        </div>
                      )}

                      {showTextInput && (
                        <div>
                          <label className="block text-xs font-black uppercase text-slate-500 mb-1.5">
                            Catatan / Jawaban Essay (Rich Text)
                          </label>
                          <LexkitEditor
                            value={assignmentFormTextAnswer}
                            onChange={(html) => setAssignmentFormTextAnswer(html)}
                            placeholder="Tuliskan jawaban essay / penjelasan pengerjaan tugas Anda di sini..."
                            className="min-h-[160px]"
                          />
                        </div>
                      )}
                    </div>

                    {assignmentSubmission?.assignment?.maxAttempts != null && (
                      <p className={`text-xs font-bold ${assignmentSubmission.status !== 'revision_required' && (assignmentSubmission.attemptCount ?? 0) >= assignmentSubmission.assignment.maxAttempts ? 'text-rose-600' : 'text-slate-500'}`}>
                        {assignmentSubmission.status !== 'revision_required' && (assignmentSubmission.attemptCount ?? 0) >= assignmentSubmission.assignment.maxAttempts
                          ? `Batas percobaan tercapai (${assignmentSubmission.attemptCount ?? 0} dari ${assignmentSubmission.assignment.maxAttempts}).`
                          : `Percobaan: ${assignmentSubmission.attemptCount ?? 0} dari ${assignmentSubmission.assignment.maxAttempts}.`}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={assignmentSubmitting || (assignmentSubmission?.assignment?.maxAttempts != null && assignmentSubmission.status !== 'revision_required' && (assignmentSubmission.attemptCount ?? 0) >= assignmentSubmission.assignment.maxAttempts)}
                      className="px-8 py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-black rounded-full shadow-lg shadow-blue-600/30 transition-all cursor-pointer hover:scale-105 active:scale-95 inline-flex items-center gap-2"
                    >
                      <Send size={16} />
                      <span>{assignmentSubmitting ? 'Mengirim...' : 'Kirim Jawaban Tugas'}</span>
                    </button>
                  </form>
                )}

                {/* Tombol Aksi Bawah: Edit/Tutup Form & Complete */}
                <div className="flex items-center justify-between pt-2 flex-wrap gap-3">
                  {isSubmitted ? (
                    <button
                      onClick={() => setShowAssignmentForm(!showAssignmentForm)}
                      className={`px-5 py-2.5 text-xs font-black rounded-full border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {showAssignmentForm ? (
                        <span>Tutup Form Revisi</span>
                      ) : (
                        <>
                          <Edit3 size={13} className="text-blue-600" />
                          <span>Edit / Kirim Ulang Jawaban</span>
                        </>
                      )}
                    </button>
                  ) : <div />}

                  <button
                    onClick={handleMarkTextCompleted}
                    className="ml-auto px-7 py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black rounded-full shadow-lg shadow-blue-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    Complete
                  </button>
                </div>
              </div>
            );
          })()}

          {/* If Quiz Lesson: header biru + bodi kuis dirender LessonQuizRunner (singlecard mockup) */}
          {activeLesson?.type === 'quiz' && (
            <div className="space-y-6">

              {quizzesLoading ? (
                <div className="flex justify-center py-10">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
                </div>
              ) : quizzes.filter((q) => q.lessonId === activeLesson?.id).length === 0 ? (
                <div className={`w-full rounded-3xl border p-8 text-center ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200/80 text-slate-900'}`}>
                  <p className="text-lg font-black">Belum ada kuis</p>
                  <p className={`text-sm font-medium mt-1 ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    Instruktur belum menambahkan kuis untuk materi ini.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {quizzes.filter((q) => q.lessonId === activeLesson?.id).map((q) => (
                    <LessonQuizRunner
                      key={q.id}
                      quiz={q}
                      attempts={quizAttempts.filter((a) => a.quizId === q.id)}
                      isDarkMode={isDarkMode}
                      onAttemptsChange={setQuizAttempts}
                      lessonCompleted={completedLessonIds.includes(activeLesson?.id ?? '')}
                      onQuizComplete={handleMarkTextCompleted}
                    />
                  ))}
                </div>
              )}

              {activeLesson && !quizzesLoading && !completedLessonIds.includes(activeLesson.id) && quizzes.filter((q) => q.lessonId === activeLesson.id).length === 0 && (
                <div className="flex justify-end">
                  <button
                    onClick={handleMarkQuizCompleted}
                    className="px-7 py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black rounded-full shadow-lg shadow-blue-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    Complete
                  </button>
                </div>
              )}
            </div>
          )}

          {activeLesson?.type !== 'quiz' && activeLesson?.type !== 'assignment' && (
            <>
              {/* Lesson Title Bar */}
              <div>
                <h1 className={`text-2xl sm:text-3xl font-black tracking-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                  {activeLesson?.title}
                </h1>
                <p className={`text-xs sm:text-sm font-bold mt-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  Materi bagian: {course.sections.find(s => s.lessons.some(l => l.id === activeLesson?.id))?.title || 'Modul Utama'}
                </p>
              </div>

              {/* Filter Bar (Resources, About, Catatan Video) + Tombol Complete & Sertifikat */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pt-1">
                {/* Tab Pills Segmented Control */}
                <div className={`p-1.5 rounded-full flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar border ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-100/90 border-slate-200/60'
                }`}>
                  {[
                    { key: 'deskripsi', label: 'Resources', icon: <Download size={14} /> },
                    { key: 'about', label: 'About', icon: <Info size={14} /> },
                    ...(activeLesson?.type === 'video' ? [{ key: 'catatan', label: 'Catatan Video', icon: <MessageSquare size={14} /> }] : []),
                    { key: 'diskusi', label: 'Diskusi', icon: <MessagesSquare size={14} /> },
                  ].map((tab) => {
                    const isActive = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key as any)}
                        className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
                          isActive
                            ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                            : isDarkMode 
                              ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60' 
                              : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center flex-shrink-0">
                  {/* Tombol Lihat Sertifikat: HANYA tampil jika seluruh modul di kelas telah diselesaikan */}
                  {(() => {
                    const allLessons = course.sections.flatMap(s => s.lessons || []);
                    const isAllLessonsCompleted = allLessons.length > 0 && allLessons.every(l => completedLessonIds.includes(l.id));

                    if (!isAllLessonsCompleted) return null;

                    return (
                      <button
                        onClick={handleClaimCertificate}
                        className="px-5 sm:px-6 py-2.5 sm:py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black rounded-full shadow-lg shadow-emerald-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-2 whitespace-nowrap"
                      >
                        <Sparkles size={16} /> 
                        <span>Lihat Sertifikat</span>
                      </button>
                    );
                  })()}

                  <button
                    onClick={handleMarkTextCompleted}
                    className="px-6 sm:px-8 py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black rounded-full shadow-lg shadow-blue-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer flex-shrink-0 whitespace-nowrap"
                  >
                    Complete
                  </button>
                </div>
              </div>

              {/* Tab: Resources (Download Assets Belajar) */}
              {activeTab === 'deskripsi' && (
                <div className="space-y-4">
                  <div 
                    className={`p-5 sm:p-6 rounded-3xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-blue-100 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                        isDarkMode ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'bg-blue-50 text-blue-600 border border-blue-100'
                      }`}>
                        <Download size={22} />
                      </div>
                      <div>
                        <h4 className={`font-black text-sm sm:text-base ${isDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>Download Assets & Source Code</h4>
                        <p className="text-xs text-slate-400 font-semibold mt-0.5">Unduh file lampiran proyek, modul bacaan, dan assets pendukung kelas.</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: About (Deskripsi & Informasi Modul) */}
              {activeTab === 'about' && (
                <div className={`p-6 sm:p-8 rounded-3xl space-y-4 shadow-xs border ${
                  isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-blue-100 text-slate-900'
                }`}>
                  <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 flex items-center justify-center">
                      <Info size={18} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black">Deskripsi & Informasi Modul</h4>
                      <p className="text-[11px] font-semibold text-slate-400">Ringkasan tujuan pembelajaran materi ini</p>
                    </div>
                  </div>
                  <p className={`text-xs sm:text-sm leading-relaxed font-medium ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {activeLesson?.description || 'Tidak ada deskripsi tambahan untuk materi pelajaran ini.'}
                  </p>
                  {activeLesson?.type !== 'text' && activeLesson?.type !== 'quiz' && activeLesson?.content && (
                    <div className={`prose max-w-none text-xs sm:text-sm leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-4 ${
                      isDarkMode ? 'border-slate-800 text-slate-300 prose-invert' : 'border-slate-100 text-slate-700'
                    }`} dangerouslySetInnerHTML={{ __html: activeLesson.content }} />
                  )}
                </div>
              )}
              {/* Tab: Catatan Video (HANYA tampil pada materi video) */}
              {activeTab === 'catatan' && activeLesson?.type === 'video' && (
                <div className={`p-6 rounded-3xl space-y-6 shadow-sm border ${
                  isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200/80 text-slate-900'
                }`}>
                  <form onSubmit={handleAddNote} className="flex gap-3">
                    <input
                      type="text"
                      required
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder="Tulis catatan penting Anda di timestamp video ini..."
                      className={`flex-1 rounded-2xl px-4 py-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-medium ${
                        isDarkMode ? 'bg-slate-800 border border-slate-700 text-white placeholder-slate-400' : 'bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                    <button
                      type="submit"
                      className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs sm:text-sm font-extrabold transition-all shadow-md shadow-blue-500/25 cursor-pointer flex-shrink-0"
                    >
                      Simpan
                    </button>
                  </form>

                  <div className="space-y-3">
                    {notes.length === 0 ? (
                      <div className="py-8 text-center space-y-2">
                        <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                          </svg>
                        </div>
                        <h5 className="text-sm font-bold text-slate-800">Belum ada catatan untuk video ini</h5>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto">
                          Tulis catatan penting Anda saat menonton video ini agar tersimpan khusus untuk silabus ini.
                        </p>
                      </div>
                    ) : (
                      notes.map((note) => {
                        const mins = Math.floor(note.videoTimestamp / 60);
                        const secs = note.videoTimestamp % 60;
                        const formattedTime = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
                        return (
                          <div key={note.id} className={`flex items-center justify-between gap-4 border p-4 rounded-2xl ${
                            isDarkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200/60'
                          }`}>
                            <div className="flex gap-3.5 items-start min-w-0">
                              <button
                                onClick={() => seekToTimestamp(note.videoTimestamp)}
                                className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-100 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer flex items-center gap-1.5 flex-shrink-0"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                                  <circle cx="12" cy="12" r="10" />
                                  <polyline points="12 6 12 12 16 14" />
                                </svg>
                                <span>{formattedTime}</span>
                              </button>
                              <p className={`text-xs sm:text-sm pt-0.5 font-medium ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{note.noteText}</p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteNote(note.id)}
                              className="text-slate-400 hover:text-rose-600 transition-colors p-1.5 cursor-pointer flex-shrink-0"
                              title="Hapus catatan"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Tab: Diskusi Kelas */}
              {activeTab === 'diskusi' && (
                <CourseDiscussion courseId={course.id} isDarkMode={isDarkMode} />
              )}
            </>
          )}

            {/* Silabus Modul Kelas (HANYA tampil di bawah konten pada Mobile & Tablet) */}
            {(() => {
              const allLessonsList = course.sections?.flatMap(s => s.lessons || []) || [];
              const totalLessonsCount = allLessonsList.length;
              const completedLessonsCount = allLessonsList.filter(l => completedLessonIds.includes(l.id)).length;
              const courseProgressPercent = totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : 0;

              return (
                <div className="lg:hidden space-y-4 pt-8 border-t border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 flex items-center justify-center font-black shadow-2xs">
                        <BookOpen size={20} />
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black tracking-tight">Silabus Materi Kelas</h3>
                        <p className="text-xs font-semibold text-slate-400">Pilih modul pembelajaran di bawah ini</p>
                      </div>
                    </div>
                    <span className="text-sm font-black text-blue-600">{courseProgressPercent}%</span>
                  </div>

                  {/* Realtime Mobile Course Progress Bar */}
                  <div className={`w-full h-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                    <div 
                      className="bg-blue-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${courseProgressPercent}%` }}
                    />
                  </div>

                  <div className="space-y-4">
                    {renderSectionList()}
                  </div>
                </div>
              );
            })()}

            {/* Ulasan Siswa — hanya yang sudah di-approve; disembunyikan di lesson kuis */}
            {activeLesson?.type !== 'quiz' && (
            <div className="space-y-4 pt-8 border-t border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between px-1 gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400 flex items-center justify-center font-black shadow-2xs">
                    <Star size={20} />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black tracking-tight">Ulasan Siswa</h3>
                    <p className="text-xs font-semibold text-slate-400">
                      {reviewsLoading ? 'Memuat ulasan...' : `${reviews.length} ulasan terverifikasi`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => { setCelebrationMode('review'); setShowCelebration(true); }}
                  className="px-4 sm:px-5 py-2 sm:py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs sm:text-sm font-extrabold rounded-full transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap flex-shrink-0"
                  title={myReview ? 'Lihat / ubah ulasan Anda untuk kelas ini' : 'Beri ulasan untuk kelas ini'}
                >
                  <Star size={15} className={myReview ? 'fill-amber-400 text-amber-400' : ''} />
                  <span>{myReview ? (myReview.isApproved ? `★ ${myReview.rating} · Ubah` : 'Menunggu moderasi') : 'Beri Ulasan'}</span>
                </button>
              </div>

              {reviewsLoading ? (
                <div className="py-10 text-center text-slate-400 text-sm font-medium">Memuat ulasan...</div>
              ) : reviews.length === 0 ? (
                <div className={`p-8 sm:p-10 rounded-3xl border text-center space-y-2 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'}`}>
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 dark:bg-amber-500/10 flex items-center justify-center mx-auto">
                    <Star size={22} />
                  </div>
                  <h4 className="text-sm font-bold">Belum ada ulasan</h4>
                  <p className="text-xs text-slate-500 font-medium">Bagikan pengalaman belajarmu di kelas ini melalui tombol &ldquo;Beri Ulasan&rdquo; di atas.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reviews.map((r) => (
                    <div key={r.id} className={`p-5 rounded-3xl border space-y-3 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-xs'}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-sm flex-shrink-0">
                            {r.user.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold truncate">{r.user.name}</div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              {new Date(r.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star key={s} size={14} className={s <= r.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-300 dark:text-slate-600'} />
                          ))}
                        </div>
                      </div>
                      {r.comment && (
                        <p className={`text-xs sm:text-sm leading-relaxed font-medium ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>{r.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>
        </div>
      </>
    );
  })()}

      {/* Modal perayaan 100% + beri ulasan (+ klaim sertifikat) */}
      {showCelebration && course && (
        <CelebrationReviewModal
          courseId={courseId}
          courseTitle={course.title}
          hasCertificate={course.hasCertificate ?? true}
          existingReview={myReview}
          mode={celebrationMode}
          onClose={() => setShowCelebration(false)}
          onSubmitted={refreshMyReview}
          onClaimed={(token) => router.push(`/wallet/${token}`)}
        />
      )}
      </div>
    </div>
  );
}

export default CoursePageClient;

