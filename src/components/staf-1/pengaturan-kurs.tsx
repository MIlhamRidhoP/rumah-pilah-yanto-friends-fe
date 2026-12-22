'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExchangeRateEntry, ExchangeRateSuggestion } from '@green-community/types';
import { toast } from 'sonner';
import { Banner1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { PESAN_ANGKA_NEGATIF, saringDesimal } from '@/lib/angka';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * Sheet Kurs rupiah ke poin Pengurus 1.0 (Pengaturan / Sheet Kurs rupiah ke poin, galat: Sheet Kurs galat; seksi 17).
 * Dipakai dari Daftar Pengaturan (kartu "Kurs rupiah ke poin") dan dari Mode imbalan ("Atur kurs komunitas").
 * Endpoint: GET /komunitas/:id/exchange-rates (terbaru pertama), PUT /komunitas/:id/exchange-rates/YYYY-MM { rupiahPerPoint } (hanya Pengurus).
 * Usulan kurs: GET /komunitas/:id/exchange-rates/suggestion (Pengurus/Petugas); mengisi isian otomatis bila kurs belum diatur, tanpa menimpa ketikan.
 * BE: 0..1.000.000, maksimal 2 desimal; FE menolak 0 karena kurs konversi harus lebih dari 0. Bulan berjalan WIB.
 */

const MAKS_KURS = 1_000_000;
const CONTOH_SALDO = 25_000;

/** Bulan berjalan (WIB) sebagai "YYYY-MM", sama dengan monthKeyOf di BE. */
export function bulanWibSekarang(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

/** Ubah ketikan ("1.500,5" atau "100") menjadi angka; null bila bukan angka. */
function angkaKurs(teks: string): number | null {
  const t = teks.trim().replace(/\./g, '').replace(',', '.');
  if (!t || !/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

/** Hook baca kurs terbaru komunitas (entri pertama dari BE); null bila belum pernah diatur. */
export function useKursTerbaru(komunitasId: string | undefined, aktif = true) {
  const api = useApi();
  const q = useQuery({
    queryKey: ['komunitas-exchange-rates', komunitasId],
    queryFn: () => api<ExchangeRateEntry[]>(`/komunitas/${komunitasId}/exchange-rates`),
    enabled: !!komunitasId && aktif
  });
  return { ...q, terbaru: q.data?.[0] ?? null };
}

/** Hook usulan kurs otomatis dari rata-rata setoran; gagal/null berarti isian dibiarkan kosong. */
export function useUsulanKurs(komunitasId: string | undefined, aktif = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['komunitas-exchange-rates', komunitasId, 'suggestion'],
    queryFn: () => api<ExchangeRateSuggestion>(`/komunitas/${komunitasId}/exchange-rates/suggestion`),
    enabled: !!komunitasId && aktif
  });
}

export function SheetKurs1({ buka, onTutup, komunitasId, onTersimpan }: { buka: boolean; onTutup: () => void; komunitasId: string | undefined; onTersimpan?: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { terbaru, isSuccess: kursSudahDimuat } = useKursTerbaru(komunitasId, buka);
  const { data: usulanData } = useUsulanKurs(komunitasId, buka);
  const usulan = usulanData?.rupiahPerPoint ?? null;
  const [teks, setTeks] = useState('');
  const [disentuh, setDisentuh] = useState(false);
  // Audit N7: "-5" tidak lagi diam-diam menjadi 5; tanda minus ditolak dengan pesan.
  const [minus, setMinus] = useState(false);
  const sudahDiisi = useRef(false);

  // Isian dikosongkan tiap sheet dibuka.
  useEffect(() => {
    if (!buka) return;
    setTeks('');
    setDisentuh(false);
    sudahDiisi.current = false;
  }, [buka]);

  // Isian terisi sekali: kurs sekarang bila ada, bila belum diatur usulan otomatis. Isian yang sudah disentuh pengguna tidak ditimpa;
  // refetch latar tidak menimpa ketikan.
  useEffect(() => {
    if (!buka || disentuh || sudahDiisi.current || !kursSudahDimuat) return;
    if (terbaru) {
      sudahDiisi.current = true;
      setTeks(String(terbaru.rupiahPerPoint).replace('.', ','));
    } else if (usulan !== null) {
      sudahDiisi.current = true;
      setTeks(String(usulan));
    }
  }, [buka, disentuh, kursSudahDimuat, terbaru, usulan]);

  const nilai = angkaKurs(teks);
  const sah = nilai !== null && nilai > 0 && nilai <= MAKS_KURS;
  const bantuUsulan = !terbaru && kursSudahDimuat && usulan !== null && nilai === usulan && !disentuh;
  const tautanUsulan = !!terbaru && usulan !== null && usulan !== terbaru.rupiahPerPoint;
  const galat = !disentuh && teks.trim() === '' ? null : !sah ? 'Kurs harus lebih dari 0 dan paling banyak Rp 1.000.000.' : null;

  const simpan = useMutation({
    mutationFn: (kurs: number) => api<ExchangeRateEntry>(`/komunitas/${komunitasId}/exchange-rates/${bulanWibSekarang()}`, { method: 'PUT', body: { rupiahPerPoint: kurs } }),
    onSuccess: async (disimpan) => {
      toast.success(`Kurs komunitas disimpan: Rp ${formatRupiah(disimpan.rupiahPerPoint)} per 1 poin`);
      await queryClient.invalidateQueries({ queryKey: ['komunitas-exchange-rates', komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['reward-conversion-preview', komunitasId] });
      onTersimpan?.();
      onTutup();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Kurs belum bisa disimpan. Coba lagi.')
  });

  const tekanSimpan = () => {
    setDisentuh(true);
    if (!sah || minus || nilai === null || simpan.isPending) return;
    simpan.mutate(nilai);
  };

  return (
    <SheetBawah1 buka={buka} onTutup={() => (simpan.isPending ? undefined : onTutup())} judul="Kurs rupiah ke poin" deskripsi="Kurs hanya dipakai mengubah saldo Rupiah warga menjadi poin saat mode imbalan komunitas berganti (mis. ke Poin saja). Kurs TIDAK mengubah poin dari setoran.">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="kurs-rp-per-poin" className="text-sm font-bold leading-[17px] text-tinta-900">
          Rp per 1 poin
        </label>
        <input
          id="kurs-rp-per-poin"
          inputMode="decimal"
          placeholder="Mis. 100"
          value={teks}
          onChange={(e) => {
            const h = saringDesimal(e.target.value);
            setTeks(h.nilai.slice(0, 12));
            setMinus(h.negatif);
            setDisentuh(true);
          }}
          aria-invalid={galat || minus ? true : undefined}
          aria-describedby={galat || minus ? 'kurs-rp-galat' : 'kurs-rp-contoh'}
          className={cn('h-[52px] w-full rounded-r1-14 bg-kartu px-[14px] text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', galat ? 'border-2 border-bahaya-600' : 'border border-garis-kolom')}
        />
        {minus || galat ? (
          <p id="kurs-rp-galat" role="alert" className="text-sm font-bold leading-[17px] text-bahaya-600">
            {minus ? PESAN_ANGKA_NEGATIF : galat}
          </p>
        ) : null}
      </div>
      {bantuUsulan && usulanData ? (
        <p className="text-sm text-tinta-500">
          Usulan dari rata-rata {formatNumber(usulanData.basis.setoran)} setoran {usulanData.basis.periode === '3_BULAN' ? '3 bulan terakhir' : 'sepanjang riwayat'}. Ubah bila perlu.
        </p>
      ) : null}
      {tautanUsulan && usulan !== null ? (
        <button
          type="button"
          onClick={() => {
            setTeks(String(usulan));
            setDisentuh(true);
          }}
          className="-mt-2 flex min-h-[44px] items-center self-start text-sm font-bold text-hutan-700 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          Pakai usulan Rp {formatRupiah(usulan)}
        </button>
      ) : null}
      <p id="kurs-rp-contoh" className="text-sm text-tinta-500">
        {sah && nilai !== null
          ? `Contoh: Rp ${formatRupiah(nilai)} per 1 poin berarti saldo Rp ${formatRupiah(CONTOH_SALDO)} menjadi ${formatNumber(Math.floor(CONTOH_SALDO / nilai))} poin.`
          : 'Contoh hitungan tampil setelah kurs diisi dengan benar.'}
      </p>
      <Banner1 varian="info">Berlaku untuk bulan ini dan seterusnya sampai diubah. Setoran dan saldo yang sudah ada tidak berubah. Kurs tersimpan per bulan.</Banner1>
      <div className="flex gap-3 pt-1">
        <Tombol1 varian="garis" className="flex-1 px-4" disabled={simpan.isPending} onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 className="flex-1 px-4" disabled={simpan.isPending || minus || (disentuh && !sah)} onClick={tekanSimpan}>
          {simpan.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}
