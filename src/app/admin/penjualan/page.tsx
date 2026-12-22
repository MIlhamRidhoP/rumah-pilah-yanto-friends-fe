'use client';

import { Suspense, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { isSuperAdminUser } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { formatNumber, formatRupiah } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import {
  DialogEkspor,
  JudulHalaman,
  KartuRingkasan,
  KeadaanGagal,
  KeadaanKosong,
  Lencana,
  MemuatTabel,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif,
  type OpsiPilihan
} from '@/components/admin-1';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { pesanGalat, tanggalSingkat, useDaftarKomunitas } from '../event/data';
import { LABEL_JALUR, LABEL_STATUS_JUAL, VARIAN_STATUS_JUAL, useLaporanPenjualan, type HalamanPenjualan, type PenjualanAdmin } from './data';
import { PanelPenjualan } from './panel';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/**
 * Penjualan Admin 1.0 (section 296299): Normal 296300, panel 297540, Batal 297145, Ekspor 296717, Memuat/Kosong/Gagal 297973/298224/298438,
 * Admin Wilayah 300364, tablet 299014. Admin hanya memantau dan membatalkan beralasan; tidak ada "Catat penjualan" (dicatat Pengurus/Petugas).
 * Data: GET /admin/sales (komunitasId, channel, status, dateFrom, dateTo, search; ringkasan penjualan aktif), /reports/sales, detail dan batal lewat
 * /komunitas/:id/sales/:saleId[/cancel]. Parameter URL: komunitas, jalur, status, q, urut, hal. Periode dari filter header. Ekspor memakai
 * /reports/export bagian penjualan (filter jalur dan status belum didukung ekspor BE, jadi tidak ikut terkirim).
 */
const SEMUA = 'ALL';
const UKURAN = 10;
const BATAS_EKSPOR = 10000;
const OPSI_JALUR: OpsiPilihan[] = [{ value: SEMUA, label: 'Semua' }, ...(Object.entries(LABEL_JALUR).map(([value, label]) => ({ value, label })))];
const OPSI_STATUS: OpsiPilihan[] = [{ value: SEMUA, label: 'Semua' }, ...(Object.entries(LABEL_STATUS_JUAL).map(([value, label]) => ({ value, label })))];

export default function PenjualanPage() {
  // useSearchParams (state tabel dan periode di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Penjualan />
    </Suspense>
  );
}

