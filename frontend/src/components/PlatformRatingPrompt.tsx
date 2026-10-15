'use client';
import React, { useEffect, useState } from 'react';
import api from '@/lib/api';
import PlatformRatingModal from './PlatformRatingModal';

/**
 * Dipasang di halaman dashboard tiap role (/dashboard, /instructor, /admin).
 * Mengecek eligibility popup rating aplikasi ke backend (sekali per mount),
 * lalu menampilkan modal bila eligible. Tidak dipasang di DashboardLayout
 * agar tidak muncul di tengah aktivitas (mis. saat mengerjakan kuis).
 */
export default function PlatformRatingPrompt() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/platform-rating/eligibility')
      .then((r) => {
        if (!cancelled && r.data?.eligible) setShow(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  return (
    <PlatformRatingModal
      onSubmitted={() => setShow(false)}
      onDismissed={() => setShow(false)}
    />
  );
}
