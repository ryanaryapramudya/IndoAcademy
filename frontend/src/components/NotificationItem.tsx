'use client';

import { getTypeMeta, timeAgo, NotificationItemData } from './notificationTypes';

export default function NotificationItem({
  item,
  onOpen,
}: {
  item: NotificationItemData;
  onOpen: (item: NotificationItemData) => void;
}) {
  const meta = getTypeMeta(item.type);
  const Icon = meta.Icon;
  return (
    <button
      onClick={() => onOpen(item)}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer border-0 bg-transparent ${
        item.isRead ? '' : 'bg-blue-50/60'
      } hover:bg-slate-100`}
    >
      <span
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: meta.bg, color: meta.fg }}
      >
        <Icon size={19} />
      </span>
      <span className="flex-1 min-w-0">
        <span
          className={`block text-[13.5px] leading-snug ${
            item.isRead ? 'text-slate-500 font-medium' : 'text-slate-900 font-semibold'
          }`}
        >
          {item.title}
        </span>
        <span className="block text-xs text-slate-400 mt-0.5">{timeAgo(item.createdAt)}</span>
      </span>
      {!item.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0" />}
    </button>
  );
}
