'use client';

import { useParams } from 'next/navigation';
import { PendaftarEventKelola1 } from '@/components/staf-1/event-kelola';

/** Pendaftar dan kehadiran, bagikan poin (Pengurus 1.0 frame 122329, 122710, 122849, 122548, 123914, 128823). */
export default function EventPendaftarPage() {
  const { id } = useParams<{ id: string }>();
  return <PendaftarEventKelola1 id={id} />;
}
