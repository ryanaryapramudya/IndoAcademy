'use client';

import { useEffect, useRef, useState } from 'react';
import axios from 'axios';

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

interface TItem {
  name: string;
  comment: string;
  tag: string;
  kind: 'course' | 'platform';
  rating: number;
  createdAt: string;
}

const AVATAR_COLORS = ['#2563EB', '#F97316', '#0D9488', '#7C3AED', '#0B2447', '#DB2777'];

function colorFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0] && parts[0][0]) || '') + ((parts[1] && parts[1][0]) || '');
}

/* Gandakan isi baris agar loop marquee (-50%) mulus walau data sedikit */
function fillRow<T>(items: T[]): T[] {
  if (items.length === 0) return [];
  let out = [...items];
  let guard = 0;
  while (out.length < 4 && guard++ < 4) out = [...out, ...items];
  return [...out, ...out];
}

export default function TestimonialMarquee() {
  const rootRef = useRef<HTMLElement>(null);
  const [items, setItems] = useState<TItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      axios.get(`${API}/reviews/public/latest?take=6`),
      axios.get(`${API}/platform-rating/public/latest?take=6`),
    ]).then(([r1, r2]) => {
      if (!alive) return;
      const list: TItem[] = [];
      if (r1.status === 'fulfilled') {
        for (const r of r1.value.data || []) {
          list.push({
            name: (r.user && r.user.name) || 'Pembelajar',
            comment: r.comment || '',
            tag: (r.course && r.course.title) || 'Kelas',
            kind: 'course',
            rating: r.rating || 5,
            createdAt: r.createdAt || '',
          });
        }
      }
      if (r2.status === 'fulfilled') {
        for (const r of r2.value.data || []) {
          list.push({
            name: (r.user && r.user.name) || 'Pengguna',
            comment: r.comment || '',
            tag: 'Platform IndoAcademy',
            kind: 'platform',
            rating: r.rating || 5,
            createdAt: r.createdAt || '',
          });
        }
      }
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setItems(list.filter((x) => x.comment.trim().length > 0));
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);
  /* Scroll-scrub reversibel (fade + naik mengikuti scroll) */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const pills: HTMLElement[] = Array.from(root.querySelectorAll('.tmp-pill'));
    pills.forEach((el, i) => {
      (el as any)._si = i;
      (el as any)._sn = pills.length;
    });
    const targets: HTMLElement[] = Array.from(
      root.querySelectorAll('.tmp-label,.tmp-title,.tmp-sub,.tmp-pill')
    );
    let raf = 0;
    const tick = () => {
      const vh = window.innerHeight;
      const start = vh * 0.94;
      const end = vh * 0.6;
      for (const el of targets) {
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

  if (!loading && items.length === 0) return null;

  const even = items.filter((_, i) => i % 2 === 0);
  const odd = items.filter((_, i) => i % 2 === 1);
  const rowA = fillRow(even);
  const rowB = fillRow(odd.length > 0 ? odd : even);

  const pill = (t: TItem, key: string) => (
    <div className="tmp-pill" key={key}>
      <div className="tmp-stars">{'★'.repeat(Math.max(1, Math.min(5, t.rating)))}</div>
      <p>&ldquo;{t.comment}&rdquo;</p>
      <div className="tmp-who">
        <div className="tmp-ava" style={{ background: colorFor(t.name) }}>
          {initials(t.name).toUpperCase()}
        </div>
        <div className="tmp-who-txt">
          <b>{t.name}</b>
          <span className={'tmp-tag' + (t.kind === 'platform' ? ' is-platform' : '')}>{t.tag}</span>
        </div>
      </div>
    </div>
  );

  const skel = (key: string) => (
    <div className="tmp-pill tmp-skel" key={key}>
      <div className="tmp-skline" style={{ width: '40%' }} />
      <div className="tmp-skline" />
      <div className="tmp-skline" />
      <div className="tmp-skline" style={{ width: '70%' }} />
    </div>
  );

  return (
    <section ref={rootRef} className="tmp-sec">
      <style>{`
.tmp-sec{background:#F6F9FF;padding:88px 0;overflow:hidden}
.tmp-wrap{max-width:1140px;margin:0 auto;padding:0 24px;text-align:center;position:relative;z-index:1}
.tmp-label{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#2563EB;background:#EFF4FF;border:1px solid #DBE7FF;padding:8px 18px;border-radius:999px;margin-bottom:20px}
.tmp-title{font-size:clamp(28px,3.6vw,40px);font-weight:800;letter-spacing:-.02em;line-height:1.15;margin:0 0 14px;color:#0B2447}
.tmp-sub{font-size:16px;color:#64748B;max-width:640px;line-height:1.65;margin:0 auto}
.tmp-marq{overflow:hidden;margin-top:48px;mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent)}
.tmp-marq + .tmp-marq{margin-top:18px}
.tmp-track{display:flex;gap:18px;width:max-content;animation:tmpMarq 42s linear infinite}
.tmp-track.rev{animation-direction:reverse;animation-duration:48s}
.tmp-marq:hover .tmp-track{animation-play-state:paused}
@keyframes tmpMarq{to{transform:translateX(-50%)}}
.tmp-pill{background:#fff;border:1px solid #E8EEF7;border-radius:18px;padding:22px;width:360px;flex-shrink:0;box-shadow:0 8px 22px rgba(15,35,80,.06);text-align:left;will-change:opacity,translate}
.tmp-stars{color:#F97316;font-size:13px;letter-spacing:3px}
.tmp-pill p{font-size:14px;line-height:1.65;color:#1E293B;margin:10px 0 16px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.tmp-who{display:flex;align-items:center;gap:10px}
.tmp-ava{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px;flex-shrink:0}
.tmp-who-txt{min-width:0}
.tmp-who-txt b{display:block;font-size:13.5px;color:#0B2447;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
.tmp-tag{display:inline-block;margin-top:4px;font-size:11px;font-weight:700;color:#2563EB;background:#EFF4FF;border:1px solid #DBE7FF;padding:3px 10px;border-radius:999px;max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tmp-tag.is-platform{color:#C2410C;background:#FFF3E8;border-color:#FED7AA}
.tmp-skel{pointer-events:none}
.tmp-skline{height:14px;border-radius:7px;background:linear-gradient(100deg,#EDF1F7 40%,#E2E8F0 50%,#EDF1F7 60%);background-size:200% 100%;animation:tmpShimmer 1.4s infinite;margin:9px 0}
@keyframes tmpShimmer{to{background-position:-200% 0}}
@media(max-width:900px){.tmp-sec{padding:72px 0}.tmp-pill{width:300px}}
      `}</style>
      <div className="tmp-wrap">
        <h2 className="tmp-title">Cerita Mereka yang Sudah Mulai</h2>
        <p className="tmp-sub">Ulasan jujur dari para pembelajar yang telah menggunakan IndoAcademy.</p>
      </div>
      {loading ? (
        <>
          <div className="tmp-marq">
            <div className="tmp-track" style={{ animation: 'none' }}>
              {[0, 1, 2, 3].map((i) => skel(`s1-${i}`))}
            </div>
          </div>
          <div className="tmp-marq">
            <div className="tmp-track" style={{ animation: 'none' }}>
              {[0, 1, 2, 3].map((i) => skel(`s2-${i}`))}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="tmp-marq">
            <div className="tmp-track">
              {rowA.map((t, i) => pill(t, `a-${i}`))}
            </div>
          </div>
          <div className="tmp-marq">
            <div className="tmp-track rev">
              {rowB.map((t, i) => pill(t, `b-${i}`))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}


