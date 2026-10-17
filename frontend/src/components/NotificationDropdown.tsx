'use client';

import { useRouter } from 'next/navigation';
import { useNotifications } from './NotificationContext';
import NotificationItem from './NotificationItem';
import { dayGroup, NotificationItemData } from './notificationTypes';

const GROUPS = ['HARI INI', 'MINGGU INI', 'LEBIH LAMA'] as const;

export default function NotificationDropdown({ onClose }: { onClose: () => void }) {
  const { items, loading, markRead, markAllRead } = useNotifications();
  const router = useRouter();

  const openItem = async (item: NotificationItemData) => {
    onClose();
    if (!item.isRead) await markRead(item.id);
    // Pengumuman dibaca di arsip; sisanya deep link langsung
    if (item.type === 'tenant_announcement' || item.type === 'course_announcement') {
      router.push(`/notifikasi?open=${item.id}`);
    } else if (item.actionUrl) {
      router.push(item.actionUrl);
    }
  };

  return (
    <div className="absolute right-0 top-[calc(100%+10px)] w-[340px] max-w-[90vw] bg-white border border-slate-200 rounded-2xl shadow-2xl p-2 z-[100]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 mb-1">
        <span className="text-sm font-extrabold text-slate-900">Notifikasi</span>
        <button
          onClick={markAllRead}
          className="text-xs font-bold text-blue-600 hover:underline cursor-pointer bg-transparent border-0"
        >
          Tandai dibaca
        </button>
      </div>
      <div className="max-h-[380px] overflow-y-auto">
        {loading ? (
          <p className="text-sm text-slate-400 text-center py-8">Memuat...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">Belum ada notifikasi</p>
        ) : (
          GROUPS.map((g) => {
            const list = items.filter((n) => dayGroup(n.createdAt) === g);
            if (!list.length) return null;
            return (
              <div key={g} className="mb-1">
                <p className="text-[10px] font-extrabold tracking-widest text-slate-400 px-3 pt-2 pb-1">
                  {g}
                </p>
                {list.map((n) => (
                  <NotificationItem key={n.id} item={n} onOpen={openItem} />
                ))}
              </div>
            );
          })
        )}
      </div>
      <button
        onClick={() => {
          onClose();
          router.push('/notifikasi');
        }}
        className="w-full text-center text-[13px] font-bold text-blue-600 hover:bg-slate-50 rounded-xl py-2.5 mt-1 border-t border-slate-100 cursor-pointer bg-transparent"
      >
        Lihat semua notifikasi
      </button>
    </div>
  );
}
