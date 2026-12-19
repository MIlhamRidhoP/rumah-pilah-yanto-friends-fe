'use client';

import { FeedCompose1 } from '@/components/anggota-1/feed';
import { TulisPengumuman1 } from '@/components/staf-1/feed-kelola';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { LayarTulisDimatikan1 } from '@/components/anggota-1/nonaktif';

/** Peran aktif ANGGOTA memakai Feed compose 1.0 (frame 21456); Pengurus memakai Tulis pengumuman 1.0 (frame 121179); tanpa peran memakai Feed compose 1.0. */
function ComposePostPageIsi() {
  const { membership } = useActiveMembership();
  const router = useRouter();
  const petugas = membership?.role === 'PETUGAS';
  // Keputusan pemilik 10 Des 2026: Petugas hanya melihat Feed (Laporkan post orang lain, hapus post sendiri); tidak membuat post. Alihkan ke daftar Feed.
  useEffect(() => {
    if (petugas) router.replace('/app/feed');
  }, [petugas, router]);
  if (petugas) return null;
  if (membership?.role === 'PENGURUS') return <TulisPengumuman1 />;
  return membership?.role === 'ANGGOTA' ? <FeedCompose1 /> : <FeedCompose1 />;
}

/** Mode baca-saja (anggota nonaktif): halaman tulis diganti keterangan. Pembungkus ini menjaga jumlah hook komponen asli tetap. */
export default function ComposePostPage() {
  const { bacaSaja } = useActiveMembership();
  return bacaSaja ? <LayarTulisDimatikan1 judul="Buat Post" /> : <ComposePostPageIsi />;
}
