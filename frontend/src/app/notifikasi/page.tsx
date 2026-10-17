'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BellRing, CheckCheck, ChevronRight } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import api from '@/lib/api';
import {
  NotificationItemData,
  getTypeMeta,
  timeAgo,
} from '@/components/notificationTypes';
import { useNotifications } from '@/components/NotificationContext';
import NotificationDetailModal from '@/components/NotificationDetailModal';

const TAKE = 20;
const ANNOUNCEMENT_TYPES = ['tenant_announcement', 'course_announcement'];

const FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'unread', label: 'Belum dibaca' },
  { id: 'sertifikat', label: 'Sertifikat' },
  { id: 'kelas', label: 'Kelas' },
  { id: 'tugas', label: 'Tugas' },
  { id: 'pengumuman', label: 'Pengumuman' },
];

function matchFilter(n: NotificationItemData, f: string): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'unread':
      return !n.isRead;
    case 'sertifikat':
      return n.type === 'certificate_issued';
    case 'kelas':
      return n.type === 'enrollment_new' || n.type === 'new_course';
    case 'tugas':
      return n.type === 'assignment_graded' || n.type === 'assignment_submitted';
    case 'pengumuman':
      return n.type === 'tenant_announcement' || n.type === 'course_announcement';
    default:
      return true;
  }
}

function NotifikasiContent() {
  const [items, setItems] = useState<NotificationItemData[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState('all');
  const [detailItem, setDetailItem] = useState<NotificationItemData | null>(null);
  const { unreadCount, markRead, markAllRead } = useNotifications();
  const router = useRouter();
  const searchParams = useSearchParams();
  const openId = searchParams.get('open');
  const openedRef = useRef(false);

  const load = useCallback(
    async (opts: { cursor?: string | null; append: boolean; take?: number }) => {
      if (opts.append) setLoadingMore(true);
      else setLoading(true);
      try {
        const params: Record<string, string> = { take: String(opts.take ?? TAKE) };
        if (opts.cursor) params.cursor = opts.cursor;
        const res = await api.get('/notifications', { params });
        const data: NotificationItemData[] = res.data?.data ?? [];
        setItems((prev) => (opts.append ? [...prev, ...data] : data));
        setNextCursor(res.data?.nextCursor ?? null);
      } catch {
        if (!opts.append) setItems([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  // Load awal
  useEffect(() => {
    load({ cursor: null, append: false, take: openId ? 50 : TAKE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpen = useCallback(
    async (item: NotificationItemData) => {
      if (!item.isRead) {
        await markRead(item.id);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      }
      if (ANNOUNCEMENT_TYPES.includes(item.type)) {
        setDetailItem({ ...item, isRead: true });
      } else if (item.actionUrl) {
        router.push(item.actionUrl);
      }
    },
    [markRead, router]
  );

  // ?open=<id>: buka modal detail langsung
  useEffect(() => {
    if (openedRef.current || !openId || loading || items.length === 0) return;
    const found = items.find((i) => i.id === openId);
    if (found) {
      openedRef.current = true;
      router.replace('/notifikasi');
      handleOpen(found);
    }
  }, [items, openId, loading, handleOpen, router]);

  const handleMarkAll = async () => {
    await markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const loadMore = () => {
    if (nextCursor) load({ cursor: nextCursor, append: true });
  };

  const visible = items.filter((n) => matchFilter(n, filter));

  return (
    <div className="w-full">
      {/* Header — gaya disamakan halaman Sertifikat */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-5">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Notifikasi
          </h2>
          <p className="text-slate-700 text-sm sm:text-base font-semibold mt-1">
            {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : 'Semua notifikasi sudah dibaca'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={handleMarkAll}
            className="flex items-center gap-1.5 text-[13px] font-bold text-blue-600 hover:bg-blue-50 rounded-xl px-3.5 py-2.5 cursor-pointer transition-colors"
          >
            <CheckCheck size={16} />
            Tandai semua dibaca
          </button>
        )}
      </div>

      {/* Filter kategori */}
      <div className="flex gap-2 flex-wrap mb-4">
        {FILTERS.map((t) => (
          <button
            key={t.id}
            onClick={() => setFilter(t.id)}
            className={`rounded-full px-4 sm:px-5 py-2 text-[13px] sm:text-sm font-bold cursor-pointer transition-all border ${
              filter === t.id
                ? 'bg-[#0B2447] border-[#0B2447] text-white'
                : 'bg-white border-slate-200 text-slate-500 hover:border-blue-600 hover:text-blue-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* List fullwidth */}
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm p-2 sm:p-2.5">
        {loading ? (
          <div className="p-2 space-y-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-4 p-4">
                <div className="w-11 h-11 rounded-2xl bg-slate-200 animate-pulse flex-shrink-0" />
                <div className="flex-1">
                  <div className="h-4 bg-slate-200 rounded-md animate-pulse w-3/4 mb-2" />
                  <div className="h-3 bg-slate-100 rounded-md animate-pulse w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center px-6 py-16 text-slate-400">
            <BellRing size={36} className="mx-auto mb-3 text-slate-300" />
            <b className="block text-slate-600 text-[15px] mb-1">
              {filter === 'unread' ? 'Semua sudah dibaca' : 'Tidak ada notifikasi'}
            </b>
            <p className="text-[13px]">
              {filter === 'unread'
                ? 'Nikmati harimu yang tenang.'
                : filter === 'all'
                  ? 'Notifikasi tentang kelas, tugas, dan sertifikat akan muncul di sini.'
                  : 'Tidak ada notifikasi pada kategori ini.'}
            </p>
          </div>
        ) : (
          visible.map((n) => {
            const meta = getTypeMeta(n.type);
            const Icon = meta.Icon;
            return (
              <button
                key={n.id}
                onClick={() => handleOpen(n)}
                className={`w-full flex items-center gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-2xl text-left transition-colors cursor-pointer ${
                  n.isRead ? '' : 'bg-blue-50/60'
                } hover:bg-slate-100`}
              >
                <span
                  className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: meta.bg, color: meta.fg }}
                >
                  <Icon size={20} />
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    className={`block text-[14px] sm:text-[14.5px] leading-snug mb-0.5 ${
                      n.isRead ? 'text-slate-500 font-medium' : 'text-slate-900 font-semibold'
                    }`}
                  >
                    {n.title}
                  </span>
                  {n.body && (
                    <span className="block text-[12.5px] sm:text-[13px] text-slate-400 truncate mb-0.5">
                      {n.body.split('\n')[0]}
                    </span>
                  )}
                  <span className="block text-xs text-slate-400">
                    {meta.label} • {timeAgo(n.createdAt)}
                  </span>
                </span>
                {!n.isRead && (
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 flex-shrink-0" />
                )}
                <ChevronRight size={16} className="text-slate-300 flex-shrink-0" />
              </button>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {nextCursor && !loading && (
        <button
          onClick={loadMore}
          disabled={loadingMore}
          className="w-full mt-4 py-3.5 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          {loadingMore ? 'Memuat...' : 'Muat lebih banyak'}
        </button>
      )}

      <NotificationDetailModal item={detailItem} onClose={() => setDetailItem(null)} />
    </div>
  );
}

export default function NotifikasiPage() {
  return (
    <DashboardLayout>
      <Suspense
        fallback={<div className="p-8 text-center text-slate-400 text-sm">Memuat...</div>}
      >
        <NotifikasiContent />
      </Suspense>
    </DashboardLayout>
  );
}