function Penjualan() {
  const api = useApi();
  const { data: session } = useSession();
  const status = useStatusSesiStabil();
  const { dari, sampai } = usePeriode();
  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN });
  const komunitasFilter = tabel.param('komunitas') ?? SEMUA;
  const jalurFilter = tabel.param('jalur') ?? SEMUA;
  const statusFilter = tabel.param('status') ?? SEMUA;
  const [pilihId, setPilihId] = useState<string | null>(null);
  const [eksporBuka, setEksporBuka] = useState(false);
  const komunitasId = komunitasFilter === SEMUA ? undefined : komunitasFilter;

  const daftar = useDaftarKomunitas();
  const opsiKomunitas: OpsiPilihan[] = useMemo(() => [{ value: SEMUA, label: 'Semua' }, ...(daftar.data?.items ?? []).map((k) => ({ value: k.id, label: k.name }))], [daftar.data]);
  const laporan = useLaporanPenjualan(dari, sampai, komunitasId);

  const query = useQuery({
    queryKey: ['admin-penjualan', komunitasId ?? null, jalurFilter, statusFilter, dari, sampai, tabel.cari, tabel.halaman],
    queryFn: () =>
      api<HalamanPenjualan>('/admin/sales', {
        query: {
          komunitasId,
          channel: jalurFilter === SEMUA ? undefined : jalurFilter,
          status: statusFilter === SEMUA ? undefined : statusFilter,
          dateFrom: dari || undefined,
          dateTo: sampai || undefined,
          search: tabel.cari.trim() || undefined,
          page: tabel.halaman,
          pageSize: UKURAN
        }
      }),
    enabled: status === 'authenticated',
    placeholderData: keepPreviousData
  });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const total = query.data?.total ?? 0;
  const indeks = pilihId ? items.findIndex((p) => p.id === pilihId) : -1;
  const dipilih = indeks >= 0 ? items[indeks] : null;
  const pindah = (arah: -1 | 1) => {
    const t = items[indeks + arah];
    if (t) setPilihId(t.id);
  };
  const namaKomunitas = opsiKomunitas.find((o) => o.value === komunitasFilter)?.label ?? '…';

  const filterAktif: FilterAktif[] = [
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas}` }] : []),
    ...(jalurFilter !== SEMUA ? [{ kunci: 'jalur', label: `Jalur: ${OPSI_JALUR.find((o) => o.value === jalurFilter)?.label ?? jalurFilter}` }] : []),
    ...(statusFilter !== SEMUA ? [{ kunci: 'status', label: `Status: ${OPSI_STATUS.find((o) => o.value === statusFilter)?.label ?? statusFilter}` }] : [])
  ];

  const kolom: KolomInteraktif<PenjualanAdmin>[] = [
    {
      id: 'pembeli',
      label: 'Penjualan',
      tetap: true,
      lebar: 'flex-[2] min-w-[200px]',
      render: (p) => <SelUtama judul={p.buyerName} keterangan={`${tanggalSingkat(p.soldAt)} · ${LABEL_JALUR[p.channel]}`} />
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'w-[144px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">{p.komunitasName}</p> },
    { id: 'berat', label: 'Berat', lebar: 'w-[88px] shrink-0', render: (p) => <p className="text-sm text-tinta-900">{new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(p.totalKg)} kg</p> },
    { id: 'nilai', label: 'Nilai', lebar: 'w-[112px] shrink-0', render: (p) => <p className="text-sm font-semibold text-tinta-900">Rp {formatRupiah(p.totalValue)}</p> },
    { id: 'oleh', label: 'Dicatat oleh', lebar: 'w-[128px] shrink-0', defaultVisible: false, render: (p) => <p className="text-sm text-tinta-900">{p.dicatatOleh ?? '—'}</p> },
    { id: 'status', label: 'Status', lebar: 'w-[104px] shrink-0', render: (p) => <Lencana varian={VARIAN_STATUS_JUAL[p.status]}>{LABEL_STATUS_JUAL[p.status]}</Lencana> }
  ];

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Penjualan
        </nav>
      }
      judul="Penjualan"
      subjudul={`Penjualan sampah terpilah ${isSuperAdminUser(session?.user) ? 'semua komunitas' : 'komunitas di wilayah Anda'}, ${dari || sampai ? labelPeriode(dari, sampai) : 'semua periode'}. Admin dapat membatalkan dengan alasan.`}
    />
  );

  if (status === 'loading' || (query.isPending && !query.data)) {
    return (
      <>
        {judul}
        <p className="sr-only" role="status">
          Memuat penjualan…
        </p>
        <MemuatTabel label="Memuat penjualan" />
      </>
    );
  }
  if (query.isError && !query.data) {
    return (
      <>
        {judul}
        <KeadaanGagal keterangan={pesanGalat(query.error, 'Penjualan belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void query.refetch()} />
      </>
    );
  }
  const ringkasan = query.data?.ringkasan;
  const tanpaFilter = filterAktif.length === 0 && !tabel.cari && !dari && !sampai;
  if (tanpaFilter && total === 0) {
    return (
      <>
        {judul}
        <KeadaanKosong judul="Belum ada penjualan" keterangan="Penjualan yang dicatat Pengurus dan Petugas komunitas akan tampil di sini." />
      </>
    );
  }
  const lap = laporan.data;
  const maks = Math.max(1, ...(lap?.perKomunitas ?? []).map((k) => k.nilai));

  return (
    <>
      {judul}
      <div className="flex flex-wrap items-start gap-6">
        <KartuRingkasan nada="gelap" judul="Nilai penjualan" nilai={`Rp ${formatRupiah(ringkasan?.totalValue ?? 0)}`} keterangan="penjualan aktif" />
        <KartuRingkasan judul="Penjualan" nilai={formatNumber(ringkasan?.penjualan ?? 0)} keterangan="tidak termasuk yang dibatalkan" />
        <KartuRingkasan judul="Berat terjual" nilai={`${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(ringkasan?.totalKg ?? 0)} kg`} keterangan="sampah terpilah" />
        <KartuRingkasan judul="Komunitas" nilai={lap ? formatNumber(lap.perKomunitas.length) : '—'} keterangan="menjual pada periode ini" />
      </div>

      {lap && lap.perKomunitas.length > 0 ? (
        <section aria-label="Nilai per komunitas" className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-5">
          <h2 className="text-lg font-bold text-hutan-900">Nilai per komunitas</h2>
          <ul className="flex flex-col">
            {lap.perKomunitas.slice(0, 5).map((k) => (
              <li key={k.komunitasId} className="flex min-h-11 items-center gap-3">
                <span className="w-40 shrink-0 truncate text-sm font-semibold text-tinta-900">{k.name}</span>
                <span className="h-2 min-w-0 flex-1 rounded-full bg-krem-50" aria-hidden="true">
                  <span className="block h-2 rounded-full bg-hutan-700" style={{ width: `${Math.max(2, (k.nilai / maks) * 100)}%` }} />
                </span>
                <span className="w-32 shrink-0 text-right text-sm font-semibold text-tinta-900">Rp {formatRupiah(k.nilai)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <TabelInteraktif
        idTabel="admin-penjualan"
        labelTabel="Daftar penjualan"
        kolom={kolom}
        baris={items}
        kunci={(p) => p.id}
        labelBaris={(p) => `Penjualan ke ${p.buyerName}, ${p.komunitasName}`}
        state={tabel}
        total={total}
        memuat={query.isFetching && !query.data}
        galat={query.isError ? pesanGalat(query.error, 'Penjualan gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
        onCobaLagi={() => void query.refetch()}
        kosong={{ judul: 'Tidak ada penjualan', keterangan: 'Tidak ada penjualan yang cocok dengan filter ini.' }}
        cari={{ label: 'Cari pembeli, catatan, atau komunitas', placeholder: 'Cari pembeli, catatan, atau komunitas' }}
        filter={
          <>
            <PilihanBercari
              label="Komunitas"
              opsi={opsiKomunitas}
              nilai={komunitasFilter}
              onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v })}
              placeholderCari="Ketik nama komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
            <PilihanBercari label="Jalur" opsi={OPSI_JALUR} nilai={jalurFilter} onUbah={(v) => tabel.aturParam({ jalur: v === SEMUA ? undefined : v })} />
            <PilihanBercari label="Status" opsi={OPSI_STATUS} nilai={statusFilter} onUbah={(v) => tabel.aturParam({ status: v === SEMUA ? undefined : v })} />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(['komunitas', 'jalur', 'status'])}
        aksiBar={
          <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
            Ekspor
          </Tombol>
        }
        kunciDipilih={pilihId}
        onPilih={(p) => setPilihId(p.id)}
        pintasan={{ buka: (p) => setPilihId(p.id) }}
        satuan="penjualan, terbaru dulu"
      />

      <PanelPenjualan
        penjualan={dipilih}
        onTutup={() => setPilihId(null)}
        navigasi={{
          posisi: indeks >= 0 ? `${formatNumber((tabel.halaman - 1) * UKURAN + indeks + 1)} dari ${formatNumber(total)} penjualan` : '',
          onSebelumnya: indeks > 0 ? () => pindah(-1) : undefined,
          onBerikutnya: indeks >= 0 && indeks < items.length - 1 ? () => pindah(1) : undefined
        }}
      />

      <DialogEkspor
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        judul="Ekspor penjualan"
        objek="Penjualan sesuai periode dan komunitas yang aktif"
        url="/reports/export"
        params={{ bagian: 'penjualan', rincian: 'komunitas', dateFrom: dari || undefined, dateTo: sampai || undefined, komunitasId }}
        selaluKirimFormat
        ringkasan={[
          { label: 'Komunitas', nilai: komunitasFilter === SEMUA ? 'Semua' : namaKomunitas },
          { label: 'Periode', nilai: labelPeriode(dari, sampai) },
          { label: 'Jumlah', nilai: `${formatNumber(ringkasan?.penjualan ?? 0)} penjualan aktif` }
        ]}
        jumlah={total}
        batas={BATAS_EKSPOR}
        satuan="baris"
        onSelesai={(h) => tampilkanToastBerhasil('Ekspor penjualan selesai', h.jumlah != null ? `${formatNumber(h.jumlah)} baris. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.')}
      />
    </>
  );
}
