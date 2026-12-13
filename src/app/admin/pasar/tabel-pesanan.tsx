'use client';

import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { formatNumber, formatRupiah } from '@/lib/format';
import {
  DialogEkspor,
  Lencana,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  type FilterAktif,
  type KolomInteraktif,
  type OpsiPilihan,
  type StateTabelUrl
} from '@/components/admin-1';
import { labelPeriode } from '@/lib/periode';
import { pesanGalat, tanggalSingkat } from '../event/data';
import { PanelPesanan } from './panel';
import {
  LABEL_STATUS_PESANAN,
  URUT_STATUS,
  VARIAN_STATUS_PESANAN,
  labelUmurJam,
  terlambat,
  type HalamanAdmin,
  type PesananAdmin,
  type StatusPesanan
} from './data';

const SEMUA = 'ALL';
export const BATAS_BARIS_EKSPOR = 10000;

/**
 * Tabel pesanan Pasar (frame 163215 di Ringkasan: "Pesanan menunggu, terlama di atas"; tab Pesanan 162504). GET /admin/market/orders
 * (status, komunitasId, dateFrom, dateTo, sort=umur|terbaru, paginasi). BE tidak punya parameter cari untuk pesanan, jadi kotak cari
 * frame ("Cari pembeli, nomor pesanan, atau produk") tidak ditampilkan (BUTUH BE). Admin hanya membaca pesanan.
 * `ringkas`: bawaan status Menunggu dan terlama di atas; selain itu semua status, terbaru di atas.
 */
