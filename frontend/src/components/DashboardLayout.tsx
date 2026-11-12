'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { NotificationProvider } from './NotificationContext';
import NotificationBell from './NotificationBell';
import SearchModal from './SearchModal';
import { 
  LayoutDashboard, 
  BookOpen, 
  Award, 
  Settings, 
  LogOut, 
  Search,
  User, 
  Menu, 
  X, 
  Layers, 
  FileCheck, 
  Sparkles,
  Shield,
  Users,
  GraduationCap,
  Star,
  Palette
} from 'lucide-react';

interface NavigationItem {
  name: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isClosingLogout, setIsClosingLogout] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  // Tutup dropdown avatar saat klik di luar; "/" membuka pencarian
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

  // Proteksi rute: wajib login; /super-admin/* hanya untuk super_admin
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    } else if (!loading && user && pathname?.startsWith('/super-admin') && user.role !== 'super_admin') {
      const home = user.role === 'instructor' ? '/instructor' : user.role === 'tenant_admin' ? '/admin' : '/dashboard';
      router.push(home);
    }
  }, [user, loading, router, pathname]);

  // Jangan render halaman super-admin untuk role lain (useEffect di atas akan redirect)
  if (!loading && user && pathname?.startsWith('/super-admin') && user.role !== 'super_admin') {
    return null;
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50/50 to-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center font-black text-white text-2xl shadow-lg shadow-blue-500/30 animate-pulse">
            E
          </div>
          <span className="text-slate-600 text-sm font-bold">Memuat EduFlow...</span>
        </div>
      </div>
    );
  }

  // Definisikan rute menu navigasi sidebar dengan Lucide SVG
  const getSidebarNav = (): NavigationItem[] => {
    const role = user.role;

    if (role === 'learner') {
      return [
        {
          name: 'Dashboard',
          href: '/dashboard',
          icon: <LayoutDashboard size={19} />,
        },
        {
          name: 'Kelas Saya',
          href: '/kelas',
          icon: <BookOpen size={19} />,
        },
        {
          name: 'Sertifikat',
          href: '/certificates',
          icon: <Award size={19} />,
        },
        {
          name: 'Pengaturan',
          href: '/profile',
          icon: <Settings size={19} />,
        },
      ];
    }

    if (role === 'instructor') {
      return [
        {
          name: 'Dashboard',
          href: '/instructor',
          icon: <LayoutDashboard size={19} />,
        },
        {
          name: 'Materi Kelas',
          href: '/instructor/courses',
          icon: <BookOpen size={19} />,
        },
        {
          name: 'Koreksi Tugas',
          href: '/instructor/submissions',
          icon: <FileCheck size={19} />,
        },
        {
          name: 'Settings',
          href: '/profile',
          icon: <Settings size={19} />,
        },
      ];
    }

    if (role === 'tenant_admin') {
      return [
        {
          name: 'Dashboard',
          href: '/admin',
          icon: <LayoutDashboard size={19} />,
        },
        {
          name: 'Manajemen Siswa',
          href: '/admin/students',
          icon: <Users size={19} />,
        },
        {
          name: 'Manajemen Instruktur',
          href: '/admin/instructors',
          icon: <GraduationCap size={19} />,
        },
        {
          name: 'Angkatan (Batch)',
          href: '/admin/batches',
          icon: <Layers size={19} />,
        },
        {
          name: 'Katalog Kursus',
          href: '/admin/courses',
          icon: <BookOpen size={19} />,
        },
        {
          name: 'Moderasi Ulasan',
          href: '/admin/reviews',
          icon: <Star size={19} />,
        },
        {
          name: 'Branding Mitra',
          href: '/admin/settings',
          icon: <Palette size={19} />,
        },
        {
          name: 'Pengaturan',
          href: '/profile',
          icon: <Settings size={19} />,
        },
      ];
    }

    if (role === 'super_admin') {
      return [
        {
          name: 'Dashboard',
          href: '/super-admin',
          icon: <LayoutDashboard size={19} />,
        },
        {
          name: 'Mitra (Tenant)',
          href: '/super-admin/tenants',
          icon: <Layers size={19} />,
        },
        {
          name: 'Pengguna Global',
          href: '/super-admin/users',
          icon: <Users size={19} />,
        },
        {
          name: 'Log Audit',
          href: '/super-admin/logs',
          icon: <Shield size={19} />,
        },
        {
          name: 'Pengaturan',
          href: '/super-admin/settings',
          icon: <Settings size={19} />,
        },
      ];
    }

    return [
      {
        name: 'Dashboard',
        href: '/dashboard',
        icon: <LayoutDashboard size={19} />,
      },
    ];
  };

  const navItems = getSidebarNav();
  const firstName = user?.name ? user.name.split(' ')[0] : 'Learner';
  const homeHref = user?.role === 'super_admin'
    ? '/super-admin'
    : user?.role === 'instructor'
      ? '/instructor'
      : user?.role === 'tenant_admin'
        ? '/admin'
        : '/dashboard';

  return (
    <NotificationProvider>
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-[#f8fafc] to-[#eff6ff] font-sans text-slate-900 selection:bg-blue-200 selection:text-blue-900 flex flex-col">
      {/* 1. TOP NAVBAR (RESPONSIVE & CLEAN ROYAL BLUE & WHITE) */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-blue-100/80 sticky top-0 z-40 shadow-[0_4px_25px_rgba(37,99,235,0.03)]">
        <div className="w-full px-4 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between">
          
          {/* Left Brand Logo — IndoAcademy (2026-10-16, keputusan user: logo kiri tetap IndoAcademy) */}
          <div className="flex items-center min-w-0">
            <Link href="/" className="flex items-center flex-shrink-0 group" aria-label="IndoAcademy">
              <img
                src="/logo-lanscape.svg"
                alt="IndoAcademy"
                className="h-12 sm:h-14 w-auto group-hover:scale-[1.03] transition-transform"
              />
            </Link>
          </div>

          {/* Right Header: Notification, Search, Greeting & Avatar */}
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

            {/* Greeting & Avatar with Blue Glow */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 pl-2 sm:pl-3 border-l border-slate-200 flex-shrink-0">
              <span className="hidden md:inline text-xs sm:text-sm font-black text-slate-800">
                Halo, <span className="text-blue-600">{firstName}</span>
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
                      alt={user.name}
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

            {/* Mobile Menu Toggle (Hamburger / Close) */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center cursor-pointer border border-blue-200/70 transition-all flex-shrink-0"
              aria-label="Buka Menu Navigasi"
            >
              {mobileMenuOpen ? <X size={18} strokeWidth={2.5} /> : <Menu size={18} strokeWidth={2.5} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu (With Icons & Smooth Animation) */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white/98 backdrop-blur-md border-b border-blue-100 px-4 sm:px-6 py-3 space-y-1.5 shadow-xl animate-in slide-in-from-top-2 duration-200">
            {navItems.map((item) => {
              const isRootRoute = ['/dashboard', '/instructor', '/admin'].includes(item.href);
              const isMatch = pathname === item.href || pathname.startsWith(item.href + '/');
              const isCourseAlias = item.href === '/kelas' && (pathname === '/courses' || pathname.startsWith('/courses/'));
              const isActive = isRootRoute ? pathname === item.href : (isMatch || isCourseAlias);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 font-black'
                      : 'text-slate-800 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                      isActive ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-700'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            <button
              onClick={() => { setMobileMenuOpen(false); handleOpenLogoutModal(); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold text-rose-600 hover:bg-rose-50 transition-all text-left cursor-pointer border-0 mt-1"
            >
              <LogOut size={18} />
              <span>Keluar Akun</span>
            </button>
          </div>
        )}
      </header>

      {/* 2. BODY CONTAINER */}
      <div className="flex-1 w-full px-4 sm:px-8 lg:px-12 py-6 sm:py-8 flex gap-8">
        {/* LEFT SIDEBAR (Desktop) */}
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <nav className="sticky top-28 space-y-2 bg-white/95 backdrop-blur-md rounded-3xl p-4 border border-blue-100/80 shadow-[0_4px_25px_rgba(37,99,235,0.03)]">
            {navItems.map((item) => {
              const isRootRoute = ['/dashboard', '/instructor', '/admin'].includes(item.href);
              const isMatch = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              const isCourseAlias = item.href === '/kelas' && (pathname === '/courses' || pathname?.startsWith('/courses/'));
              const isActive = isRootRoute ? pathname === item.href : (isMatch || isCourseAlias);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-4 py-3.5 rounded-2xl text-sm font-bold transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25 font-black'
                      : 'text-slate-800 hover:bg-blue-50/80 hover:text-blue-700'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    {item.icon}
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-black ${
                      isActive ? 'bg-white/25 text-white' : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            <button
              onClick={handleOpenLogoutModal}
              className="w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl text-sm font-bold text-rose-600 hover:bg-rose-50 transition-all text-left cursor-pointer border-0 mt-3"
            >
              <LogOut size={19} />
              <span>Log Out</span>
            </button>
          </nav>
        </aside>

        {/* RIGHT MAIN CONTENT */}
        <main className="flex-1 min-w-0 w-full">
          {children}
        </main>
      </div>

      {/* 3. LOGOUT CONFIRMATION MODAL */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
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
                Apakah Anda yakin ingin keluar dari akun EduFlow Anda?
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
    </div>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </NotificationProvider>
  );
}
