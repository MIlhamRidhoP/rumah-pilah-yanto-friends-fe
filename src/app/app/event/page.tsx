'use client';

import { EventView } from '@/components/komunitas/event-view';
import { EventLihatSaja1 } from '@/components/anggota-1/komunitas';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useAnggotaRedirect } from '@/hooks/use-anggota-redirect';

/** Petugas (menu Lainnya, "Event (lihat saja)") memakai daftar Event 1.0; Pengurus tetap EventView lama (kelola event). */
export default function EventPage() {
  const redirecting = useAnggotaRedirect('event');
  const { membership } = useActiveMembership();
  if (redirecting) return null;
  if (membership?.role === 'PETUGAS') return <EventLihatSaja1 />;
  return <EventView />;
}
