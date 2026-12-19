'use client';

import { ProfilKomunitasAnggota1 } from '@/components/anggota-1/profil-komunitas';

/**
 * Semua peran (Anggota, Petugas, Pengurus, pengunjung) memakai Profil Komunitas 1.0 baca-saja.
 * Tampilan lama (profil publik dengan tab, gabung, dan feed) dihapus karena sudah tidak dipakai peran mana pun.
 */
export default function KomunitasProfilePublicPage() {
  // Petugas dan Pengurus (dibuka dari Peringkat, lihat saja) memakai Profil Komunitas Anggota 1.0 di shell staf 1.0.
  return <ProfilKomunitasAnggota1 />;
}
