'use client';

import { EventLihatSaja1 } from '@/components/anggota-1/komunitas';
import { useAnggotaRedirect } from '@/hooks/use-anggota-redirect';

/** Petugas dan Pengurus (menu Lainnya, "Event (lihat saja)") memakai daftar Event 1.0; kelola event Pengurus ada di /app/event/kelola. */
export default function EventPage() {
  const redirecting = useAnggotaRedirect('event');
  if (redirecting) return null;
  return <EventLihatSaja1 />;
}
