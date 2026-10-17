'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';


function getDashboardLink(role?: string) {
  if (role === 'super_admin') return '/super-admin';
  if (role === 'tenant_admin') return '/admin';
  if (role === 'instructor') return '/instructor';
  return '/dashboard';
}

// CSS navbar landing (FINAL 2026-10-15, nilai literal) — 1 komponen untuk semua halaman publik.
const NAV_CSS = `
.nav{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:100;width:min(1400px,calc(100% - 48px));font-family:'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,sans-serif;background:rgba(255,255,255,.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid #E2E8F0;border-radius:999px;box-shadow:0 10px 30px rgba(15,23,42,.08);display:flex;align-items:center;gap:8px;padding:14px 16px 14px 24px;transition:width .38s cubic-bezier(.4,0,.2,1),padding .38s cubic-bezier(.4,0,.2,1),box-shadow .3s,background .3s}
.nav.scrolled{width:min(1060px,calc(100% - 100px));background:rgba(255,255,255,.96);box-shadow:0 18px 48px rgba(15,23,42,.15);padding:11px 13px 11px 21px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;margin-right:auto}
.brand img.brand-lockup{width:190px;height:60px;display:block;transition:width .38s,height .38s}
.nav.scrolled .brand img.brand-lockup{width:152px;height:48px}
.nav-links{position:absolute;left:50%;transform:translateX(-50%);display:flex;gap:4px;list-style:none;margin:0;padding:0}
.nav-links a{text-decoration:none;color:#64748B;font-size:16px;font-weight:800;padding:9px 18px;border-radius:999px;transition:color .2s,background .2s;font-family:'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,sans-serif}
.nav-links a:hover{color:#0B2447;background:#F8FAFC}
.nav-links a.active{color:#1D4ED8;font-weight:800}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;font-weight:700;border-radius:999px;cursor:pointer;border:none;font-size:15px;transition:transform .15s,box-shadow .2s;font-family:inherit}
.btn-login{padding:10px 20px;color:#64748B;background:transparent;border:none;font-weight:800}
.btn-login:hover{color:#1D4ED8;background:#EFF6FF}
.btn-daftar{padding:11px 26px;color:#fff;font-weight:800;background:linear-gradient(135deg,#2563EB,#1D4ED8);box-shadow:0 8px 20px rgba(37,99,235,.3);position:relative;overflow:hidden}
.btn-daftar::after{content:"";position:absolute;top:0;left:-80%;width:50%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent);transform:skewX(-20deg);transition:left .5s}
.btn-daftar:hover::after{left:130%}
.btn-daftar:hover{transform:translateY(-2px);box-shadow:0 12px 26px rgba(37,99,235,.4)}
.nav-actions{margin-left:auto;display:flex;align-items:center;gap:10px}
.auth-switch{display:flex;align-items:center;background:#fff;border:1px solid #E2E8F0;border-radius:999px;padding:5px;gap:2px;box-shadow:0 10px 24px rgba(15,23,42,.08)}
.sw-opt{padding:10px 28px;border-radius:999px;font-weight:800;font-size:15px;color:#64748B;text-decoration:none;transition:color .25s,background .25s,box-shadow .25s;font-family:inherit}
.sw-opt.active{background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#fff;box-shadow:0 8px 20px rgba(37,99,235,.35)}
.auth-switch:hover .sw-opt.active:not(:hover){background:transparent;color:#64748B;box-shadow:none}
.auth-switch .sw-opt:hover{background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#fff;box-shadow:0 8px 20px rgba(37,99,235,.35)}
.hamburger{display:none;width:44px;height:44px;border:none;background:transparent;flex-direction:column;align-items:center;justify-content:center;gap:5px;cursor:pointer;flex-shrink:0;transition:background .2s,border-radius .2s;padding:0;border-radius:14px}
.hamburger span{display:block;width:20px;height:2.5px;border-radius:2px;background:#0B2447}
.hamburger:hover{background:#F1F5F9;border-radius:50%}
.drawer-backdrop{position:fixed;inset:0;background:rgba(15,23,42,.45);opacity:0;pointer-events:none;transition:opacity .3s;z-index:200}
.drawer-backdrop.open{opacity:1;pointer-events:auto}
.drawer{position:fixed;top:0;right:0;bottom:0;width:300px;max-width:84%;background:#fff;z-index:201;transform:translateX(106%);display:flex;flex-direction:column;padding:24px 24px 28px;box-shadow:-12px 0 44px rgba(15,23,42,.18);border-radius:26px 0 0 26px;visibility:hidden;transition:transform .38s cubic-bezier(.4,0,.2,1),visibility .38s}
.drawer.open{transform:none;visibility:visible;transition:transform .38s cubic-bezier(.4,0,.2,1)}
.drawer-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.drawer-head img{width:165px;height:auto;display:block}
.drawer-close{width:36px;height:36px;border:none;background:transparent;font-size:22px;font-weight:700;color:#0B2447;cursor:pointer;line-height:1;border-radius:12px;transition:background .2s,border-radius .2s;padding:0}
.drawer-close:hover{background:#F1F5F9;border-radius:50%}
.drawer-sec{font-size:13px;font-weight:800;letter-spacing:.08em;color:#0B2447;margin:16px 0 2px;text-transform:uppercase}
.drawer-links{list-style:none;margin:14px 0 6px;padding:0}
.drawer-links a{display:flex;align-items:center;justify-content:space-between;text-decoration:none;color:#0B2447;font-weight:800;font-size:16.5px;padding:13px 14px;border-radius:14px;transition:background .25s ease,color .25s ease}
.drawer-links a.active{color:#1D4ED8;background:#EFF6FF}
.drawer-links a:hover{background:#EFF6FF}
.drawer-links a:active{background:#DBEAFE}
.drawer-auth .btn:active{transform:scale(.97)}
.hamburger:active{background:#F1F5F9;border-radius:50%}
.drawer-close:active{background:#F1F5F9;border-radius:50%}
.drawer-links .chev{color:#CBD5E1;font-weight:400}
.drawer-auth{margin-top:auto;display:flex;flex-direction:column;gap:10px}
.drawer-auth .btn{width:100%;height:52px;padding:0 13px;font-size:15px;transition:transform .2s,box-shadow .25s,background .25s,border-color .25s}
.btn-outline{border:1.5px solid #E2E8F0;color:#0B2447;background:#fff;font-weight:800}
.btn-outline:hover{border-color:#CBD5E1;background:#F8FAFC}
@media(max-width:960px){.nav-links{display:none}.nav{padding:12px 14px 12px 18px}.nav.scrolled{width:calc(100% - 32px)}.brand img.brand-lockup{width:170px;height:53px}.nav.scrolled .brand img.brand-lockup{width:150px;height:47px}.hamburger{display:flex}.nav-actions .auth-switch{display:none}.nav-actions>a.btn,.nav-actions>span.btn{display:none}}
`;

