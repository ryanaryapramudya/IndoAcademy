'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { Search, ChevronDown, Check, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import PublicFooter from '@/components/PublicFooter';
import CatalogCourseCard, { CatalogCourseData } from '@/components/CatalogCourseCard';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001';
const PAGE_SIZE = 6;

interface Category {
  name: string;
  count: number;
}

export default function JelajahPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();

  const [courses, setCourses] = useState<CatalogCourseData[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const firstLoad = useRef(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);

  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [courseStatus, setCourseStatus] = useState<Record<string, { enrolled: boolean; progressPercent: number; certificateToken: string | null }>>({});
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [trailer, setTrailer] = useState<{ title: string; yt: string } | null>(null);

  const [ddOpen, setDdOpen] = useState(false);
  const [catQ, setCatQ] = useState('');
  const ddRef = useRef<HTMLDivElement>(null);

  // Debounce pencarian
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 500);
    return () => clearTimeout(t);
  }, [q]);

  const fetchCatalog = useCallback(
    async (p: number, append: boolean) => {
      try {
        if (append) setLoadingMore(true);
        else if (firstLoad.current) {
          setLoading(true);
          setError(null);
        } else {
          // Anti-kedip: hasil lama tetap tampil, hanya diredupkan saat refresh
          setRefreshing(true);
        }
        const res = await axios.get(`${API}/courses/public/catalog`, {
          params: {
            q: debouncedQ || undefined,
            category: category || undefined,
            page: p,
            limit: PAGE_SIZE,
          },
        });
        const d = res.data;
        const items: CatalogCourseData[] = d.items || [];
        setCourses((prev) => (append ? [...prev, ...items] : items));
        setTotal(d.total || 0);
        setHasMore(!!d.hasMore);
        setPage(d.page || p);
      } catch (err) {
        console.error('Gagal memuat katalog kelas:', err);
        if (!append) setError('Gagal memuat katalog kelas. Silakan coba lagi nanti.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
        firstLoad.current = false;
      }
    },
    [debouncedQ, category]
  );

  // Muat ulang dari halaman 1 setiap filter berubah
  useEffect(() => {
    fetchCatalog(1, false);
  }, [fetchCatalog]);

  // Daftar kategori untuk dropdown filter
  useEffect(() => {
    axios
      .get(`${API}/courses/public/categories`)
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  // Status enrollment user yang login — agar tombol jadi "Lanjut Belajar"
  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    api
      .get('/courses/student/dashboard')
      .then((res) =>
        setEnrolledIds(new Set<string>((res.data?.courses || []).map((c: any) => c.id)))
      )
      .catch(() => {});
  }, [isAuthenticated, authLoading]);

  // Status progress + sertifikat per course (untuk tombol "Lihat Sertifikat")
  useEffect(() => {
    if (!isAuthenticated || authLoading || courses.length === 0) return;
    const ids = courses.map((c) => c.id);
    api
      .post('/courses/my-status', { courseIds: ids })
      .then((res) => setCourseStatus(res.data || {}))
      .catch(() => {});
  }, [isAuthenticated, authLoading, courses]);

  // Tutup dropdown saat klik di luar; ESC menutup dropdown & modal video
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDdOpen(false);
        setTrailer(null);
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleJoin = async (courseId: string) => {
    setJoinError(null);
    if (!isAuthenticated) {
      router.push(`/register?next=${encodeURIComponent('/kelas-terbuka')}`);
      return;
    }
    try {
      setJoiningId(courseId);
      await api.post(`/courses/${courseId}/self-enroll`);
      setEnrolledIds((prev) => new Set(prev).add(courseId));
    } catch (err: any) {
      const status = err.response?.status;
      setJoinError(
        status === 403
          ? 'Hanya akun learner yang bisa mengikuti kelas umum.'
          : err.response?.data?.message || 'Gagal mengikuti kelas. Silakan coba lagi.'
      );
    } finally {
      setJoiningId(null);
    }
  };

  const filteredCats = categories.filter(
    (c) => !catQ || c.name.toLowerCase().includes(catQ.toLowerCase())
  );
  const allCount = categories.reduce((s, c) => s + c.count, 0);

  return (
    <div
      className="min-h-screen bg-[#F1F5F9] text-slate-900"
      style={{ fontFamily: '"Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif' }}
    >
      {/*===== NAVBAR: via PublicNavWrapper di layout (persisten, anti-kedip) =====*/}

      {/* Hero */}
      <section className="text-center px-5 max-w-[820px] mx-auto pt-[180px] pb-[30px]">
        <h1 className="text-[clamp(30px,4.5vw,46px)] font-extrabold text-[#0B2447] tracking-tight leading-[1.15] mb-3.5">
          Jelajahi <span className="text-blue-600">Kelas Terbuka</span>
        </h1>
        <p className="text-[15.5px] text-slate-500 leading-relaxed max-w-[700px] mx-auto mb-6">
          Kelas-kelas terbuka dari berbagai institusi, akses tanpa batas di mana pun, kapan pun.
        </p>
        <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-full py-1.5 pr-1.5 pl-6 shadow-[0_12px_32px_rgba(15,35,80,0.1)] max-w-[560px] mx-auto">
          <Search size={19} className="text-slate-400 flex-shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setDebouncedQ(q.trim());
            }}
            placeholder='Cari kelas, misal "web" atau "desain"...'
            className="flex-1 min-w-0 border-0 outline-none text-[15px] bg-transparent text-slate-900 placeholder:text-slate-400"
          />
          <button
            onClick={() => setDebouncedQ(q.trim())}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-7 py-3 text-sm font-bold flex-shrink-0 transition-colors cursor-pointer"
          >
            Cari
          </button>
        </div>
      </section>

      {/* Filter bar: dropdown kategori + info hasil */}
      <div className="max-w-[1200px] mx-auto px-5 lg:px-10 flex items-center gap-3.5 flex-wrap mt-6">
        <div className="relative" ref={ddRef}>
          <button
            onClick={() => setDdOpen((o) => !o)}
            className={`flex items-center gap-2.5 border bg-white rounded-full px-5 py-2.5 text-[13.5px] font-bold text-slate-700 shadow-[0_4px_12px_rgba(15,35,80,0.05)] transition-all cursor-pointer ${
              ddOpen
                ? 'border-blue-600 ring-[3px] ring-blue-600/15'
                : 'border-slate-200 hover:border-blue-600'
            }`}
          >
            <span className="text-slate-400 font-semibold">Kategori</span>
            <span className="text-[#0B2447] font-extrabold max-w-[170px] truncate">
              {category || 'Semua'}
            </span>
            <ChevronDown
              size={15}
              className={`text-slate-400 transition-transform ${ddOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {ddOpen && (
            <div className="absolute top-[calc(100%+8px)] left-0 w-[280px] bg-white border border-[#E8EEF7] rounded-[18px] shadow-[0_24px_60px_rgba(15,35,80,0.18)] z-[120] overflow-hidden">
              <div className="p-2.5 border-b border-slate-100">
                <input
                  value={catQ}
                  onChange={(e) => setCatQ(e.target.value)}
                  placeholder="Cari kategori..."
                  className="w-full border border-slate-200 rounded-[11px] px-3.5 py-2.5 text-[13px] outline-none focus:border-blue-600 focus:ring-[3px] focus:ring-blue-600/15"
                />
              </div>
              <div className="max-h-[300px] overflow-y-auto p-1.5">
                <button
                  onClick={() => {
                    setCategory('');
                    setDdOpen(false);
                    setCatQ('');
                  }}
                  className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-[11px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                    category === ''
                      ? 'bg-blue-50 text-blue-700 font-extrabold'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Check
                    size={16}
                    className={`text-blue-600 flex-shrink-0 ${category === '' ? 'visible' : 'invisible'}`}
                  />
                  <span className="truncate">Semua</span>
                  <span className="ml-auto text-[11px] text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full font-bold">
                    {allCount}
                  </span>
                </button>
                {filteredCats.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => {
                      setCategory(c.name);
                      setDdOpen(false);
                      setCatQ('');
                    }}
                    className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-[11px] text-[13.5px] font-semibold transition-colors cursor-pointer ${
                      category === c.name
                        ? 'bg-blue-50 text-blue-700 font-extrabold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Check
                      size={16}
                      className={`text-blue-600 flex-shrink-0 ${category === c.name ? 'visible' : 'invisible'}`}
                    />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto text-[11px] text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full font-bold">
                      {c.count}
                    </span>
                  </button>
                ))}
                {filteredCats.length === 0 && catQ && (
                  <div className="p-4 text-center text-[13px] text-slate-400">
                    Tidak ada kategori yang cocok
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <span className="text-[13.5px] text-slate-500 font-semibold">
          Menampilkan <b className="text-[#0B2447]">{courses.length}</b> dari{' '}
          <b className="text-[#0B2447]">{total}</b> kelas
          {category && (
            <>
              {' '}
              dalam kategori <b className="text-[#0B2447]">{category}</b>
            </>
          )}
        </span>
      </div>

      {/* Grid katalog */}
      <section className={`px-5 lg:px-10 pt-6 pb-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-[22px] max-w-[1200px] mx-auto transition-opacity duration-200 ${refreshing ? 'opacity-50 pointer-events-none' : ''} `}>
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-[20px] border border-[#E8EEF7] overflow-hidden animate-pulse"
            >
              <div className="h-[150px] bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-2/3" />
                <div className="h-5 bg-slate-200 rounded w-full" />
                <div className="h-4 bg-slate-200 rounded w-1/2" />
                <div className="h-11 bg-slate-200 rounded-[13px]" />
              </div>
            </div>
          ))
        ) : error ? (
          <div className="col-span-full bg-rose-50 border border-rose-200 text-rose-600 p-6 rounded-2xl text-sm font-bold text-center max-w-lg mx-auto">
            {error}
          </div>
        ) : courses.length === 0 ? (
          <div className="col-span-full text-center py-[70px]">
            <p className="text-slate-500 font-bold text-base">Tidak ada kelas yang cocok</p>
            <p className="text-slate-400 text-sm mt-2">Coba kata kunci atau filter lain.</p>
          </div>
        ) : (
          courses.map((course) => (
            <CatalogCourseCard
              key={course.id}
              course={course}
              enrolled={enrolledIds.has(course.id) || !!courseStatus[course.id]?.enrolled}
              joining={joiningId === course.id}
              onJoin={handleJoin}
              certificateToken={courseStatus[course.id]?.certificateToken || null}
              onTrailer={(c) => {
                if (c.previewYoutubeId)
                  setTrailer({ title: c.title, yt: c.previewYoutubeId });
              }}
            />
          ))
        )}
      </section>

      {joinError && (
        <div className="px-5 lg:px-10 pb-6">
          <div className="bg-rose-50 border border-rose-200 text-rose-600 p-4 rounded-2xl text-sm font-bold text-center max-w-2xl mx-auto">
            {joinError}
          </div>
        </div>
      )}

      {/* Muat lebih banyak — selalu tampil; nonaktif bila semua sudah dimuat */}
      {!loading && !error && courses.length > 0 && (
        <div className="text-center px-5 pb-20">
          <button
            onClick={() => {
              if (hasMore) fetchCatalog(page + 1, true);
            }}
            disabled={loadingMore || !hasMore}
            className="border border-slate-300 bg-white text-[#0B2447] rounded-full px-10 py-3.5 text-sm font-extrabold shadow-[0_6px_18px_rgba(15,35,80,0.07)] hover:border-blue-600 hover:text-blue-600 transition-all disabled:opacity-60 disabled:hover:border-slate-300 disabled:hover:text-[#0B2447] cursor-pointer disabled:cursor-default"
          >
            {loadingMore ? 'Memuat...' : hasMore ? 'Muat lebih banyak' : 'Semua kelas sudah ditampilkan'}
          </button>
        </div>
      )}

      {/* Modal trailer */}
      {trailer && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#0B2447]/65 backdrop-blur-sm"
            onClick={() => setTrailer(null)}
          />
          <div className="relative w-full max-w-[860px] bg-white rounded-[20px] overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.4)]">
            <div className="flex items-center gap-3 pl-[22px] pr-4 py-[15px]">
              <b className="text-[15px] font-extrabold text-[#0B2447] flex-1 min-w-0 truncate">
                Trailer Kelas: {trailer.title}
              </b>
              <button
                onClick={() => setTrailer(null)}
                aria-label="Tutup"
                className="w-[38px] h-[38px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="aspect-video bg-[#0B2447]">
              <iframe
                src={`https://www.youtube.com/embed/${trailer.yt}?autoplay=1&rel=0`}
                title={`Trailer ${trailer.title}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      <PublicFooter />
    </div>
  );
}
