'use client';
import { useEffect, useRef } from 'react';

const PF_CSS = `
.pf-section{
  --pf-bg:#F6F8FC; --pf-card:#FFFFFF; --pf-border:#E5EBF4;
  --pf-navy:#0E1E3A; --pf-muted:#5A6B84;
  --pf-blue:#1D4ED8; --pf-blue-tint:#EAF1FE;
  --pf-amber-tint:#FDF3E3; --pf-violet-tint:#F0EAFD; --pf-green-tint:#E7F6EE;
  --pf-green:#16A34A;
  background:var(--pf-bg); color:var(--pf-navy);
  padding:88px 24px 96px;
  -webkit-font-smoothing:antialiased;
}
.pf-container{max-width:1120px;margin:0 auto}
.pf-kicker{
  display:inline-block;font-size:12px;font-weight:800;letter-spacing:3px;
  color:var(--pf-blue);background:var(--pf-blue-tint);
  border:1px solid #D4E2FB;padding:9px 22px;border-radius:999px;
}
.pf-head{text-align:center;margin-bottom:56px}
.pf-head h2{font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-1px;margin:22px 0 14px;color:var(--pf-navy)}
.pf-sub{font-size:17px;color:var(--pf-muted);max-width:640px;margin:0 auto;line-height:1.6}
.pf-grid{display:grid;grid-template-columns:1fr 1fr;gap:26px}
@media(max-width:820px){.pf-grid{grid-template-columns:1fr}}
.pf-card{
  background:var(--pf-card);border:1px solid var(--pf-border);border-radius:26px;
  padding:28px;transition:transform .25s ease,box-shadow .25s ease;overflow:hidden;
  opacity:0;
}
.pf-card h3,.pf-card p{opacity:0}
.pf-head .pf-kicker,.pf-head h2,.pf-head .pf-sub{opacity:0}
.pf-card:hover{transform:translateY(-5px);box-shadow:0 24px 48px rgba(14,30,58,.09)}
.pf-visual{border-radius:18px;min-height:224px;display:flex;align-items:center;justify-content:center;margin-bottom:24px;position:relative;overflow:hidden;padding:20px}
.pf-v-blue{background:linear-gradient(135deg,#EAF1FE,#DCE8FD)}
.pf-v-amber{background:linear-gradient(135deg,#FDF3E3,#FBE8C8)}
.pf-v-violet{background:linear-gradient(135deg,#F0EAFD,#E2D6FA)}
.pf-v-green{background:linear-gradient(135deg,#E7F6EE,#D3EDDF)}
.pf-card h3{font-size:21px;font-weight:800;letter-spacing:-.3px;margin-bottom:10px;color:var(--pf-navy)}
.pf-card p{font-size:15px;line-height:1.65;color:var(--pf-muted)}
.pf-path-wrap{width:100%;max-width:420px}
.pf-path-wrap svg{width:100%;height:auto;display:block}
#pf-modnodes,#pf-modlabels{transition:opacity .22s ease}
.pf-node-label{font-size:12px;font-weight:800;fill:#3B4A63}
.pf-node-sub{font-size:10px;font-weight:600;fill:#8A97AB}
@keyframes pf-pulse-ring{0%{r:20;opacity:.55}70%{r:30;opacity:0}100%{r:30;opacity:0}}
.pf-pulse{animation:pf-pulse-ring 2.2s ease-out infinite;transform-origin:center;transform-box:fill-box}
.pf-cert-scene{position:relative;width:100%;max-width:340px;height:190px}
.pf-cert-glow{position:absolute;inset:10px;background:radial-gradient(ellipse at center,rgba(245,158,11,.4),transparent 70%);filter:blur(10px)}
.pf-cert-tilt{position:absolute;left:50%;top:50%;width:250px;transform:translate(-50%,-50%) rotate(-5deg);background:#fff;border-radius:14px;padding:20px 20px 16px;box-shadow:0 20px 40px rgba(146,90,10,.22);border:1px solid #F3E3C2;transition:transform .18s ease-out}
.pf-cert-tilt::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;border-radius:14px 0 0 14px;background:linear-gradient(#F59E0B,#F97316)}
.pf-cert-kicker{font-size:9px;font-weight:800;letter-spacing:2.5px;color:#B45309}
.pf-cert-name{font-size:15px;font-weight:800;margin:5px 0 3px;color:#0E1E3A}
.pf-cert-id{font-size:11px;color:var(--pf-muted);font-family:ui-monospace,Menlo,monospace}
.pf-cert-row{display:flex;align-items:center;justify-content:space-between;margin-top:10px}
.pf-verified{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:800;color:var(--pf-green);background:#E9F9EF;border:1px solid #BBE7C9;padding:5px 11px;border-radius:999px}
.pf-seal{width:52px;height:52px;flex-shrink:0;filter:drop-shadow(0 4px 8px rgba(245,158,11,.4))}
.pf-cert-stamp{position:absolute;top:12px;right:10px;z-index:5;font-size:12px;font-weight:900;letter-spacing:1.5px;color:#15803D;border:3px solid #16A34A;border-radius:10px;padding:6px 13px;transform:rotate(10deg) scale(2.4);opacity:0;pointer-events:none;background:rgba(255,255,255,.88)}
.pf-qtypes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;width:100%;max-width:380px}
.pf-qtype{background:#fff;border:1px solid #E3D9FA;border-radius:14px;padding:12px 4px 10px;display:flex;flex-direction:column;align-items:center;gap:8px;box-shadow:0 4px 12px rgba(76,40,160,.08);opacity:0}
.pf-qt-svg{width:40px;height:26px}
.pf-qtype span{font-size:10.5px;font-weight:800;color:#4C1D95;text-align:center;line-height:1.35}
@media(max-width:480px){.pf-card{padding:20px}.pf-visual{min-height:0;padding:14px 6px;margin-bottom:20px}.pf-node-label{font-size:14px}.pf-node-sub{font-size:11.5px}.pf-qtypes{grid-template-columns:repeat(2,1fr);max-width:300px}.pf-qtype{min-width:0}.pf-qt-svg{width:36px;height:auto}.pf-stack{height:228px;max-width:300px}.pf-bc1{top:0;transform:rotate(-1deg)}.pf-bc2{top:76px;transform:rotate(1deg)}.pf-bc3{top:152px;transform:rotate(-1deg)}.pf-batch-card{padding:14px;gap:10px}.pf-batch-meta small{white-space:nowrap;font-size:10.5px}.pf-batch-meta b{font-size:12.5px}.pf-avatars span{width:26px;height:26px;font-size:10px}.pf-ring{width:40px;height:40px}}
.pf-stack{position:relative;width:100%;max-width:330px;height:200px}
.pf-batch-card{position:absolute;left:0;right:0;background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 12px 28px rgba(10,80,50,.13);border:1px solid #D9EBE0;display:flex;align-items:center;gap:14px;opacity:0;transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}
.pf-bc1{top:0;transform:rotate(-2deg);z-index:1}
.pf-bc2{top:64px;transform:rotate(1.5deg);z-index:2}
.pf-bc3{top:128px;transform:rotate(-1deg);z-index:3}
.pf-avatars{display:flex;flex-shrink:0}
.pf-avatars span{width:30px;height:30px;border-radius:50%;border:2.5px solid #fff;margin-left:-9px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.12)}
.pf-avatars span:first-child{margin-left:0}
.pf-batch-meta{flex:1;min-width:0}
.pf-batch-meta b{display:block;font-size:13.5px;color:#0E1E3A}
.pf-batch-meta small{font-size:11.5px;color:var(--pf-muted);font-weight:600}
.pf-ring{width:46px;height:46px;flex-shrink:0;transform:rotate(-90deg)}
`;

