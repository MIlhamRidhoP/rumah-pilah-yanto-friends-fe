'use client';

import { FeedView } from '@/components/komunitas/feed-view';
import { FeedPengurus1 } from '@/components/staf-1/feed-kelola';
import { FeedLihatSaja1 } from '@/components/anggota-1/komunitas';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useAnggotaRedirect } from '@/hooks/use-anggota-redirect';

/** Petugas (menu Lainnya, "Feed (lihat saja)") memakai daftar Feed 1.0 tanpa Buat post; Pengurus memakai Feed Pengurus 1.0; FeedView lama untuk peran lain. */
export default function FeedPage() {
  const redirecting = useAnggotaRedirect('feed');
  const { membership } = useActiveMembership();
  if (redirecting) return null;
  if (membership?.role === 'PETUGAS') return <FeedLihatSaja1 />;
  // Pengurus 1.0 (section 24): daftar dengan sematan, menu moderasi, Tulis pengumuman.
  if (membership?.role === 'PENGURUS') return <FeedPengurus1 />;
  return <FeedView />;
}
