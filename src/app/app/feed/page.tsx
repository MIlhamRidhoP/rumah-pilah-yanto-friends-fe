'use client';

import { FeedPengurus1 } from '@/components/staf-1/feed-kelola';
import { FeedLihatSaja1 } from '@/components/anggota-1/komunitas';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';
import { useAnggotaRedirect } from '@/hooks/use-anggota-redirect';

/** Petugas (menu Lainnya, "Feed (lihat saja)") memakai daftar Feed 1.0 tanpa Buat post; Pengurus memakai Feed Pengurus 1.0; tanpa peran memakai Feed 1.0 lihat saja. */
export default function FeedPage() {
  const redirecting = useAnggotaRedirect('feed');
  const { membership } = useActiveMembership();
  const tanpaKomunitas = useTanpaKomunitas();
  if (redirecting) return null;
  // Audit N12d: anggota yang sudah dikeluarkan tidak punya komunitas; jangan memanggil endpoint Feed (403/404), tampilkan penjelasan.
  if (tanpaKomunitas) {
    return (
      <KeadaanKosong1
        judul="Feed belum tersedia"
        keterangan="Anda tidak lagi tergabung di komunitas mana pun, jadi Feed komunitas tidak bisa dibuka. Bergabung ke komunitas lagi dari menu Beranda untuk melihat kabar terbaru."
      />
    );
  }
  if (membership?.role === 'PETUGAS') return <FeedLihatSaja1 />;
  // Pengurus 1.0 (section 24): daftar dengan sematan, menu moderasi, Tulis pengumuman.
  if (membership?.role === 'PENGURUS') return <FeedPengurus1 />;
  return <FeedLihatSaja1 />;
}
