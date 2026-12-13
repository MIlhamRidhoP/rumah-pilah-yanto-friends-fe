'use client';

import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { formatNumber, formatRupiah } from '@/lib/format';
import { Lencana, PilihanBercari, SelUtama, TabelInteraktif, type FilterAktif, type KolomInteraktif, type OpsiPilihan, type StateTabelUrl } from '@/components/admin-1';
import { pesanGalat } from '../event/data';
import { PanelProduk } from './panel';
import { LABEL_STATUS_PRODUK, VARIAN_STATUS_PRODUK, type HalamanAdmin, type ProdukAdmin, type StatusProduk } from './data';

const SEMUA = 'ALL';
const OPSI_STATUS: OpsiPilihan[] = [
  { value: SEMUA, label: 'Semua' },
  { value: 'ACTIVE', label: 'Tayang' },
  { value: 'INACTIVE', label: 'Nonaktif' },
  { value: 'DRAFT', label: 'Draf' }
];
const OPSI_SUMBER: OpsiPilihan[] = [
  { value: SEMUA, label: 'Semua' },
  { value: 'true', label: 'Hasil olahan' },
  { value: 'false', label: 'Bukan hasil olahan' }
];

/**
 * Tab Produk (frame 290448, panel 292368, Nonaktifkan 292682). GET /admin/market/products (status, komunitasId, fromProcessing, search).
 * Parameter URL: pstatus, pkomunitas, psumber (awalan p supaya tidak bentrok dengan tabel pesanan). Aksi: Nonaktifkan atau Aktifkan kembali
 * dengan alasan; produk draf tidak bisa (BE 409, tombol nonaktif dengan keterangan).
 */
export function TabelProduk({ state, opsiKomunitas }: { state: StateTabelUrl; opsiKomunitas: OpsiPilihan[] }) {
  const api = useApi();
  const { status: sesi } = useSession();
  const statusFilter = state.param('pstatus') ?? SEMUA;
  const komunitasFilter = state.param('pkomunitas') ?? SEMUA;
  const sumberFilter = state.param('psumber') ?? SEMUA;
  const [pilihId, setPilihId] = React.useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin-pasar-produk', statusFilter, komunitasFilter, sumberFilter, state.cari, state.halaman, state.ukuranHalaman],
    queryFn: () =>
      api<HalamanAdmin<ProdukAdmin>>('/admin/market/products', {
        query: {
          status: statusFilter === SEMUA ? undefined : statusFilter,
          komunitasId: komunitasFilter === SEMUA ? undefined : komunitasFilter,
          fromProcessing: sumberFilter === SEMUA ? undefined : sumberFilter,
          search: state.cari.trim() || undefined,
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

  const filterAktif: FilterAktif[] = [
    ...(statusFilter !== SEMUA ? [{ kunci: 'pstatus', label: `Status: ${LABEL_STATUS_PRODUK[statusFilter as StatusProduk] ?? statusFilter}` }] : []),
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'pkomunitas', label: `Komunitas: ${opsiKomunitas.find((o) => o.value === komunitasFilter)?.label ?? '…'}` }] : []),
    ...(sumberFilter !== SEMUA ? [{ kunci: 'psumber', label: `Sumber: ${OPSI_SUMBER.find((o) => o.value === sumberFilter)?.label}` }] : [])
  ];

  const kolom: KolomInteraktif<ProdukAdmin>[] = [
    {
      id: 'produk',
      label: 'Produk',
      tetap: true,
      lebar: 'flex-[2] min-w-[200px]',
      render: (p) => <SelUtama judul={p.name} keterangan={`${p.ownerType === 'ANGGOTA' ? 'Anggota' : 'Komunitas'}: ${p.ownerName ?? '—'}`} />
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'w-[144px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">{p.komunitasName}</p> },
    { id: 'harga', label: 'Harga', lebar: 'w-[120px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">Rp {formatRupiah(p.price)}/{p.unit}</p> },
    { id: 'stok', label: 'Stok', lebar: 'w-[80px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">{formatNumber(p.stock)}</p> },
    {
      id: 'sumber',
      label: 'Sumber',
      lebar: 'w-[120px] shrink-0',
      defaultVisible: false,
      render: (p) => <p className="text-xs text-tinta-700">{p.fromProcessing ? 'Hasil olahan' : 'Bukan olahan'}</p>
    },
    { id: 'status', label: 'Status', lebar: 'w-[104px] shrink-0', render: (p) => <Lencana varian={VARIAN_STATUS_PRODUK[p.status]}>{LABEL_STATUS_PRODUK[p.status]}</Lencana> }
  ];

  return (
    <>
      <TabelInteraktif
        idTabel="admin-pasar-produk"
        labelTabel="Daftar produk Pasar"
        kolom={kolom}
        baris={items}
        kunci={(p) => p.id}
        labelBaris={(p) => `Produk ${p.name}, ${p.komunitasName}`}
        state={state}
        total={total}
        memuat={query.isPending}
        galat={query.isError && !query.data ? pesanGalat(query.error, 'Produk gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
        onCobaLagi={() => void query.refetch()}
        kosong={{ judul: 'Tidak ada produk', keterangan: 'Tidak ada produk yang cocok dengan filter ini.' }}
        cari={{ label: 'Cari produk, komunitas, atau pemilik', placeholder: 'Cari produk, komunitas, atau pemilik' }}
        filter={
          <>
            <PilihanBercari label="Status" opsi={OPSI_STATUS} nilai={statusFilter} onUbah={(v) => state.aturParam({ pstatus: v === SEMUA ? undefined : v })} />
            <PilihanBercari
              label="Komunitas"
              opsi={opsiKomunitas}
              nilai={komunitasFilter}
              onUbah={(v) => state.aturParam({ pkomunitas: v === SEMUA ? undefined : v })}
              placeholderCari="Ketik nama komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
            <PilihanBercari label="Sumber" opsi={OPSI_SUMBER} nilai={sumberFilter} onUbah={(v) => state.aturParam({ psumber: v === SEMUA ? undefined : v })} />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => state.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => state.aturUlang(['pstatus', 'pkomunitas', 'psumber'])}
        kunciDipilih={pilihId}
        onPilih={(p) => setPilihId(p.id)}
        pintasan={{ buka: (p) => setPilihId(p.id) }}
        satuan="produk"
      />
      <PanelProduk
        produk={dipilih}
        onTutup={() => setPilihId(null)}
        navigasi={{
          posisi: indeks >= 0 ? `${formatNumber((state.halaman - 1) * state.ukuranHalaman + indeks + 1)} dari ${formatNumber(total)} produk` : '',
          onSebelumnya: indeks > 0 ? () => pindah(-1) : undefined,
          onBerikutnya: indeks >= 0 && indeks < items.length - 1 ? () => pindah(1) : undefined
        }}
      />
    </>
  );
}
