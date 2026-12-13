'use client';

import { Suspense, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { formatNumber, formatRupiah } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import { cn } from '@/lib/utils';
import { JudulHalaman, KartuRingkasan, KeadaanGagal, Lencana, MemuatRingkasan, Tombol, useStateTabelUrl } from '@/components/admin-1';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { pesanGalat, useDaftarKomunitas } from '../event/data';
import {
  LABEL_STATUS_PESANAN,
  URUT_STATUS,
  WARNA_STATUS,
  labelUmurJam,
  terlambat,
  useRingkasanPasar,
  type HalamanAdmin,
  type PesananAdmin,
  type RingkasanPasar,
  type StatusPesanan
} from './data';
import { TabelPesanan } from './tabel-pesanan';
import { TabelProduk } from './tabel-produk';

/**
 * Pasar Admin 1.0 (section 150473): Normal 162504 (tab Ringkasan/Pesanan/Produk), Produk 290448, panel pesanan 290973, panel produk 292368,
 * Nonaktifkan 292682, tablet 292996, Admin Wilayah 235530. Admin memantau pesanan dan hanya memoderasi produk (nonaktif/aktif kembali
 * dengan alasan); status pesanan tidak diubah. Periode dari filter header (`?dari=&sampai=`; kosong = bulan berjalan di ringkasan).
 * Data: GET /admin/market/summary, /orders, /products. Parameter URL: tab, status, komunitas (pesanan); pstatus, pkomunitas, psumber, pq (produk).
 * Beda dari frame: kartu komunitas tidak punya angka Produk Tayang per komunitas (BE tidak memberi), tabel pesanan tanpa kotak cari
 * (BE tidak punya parameter cari pesanan), irisan donat memakai token Warna 1.0 terdekat.
 */
type Tab = 'ringkasan' | 'pesanan' | 'produk';
const TAB: { id: Tab; label: string }[] = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'pesanan', label: 'Pesanan' },
  { id: 'produk', label: 'Produk' }
];
const SEMUA = 'ALL';

export default function PasarPage() {
  // useSearchParams (state tabel, tab, periode di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Pasar />
    </Suspense>
  );
}

function Donat({ data, total, label }: { data: { status: StatusPesanan; jumlah: number }[]; total: number; label: string }) {
  const R = 54;
  const K = 2 * Math.PI * R;
  let awal = 0;
  return (
    <div className="relative h-[140px] w-[140px] shrink-0">
      <svg viewBox="0 0 140 140" role="img" aria-label={label} className="h-full w-full -rotate-90">
        <circle cx="70" cy="70" r={R} fill="none" strokeWidth="22" className="stroke-krem-50" />
        {total > 0
          ? data
              .filter((d) => d.jumlah > 0)
              .map((d) => {
                const panjang = (d.jumlah / total) * K;
                const el = (
                  <circle
                    key={d.status}
                    cx="70"
                    cy="70"
                    r={R}
                    fill="none"
                    strokeWidth="22"
                    strokeDasharray={`${panjang} ${K - panjang}`}
                    strokeDashoffset={-awal}
                    className={WARNA_STATUS[d.status].irisan}
                  />
                );
                awal += panjang;
                return el;
              })
          : null}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[28px] font-bold leading-[34px] text-hutan-900">{formatNumber(total)}</span>
    </div>
  );
}

