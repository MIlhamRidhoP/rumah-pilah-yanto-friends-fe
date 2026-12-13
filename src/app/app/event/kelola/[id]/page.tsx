'use client';

import { useParams } from 'next/navigation';
import { DetailEventKelola1 } from '@/components/staf-1/event-kelola';

/** Detail event untuk Pengurus (Pengurus 1.0 frame 130266, 130532, 130627, 130721, 130375). */
export default function EventKelolaDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <DetailEventKelola1 id={id} />;
}
