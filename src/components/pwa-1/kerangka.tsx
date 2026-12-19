'use client';

import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { BottomNav } from '@/components/app-shell/bottom-nav';
import { Tema1 } from '@/components/tema-1/tema-1';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useJumlahAntrean } from '@/hooks/use-antrean';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';
import { MenuBawah1 } from './menu-bawah';
import { berandaStaf1, pakaiShellAnggota1, pakaiShellLainnyaPengurus1, pakaiShellLainnyaPetugas1, pakaiShellPwa1, tanpaMenuAnggota1, tanpaMenuBawahPeran1 } from './rute-1';

/** Lencana menu: jumlah setoran menunggu verifikasi di komunitas aktif (kunci sama dengan antrean, jadi tidak ada permintaan ganda). */
function MenuStaf1({ peran }: { peran: 'PETUGAS' | 'PENGURUS' }) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const hitung = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'menunggu-jumlah'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { komunitasId: membership?.komunitasId, status: 'SUBMITTED', pageSize: 1 } }),
    enabled: !!membership?.komunitasId,
    refetchInterval: WAITING_POLL_MS
  });
  return <MenuBawah1 peran={peran} hitungan={hitung.data?.total ?? 0} />;
}

/** Lencana tab Antrean Pengurus = counts.total dari antrean gabungan (setoran, pencairan, bergabung, koreksi). */
function MenuPengurus1() {
  const jumlah = useJumlahAntrean(true);
  return <MenuBawah1 peran="PENGURUS" hitungan={jumlah} />;
}

/**
 * Memilih shell PWA per rute (pola sama dengan KerangkaAdmin): shell 1.0 untuk rute yang sudah dimigrasi (rute-1.ts) dan hanya untuk
 * PETUGAS/PENGURUS; selain itu markup lama tanpa perubahan (latar bg-surface, BottomNav lama).
 */
export function KerangkaPwa({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { membership } = useActiveMembership();
  const { status } = useSession();
  const peran = membership?.role;
  const staf = peran === 'PETUGAS' || peran === 'PENGURUS';

  // Shell staf 1.0: rute staf 1.0, beranda staf, rute Anggota 1.0 "lihat saja" dari menu Lainnya (PETUGAS), dan tujuan menu Lainnya Pengurus (PENGURUS). Anggota tidak berubah.
  if ((pakaiShellPwa1(pathname) && (staf || status === 'loading')) || (berandaStaf1(pathname) && staf) || (pakaiShellLainnyaPetugas1(pathname) && (peran === 'PETUGAS' || status === 'loading')) || (pakaiShellLainnyaPengurus1(pathname) && peran === 'PENGURUS')) {
    // Rute lihat-saja Petugas: selama sesi dimuat (peran belum terbaca) tampilkan kerangka 1.0 tanpa menu, bukan shell lama, agar tidak berkedip. Anggota/Pengurus kembali ke shell masing-masing setelah peran terbaca.
    const tanpaMenu = tanpaMenuBawahPeran1(pathname, peran);
    return (
      <Tema1 className={tanpaMenu ? 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(8rem+env(safe-area-inset-bottom))]' : 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(7rem+env(safe-area-inset-bottom))]'}>
        {children}
        {staf && !tanpaMenu ? peran === 'PENGURUS' ? <MenuPengurus1 /> : <MenuStaf1 peran={peran} /> : null}
      </Tema1>
    );
  }

  // Rute Anggota 1.0: hanya untuk peran aktif ANGGOTA (menu Home, Riwayat, Setor, Pasar, Komunitas).
  if (pakaiShellAnggota1(pathname) && peran === 'ANGGOTA') {
    return (
      <Tema1 className={tanpaMenuAnggota1(pathname) ? 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(2rem+env(safe-area-inset-bottom))]' : 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(7rem+env(safe-area-inset-bottom))]'}>
        {children}
        {tanpaMenuAnggota1(pathname) ? null : <MenuBawah1 peran="ANGGOTA" />}
      </Tema1>
    );
  }

  // Gabung Komunitas 1.0: layar detail (tombol kembali), tanpa menu bawah untuk semua peran.
  if (pathname.startsWith('/app/gabung-komunitas')) {
    return <Tema1 className="mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(2rem+env(safe-area-inset-bottom))]">{children}</Tema1>;
  }

  // Akun tanpa komunitas (Beranda frame 22474 dan layar yang dibuka dari sana): tema 1.0 tanpa menu bawah
  // (Setor, Riwayat, Pasar butuh komunitas; menu lama Home/Peringkat/Hub tidak dipakai lagi).
  if (!membership && status === 'authenticated') {
    return <Tema1 className="mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(2rem+env(safe-area-inset-bottom))]">{children}</Tema1>;
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-surface pb-[calc(7rem+env(safe-area-inset-bottom))]">
      {children}
      <BottomNav />
    </div>
  );
}
