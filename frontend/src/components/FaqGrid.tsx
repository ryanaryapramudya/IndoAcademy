'use client';

import { useEffect, useRef } from 'react';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Apakah IndoAcademy gratis?',
    a: 'Ya. Kamu bisa mendaftar dan langsung mulai belajar tanpa biaya dan dapat mengikuti kelas-kelas pilihan, memantau progres belajarmu, hingga mendapatkan sertifikat terverifikasi.',
  },
  {
    q: 'Apa bedanya dengan platform kursus lain?',
    a: 'IndoAcademy adalah wadah pembelajaran, bukan sekadar katalog kelas, lengkap dengan dashboard progres, dompet sertifikat, dan komunitas.',
  },
  {
    q: 'Apakah sertifikatnya bisa dipakai melamar kerja?',
    a: 'Bisa. Setiap sertifikat memiliki kode verifikasi unik yang bisa dicek perekrut, dan bisa langsung dibagikan ke LinkedIn.',
  },
  {
    q: 'Bagaimana cara institusi/kampus bergabung?',
    a: 'Hubungi tim kami IndoAcademy dengan identitas institusi atau kampus.',
  },
  {
    q: 'Bisakah belajar lewat HP?',
    a: 'Tentu. Berjalan penuh di browser HP, tablet, maupun laptop. Progresmu tersinkron otomatis di semua perangkat.',
  },
  {
    q: 'Apakah ada batas waktu belajar?',
    a: 'Tidak. Kamu bebas mengatur ritme belajarmu sendiri, lanjutkan kapan saja, progresmu tersimpan otomatis.',
  },
];

/* Counter animasi accordion yg sedang berjalan (untuk scroll-scrub) */
let fqAnimCount = 0;

export default function FaqGrid() {
  const rootRef = useRef<HTMLElement>(null);

  /* Accordion smooth berurutan via WAAPI:
     klik item lain -> yang terbuka menutup TUNTAS dulu, baru yang baru membuka. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLDetailsElement>('details.fq-item'));
    let lock = false;

    function animate(d: HTMLDetailsElement, opening: boolean, done?: () => void) {
      const body = d.querySelector('.fq-a') as HTMLElement;
      const from = body.offsetHeight; /* ukur DULU sebelum konten dirender */
      d.classList.toggle('is-open', opening);
      if (opening) d.open = true;
      const inner = body.firstElementChild as HTMLElement;
      const to = opening ? inner.offsetHeight : 0;
      fqAnimCount++;
      function finish() {
        body.style.height = '';
        if (!opening) d.open = false;
        fqAnimCount--;
        if (done) done();
      }
      if (from === to) {
        finish();
        return;
      }
      body.style.height = from + 'px';
      const anim = body.animate(
        [{ height: from + 'px' }, { height: to + 'px' }],
        { duration: 300, easing: 'cubic-bezier(.32,.72,.35,1)' }
      );
      anim.onfinish = finish;
    }

    items.forEach((d) => {
      const summary = d.querySelector('summary') as HTMLElement;
      summary.addEventListener('click', (e) => {
        e.preventDefault();
        if (lock) return;
        if (d.open) {
          lock = true;
          animate(d, false, () => {
            lock = false;
          });
        } else {
          let other: HTMLDetailsElement | null = null;
          items.forEach((o) => {
            if (o !== d && o.open) other = o;
          });
          lock = true;
          if (other) {
            animate(other, false, () => animate(d, true, () => {
              lock = false;
            }));
          } else {
            animate(d, true, () => {
              lock = false;
            });
          }
        }
      });
    });
  }, []);
  /* Scroll-scrub reversibel (fade + naik mengikuti scroll) */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const cards = Array.from(root.querySelectorAll('.fq-item'));
    cards.forEach((el, i) => {
      (el as any)._si = i;
      (el as any)._sn = cards.length;
    });
    const targets = Array.from(
      root.querySelectorAll('.fq-label,.fq-title,.fq-sub,.fq-item')
    ) as HTMLElement[];
    let raf = 0;
    let lastY = -1;
    const tick = () => {
      const y = window.scrollY || window.pageYOffset;
      if (y !== lastY || fqAnimCount > 0) {
        lastY = y;
        const vh = window.innerHeight;
        const start = vh * 0.94;
        const end = vh * 0.6;
        const n = targets.length;
        const tops = new Array(n);
        for (let k = 0; k < n; k++) tops[k] = targets[k].getBoundingClientRect().top;
        for (let k = 0; k < n; k++) {
          const el = targets[k];
          let p = (start - tops[k]) / (start - end);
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
          (el.style as any).translate = `0 ${((1 - e) * 36).toFixed(1)}px`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section ref={rootRef} id="panduan" className="fq-sec">
      <style>{`
.fq-sec{background:#F6F9FF;padding:88px 24px}
.fq-wrap{max-width:1140px;margin:0 auto;text-align:center}
.fq-label{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#2563EB;background:#EFF4FF;border:1px solid #DBE7FF;padding:8px 18px;border-radius:999px;margin-bottom:20px}
.fq-title{font-size:clamp(28px,3.6vw,40px);font-weight:800;letter-spacing:-.02em;line-height:1.15;margin:0 0 14px;color:#0B2447}
.fq-sub{font-size:16px;color:#64748B;max-width:640px;line-height:1.65;margin:0 auto}
.fq-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:44px;text-align:left;align-items:start}
.fq-item{background:#fff;border:1px solid #E8EEF7;border-radius:18px;overflow:hidden;transition:box-shadow .25s ease,border-color .25s ease;will-change:opacity,translate}
.fq-item:hover{border-color:#C7D7FE}
.fq-item.is-open{box-shadow:0 14px 34px rgba(37,99,235,.10);border-color:#C7D7FE}
.fq-item summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 22px;font-weight:700;font-size:15.5px;color:#0B2447}
.fq-item summary::-webkit-details-marker{display:none}
.fq-pm{width:36px;height:36px;border-radius:50%;background:#EFF4FF;color:#2563EB;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:20px;font-weight:400;line-height:1;transition:transform .3s ease,background .25s ease,color .25s ease}
.fq-item.is-open .fq-pm{transform:rotate(45deg);background:#2563EB;color:#fff}
.fq-a{overflow:hidden}
.fq-ans{padding:0 22px 22px;color:#475569;font-size:14.5px;line-height:1.7}
@media(max-width:900px){.fq-sec{padding:72px 20px}.fq-grid{grid-template-columns:1fr}}
      `}</style>
      <div className="fq-wrap">
        <h2 className="fq-title">Sering Ditanyakan</h2>
        <p className="fq-sub">Jawaban atas pertanyaan yang paling sering masuk tentang IndoAcademy.</p>
        <div className="fq-grid">
          {FAQS.map((f, i) => (
            <details className="fq-item" key={i}>
              <summary>
                <span>{f.q}</span>
                <span className="fq-pm">+</span>
              </summary>
              <div className="fq-a">
                <div className="fq-ans">{f.a}</div>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

