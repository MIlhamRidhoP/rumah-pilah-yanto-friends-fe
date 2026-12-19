'use client';

import { ProfilKomunitasAnggota1 } from '@/components/anggota-1/profil-komunitas';

/**
 * Profil Komunitas 1.0 untuk semua peran (Anggota; Petugas dan Pengurus membukanya dari Peringkat/Jelajah di shell staf 1.0).
 * Tampilan lama (KomunitasProfilePublicLama) dihapus: tidak ada peran yang memakainya lagi; lihat riwayat git bila perlu.
 */
export default function KomunitasProfilePublicPage() {
  return <ProfilKomunitasAnggota1 />;
}
