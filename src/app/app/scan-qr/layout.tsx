'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';

function Memuat() {
  return (
    <div role="status" aria-live="polite" className="px-5 py-10 text-center text-sm text-tinta-500">
      Memuat...
    </div>
  );
}

function BelumTergabung({ judul }: { judul: string }) {
  return (
    <div>
      <AppBarDetail1 judul={judul} />
      <div className="px-5">
        <KeadaanKosong1 judul="Anda belum tergabung komunitas" keterangan="Layar ini baru bisa dibuka setelah Anda bergabung ke sebuah komunitas." />
        <Link href="/app/gabung-komunitas" className="mt-4 flex min-h-11 items-center justify-center text-[15px] font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          Cari komunitas
        </Link>
      </div>
    </div>
  );
}

function AksesDitolak({ judul, kosong, ket }: { judul: string; kosong: string; ket: string }) {
  return (
    <div>
      <AppBarDetail1 judul={judul} />
      <div className="px-5">
        <KeadaanKosong1 judul={kosong} keterangan={ket} />
      </div>
    </div>
  );
}

/**
 * Pilih anggota (/app/scan-qr) hanya untuk Pengurus dan Petugas, sama dengan pagar /app/pendataan (audit L4: Anggota sempat membuka layar
 * ini dan 403 dari daftar anggota tampil sebagai "Koneksi terputus"). BE tetap menegakkan hak akses.
 */
export default function ScanQrLayout({ children }: { children: ReactNode }) {
  const { membership, bacaSaja } = useActiveMembership();
  // R-7: status stabil, supaya pembaruan sesi di latar (fokus/online) tidak membongkar halaman di dalamnya.
  const status = useStatusSesiStabil();
  if (status === 'loading') return <Memuat />;
  if (status === 'authenticated' && !membership) return <BelumTergabung judul="Pilih anggota" />;
  if (bacaSaja) return <AksesDitolak judul="Pilih anggota" kosong="Layar ini untuk Pengurus dan Petugas" ket="Keanggotaan Anda sedang dinonaktifkan, sehingga layar ini tidak dapat dibuka." />;
  if (membership && membership.role !== 'PENGURUS' && membership.role !== 'PETUGAS') {
    return <AksesDitolak judul="Pilih anggota" kosong="Layar ini untuk Pengurus dan Petugas" ket="Anda tidak punya akses ke layar ini di komunitas yang sedang aktif." />;
  }
  return <>{children}</>;
}
