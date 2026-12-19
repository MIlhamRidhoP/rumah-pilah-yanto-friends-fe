'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { TanpaHakOlahan1 } from '@/components/staf-1/olahan';
import { useActiveMembership, useBolehCatatPenarikan } from '@/hooks/use-active-membership';

/**
 * Pendataan (catat, koreksi, setoran bank) hanya untuk Pengurus dan Petugas.
 * BE tetap menegakkan hak akses; pagar ini hanya mencegah Anggota melihat form yang pasti ditolak.
 */
export default function PendataanLayout({ children }: { children: ReactNode }) {
  const { membership } = useActiveMembership();
  // R-7: status stabil, supaya pembaruan sesi di latar (fokus/online) tidak membongkar halaman di dalamnya.
  const status = useStatusSesiStabil();
  const pathname = usePathname();
  const bolehPenarikan = useBolehCatatPenarikan();
  // Jangan render children sebelum keanggotaan termuat: form staf tidak boleh sempat tampil (dan memanggil API) untuk Anggota.
  if (status === 'loading' || (status === 'authenticated' && !membership)) {
    return (
      <div role="status" aria-live="polite" className="px-5 py-10 text-center text-sm text-tinta-500">
        Memuat...
      </div>
    );
  }
  if (membership && membership.role !== 'PENGURUS' && membership.role !== 'PETUGAS') {
    // Catat hasil olahan punya layar Tanpa hak (Anggota) sendiri (Petugas 1.0 frame 146723).
    if (pathname === '/app/pendataan/olahan' || pathname?.startsWith('/app/pendataan/olahan/')) return <TanpaHakOlahan1 />;
    return (
      <div>
        <AppBarDetail1 judul="Pendataan" />
        <div className="px-5">
          <KeadaanKosong1 judul="Layar ini untuk Pengurus dan Petugas" keterangan="Anda tidak punya akses ke layar ini di komunitas yang sedang aktif." />
        </div>
      </div>
    );
  }
  // Catat penarikan hanya Pengurus (keputusan 2a); BE dikunci terpisah. Petugas murni ditahan di sini.
  if (membership?.role === 'PETUGAS' && !bolehPenarikan && (pathname === '/app/pendataan/penarikan' || pathname?.startsWith('/app/pendataan/penarikan/'))) {
    return (
      <div>
        <AppBarDetail1 judul="Catat penarikan" />
        <div className="px-5">
          <KeadaanKosong1 judul="Catat penarikan khusus Pengurus" keterangan="Penarikan saldo hanya dicatat oleh Pengurus komunitas. Arahkan anggota ke Pengurus, atau bantu anggota mengajukan pencairan dari aplikasinya." />
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
