'use client';

import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';

interface PublicCourse {
  id: string;
  title: string;
  slug: string;
  thumbnailPath: string | null;
  description: string | null;
  level: string;
  estimatedDuration: number;
  tenant: { name: string; slug: string } | null;
  category: { name: string } | null;
  instructor: { name: string } | null;
  previewYoutubeId?: string | null;
  _count: { courseEnrollments: number };
}

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001').replace(/\/$/, '');

function thumbUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API}${path.startsWith('/') ? path : `/${path}`}`;
}

const GRADIENTS = [
  'linear-gradient(135deg,#2563eb,#7c3aed)',
  'linear-gradient(135deg,#0d9488,#0f766e)',
  'linear-gradient(135deg,#7c3aed,#db2777)',
  'linear-gradient(135deg,#ea580c,#f59e0b)',
];

function gradientFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

function fmtDuration(min: number): string {
  const m = min || 0;
  if (m < 60) return `${m} mnt`;
  return `${Math.round(m / 60)} Jam`;
}

export default function PublicCourseCarousel() {
  const router = useRouter();
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [trailer, setTrailer] = useState<{ title: string; yt: string } | null>(null);
  const [imgErr, setImgErr] = useState<Record<string, boolean>>({});
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [courseStatus, setCourseStatus] = useState<Record<string, { enrolled: boolean; progressPercent: number; certificateToken: string | null }>>({});

  // Status enrollment — agar tombol jadi "Lanjut Belajar" bila sudah ikut
  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    api
      .get('/courses/student/dashboard')
      .then((res) => setEnrolledIds(new Set((res.data?.courses || []).map((c: any) => c.id))))
      .catch(() => {});
  }, [isAuthenticated, authLoading]);

  // Status progress + sertifikat
  useEffect(() => {
    if (!isAuthenticated || authLoading || courses.length === 0) return;
    api
      .post('/courses/my-status', { courseIds: courses.map((c: any) => c.id) })
      .then((res) => setCourseStatus(res.data || {}))
      .catch(() => {});
  }, [isAuthenticated, authLoading, courses]);

  const handleJoin = async (courseId: string) => {
    if (!isAuthenticated) {
      router.push(`/register?next=${encodeURIComponent('/kelas-terbuka')}`);
      return;
    }
    try {
      setJoiningId(courseId);
      await api.post(`/courses/${courseId}/self-enroll`);
      setEnrolledIds((prev) => new Set(prev).add(courseId));
    } catch {
      /* abaikan: tombol tetap, user bisa coba lagi */
    } finally {
      setJoiningId(null);
    }
  };

  useEffect(() => {
    let alive = true;
    axios
      .get(`${API}/courses/public/catalog`)
      .then((res) => {
        if (alive) setCourses(((res.data && res.data.items) || []).slice(0, 10));
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  /* Scroll-scrub: fade + naik mengikuti scroll, mundur saat scroll balik.
     Pakai properti `translate` (bukan `transform`) agar hover kartu tetap jalan. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const cards: HTMLElement[] = Array.from(root.querySelectorAll('.pcc-card'));
    cards.forEach((el, i) => {
      (el as any)._si = i;
      (el as any)._sn = cards.length;
    });
    const items: HTMLElement[] = Array.from(
      root.querySelectorAll('.pcc-label,.pcc-title,.pcc-sub,.pcc-card,.pcc-cta,.pcc-nav')
    );
    let raf = 0;
    const tick = () => {
      const vh = window.innerHeight;
      const start = vh * 0.94;
      const end = vh * 0.6;
      for (const el of items) {
        const r = el.getBoundingClientRect();
        let p = (start - r.top) / (start - end);
        p = p < 0 ? 0 : p > 1 ? 1 : p;
        const si = (el as any)._si;
        const sn = (el as any)._sn;
        if (si !== undefined && sn > 1) {
          const span = 0.5;
          p = (p - (si / (sn - 1)) * span) / (1 - span);
          p = p < 0 ? 0 : p > 1 ? 1 : p;
        }
        const e = p * p * (3 - 2 * p);
        el.style.opacity = e.toFixed(3);
        (el.style as any).translate = `0 ${((1 - e) * 44).toFixed(1)}px`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loading]);

  /* Kunci scroll body + Escape saat modal trailer terbuka */
  useEffect(() => {
    if (!trailer) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTrailer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [trailer]);

  const scrollTrack = (dir: number) => {
    trackRef.current?.scrollBy({ left: dir * 342, behavior: 'smooth' });
  };

  const openTrailer = (c: PublicCourse) => {
    if (c.previewYoutubeId) setTrailer({ title: c.title, yt: c.previewYoutubeId });
  };

  return (
    <section ref={rootRef} className="pcc-sec" id="program">
      <style>{`