export function TabelPesanan({
  state,
  ringkas,
  dateFrom,
  dateTo,
  opsiKomunitas
}: {
  state: StateTabelUrl;
  ringkas: boolean;
  dateFrom: string;
  dateTo: string;
  opsiKomunitas: OpsiPilihan[];
}) {
  const api = useApi();
  const { status: sesi } = useSession();
  const statusFilter = state.param('status') ?? (ringkas ? 'PENDING' : SEMUA);
  const komunitasFilter = state.param('komunitas') ?? SEMUA;
  const [pilihId, setPilihId] = React.useState<string | null>(null);
  const [eksporBuka, setEksporBuka] = React.useState(false);
  const urutUmur = state.urut ? state.urut.kolom === 'umur' && state.urut.arah === 'asc' : statusFilter === 'PENDING';
  const sort = urutUmur ? 'umur' : 'terbaru';

  const query = useQuery({
    queryKey: ['admin-pasar-pesanan', statusFilter, komunitasFilter, dateFrom, dateTo, sort, state.halaman, state.ukuranHalaman],
    queryFn: () =>
      api<HalamanAdmin<PesananAdmin>>('/admin/market/orders', {
        query: {
          status: statusFilter === SEMUA ? undefined : statusFilter,
          komunitasId: komunitasFilter === SEMUA ? undefined : komunitasFilter,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          sort,
          page: state.halaman,
          pageSize: state.ukuranHalaman
        }
      }),
    enabled: sesi === 'authenticated',
    placeholderData: keepPreviousData
  });
  const items = React.useMemo(() => query.data?.items ?? [], [query.data]);
  const total = query.data?.total ?? 0;
  const indeks = pilihId ? items.findIndex((p) => p.id === pilihId) : -1;
  const dipilih = indeks >= 0 ? items[indeks] : null;
  const pindah = (arah: -1 | 1) => {
    const t = items[indeks + arah];
    if (t) setPilihId(t.id);
  };

  const opsiStatus: OpsiPilihan[] = [{ value: SEMUA, label: 'Semua' }, ...URUT_STATUS.map((s) => ({ value: s, label: LABEL_STATUS_PESANAN[s] }))];
  const namaKomunitas = opsiKomunitas.find((o) => o.value === komunitasFilter)?.label ?? '…';
  const bawaanStatus = ringkas ? 'PENDING' : SEMUA;
  const filterAktif: FilterAktif[] = [
    ...(statusFilter !== SEMUA ? [{ kunci: 'status', label: `Status: ${LABEL_STATUS_PESANAN[statusFilter as StatusPesanan] ?? statusFilter}` }] : []),
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas}` }] : [])
  ];
  // Di Ringkasan status "Semua" harus eksplisit karena bawaannya Menunggu.
  const ubahStatus = (v: string) => state.aturParam({ status: v === bawaanStatus ? undefined : v });

  const kolom: KolomInteraktif<PesananAdmin>[] = [
    {
      id: 'pesanan',
      label: 'Pesanan',
      tetap: true,
      lebar: 'flex-[2] min-w-[180px]',
      render: (p) => <SelUtama judul={p.buyerName} keterangan={p.orderNumber} />
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'w-[144px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">{p.komunitasName}</p> },
    { id: 'nilai', label: 'Nilai', lebar: 'w-[96px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">Rp {formatRupiah(p.total)}</p> },
    {
      id: 'umur',
      label: 'Umur',
      sortable: true,
      lebar: 'w-[88px] shrink-0',
      render: (p) =>
        p.ageHours === null ? (
          <p className="text-xs text-tinta-700">—</p>
        ) : (
          <Lencana varian={terlambat(p.ageHours) ? 'bahaya' : 'netral'} className={terlambat(p.ageHours) ? undefined : 'text-tinta-700'}>
            {labelUmurJam(p.ageHours)}
          </Lencana>
        )
    },
    {
      id: 'status',
      label: 'Status',
      lebar: 'w-[120px] shrink-0',
      defaultVisible: !ringkas,
      render: (p) => <Lencana varian={VARIAN_STATUS_PESANAN[p.status]}>{LABEL_STATUS_PESANAN[p.status]}</Lencana>
    },
    { id: 'dibuat', label: 'Dibuat', lebar: 'w-[112px] shrink-0', defaultVisible: !ringkas, render: (p) => <p className="text-xs text-tinta-700">{tanggalSingkat(p.createdAt)}</p> }
  ];

  return (
    <>
      <TabelInteraktif
        idTabel={ringkas ? 'admin-pasar-pesanan-ringkas' : 'admin-pasar-pesanan'}
        labelTabel={ringkas ? 'Pesanan menunggu, terlama di atas' : 'Daftar pesanan Pasar'}
        kolom={kolom}
        baris={items}
        kunci={(p) => p.id}
        labelBaris={(p) => `Pesanan ${p.orderNumber}, ${p.buyerName}`}
        state={state}
        total={total}
        memuat={query.isPending}
        galat={query.isError && !query.data ? pesanGalat(query.error, 'Pesanan gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
        onCobaLagi={() => void query.refetch()}
        kosong={{ judul: 'Tidak ada pesanan', keterangan: 'Tidak ada pesanan yang cocok dengan filter ini.' }}
        // BUTUH BE: sengaja TANPA prop `cari`. GET /admin/market/orders tidak punya parameter search, jadi kotak cari frame ("Cari pembeli, nomor
        // pesanan, atau produk") tidak ditampilkan; menyaring di klien hanya akan menyaring satu halaman dan menyesatkan.
        filter={
          <>
            <PilihanBercari label="Status" opsi={opsiStatus} nilai={statusFilter} onUbah={ubahStatus} />
            <PilihanBercari
              label="Komunitas"
              opsi={opsiKomunitas}
              nilai={komunitasFilter}
              onUbah={(v) => state.aturParam({ komunitas: v === SEMUA ? undefined : v })}
              placeholderCari="Ketik nama komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => (k === 'status' ? state.aturParam({ status: bawaanStatus === SEMUA ? undefined : SEMUA }) : state.aturParam({ [k]: undefined }))}
        onHapusSemuaFilter={() => state.aturParam({ status: bawaanStatus === SEMUA ? undefined : SEMUA, komunitas: undefined })}
        aksiBar={
          <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
            Ekspor
          </Tombol>
        }
        kunciDipilih={pilihId}
        onPilih={(p) => setPilihId(p.id)}
        pintasan={{ buka: (p) => setPilihId(p.id) }}
        satuan={`pesanan, ${sort === 'umur' ? 'terlama' : 'terbaru'} dulu`}
      />
      <p className="-mt-3 text-xs text-tinta-700">Klik baris untuk membuka panel pesanan. Admin tidak mengubah pesanan; tindak lanjut lewat Pengurus.</p>
      <PanelPesanan
        pesanan={dipilih}
        onTutup={() => setPilihId(null)}
        navigasi={{
          posisi: indeks >= 0 ? `${formatNumber((state.halaman - 1) * state.ukuranHalaman + indeks + 1)} dari ${formatNumber(total)} pesanan` : '',
          onSebelumnya: indeks > 0 ? () => pindah(-1) : undefined,
          onBerikutnya: indeks >= 0 && indeks < items.length - 1 ? () => pindah(1) : undefined
        }}
      />
      <DialogEkspor
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        judul="Ekspor pesanan Pasar"
        objek="Pesanan sesuai filter yang sedang aktif"
        url="/reports/export"
        params={{
          bagian: 'pasar-pesanan',
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          komunitasId: komunitasFilter === SEMUA ? undefined : komunitasFilter,
          status: statusFilter === SEMUA ? undefined : statusFilter
        }}
        selaluKirimFormat
        ringkasan={[
          { label: 'Status', nilai: statusFilter === SEMUA ? 'Semua' : (LABEL_STATUS_PESANAN[statusFilter as StatusPesanan] ?? statusFilter) },
          { label: 'Komunitas', nilai: komunitasFilter === SEMUA ? 'Semua' : namaKomunitas },
          { label: 'Periode', nilai: labelPeriode(dateFrom, dateTo) },
          { label: 'Jumlah', nilai: `${formatNumber(total)} pesanan` }
        ]}
        jumlah={total}
        batas={BATAS_BARIS_EKSPOR}
        satuan="pesanan"
        onSelesai={(h) => tampilkanToastBerhasil('Ekspor pesanan selesai', h.jumlah != null ? `${formatNumber(h.jumlah)} pesanan. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.')}
      />
    </>
  );
}
