'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { useOnline } from '@/hooks/use-online';

interface HasilPratinjauPoin {
  weightKg: number;
  points: number;
}

const JEDA_MS = 400;
const bulat2 = (kg: number) => Math.round(kg * 100) / 100;

/**
 * M3: pratinjau poin per nasabah dari server (`GET /waste-transactions/points-preview?weightKg=`), supaya pratinjau = poin final.
 * Satu nasabah = satu setoran (berat = total KG semua barisnya), bonus keaktifan dihitung SEKALI per setoran oleh BE (`depositPoints`).
 * Permintaan ditunda (debounce) dan hanya saat online. Bila gagal atau offline, `poin()` memakai rumus lokal dan `pasti` bernilai false
 * (layar menampilkan "≈"). `perkiraan` = rumus lokal yang sama dengan BE saat aturan poin sudah termuat.
 */
export function usePratinjauPoinServer(daftarKg: number[], perkiraan: (kg: number) => number) {
  const api = useApi();
  const online = useOnline();
  const kunci = useMemo(
    () => Array.from(new Set(daftarKg.filter((k) => Number.isFinite(k) && k > 0 && k <= 100000).map(bulat2))).sort((a, b) => a - b),
    [daftarKg]
  );
  const kunciTeks = kunci.join(',');
  const [tenang, setTenang] = useState<number[]>([]);
  useEffect(() => {
    const t = setTimeout(() => setTenang(kunciTeks === '' ? [] : kunciTeks.split(',').map(Number)), JEDA_MS);
    return () => clearTimeout(t);
  }, [kunciTeks]);

  const hasil = useQueries({
    queries: tenang.map((kg) => ({
      queryKey: ['points-preview', kg],
      queryFn: () => api<HasilPratinjauPoin>('/waste-transactions/points-preview', { query: { weightKg: kg } }),
      enabled: online,
      staleTime: 60_000,
      retry: 1
    }))
  });

  const peta = new Map<number, number>();
  tenang.forEach((kg, i) => {
    const p = hasil[i]?.data?.points;
    if (typeof p === 'number' && Number.isFinite(p)) peta.set(kg, p);
  });

  /** Poin satu nasabah: dari server bila sudah ada (`pasti`), kalau tidak perkiraan lokal. */
  const poin = (kg: number): { nilai: number; pasti: boolean } => {
    if (!(kg > 0)) return { nilai: 0, pasti: true };
    const dariServer = online ? peta.get(bulat2(kg)) : undefined;
    return dariServer !== undefined ? { nilai: dariServer, pasti: true } : { nilai: perkiraan(kg), pasti: false };
  };
  return { poin };
}