.pcc-sec{background:linear-gradient(135deg,#1D4ED8 0%,#1E3A8A 100%);padding:88px 24px;position:relative;overflow:hidden}
.pcc-sec::before{content:"";position:absolute;width:560px;height:560px;border-radius:50%;background:radial-gradient(circle,rgba(96,165,250,.35),transparent 70%);top:-180px;right:-140px;pointer-events:none}
.pcc-sec::after{content:"";position:absolute;width:480px;height:480px;border-radius:50%;background:radial-gradient(circle,rgba(249,115,22,.20),transparent 70%);bottom:-160px;left:-120px;pointer-events:none}
.pcc-wrap{max-width:1140px;margin:0 auto;position:relative;z-index:1}
.pcc-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:38px}
.pcc-label{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#fff;background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.28);padding:8px 18px;border-radius:999px;margin-bottom:20px}
.pcc-title{font-size:clamp(28px,3.6vw,40px);font-weight:800;letter-spacing:-.02em;line-height:1.15;margin:0 0 14px;color:#fff}
.pcc-sub{font-size:16px;color:#BFDBFE;max-width:640px;line-height:1.65;margin:0}
.pcc-nav{display:flex;gap:10px;flex-shrink:0}
.pcc-arrow{width:48px;height:48px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .2s}
.pcc-arrow:hover{background:rgba(255,255,255,.28)}
.pcc-track{display:flex;gap:22px;overflow-x:auto;scroll-snap-type:x mandatory;padding:6px 4px 18px;scrollbar-width:none}
.pcc-track::-webkit-scrollbar{display:none}
.pcc-card{min-width:320px;max-width:320px;scroll-snap-align:start;background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 18px 44px rgba(4,12,40,.28);cursor:pointer;transition:transform .25s ease,box-shadow .25s ease}
.pcc-card:hover{transform:translateY(-6px);box-shadow:0 26px 60px rgba(4,12,40,.38)}
.pcc-thumb{position:relative;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#1E3A8A}
.pcc-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pcc-catpill{position:absolute;top:12px;right:12px;background:rgba(255,255,255,.95);color:#0B2447;font-size:10.5px;font-weight:800;padding:5px 12px;border-radius:999px;z-index:2}
.pcc-playov{position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(11,36,71,0);transition:background .25s;pointer-events:none;z-index:1}
.pcc-card:hover .pcc-playov{background:rgba(11,36,71,.28)}
.pcc-play{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) scale(.7);z-index:2;width:64px;height:64px;border-radius:50%;border:none;background:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,0,0,.3);cursor:pointer;opacity:0;transition:all .25s ease}
.pcc-card:hover .pcc-play{opacity:1;transform:translate(-50%,-50%) scale(1)}
.pcc-play:hover{background:#EFF4FF}
.pcc-inst{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:#94A3B8;margin-bottom:8px}
.pcc-inst svg{width:13px;height:13px;flex-shrink:0}
.pcc-inst span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcc-body h4{font-size:18px;font-weight:800;line-height:1.45;margin:0 0 10px;color:#0B2447;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pcc-meta{display:flex;align-items:center;gap:12px;font-size:13.5px;color:#64748B;font-weight:600;margin-bottom:16px;flex-wrap:wrap}
.pcc-meta span{display:inline-flex;align-items:center;gap:5px}
.pcc-meta svg{width:14px;height:14px;color:#94A3B8}
.pcc-btns{display:flex;gap:10px;margin-top:auto}
.pcc-btns button{flex:1;padding:12px 8px;border:none;border-radius:13px;font-size:13.5px;font-weight:800;cursor:pointer;transition:all .2s;white-space:nowrap;font-family:inherit}
.pcc-join{background:#2563EB;color:#fff;box-shadow:0 8px 18px rgba(37,99,235,.28);padding:12px 8px;border:none;border-radius:13px;font-size:15px;font-weight:800;cursor:pointer;transition:all .2s;white-space:nowrap;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:auto}
.pcc-join:hover{background:#1D4ED8}
.pcc-join:disabled{opacity:.6;cursor:default}
.pcc-detail{background:#EFF4FF;color:#2563EB}
.pcc-detail:hover{background:#DBEAFE}
.pcc-continue{width:100%;margin-top:auto;padding:12px 8px;border:none;border-radius:13px;font-size:13.5px;font-weight:800;cursor:pointer;background:#16A34A;color:#fff;box-shadow:0 8px 18px rgba(22,163,74,.3);display:flex;align-items:center;justify-content:center;gap:8px;transition:background .2s;font-family:inherit}
.pcc-continue:hover{background:#15803D}
.pcc-cert{width:100%;margin-top:auto;padding:12px 8px;border:none;border-radius:13px;font-size:13.5px;font-weight:800;cursor:pointer;background:linear-gradient(135deg,#F59E0B,#F97316);color:#fff;box-shadow:0 8px 18px rgba(245,158,11,.35);display:flex;align-items:center;justify-content:center;gap:8px;transition:all .2s;font-family:inherit;text-decoration:none}
.pcc-cert:hover{filter:brightness(1.05)}
.pcc-body{padding:20px 22px 22px;display:flex;flex-direction:column;flex:1}
.pcc-card{display:flex;flex-direction:column}
.pcc-dot{width:4px;height:4px;border-radius:50%;background:#CBD5E1;flex-shrink:0}
.pcc-cta{margin-top:40px;text-align:center}
.pcc-btn{display:inline-flex;align-items:center;gap:10px;background:#F97316;color:#fff;font-weight:700;font-size:16px;padding:15px 34px;border-radius:14px;text-decoration:none;box-shadow:0 12px 28px rgba(0,0,0,.28);transition:transform .2s ease,background .2s ease}
.pcc-btn:hover{transform:translateY(-2px);background:#EA6A0A}
.pcc-note{color:#BFDBFE;text-align:center;padding:36px 0;font-size:15px}
.pcc-skel{pointer-events:none;border:1px solid rgba(255,255,255,.14);box-shadow:none;background:rgba(255,255,255,.05)}
.pcc-skel .pcc-thumb{background:linear-gradient(100deg,rgba(255,255,255,.06) 40%,rgba(255,255,255,.18) 50%,rgba(255,255,255,.06) 60%);background-size:200% 100%;animation:pccShimmer 1.4s infinite}
.pcc-skel .pcc-body h4{height:22px;background:rgba(255,255,255,.14);border-radius:8px;color:transparent}
.pcc-skel .pcc-meta span{display:block;height:14px;width:110px;background:rgba(255,255,255,.12);border-radius:6px}
@keyframes pccShimmer{to{background-position:-200% 0}}
.pcc-overlay{position:fixed;inset:0;background:rgba(4,10,30,.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:24px;z-index:999}
.pcc-dialog{background:#fff;border-radius:22px;max-width:880px;width:100%;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.4)}
.pcc-mhead{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 24px;border-bottom:1px solid #EEF2F7}
.pcc-mhead h3{font-size:18px;font-weight:500;color:#475569;margin:0}
.pcc-mhead h3 b{font-weight:800;color:#0B2447}
.pcc-x{width:40px;height:40px;border-radius:50%;border:none;background:#F1F5F9;color:#475569;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:background .2s}
.pcc-x:hover{background:#E2E8F0;color:#0B2447}
.pcc-mbody{aspect-ratio:16/9;background:#000}
.pcc-mbody iframe{width:100%;height:100%;display:block;border:0}
@media(max-width:900px){.pcc-head{flex-direction:column;align-items:flex-start}.pcc-sec{padding:72px 20px}.pcc-card{min-width:280px;max-width:280px}}
      `}</style>
      <div className="pcc-wrap">
        <div className="pcc-head">
          <div>
            <h2 className="pcc-title">Akses Gratis ke Berbagai Kelas Pilihan</h2>
            <p className="pcc-sub">
              Manfaatkan fasilitas belajar tanpa biaya dari katalog kelas praktis yang disediakan
              langsung oleh para mentor dan lembaga terpercaya.
            </p>
          </div>
          <div className="pcc-nav">
            <button className="pcc-arrow" onClick={() => scrollTrack(-1)} aria-label="Geser kiri">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
            </button>
            <button className="pcc-arrow" onClick={() => scrollTrack(1)} aria-label="Geser kanan">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="pcc-track">
            {[0, 1, 2].map((i) => (
              <div key={i} className="pcc-card pcc-skel">
                <div className="pcc-thumb" />
                <div className="pcc-body">
                  <h4>&nbsp;</h4>
                  <div className="pcc-meta"><span /></div>
                </div>
              </div>
            ))}
          </div>
        ) : failed ? (
          <p className="pcc-note">Katalog kelas tidak dapat dimuat saat ini.</p>
        ) : courses.length === 0 ? (
          <p className="pcc-note">Belum ada kelas publik saat ini.</p>
        ) : (
          <div className="pcc-track" ref={trackRef}>
            {courses.map((c) => {
              const img = !imgErr[c.id] ? thumbUrl(c.thumbnailPath) : null;
              const enrolled = enrolledIds.has(c.id);
              const joining = joiningId === c.id;
              const students = c._count?.courseEnrollments ?? 0;
              return (
                <article key={c.id} className="pcc-card" onClick={() => router.push(`/kelas/${c.slug || c.id}`)}>
                  <div className="pcc-thumb" style={img ? undefined : { background: gradientFor(c.id) }}>
                    {img && (
                      <img
                        src={img}
                        alt={c.title}
                        loading="lazy"
                        onError={() => setImgErr((s) => ({ ...s, [c.id]: true }))}
                      />
                    )}
                    {c.category?.name && <span className="pcc-catpill">{c.category.name}</span>}
                    {c.previewYoutubeId && (
                      <>
                        <div className="pcc-playov" />
                        <button
                          className="pcc-play"
                          aria-label={`Tonton trailer ${c.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openTrailer(c);
                          }}
                        >
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="#2563EB"><path d="M8 5v14l11-7z" /></svg>
                        </button>
                      </>
                    )}
                  </div>
                  <div className="pcc-body">
                    {c.tenant?.name && (
                      <div className="pcc-inst">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 21v-4h6v4" /><path d="M8 7h2M8 11h2M14 7h2M14 11h2" /></svg>
                        <span>{c.tenant.name}</span>
                      </div>
                    )}
                    <h4>{c.title}</h4>
                    <div className="pcc-meta">
                      <span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                        {fmtDuration(c.estimatedDuration)}
                      </span>
                      <span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                        {students} siswa
                      </span>
                    </div>
                    {enrolled && courseStatus[c.id]?.certificateToken ? (
                      <a
                        href={`/wallet/${courseStatus[c.id].certificateToken}`}
                        className="pcc-cert"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6" /><path d="M15.5 13 17 22l-5-3-5 3 1.5-9" /></svg>
                        Lihat Sertifikat
                      </a>
                    ) : enrolled ? (
                      <button
                        className="pcc-continue"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/kelas/${c.slug || c.id}`);
                        }}
                      >
                        Lanjut Belajar
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                      </button>
                    ) : (
                      <button
                        className="pcc-join"
                        disabled={joining}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleJoin(c.id);
                        }}
                      >
                        {joining ? 'Memproses...' : 'Ikuti Kelas'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loading && !failed && courses.length > 0 && (
          <div className="pcc-cta">
            <a className="pcc-btn" href="/kelas-terbuka">
              Jelajahi Semua Kelas
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </a>
          </div>
        )}
      </div>

      {trailer && (
        <div className="pcc-overlay" onClick={() => setTrailer(null)}>
          <div className="pcc-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="pcc-mhead">
              <h3>Trailer Kelas: <b>{trailer.title}</b></h3>
              <button className="pcc-x" onClick={() => setTrailer(null)} aria-label="Tutup">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <div className="pcc-mbody">
              <iframe
                src={`https://www.youtube.com/embed/${trailer.yt}?autoplay=1&rel=0`}
                title={`Trailer ${trailer.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}


