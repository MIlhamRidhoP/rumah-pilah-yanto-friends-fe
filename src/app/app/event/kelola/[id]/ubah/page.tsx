'use client';

import { useParams } from 'next/navigation';
import { FormEventKelola1 } from '@/components/staf-1/event-kelola';

/** Ubah event (Pengurus 1.0 frame 123503). */
export default function EventUbahPage() {
  const { id } = useParams<{ id: string }>();
  return <FormEventKelola1 id={id} />;
}
