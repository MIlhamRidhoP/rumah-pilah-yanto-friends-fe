'use client';

import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { DaftarAnggotaStaf1 } from '@/components/staf-1/anggota';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/**
 * Daftar anggota: PETUGAS dan PENGURUS memakai tampilan staf 1.0 (Petugas 1.0 Anggota 41331, Pengurus 1.0 Anggota 98219).
 * Peran lain melihat layar tanpa hak: GET /komunitas/:id/members hanya untuk Pengurus dan Petugas di BE, jadi Anggota tidak
 * boleh memanggilnya (dulu menampilkan daftar kosong saat 403). Keadaan galat daftar ditangani di DaftarAnggotaStaf1.
 */
export default function AnggotaPage() {
  const status = useStatusSesiStabil();
  const { membership } = useActiveMembership();
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <DaftarAnggotaStaf1 />;
  if (status === 'loading') return null;
  return (
    <div>
      <AppBarDetail1 judul="Daftar anggota" />
      <div className="px-5">
        <KeadaanKosong1 judul="Layar ini untuk Pengurus dan Petugas" keterangan="Anda tidak punya akses ke daftar anggota di komunitas yang sedang aktif." />
      </div>
    </div>
  );
}
