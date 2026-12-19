'use client';

import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { Tema1 } from '@/components/tema-1/tema-1';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useJumlahAntrean } from '@/hooks/use-antrean';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';
import { BannerNonaktif1 } from '@/components/anggota-1/nonaktif';
import { MenuBawah1 } from './menu-bawah';
import { pakaiShellLainnyaPetugas1, pakaiShellPwa1, tanpaMenuAnggota1, tanpaMenuBawahPeran1 } from './rute-1';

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
 * PETUGAS/PENGURUS; Anggota memakai shell Anggota 1.0; tanpa peran memakai tema 1.0 tanpa menu.
 */
export function KerangkaPwa({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { membership, bacaSaja } = useActiveMembership();
  const { status } = useSession();
  const peran = membership?.role;
  const staf = peran === 'PETUGAS' || peran === 'PENGURUS';

  const gabung = pathname.startsWith('/app/gabung-komunitas');
  // Shell staf 1.0: semua rute /app untuk PETUGAS/PENGURUS (rute staf 1.0, beranda staf, dan rute Anggota 1.0 "lihat saja" dari menu Lainnya);
  // selama sesi dimuat (peran belum terbaca) hanya rute yang dikenal shell staf, agar tidak berkedip. Shell lama (BottomNav lama) sudah dihapus.
  if (!gabung && (staf || (status === 'loading' && (pakaiShellPwa1(pathname) || pakaiShellLainnyaPetugas1(pathname))))) {
    // Selama sesi dimuat (peran belum terbaca) tampilkan kerangka 1.0 tanpa menu; Anggota kembali ke shell Anggota setelah peran terbaca.
    const tanpaMenu = tanpaMenuBawahPeran1(pathname, peran);
    return (
      <Tema1 className={tanpaMenu ? 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(8rem+env(safe-area-inset-bottom))]' : 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(7rem+env(safe-area-inset-bottom))]'}>
        {children}
        {staf && !tanpaMenu ? peran === 'PENGURUS' ? <MenuPengurus1 /> : <MenuStaf1 peran={peran} /> : null}
      </Tema1>
    );
  }

  // Shell Anggota 1.0 untuk peran aktif ANGGOTA di semua rute /app (menu Home, Riwayat, Setor, Pasar, Komunitas).
  if (!gabung && peran === 'ANGGOTA') {
    return (
      <Tema1 className={tanpaMenuAnggota1(pathname) ? 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(2rem+env(safe-area-inset-bottom))]' : 'mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(7rem+env(safe-area-inset-bottom))]'}>
        {/* Mode baca-saja (anggota dinonaktifkan Pengurus): banner di semua layar Anggota, FAB Setor dimatikan. */}
        {bacaSaja ? <BannerNonaktif1 className="px-5 pt-3" /> : null}
        {children}
        {tanpaMenuAnggota1(pathname) ? null : <MenuBawah1 peran="ANGGOTA" bacaSaja={bacaSaja} />}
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

  // Tanpa peran dan belum terautentikasi (mis. layar dimuat): tema 1.0 tanpa menu bawah.
  return (
    <Tema1 className="mx-auto min-h-screen max-w-md bg-krem-50 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      {bacaSaja ? <BannerNonaktif1 className="px-5 pt-3" /> : null}
      {children}
    </Tema1>
  );
}
