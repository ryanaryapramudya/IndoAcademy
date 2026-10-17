import { Award, BookOpen, ClipboardCheck, Building2, Megaphone, Bell, LucideIcon } from 'lucide-react';

export type NotificationType =
  | 'certificate_issued'
  | 'enrollment_new'
  | 'new_course'
  | 'assignment_graded'
  | 'assignment_submitted'
  | 'tenant_announcement'
  | 'course_announcement';

export interface NotificationItemData {
  id: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  actionUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

interface TypeMeta {
  label: string;
  Icon: LucideIcon;
  bg: string;
  fg: string;
}

export const NOTIFICATION_META: Record<NotificationType, TypeMeta> = {
  certificate_issued: { label: 'Sertifikat', Icon: Award, bg: '#FEF3C7', fg: '#B45309' },
  enrollment_new: { label: 'Pendaftaran', Icon: BookOpen, bg: '#EFF4FF', fg: '#2563EB' },
  new_course: { label: 'Kelas Baru', Icon: BookOpen, bg: '#EFF4FF', fg: '#2563EB' },
  assignment_graded: { label: 'Nilai', Icon: ClipboardCheck, bg: '#ECFDF5', fg: '#059669' },
  assignment_submitted: { label: 'Tugas Masuk', Icon: ClipboardCheck, bg: '#ECFDF5', fg: '#059669' },
  tenant_announcement: { label: 'Pengumuman Lembaga', Icon: Building2, bg: '#F3E8FF', fg: '#7C3AED' },
  course_announcement: { label: 'Pengumuman Kelas', Icon: Megaphone, bg: '#FFF7ED', fg: '#C2410C' },
};

export function getTypeMeta(type: string): TypeMeta {
  return (
    (NOTIFICATION_META as Record<string, TypeMeta>)[type] ?? {
      label: 'Notifikasi',
      Icon: Bell,
      bg: '#F1F5F9',
      fg: '#64748B',
    }
  );
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit yang lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam yang lalu`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} hari yang lalu`;
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function dayGroup(iso: string): 'HARI INI' | 'MINGGU INI' | 'LEBIH LAMA' {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 24 * 3600 * 1000) return 'HARI INI';
  if (diff < 7 * 24 * 3600 * 1000) return 'MINGGU INI';
  return 'LEBIH LAMA';
}