function Pasar() {
  const api = useApi();
  const qc = useQueryClient();
  const { status: sesi } = useSession();
  const { dari, sampai } = usePeriode();
  const statePesanan = useStateTabelUrl({ ukuranHalaman: 8 });
  const stateProduk = useStateTabelUrl({ awalan: 'pr', ukuranHalaman: 8 });
  const tabParam = statePesanan.param('tab');
  const tab: Tab = tabParam === 'pesanan' || tabParam === 'produk' ? tabParam : 'ringkasan';
  const komunitasFilter = statePesanan.param('komunitas') ?? SEMUA;
  const statusPesanan = statePesanan.param('status');

  const ringkasan = useRingkasanPasar(dari, sampai);
  const daftar = useDaftarKomunitas();
  const opsiKomunitas = useMemo(() => [{ value: SEMUA, label: 'Semua' }, ...(daftar.data?.items ?? []).map((k) => ({ value: k.id, label: k.name }))], [daftar.data]);

  // KPI "Menunggu > 2 hari": dihitung dari pesanan menunggu (maks 100 terlama). Bila lebih dari 100, angka ditandai batas bawah.
  const menunggu = useQuery({
    queryKey: ['admin-pasar-menunggu', komunitasFilter, dari, sampai],
    queryFn: () =>
      api<HalamanAdmin<PesananAdmin>>('/admin/market/orders', {
        query: { status: 'PENDING', sort: 'umur', page: 1, pageSize: 100, komunitasId: komunitasFilter === SEMUA ? undefined : komunitasFilter, dateFrom: dari || undefined, dateTo: sampai || undefined }
      }),
    enabled: sesi === 'authenticated'
  });

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Pasar
        </nav>
      }
      judul="Pasar"
      subjudul={`Pantau Pasar lintas komunitas, ${dari || sampai ? labelPeriode(dari, sampai) : 'bulan ini'}. Admin dapat menonaktifkan produk bermasalah.`}
      aksi={
        <Tombol
          onClick={() => {
            void qc.invalidateQueries({ queryKey: ['admin-pasar-ringkasan'] });
            void qc.invalidateQueries({ queryKey: ['admin-pasar-pesanan'] });
            void qc.invalidateQueries({ queryKey: ['admin-pasar-produk'] });
            void qc.invalidateQueries({ queryKey: ['admin-pasar-menunggu'] });
          }}
        >
          Muat ulang
        </Tombol>
      }
    />
  );

  const segmen = (
    <div role="tablist" aria-label="Bagian Pasar" className="flex w-fit gap-1 rounded-[14px] bg-krem-50 p-1">
      {TAB.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          onClick={() => statePesanan.aturParam({ tab: t.id === 'ringkasan' ? undefined : t.id })}
          className={cn(
            'flex h-11 items-center justify-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
            tab === t.id ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-700 hover:bg-krem-200'
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );

  if (tab === 'produk') {
    return (
      <>
        {judul}
        {segmen}
        <TabelProduk state={stateProduk} opsiKomunitas={opsiKomunitas} />
      </>
    );
  }
  if (tab === 'pesanan') {
    return (
      <>
        {judul}
        {segmen}
        <TabelPesanan state={statePesanan} ringkas={false} dateFrom={dari} dateTo={sampai} opsiKomunitas={opsiKomunitas} />
      </>
    );
  }

  if (ringkasan.isPending) {
    return (
      <>
        {judul}
        {segmen}
        <p className="sr-only" role="status">
          Memuat ringkasan Pasar…
        </p>
        <MemuatRingkasan jumlah={4} />
      </>
    );
  }
  if (ringkasan.isError || !ringkasan.data) {
    return (
      <>
        {judul}
        {segmen}
        <KeadaanGagal keterangan={pesanGalat(ringkasan.error, 'Ringkasan Pasar belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void ringkasan.refetch()} />
      </>
    );
  }
  const d: RingkasanPasar = ringkasan.data;
  const kom = komunitasFilter === SEMUA ? null : d.perKomunitas.find((k) => k.komunitasId === komunitasFilter);
  const hitung: Record<StatusPesanan, number> = kom
    ? { PENDING: kom.menunggu, CONFIRMED: kom.diproses, COMPLETED: kom.selesai, REJECTED: kom.ditolak, CANCELLED: kom.dibatalkan }
    : { PENDING: d.perStatus.PENDING.jumlah, CONFIRMED: d.perStatus.CONFIRMED.jumlah, COMPLETED: d.perStatus.COMPLETED.jumlah, REJECTED: d.perStatus.REJECTED.jumlah, CANCELLED: d.perStatus.CANCELLED.jumlah };
  const totalPesanan = URUT_STATUS.reduce((a, s) => a + hitung[s], 0);
  const nilaiSelesai = kom ? kom.nilaiSelesai : d.perStatus.COMPLETED.nilai;
  const jumlahTerlambat = (menunggu.data?.items ?? []).filter((p) => terlambat(p.ageHours)).length;
  const terlama = d.menungguTerlama;
  const maksNilai = Math.max(1, ...d.perKomunitas.map((k) => k.nilaiSelesai));
  const statusAktif = statusPesanan ?? 'PENDING';

  return (
    <>
      {judul}
      {segmen}

      <div className="flex flex-wrap items-start gap-6">
        <KartuRingkasan nada="gelap" judul="Nilai pesanan selesai" nilai={`Rp ${formatRupiah(nilaiSelesai)}`} keterangan={`${formatNumber(hitung.COMPLETED)} pesanan selesai`} />
        <KartuRingkasan judul="Pesanan periode" nilai={formatNumber(totalPesanan)} keterangan={`${formatNumber(hitung.PENDING + hitung.CONFIRMED)} masih berjalan`} />
        <KartuRingkasan judul="Produk Tayang" nilai={formatNumber(d.produkAktif)} keterangan="produk aktif di Pasar" />
        <KartuRingkasan
          judul="Menunggu > 2 hari"
          nilai={menunggu.isPending ? '…' : `${(menunggu.data?.total ?? 0) > 100 ? '≥ ' : ''}${formatNumber(jumlahTerlambat)}`}
          keterangan={terlama ? `Terlama ${labelUmurJam(terlama.ageHours)}, ${terlama.komunitasName}` : 'tidak ada pesanan menunggu'}
        />
      </div>

      {d.perKomunitas.length > 0 ? (
        <>
          <p className="text-xs text-tinta-700">Klik kartu komunitas untuk menyaring tabel dan donat; pilihan tampil sebagai chip di atas tabel.</p>
          <ul className="grid grid-cols-1 gap-6 min-[1200px]:grid-cols-2">
            {d.perKomunitas.map((k) => {
              const aktif = komunitasFilter === k.komunitasId;
              return (
                <li key={k.komunitasId}>
                  <button
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => statePesanan.aturParam({ komunitas: aktif ? undefined : k.komunitasId })}
                    className={cn(
                      'flex w-full flex-col gap-3 rounded-r1-20 bg-kartu p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                      aktif && 'ring-2 ring-hutan-700'
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold text-hutan-900">{k.komunitasName}</span>
                      <Lencana varian={k.menunggu > 0 ? 'peringatan' : 'sukses'}>{k.menunggu > 0 ? `${formatNumber(k.menunggu)} menunggu` : 'Lancar'}</Lencana>
                    </span>
                    <span className="text-[28px] font-bold leading-[34px] text-hutan-900">Rp {formatRupiah(k.nilaiSelesai)}</span>
                    <span className="text-xs text-tinta-700">nilai pesanan selesai</span>
                    <span className="h-2 w-full rounded bg-krem-50" aria-hidden="true">
                      <span className="block h-2 rounded bg-hutan-700" style={{ width: `${Math.max(2, (k.nilaiSelesai / maksNilai) * 100)}%` }} />
                    </span>
                    <span className="flex gap-3">
                      {[
                        [k.selesai, 'Selesai'],
                        [k.diproses, 'Diproses'],
                        [k.menunggu, 'Menunggu']
                      ].map(([n, l]) => (
                        <span key={l} className="flex flex-1 flex-col gap-0.5">
                          <span className="text-lg font-bold leading-[22px] text-tinta-900">{formatNumber(n as number)}</span>
                          <span className="text-xs text-tinta-700">{l}</span>
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      <div className="flex flex-col items-start gap-6 min-[1200px]:flex-row">
        <section aria-label="Pesanan menunggu" className="flex w-full min-w-0 flex-1 flex-col gap-4">
          <h2 className="text-lg font-bold text-hutan-900">{statusAktif === 'PENDING' ? 'Pesanan menunggu, terlama di atas' : 'Pesanan'}</h2>
          <TabelPesanan state={statePesanan} ringkas dateFrom={dari} dateTo={sampai} opsiKomunitas={opsiKomunitas} />
        </section>
        <section aria-label="Status pesanan" className="flex w-full flex-col gap-3 rounded-r1-20 bg-kartu p-5 min-[1200px]:w-[312px] min-[1200px]:shrink-0">
          <h2 className="text-lg font-bold text-hutan-900">Status pesanan</h2>
          <p className="text-xs text-tinta-700">{formatNumber(totalPesanan)} pesanan periode ini. Klik baris untuk menyaring tabel.</p>
          <Donat data={URUT_STATUS.map((s) => ({ status: s, jumlah: hitung[s] }))} total={totalPesanan} label={`Status pesanan: ${URUT_STATUS.map((s) => `${LABEL_STATUS_PESANAN[s]} ${hitung[s]}`).join(', ')}`} />
          <ul className="flex flex-col gap-1">
            {URUT_STATUS.map((s) => {
              const aktif = statusAktif === s;
              return (
                <li key={s}>
                  <button
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => statePesanan.aturParam({ status: s === 'PENDING' ? undefined : s })}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2 rounded-r1-12 px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                      aktif ? 'bg-daun-100 font-semibold text-hutan-900' : 'text-tinta-900 hover:bg-krem-50'
                    )}
                  >
                    <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', WARNA_STATUS[s].titik)} aria-hidden="true" />
                    <span className="flex-1 text-left">{LABEL_STATUS_PESANAN[s]}</span>
                    <span className="font-bold">{formatNumber(hitung[s])}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
