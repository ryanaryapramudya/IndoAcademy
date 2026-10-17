'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { NotificationItemData, getTypeMeta, timeAgo } from './notificationTypes';

const ACTION_LABEL: Record<string, string> = {
  certificate_issued: 'Lihat Sertifikat',
  enrollment_new: 'Lihat Kelas',
  new_course: 'Lihat Kelas',
  assignment_graded: 'Lihat Nilai',
  assignment_submitted: 'Lihat Tugas',
  tenant_announcement: 'Lihat Pengumuman',
  course_announcement: 'Lihat Pengumuman',
};

export default function NotificationDetailModal({
  item,
  onClose,
}: {
  item: NotificationItemData | null;
  onClose: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (item) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;
  const meta = getTypeMeta(item.type);
  const Icon = meta.Icon;

  const goAction = () => {
    onClose();
    if (item.actionUrl) router.push(item.actionUrl);
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-5"
      style={{ background: 'rgba(11,36,71,.55)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-label="Detail notifikasi"
    >
      <div className="bg-white rounded-[20px] w-full max-w-[480px] max-h-[85vh] overflow-y-auto shadow-2xl">
        <div className="flex gap-3.5 p-[22px] pb-0 items-start">
          <span
            className="w-[46px] h-[46px] rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: meta.bg, color: meta.fg }}
          >
            <Icon size={22} />
          </span>
          <div className="flex-1 min-w-0">
            <span className="text-[11px] font-extrabold tracking-[.1em] text-blue-600 block mb-1.5">
              {meta.label.toUpperCase()}
            </span>
            <b className="text-[17px] text-[#0B2447] block leading-snug mb-1">{item.title}</b>
            <small className="text-xs text-slate-400">{timeAgo(item.createdAt)}</small>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="w-[34px] h-[34px] rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
          >
            <X size={15} strokeWidth={2.5} />
          </button>
        </div>
        {item.body && (
          <div className="px-[22px] py-4 text-[14.5px] leading-[1.75] text-slate-700 whitespace-pre-line">
            {item.body}
          </div>
        )}
        {item.actionUrl && (
          <div className="px-[22px] pb-[22px] pt-1.5">
            <button
              onClick={goAction}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-[15px] py-3.5 rounded-2xl transition-colors cursor-pointer"
            >
              {ACTION_LABEL[item.type] ?? 'Lihat Detail'}
            </button>
          </div>
        )}
        {!item.actionUrl && <div className="pb-[22px]" />}
      </div>
    </div>
  );
}
