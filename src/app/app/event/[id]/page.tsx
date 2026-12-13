'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { EventDetail1 } from '@/components/anggota-1/event-detail';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Detail event 1.0 untuk Anggota dan Petugas (Event lihat saja; daftar hanya bila punya keanggotaan ANGGOTA); Pengurus memakai dialog di daftar event (tampilan lama). */
export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  const router = useRouter();
  const bukanAnggota = !!membership && membership.role !== 'ANGGOTA' && membership.role !== 'PETUGAS';
  useEffect(() => {
    if (bukanAnggota) router.replace('/app/event');
  }, [bukanAnggota, router]);
  if (membership?.role !== 'ANGGOTA' && membership?.role !== 'PETUGAS') return null;
  return <EventDetail1 id={id} />;
}