export default function PublicNavbar({
  variant = 'page',
  active = 'kelas',
}: {
  variant?: 'landing' | 'page';
  active?: 'beranda' | 'kelas';
}) {
  const { user, loading, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const isLanding = variant === 'landing';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      if (isLanding) {
        const prog = document.getElementById('program');
        const atTop = !prog || window.scrollY + 200 < prog.offsetTop;
        document.querySelectorAll('.nav-links a, .drawer-links a').forEach((a) => {
          a.classList.toggle('active', atTop && a.getAttribute('href') === '#beranda');
        });
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [isLanding]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false); };
    const onResize = () => { if (window.innerWidth > 960) setDrawerOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); };
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  const links = isLanding
    ? [
        { href: '#beranda', label: 'Beranda' },
        { href: '/kelas-terbuka', label: 'Kelas Terbuka' },
      ]
    : [
        { href: '/', label: 'Beranda' },
        { href: '/kelas-terbuka', label: 'Kelas Terbuka' },
      ];

  return (
    <>
      <link
        href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        rel="stylesheet"
      />
      <style>{NAV_CSS}</style>
      <nav ref={navRef} id="nav" className={`nav${scrolled ? ' scrolled' : ''}`}>
        {isLanding ? (
          <a className="brand" href="#beranda" aria-label="IndoAcademy">
            <img src="/logo-lanscape.svg" alt="IndoAcademy" className="brand-lockup" />
          </a>
        ) : (
          <Link className="brand" href="/" aria-label="IndoAcademy">
            <img src="/logo-lanscape.svg" alt="IndoAcademy" className="brand-lockup" />
          </Link>
        )}
        <ul className="nav-links">
          {links.map((l) => {
            const isActive = isLanding
              ? false
              : l.href === '/kelas-terbuka'
                ? active === 'kelas'
                : active === 'beranda';
            return (
              <li key={l.href}>
                {l.href.startsWith('#') ? (
                  <a href={l.href} className={isActive ? 'active' : ''}>{l.label}</a>
                ) : (
                  <Link href={l.href} className={isActive ? 'active' : ''}>{l.label}</Link>
                )}
              </li>
            );
          })}
        </ul>
        <div className="nav-actions">
          {loading ? (
            <span className="btn btn-login" style={{ opacity: 0.55, pointerEvents: 'none' }}>
              Memuat...
            </span>
          ) : user ? (
            <Link href={getDashboardLink(user.role)} className="btn btn-daftar">
              Dashboard
            </Link>
          ) : (
            <div className="auth-switch">
              <Link href="/login" className="sw-opt">
                Masuk
              </Link>
              <Link href="/register" className="sw-opt active">
                Daftar
              </Link>
            </div>
          )}
          <button
            className="hamburger"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu"
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </nav>
      <div
        className={`drawer-backdrop${drawerOpen ? ' open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />
      <aside className={`drawer${drawerOpen ? ' open' : ''}`} aria-hidden={!drawerOpen}>
        <div className="drawer-head">
          <img src="/logo-lanscape.svg" alt="IndoAcademy" />
          <button
            className="drawer-close"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu"
          >
            ✕
          </button>
        </div>
        <div className="drawer-sec">Menu</div>
        <ul className="drawer-links">
          {links.map((l) => {
            const isActive = isLanding
              ? false
              : l.href === '/kelas-terbuka'
                ? active === 'kelas'
                : active === 'beranda';
            const cls = isActive ? 'active' : '';
            return l.href.startsWith('#') ? (
              <li key={l.href}>
                <a href={l.href} className={cls} onClick={() => setDrawerOpen(false)}>
                  {l.label}
                  <span className="chev">›</span>
                </a>
              </li>
            ) : (
              <li key={l.href}>
                <Link href={l.href} className={cls} onClick={() => setDrawerOpen(false)}>
                  {l.label}
                  <span className="chev">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="drawer-auth">
          {user ? (
            <>
              <Link
                href={getDashboardLink(user.role)}
                className="btn btn-daftar"
                onClick={() => setDrawerOpen(false)}
              >
                Dashboard
              </Link>
              <button
                className="btn btn-outline"
                onClick={() => { setDrawerOpen(false); logout(); }}
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="btn btn-outline"
                onClick={() => setDrawerOpen(false)}
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className="btn btn-daftar"
                onClick={() => setDrawerOpen(false)}
              >
                Daftar
              </Link>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
