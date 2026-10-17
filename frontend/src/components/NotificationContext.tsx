'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import api from '@/lib/api';
import { NotificationItemData } from './notificationTypes';

interface NotificationContextValue {
  items: NotificationItemData[];
  unreadCount: number;
  loading: boolean;
  refetch: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);
const POLL_MS = 60000;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<NotificationItemData[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications/unread-count');
      setUnreadCount(res.data?.unreadCount ?? 0);
    } catch {
      /* abaikan: badge memakai angka terakhir */
    }
  }, []);

  const refetch = useCallback(async () => {
    try {
      const res = await api.get('/notifications', { params: { take: 8 } });
      setItems(res.data?.data ?? []);
    } catch {
      /* abaikan */
    } finally {
      setLoading(false);
    }
    await fetchCount();
  }, [fetchCount]);

  const markRead = useCallback(
    async (id: string) => {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await api.patch(`/notifications/${id}/read`);
      } catch {
        refetch();
      }
    },
    [refetch]
  );

  const markAllRead = useCallback(async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.patch('/notifications/read-all');
    } catch {
      refetch();
    }
  }, [refetch]);

  useEffect(() => {
    refetch();
    timer.current = setInterval(fetchCount, POLL_MS);
    const onFocus = () => fetchCount();
    window.addEventListener('focus', onFocus);
    return () => {
      if (timer.current) clearInterval(timer.current);
      window.removeEventListener('focus', onFocus);
    };
  }, [refetch, fetchCount]);

  return (
    <NotificationContext.Provider
      value={{ items, unreadCount, loading, refetch, markRead, markAllRead }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications harus dipakai di dalam NotificationProvider');
  return ctx;
}
