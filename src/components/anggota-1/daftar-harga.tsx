'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ChevronDown, Package } from 'lucide-react';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { KeadaanGagal1, KeadaanKosong1, MemuatBaris1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { usePointRules } from '@/hooks/use-point-rules';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import type { PaginatedData, WasteCatalogItemSummary } from '@green-community/types';
import { AppBarDetail1, rupiah1, tanggalPendek1 } from './umum';

type TitikHarga = { date: string; price: number };

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const JENDELA_BULAN = 6;

/** Titik "harga berlaku sejak" dari GET /waste-catalog/:id/price-timeline, terlama dulu, tanpa harga 0. */
function urutkan(items: TitikHarga[] | undefined): TitikHarga[] {
  return [...(items ?? [])].filter((t) => t.price > 0).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/** Perubahan terakhir: selisih rupiah dan tanggal berlaku, atau null bila harga belum pernah berubah. */
function perubahanTerakhir(titik: TitikHarga[]): { selisih: number; persen: number; sejak: string } | null {
  for (let i = titik.length - 1; i > 0; i--) {
    if (titik[i].price !== titik[i - 1].price) {
      const selisih = titik[i].price - titik[i - 1].price;
      return { selisih, persen: Math.round((selisih / titik[i - 1].price) * 100), sejak: titik[i].date };
    }
  }
  return null;
}

/** Keterangan tren di baris: "↑ naik Rp 400 · 12 Nov" atau "↓ turun ...". Tidak tampil bila harga belum pernah berubah. */
function LencanaTren1({ titik }: { titik: TitikHarga[] }) {
  const p = perubahanTerakhir(titik);
  if (!p) return null;
  const naik = p.selisih > 0;
  const tgl = new Date(p.sejak);
  return (
    <span className={cn('text-xs font-bold leading-[15px]', naik ? 'text-hutan-700' : 'text-bahaya-600')}>
      {naik ? '↑ naik' : '↓ turun'} {rupiah1(Math.abs(p.selisih))} · {tgl.getDate()} {BULAN_PENDEK[tgl.getMonth()]}
    </span>
  );
}

/** Harga yang berlaku pada waktu `t` (titik terlama dulu), atau null bila item belum punya harga saat itu. */
function hargaPada(titik: TitikHarga[], t: number): number | null {
  let p: number | null = null;
  for (const d of titik) {
    if (new Date(d.date).getTime() <= t) p = d.price;
  }
  return p;
}

/**
 * Rincian harga di kartu yang terbuka. Grafik batang 6 bulan bergaya "Tren setoran mingguan" Beranda (permintaan pemilik):
 * batang 30 px radius 10, hutan-100; batang terpilih kuning-500. Tiap batang bisa diketuk untuk melihat harga dan perubahan
 * harga di bulan itu (default bulan ini). Titik kecil di atas batang = ada perubahan harga di bulan itu.
 * Tinggi = harga yang berlaku di akhir bulan (bulan ini: hari ini).
 */
function RincianHarga1({ titik, satuan }: { titik: TitikHarga[]; satuan: string }) {
  const sekarang = new Date();
  const bulan = Array.from({ length: JENDELA_BULAN }, (_, i) => new Date(sekarang.getFullYear(), sekarang.getMonth() - (JENDELA_BULAN - 1) + i, 1));
  const akhir = (i: number) => (i === JENDELA_BULAN - 1 ? sekarang.getTime() : new Date(bulan[i].getFullYear(), bulan[i].getMonth() + 1, 1).getTime() - 1);
  const harga = bulan.map((_, i) => hargaPada(titik, akhir(i)));
  /** Perubahan yang mulai berlaku di bulan i: harga lama → baru. Titik pertama (harga awal) dihitung "mulai ada harga". */
  const perubahan = bulan.map((b, i) =>
    titik
      .map((t, j) => ({ ...t, lama: j > 0 ? titik[j - 1].price : null }))
      .filter((t) => {
        const w = new Date(t.date).getTime();
        return w >= b.getTime() && w <= akhir(i) && t.price !== t.lama;
      }),
  );
  const [pilih, setPilih] = useState(JENDELA_BULAN - 1);
  const puncak = Math.max(0, ...harga.map((h) => h ?? 0));
  const namaPilih = `${BULAN_PENDEK[bulan[pilih].getMonth()]} ${bulan[pilih].getFullYear()}`;
  const daftar = perubahan[pilih];
  return (
    <div className="flex flex-col gap-3 border-t border-krem-200 pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-tinta-500">Ketuk bulan untuk melihat rinciannya</p>
        {harga[pilih] != null ? (
          <span className="rounded-full bg-kuning-100 px-2.5 py-1 text-xs font-bold text-kuning-900">
            {pilih === JENDELA_BULAN - 1 ? 'Sekarang' : BULAN_PENDEK[bulan[pilih].getMonth()]}: {rupiah1(harga[pilih] as number)} / {satuan}
          </span>
        ) : null}
      </div>
      <div className="flex h-[108px] items-end justify-between" role="group" aria-label={`Harga per ${satuan} ${JENDELA_BULAN} bulan terakhir`}>
        {bulan.map((b, i) => {
          const aktif = i === pilih;
          const h = harga[i];
          const ada = perubahan[i].length > 0;
          return (
            <button
              key={b.getTime()}
              type="button"
              aria-pressed={aktif}
              aria-label={`${BULAN_PENDEK[b.getMonth()]}: ${h != null ? `${rupiah1(h)} per ${satuan}` : 'belum ada harga'}${ada ? `, ${perubahan[i].length} perubahan` : ''}`}
              onClick={() => setPilih(i)}
              className="flex w-11 flex-col items-center gap-1.5 rounded-r1-12 pt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400"
            >
              <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', ada ? (aktif ? 'bg-kuning-900' : 'bg-hutan-700') : 'bg-transparent')} />
              <span
                aria-hidden="true"
                className={cn('w-[30px] rounded-[10px] transition-colors', h == null ? 'border border-dashed border-krem-200' : aktif ? 'bg-kuning-500' : 'bg-hutan-100')}
                style={{ height: h != null && puncak > 0 ? Math.max(12, Math.round((h / puncak) * 64)) : 12 }}
              />
              <span className={cn('text-xs', aktif ? 'font-bold text-kuning-900' : 'text-tinta-500')}>{BULAN_PENDEK[b.getMonth()]}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2.5 rounded-r1-16 bg-krem-50 p-3" aria-live="polite">
        <p className="text-xs font-bold text-tinta-900">{namaPilih}</p>
        {daftar.length > 0 ? (
          <ul className="flex flex-col gap-2.5" aria-label={`Perubahan harga ${namaPilih}`}>
            {daftar.map((t) => {
              const selisih = t.lama != null ? t.price - t.lama : 0;
              return (
                <li key={t.date} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm leading-[17px] text-tinta-700">
                    {t.lama != null ? `${tanggalPendek1(t.date)}: ${rupiah1(t.lama)} → ` : `${tanggalPendek1(t.date)}: mulai `}
                    <b className="text-tinta-900">{rupiah1(t.price)}</b>
                  </span>
                  {selisih !== 0 ? (
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-bold leading-[15px]', selisih > 0 ? 'bg-daun-100 text-hutan-900' : 'bg-bahaya-100 text-bahaya-600')}>
                      {selisih > 0 ? '+' : '−'}
                      {Math.abs(selisih).toLocaleString('id-ID')}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm leading-[17px] text-tinta-700">
            {harga[pilih] != null ? `Harga tetap ${rupiah1(harga[pilih] as number)} / ${satuan} sepanjang bulan ini.` : 'Belum ada harga di bulan ini.'}
          </p>
        )}
      </div>
      <p className="text-xs leading-[15px] text-tinta-500">Setoran dinilai dengan harga pada tanggal timbangnya.</p>
    </div>
  );
}

/** Daftar Harga Anggota 1.0 (frame 21959, 31389, 31301, 29427, 29339, 29251). Data: GET /waste-catalog dan /point-rules (tarif tunggal poin/kg).
 * Tambahan 8 Des (permintaan pemilik, menyimpang dari 21959 yang hanya punya satu panel riwayat di bawah): tiap baris berharga
 * menampilkan tren perubahan terakhir dan bisa diketuk untuk membuka grafik 6 bulan + daftar perubahan di dalam kartunya. */
export function DaftarHargaAnggota1() {
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const { data: komunitas } = useKomunitasDetail(membership?.komunitasId);
  const { pointsPerKg } = usePointRules();
  const [cari, setCari] = useState('');
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const mode = komunitas?.rewardDisplay;
  const adaRupiah = mode ? showsRupiah(mode) : true;
  const adaPoin = mode ? showsPoints(mode) : true;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['waste-catalog', membership?.komunitasId, '', cari, 'anggota-1'],
    queryFn: () => api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', { query: { komunitasId: membership?.komunitasId, search: cari || undefined, pageSize: 100 } }),
    enabled: !!membership?.komunitasId,
    retry: 1
  });
  const item = (data?.items ?? []).filter((i) => i.status === 'ACTIVE');
  const berharga = adaRupiah ? item.filter((i) => i.currentPrice != null && i.currentPrice > 0) : [];
  const garisWaktu = useQueries({
    queries: berharga.map((i) => ({
      queryKey: ['waste-catalog-timeline', i.id],
      queryFn: () => api<{ items: TitikHarga[] }>(`/waste-catalog/${i.id}/price-timeline`),
      staleTime: 5 * 60_000,
      retry: 1
    }))
  });
  const titikPer = new Map(berharga.map((i, n) => [i.id, garisWaktu[n]?.data ? urutkan(garisWaktu[n].data?.items) : null]));
  if (!membership) return <NoKomunitasNotice title="Daftar Harga" />;
  const subjudul = adaPoin && adaRupiah ? 'Harga per kg. Poin dan rupiah dihitung terpisah.' : adaRupiah ? 'Harga per kg dalam rupiah.' : 'Harga per kg dalam poin.';

  return (
    <div>
      <AppBarDetail1 judul="Daftar Harga" onKembali={() => router.push('/app')} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        <p className="text-sm leading-[17px] text-tinta-500">
          {subjudul}
          {adaRupiah ? ' Ketuk item bertanda naik/turun untuk melihat riwayat harganya.' : ''}
        </p>
        <label className="flex h-12 items-center gap-2 rounded-full border border-krem-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
          <span className="sr-only">Cari item</span>
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari item, mis. botol atau kertas" className="min-w-0 flex-1 bg-transparent text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none" />
        </label>
        {isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={78} label="Memuat daftar harga" />
        ) : isError && !data ? (
          <KeadaanGagal1 judul="Daftar harga belum bisa dimuat" keterangan="Harga Anda tetap aman. Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
        ) : item.length === 0 ? (
          <KeadaanKosong1 judul={cari ? 'Item tidak ditemukan' : 'Belum ada item'} keterangan={cari ? 'Coba kata kunci lain, mis. botol, kertas, atau kardus.' : 'Daftar harga komunitas Anda belum diisi.'} />
        ) : (
          item.map((i) => {
            const satuan = i.uom === 'PCS' ? 'pcs' : 'kg';
            const adaTarifPoin = i.uom !== 'PCS' && pointsPerKg > 0;
            const harga = i.currentPrice != null && i.currentPrice > 0 ? `${rupiah1(i.currentPrice)} / ${satuan}` : null;
            const pil = adaPoin ? (adaTarifPoin ? `${pointsPerKg.toLocaleString('id-ID')} pts / ${satuan}` : null) : harga;
            const titik = titikPer.get(i.id) ?? null;
            // Hanya item yang harganya pernah berubah yang bisa dibuka; item stabil tetap ringkas.
            const bisaBuka = !!titik && perubahanTerakhir(titik) !== null;
            const buka = bisaBuka && terbuka === i.id;
            const isiBaris = (
              <>
                <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 bg-langit-100 text-tinta-900">
                  <Package className="h-6 w-6" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-[3px]">
                  <span className="rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px] text-tinta-900">{i.sku}</span>
                  <span className="text-[15px] font-bold leading-[18px] text-tinta-900">{i.name}</span>
                  <span className="text-xs leading-[15px] text-tinta-500">
                    {CATALOG_CATEGORY_LABEL[i.category] ?? i.category} · {adaPoin && adaRupiah && harga ? harga : `per ${satuan}`}
                  </span>
                  {bisaBuka ? <LencanaTren1 titik={titik} /> : null}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className={pil ? 'rounded-full bg-limau-100 px-3 py-1.5 text-[13px] font-bold leading-4 text-hutan-900' : 'rounded-full bg-krem-200 px-3 py-1.5 text-[13px] font-bold leading-4 text-tinta-500'}>{pil ?? 'Belum ada harga'}</span>
                  {bisaBuka ? <ChevronDown className={cn('h-5 w-5 text-tinta-500 transition-transform motion-reduce:transition-none', buka && 'rotate-180')} aria-hidden="true" /> : null}
                </span>
              </>
            );
            return (
              <div key={i.id} className="flex flex-col gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5">
                {bisaBuka ? (
                  <button
                    type="button"
                    aria-expanded={buka}
                    aria-controls={`riwayat-${i.id}`}
                    onClick={() => setTerbuka(buka ? null : i.id)}
                    className="-m-1 flex min-h-[66px] items-center gap-3 rounded-r1-16 p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    {isiBaris}
                  </button>
                ) : (
                  <div className="flex min-h-[66px] items-center gap-3">{isiBaris}</div>
                )}
                {buka && titik ? (
                  <div id={`riwayat-${i.id}`}>
                    <RincianHarga1 titik={titik} satuan={satuan} />
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
