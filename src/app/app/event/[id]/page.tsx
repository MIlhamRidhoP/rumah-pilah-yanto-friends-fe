'use client';

import { useParams } from 'next/navigation';
import { EventDetail1 } from '@/components/anggota-1/event-detail';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Detail event 1.0 untuk semua peran (Petugas/Pengurus lihat saja; daftar hanya bila punya keanggotaan ANGGOTA). */
export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  if (!membership) return null;
  return <EventDetail1 id={id} />;
}
