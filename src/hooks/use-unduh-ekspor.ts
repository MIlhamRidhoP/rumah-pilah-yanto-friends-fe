'use client';

import { useCallback } from 'react';
import { useApiBerkas } from '@/hooks/use-api';
import type { BerkasUnduhan } from '@/lib/api-client';
import { unduhBlob } from '@/lib/csv';

export type ParamEkspor = Record<string, string | number | boolean | undefined>;

/**
 * Hook yang mengembalikan `unduhEkspor(url, params)`: GET ke endpoint ekspor BE dengan token sesi (pembaruan sesi dan galat BE sama
 * seperti `useApi`), membaca nama berkas dari X-Export-Filename (cadangan Content-Disposition), lalu mengunduhnya di browser. Mengembalikan berkas (blob, jumlah,
 * `terpotong` dari X-Export-Truncated) supaya pemanggil bisa menampilkan pesan dan menawarkan unduh ulang.
 * `unduh: false` hanya mengambil tanpa memicu unduhan.
 */
export function useUnduhEkspor() {
  const apiBerkas = useApiBerkas();
  return useCallback(
    async (url: string, params?: ParamEkspor, opsi: { unduh?: boolean; namaCadangan?: string } = {}): Promise<BerkasUnduhan> => {
      const hasil = await apiBerkas(url, params);
      if (opsi.unduh !== false) unduhBlob(hasil.blob, hasil.namaBerkas ?? opsi.namaCadangan ?? 'ekspor');
      return hasil;
    },
    [apiBerkas]
  );
}
