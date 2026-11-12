import type { Metadata } from 'next';
import CoursePageClient from './CoursePageClient';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:6001';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://indoacademy.id';

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const canonical = `${APP_URL}/kelas/${id}`;

  try {
    const res = await fetch(`${API_URL}/courses/public/${id}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error('not found');
    const course = await res.json();

    const title = `${course.title} | IndoAcademy`;
    const description = course.description
      ? course.description.slice(0, 160)
      : `Ikuti kelas ${course.title} di IndoAcademy. Belajar mandiri dengan progres transparan dan sertifikat terverifikasi.`;
    const ogImage = course.thumbnailPath
      ? `${API_URL}${course.thumbnailPath}`
      : undefined;

    return {
      title,
      description,
      alternates: { canonical },
      openGraph: {
        title,
        description,
        url: canonical,
        siteName: 'IndoAcademy',
        type: 'website',
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    };
  } catch {
    return {
      title: 'Kelas | IndoAcademy',
      description: 'Jelajahi kelas terbuka di IndoAcademy.',
      alternates: { canonical },
    };
  }
}

export default function CoursePage() {
  return <CoursePageClient />;
}