export default function PlatformFeatures() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

    /* progress 0->1 mengikuti scroll: 0 saat visual mulai masuk viewport,
       1 saat sudah naik melewati sepertiga atas. Scroll balik = animasi mundur. */
    function scrubP(el: Element): number {
      if (reduceMotion) return 1;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      return clamp01((vh * 0.92 - r.top) / (vh * 0.55));
    }

    /* ---------- 1. modul ---------- */
    const NS = 'http://www.w3.org/2000/svg';
    const MN = [
      { x: 45, y: 85, label: 'Modul 1', ly: 119 },
      { x: 155, y: 55, label: 'Modul 2', ly: 89 },
      { x: 265, y: 85, label: 'Modul 3', ly: 119 },
      { x: 375, y: 55, label: 'Modul 4', ly: 89 },
    ];
    const gN = root.querySelector<SVGGElement>('#pf-modnodes');
    const gL = root.querySelector<SVGGElement>('#pf-modlabels');
    const modFg = root.querySelector<SVGPathElement>('#pf-modpath-fg');
    let modL = 0;
    if (modFg) {
      modL = modFg.getTotalLength();
      modFg.style.strokeDasharray = String(modL);
    }
    let lastModKey = '';
    function sEl(n: string, attrs: Record<string, string | number>, parent: Element): void {
      const e = document.createElementNS(NS, n);
      for (const k in attrs) e.setAttribute(k, String(attrs[k]));
      parent.appendChild(e);
    }
    function drawModNodes(d0: boolean, d1: boolean): void {
      if (!gN || !gL) return;
      const done = [d0, d1, false, false];
      gN.innerHTML = '';
      gL.innerHTML = '';
      const cur = done.findIndex((d) => !d);
      MN.forEach((m, i) => {
        const isDone = done[i];
        const isCur = i === cur;
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'pf-mnode');
        gN.appendChild(g);
        if (isDone) {
          sEl('circle', { cx: m.x, cy: m.y, r: 15, fill: '#2563EB' }, g);
          sEl('path', { d: `M${m.x - 6} ${m.y + 0.5} l4.5 4.5 9-9`, stroke: '#fff', 'stroke-width': 3.2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        } else if (isCur) {
          sEl('circle', { cx: m.x, cy: m.y, r: 18, fill: '#2563EB', opacity: 0.18, class: 'pf-pulse' }, g);
          sEl('circle', { cx: m.x, cy: m.y, r: 15, fill: '#fff', stroke: '#2563EB', 'stroke-width': 3.5 }, g);
          sEl('circle', { cx: m.x, cy: m.y, r: 5.5, fill: '#2563EB' }, g);
        } else {
          sEl('circle', { cx: m.x, cy: m.y, r: 15, fill: '#E4EAF3', stroke: '#B9C4D6', 'stroke-width': 2.5 }, g);
        }
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', String(m.x));
        t.setAttribute('y', String(m.ly));
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('class', 'pf-node-label');
        t.textContent = m.label;
        gL.appendChild(t);
        if (!isDone && !isCur) t.setAttribute('fill', '#8A97AB');
        if (isCur) {
          const sb = document.createElementNS(NS, 'text');
          sb.setAttribute('x', String(m.x));
          sb.setAttribute('y', String(m.ly + 14));
          sb.setAttribute('text-anchor', 'middle');
          sb.setAttribute('class', 'pf-node-sub');
          sb.textContent = 'sedang dipelajari';
          gL.appendChild(sb);
        }
      });
    }
    function renderModule(p: number): void {
      const d0 = p > 0.22;
      const d1 = p > 0.52;
      const key = (d0 ? '1' : '0') + (d1 ? '1' : '0');
      if (key !== lastModKey) {
        lastModKey = key;
        if (gN) gN.style.opacity = '0';
        if (gL) gL.style.opacity = '0';
        drawModNodes(d0, d1);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (gN) gN.style.opacity = '1';
            if (gL) gL.style.opacity = '1';
          });
        });
      }
      if (modFg) modFg.style.strokeDashoffset = (modL * (1 - Math.min(p * 0.8, 0.72))).toFixed(1);
    }

    /* ---------- 2. sertifikat ---------- */
    const certScene = root.querySelector('.pf-cert-scene');
    const certTilt = root.querySelector<HTMLElement>('.pf-cert-tilt');
    const certStamp = root.querySelector<HTMLElement>('#pf-cert-stamp');
    const onMouseMove = (e: MouseEvent): void => {
      if (!certScene || !certTilt) return;
      const r = certScene.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      certTilt.style.transform = `translate(-50%,-50%) rotate(-5deg) rotateY(${px * 16}deg) rotateX(${-py * 14}deg)`;
    };
    const onMouseLeave = (): void => {
      if (certTilt) certTilt.style.transform = 'translate(-50%,-50%) rotate(-5deg)';
    };
    if (certScene && certTilt) {
      certScene.addEventListener('mousemove', onMouseMove);
      certScene.addEventListener('mouseleave', onMouseLeave);
    }
    function renderCert(p: number): void {
      if (!certStamp) return;
      const sp = clamp01((p - 0.55) / 0.3);
      const e = sp * sp * (3 - 2 * sp);
      certStamp.style.opacity = e.toFixed(3);
      certStamp.style.transform = `rotate(10deg) scale(${(2.2 - 1.2 * e).toFixed(3)})`;
    }

    /* ---------- 3. kuis ---------- */
    const qtypes = Array.from(root.querySelectorAll('.pf-qtype'));
    function renderQuiz(p: number): void {
      qtypes.forEach((q, i) => {
        const el = q as HTMLElement;
        const cp = clamp01((p - i * 0.12) / 0.35);
        el.style.opacity = cp.toFixed(3);
        el.style.setProperty('translate', `0 ${((1 - cp) * 16).toFixed(1)}px`);
        el.style.setProperty('scale', (0.82 + 0.18 * cp).toFixed(3));
      });
    }

    /* ---------- 4. batch ---------- */
    const batchCards = Array.from(root.querySelectorAll('.pf-batch-card'));
    function renderBatch(p: number): void {
      batchCards.forEach((c, i) => {
        const el = c as HTMLElement;
        const cp = clamp01((p - i * 0.15) / 0.4);
        el.style.opacity = cp.toFixed(3);
        el.style.setProperty('translate', `0 ${((1 - cp) * 26).toFixed(1)}px`);
        const fg = el.querySelector('.pf-ring .pf-fg') as SVGCircleElement | null;
        if (fg) {
          const target = parseFloat(fg.dataset.target || '0') || 0;
          const rp = clamp01((p - i * 0.15 - 0.12) / 0.35);
          fg.style.strokeDashoffset = (113 - (113 - target) * rp).toFixed(1);
        }
      });
    }

    /* ---------- 5. kartu & teks ---------- */
    const featCards = Array.from(root.querySelectorAll('.pf-grid .pf-card'));
    const headEl = root.querySelector('.pf-head');
    const headKicker = root.querySelector('.pf-head .pf-kicker');
    const headH2 = root.querySelector('.pf-head h2');
    const headSub = root.querySelector('.pf-head .pf-sub');
    function renderCards(): void {
      featCards.forEach((card) => {
        const el = card as HTMLElement;
        const p = scrubP(card);
        const cp = clamp01(p / 0.45);
        el.style.opacity = cp.toFixed(3);
        el.style.setProperty('translate', `0 ${((1 - cp) * 44).toFixed(1)}px`);
        const h3 = el.querySelector('h3');
        if (h3) {
          const hp = clamp01((p - 0.18) / 0.4);
          const h3el = h3 as HTMLElement;
          h3el.style.opacity = hp.toFixed(3);
          h3el.style.setProperty('translate', `0 ${((1 - hp) * 22).toFixed(1)}px`);
        }
        const desc = el.querySelector('p');
        if (desc) {
          const dp = clamp01((p - 0.34) / 0.4);
          const dsc = desc as HTMLElement;
          dsc.style.opacity = dp.toFixed(3);
          dsc.style.setProperty('translate', `0 ${((1 - dp) * 22).toFixed(1)}px`);
        }
      });
      if (headEl) {
        const hp2 = scrubP(headEl);
        const items: Array<[Element | null, number]> = [
          [headKicker, 0],
          [headH2, 0.12],
          [headSub, 0.24],
        ];
        items.forEach(([elm, off]) => {
          if (!elm) return;
          const ip = clamp01((hp2 - off) / 0.45);
          const h = elm as HTMLElement;
          h.style.opacity = ip.toFixed(3);
          h.style.setProperty('translate', `0 ${((1 - ip) * 26).toFixed(1)}px`);
        });
      }
    }

    /* ---------- loop scroll ---------- */
    const vBlue = root.querySelector('.pf-v-blue');
    const vAmber = root.querySelector('.pf-v-amber');
    const vViolet = root.querySelector('.pf-v-violet');
    const vGreen = root.querySelector('.pf-v-green');
    function renderAll(): void {
      if (vBlue) renderModule(scrubP(vBlue));
      if (vAmber) renderCert(scrubP(vAmber));
      if (vViolet) renderQuiz(scrubP(vViolet));
      if (vGreen) renderBatch(scrubP(vGreen));
      renderCards();
    }
    let ticking = false;
    function requestUpdate(): void {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          renderAll();
        });
      }
    }
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    renderAll();
    return () => {
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      if (certScene) {
        certScene.removeEventListener('mousemove', onMouseMove);
        certScene.removeEventListener('mouseleave', onMouseLeave);
      }
    };

  }, []);

  return (
    <>
      <style>{PF_CSS}</style>
      <section ref={rootRef} id="fitur" className="pf-section">
        <div className="pf-container">
          <div className="pf-head">
            <h2>Satu Platform, Semua Kebutuhan Belajarmu</h2>
            <p className="pf-sub">Solusi digital lengkap untuk belajar mandiri dan transformasi sekolah. Progres transparan, sertifikat terverifikasi, plus akses kelas praktis siap pakai.</p>
          </div>
          <div className="pf-grid">
            {/* 1. PROGRES */}
            <div className="pf-card">
              <div className="pf-visual pf-v-blue">
                <div className="pf-path-wrap">
                  <svg viewBox="0 0 420 150" id="pf-modpath-svg">
                    <path d="M45 85 C 100 85, 105 55, 155 55 C 205 55, 210 85, 265 85 C 315 85, 320 55, 375 55" fill="none" stroke="#C9D6EA" strokeWidth="3.5" strokeDasharray="9 9" strokeLinecap="round" />
                    <path id="pf-modpath-fg" d="M45 85 C 100 85, 105 55, 155 55 C 205 55, 210 85, 265 85 C 315 85, 320 55, 375 55" fill="none" stroke="#2563EB" strokeWidth="3.5" strokeLinecap="round" />
                    <g id="pf-modnodes"></g>
                    <g id="pf-modlabels"></g>
                  </svg>
                </div>
              </div>
              <h3>Progres Belajar Tercatat Otomatis</h3>
              <p>Setiap modul yang kamu selesaikan akan tersimpan otomatis. Lanjutkan sesi belajarmu kapan saja dan dari perangkat mana pun tanpa takut progres hilang.</p>
            </div>
            {/* 2. SERTIFIKAT */}
            <div className="pf-card">
              <div className="pf-visual pf-v-amber">
                <div className="pf-cert-scene">
                  <div className="pf-cert-glow"></div>
                  <div className="pf-cert-tilt">
                    <div className="pf-cert-stamp" id="pf-cert-stamp">TERVERIFIKASI</div>
                    <div className="pf-cert-kicker">SERTIFIKAT KELULUSAN</div>
                    <div className="pf-cert-name">Kelas IndoAcademy</div>
                    <div className="pf-cert-id">No. IA-2026-XXXX</div>
                    <div className="pf-cert-row">
                      <span className="pf-verified">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                        Terverifikasi
                      </span>
                      <svg className="pf-seal" viewBox="0 0 52 52">
                        <circle cx="26" cy="26" r="24" fill="#FDE68A" />
                        <circle cx="26" cy="26" r="18.5" fill="none" stroke="#D97706" strokeWidth="1.8" strokeDasharray="4 3" />
                        <circle cx="26" cy="26" r="12.5" fill="#F59E0B" />
                        <path d="M20.5 26.5 24.8 30.8 32 22.5" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
              <h3>Valid dan Siap Dipamerkan</h3>
              <p>Setiap sertifikat kelulusan dilengkapi kode verifikasi unik yang aman dan dapat divalidasi siapa saja. Simpan di dompet digitalmu, lalu bagikan langsung ke LinkedIn untuk memperkuat portofolio kariermu.</p>
            </div>
            {/* 3. KUIS */}
            <div className="pf-card">
              <div className="pf-visual pf-v-violet" style={{ flexDirection: 'column', gap: '18px' }}>
                <div className="pf-qtypes">
                  <div className="pf-qtype">
                    <svg viewBox="0 0 40 26" className="pf-qt-svg">
                      <circle cx="8" cy="13" r="5.5" fill="none" stroke="#A78BFA" strokeWidth="2.5" />
                      <circle cx="20" cy="13" r="5.5" fill="#7C3AED" />
                      <circle cx="32" cy="13" r="5.5" fill="none" stroke="#A78BFA" strokeWidth="2.5" />
                    </svg>
                    <span>Pilihan ganda</span>
                  </div>
                  <div className="pf-qtype">
                    <svg viewBox="0 0 40 26" className="pf-qt-svg">
                      <rect x="3" y="8" width="10" height="10" rx="3" fill="none" stroke="#A78BFA" strokeWidth="2.5" />
                      <rect x="15" y="8" width="10" height="10" rx="3" fill="#7C3AED" />
                      <path d="M17.5 13.5 19.5 15.5 23 11.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      <rect x="27" y="8" width="10" height="10" rx="3" fill="none" stroke="#A78BFA" strokeWidth="2.5" />
                    </svg>
                    <span>Checkbox</span>
                  </div>
                  <div className="pf-qtype">
                    <svg viewBox="0 0 40 26" className="pf-qt-svg">
                      <path d="M5 13.5 10 18.5 17 9.5" stroke="#16A34A" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M25 9.5 33 17.5 M33 9.5 25 17.5" stroke="#DC2626" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    <span>Benar/Salah</span>
                  </div>
                  <div className="pf-qtype">
                    <svg viewBox="0 0 40 26" className="pf-qt-svg">
                      <rect x="5" y="5" width="30" height="4" rx="2" fill="#A78BFA" />
                      <rect x="5" y="12" width="22" height="4" rx="2" fill="#A78BFA" />
                      <rect x="5" y="19" width="26" height="4" rx="2" fill="#C4B5FD" />
                    </svg>
                    <span>Esai</span>
                  </div>
                </div>
              </div>
              <h3>Uji Kompetensi yang Fleksibel</h3>
              <p>Evaluasi pemahaman siswa dengan 4 tipe soal interaktif lengkap dengan pengatur waktu dan standar kelulusan otomatis. Dilengkapi fitur pengumpulan tugas via file, teks, atau tautan yang dapat dinilai langsung oleh instruktur beserta ulasannya.</p>
            </div>
            {/* 4. INSTITUSI */}
            <div className="pf-card">
              <div className="pf-visual pf-v-green">
                <div className="pf-stack">
                  <div className="pf-batch-card pf-bc1">
                    <div className="pf-avatars">
                      <span style={{ background: '#0EA5E9' }}>A</span><span style={{ background: '#8B5CF6' }}>B</span><span style={{ background: '#EC4899' }}>C</span>
                    </div>
                    <div className="pf-batch-meta"><b>Angkatan 12</b><small>Batch reguler</small></div>
                    <svg className="pf-ring" viewBox="0 0 46 46">
                      <circle cx="23" cy="23" r="18" fill="none" stroke="#DDEBE2" strokeWidth="5" />
                      <circle cx="23" cy="23" r="18" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" strokeDasharray="113" strokeDashoffset="113" className="pf-fg" data-target="30" />
                    </svg>
                  </div>
                  <div className="pf-batch-card pf-bc2">
                    <div className="pf-avatars">
                      <span style={{ background: '#F59E0B' }}>D</span><span style={{ background: '#10B981' }}>E</span><span style={{ background: '#6366F1' }}>F</span>
                    </div>
                    <div className="pf-batch-meta"><b>Angkatan 13</b><small>Batch intensif</small></div>
                    <svg className="pf-ring" viewBox="0 0 46 46">
                      <circle cx="23" cy="23" r="18" fill="none" stroke="#DDEBE2" strokeWidth="5" />
                      <circle cx="23" cy="23" r="18" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" strokeDasharray="113" strokeDashoffset="113" className="pf-fg" data-target="62" />
                    </svg>
                  </div>
                  <div className="pf-batch-card pf-bc3">
                    <div className="pf-avatars">
                      <span style={{ background: '#14B8A6' }}>G</span><span style={{ background: '#F97316' }}>H</span><span style={{ background: '#3B82F6' }}>I</span>
                    </div>
                    <div className="pf-batch-meta"><b>Angkatan 14</b><small>Batch baru dibuka</small></div>
                    <svg className="pf-ring" viewBox="0 0 46 46">
                      <circle cx="23" cy="23" r="18" fill="none" stroke="#DDEBE2" strokeWidth="5" />
                      <circle cx="23" cy="23" r="18" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" strokeDasharray="113" strokeDashoffset="113" className="pf-fg" data-target="95" />
                    </svg>
                  </div>
                </div>
              </div>
              <h3>Kelola Data Terpusat</h3>
              <p>Atur pembagian kelompok belajar, data siswa, hingga aktivitas kelas dari satu dashboard admin yang rapi dan terstruktur.</p>
            </div>
          </div>
        </div>

      </section>
    </>
  );
}
