'use client';

import { Suspense, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { isSuperAdminUser } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import {
  DialogEkspor,
  JudulHalaman,
  KartuRingkasan,
  KeadaanGagal,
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
import { kg2, useJenisOlahan, useLaporanOlahan, type CatatanOlahan, type HalamanOlahan } from './data';
import { PanelCatatan } from './panel';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/**
 * Pengolahan Admin 1.0 (section 150478): Normal 157630, panel 293789, Koreksi 294166, Hapus 294543, tidak bisa hapus 294920, Ekspor 295297,
 * tablet 295851, Admin Wilayah 231290. Data: GET /admin/processing/records (komunitasId, typeId, dateFrom, dateTo, search; sisaKg, jumlahProduk,
 * dicatatOleh, ringkasan.totalKg) dan GET /reports/processing (perJenis, perKomunitas). Koreksi/hapus lewat endpoint per komunitas dengan alasan
 * (Pengurus diberi tahu); hapus catatan yang dipakai produk Pasar dijawab 409. Parameter URL: komunitas, jenis, q, urut, hal. Periode dari filter header.
 * Beda dari frame: filter Jenis tanpa komunitas hanya menawarkan jenis yang ada di halaman yang sedang dimuat (BE tidak punya daftar jenis lintas komunitas).
 */
const SEMUA = 'ALL';
const UKURAN = 10;
const BATAS_EKSPOR = 10000;

export default function PengolahanPage() {
  // useSearchParams (state tabel dan periode di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Pengolahan />
    </Suspense>
  );
}

function Pengolahan() {
  const api = useApi();
  const { data: session } = useSession();
  const status = useStatusSesiStabil();
  const { dari, sampai } = usePeriode();
  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN });
  const komunitasFilter = tabel.param('komunitas') ?? SEMUA;
  const jenisFilter = tabel.param('jenis') ?? SEMUA;
  const [pilihId, setPilihId] = useState<string | null>(null);
  const [eksporBuka, setEksporBuka] = useState(false);
  const komunitasId = komunitasFilter === SEMUA ? undefined : komunitasFilter;

  const daftar = useDaftarKomunitas();
  const opsiKomunitas: OpsiPilihan[] = useMemo(() => [{ value: SEMUA, label: 'Semua' }, ...(daftar.data?.items ?? []).map((k) => ({ value: k.id, label: k.name }))], [daftar.data]);
  const jenisKomunitas = useJenisOlahan(komunitasId);
  const laporan = useLaporanOlahan(dari, sampai, komunitasId);

  const query = useQuery({
    queryKey: ['admin-pengolahan-catatan', komunitasId ?? null, jenisFilter, dari, sampai, tabel.cari, tabel.halaman],
    queryFn: () =>
      api<HalamanOlahan>('/admin/processing/records', {
        query: {
          komunitasId,
          typeId: jenisFilter === SEMUA ? undefined : jenisFilter,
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
  const indeks = pilihId ? items.findIndex((c) => c.id === pilihId) : -1;
  const dipilih = indeks >= 0 ? items[indeks] : null;
  const pindah = (arah: -1 | 1) => {
    const t = items[indeks + arah];
    if (t) setPilihId(t.id);
  };

  const opsiJenis: OpsiPilihan[] = useMemo(() => {
    const peta = new Map<string, string>();
    if (komunitasId) for (const j of jenisKomunitas.data ?? []) peta.set(j.id, j.name);
    else for (const c of items) peta.set(c.typeId, c.typeName);
    return [{ value: SEMUA, label: 'Semua' }, ...[...peta].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'id'))];
  }, [komunitasId, jenisKomunitas.data, items]);
  const namaKomunitas = opsiKomunitas.find((o) => o.value === komunitasFilter)?.label ?? '…';
  const namaJenis = opsiJenis.find((o) => o.value === jenisFilter)?.label ?? 'jenis terpilih';

  const filterAktif: FilterAktif[] = [
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas}` }] : []),
    ...(jenisFilter !== SEMUA ? [{ kunci: 'jenis', label: `Jenis: ${namaJenis}` }] : [])
  ];

  const kolom: KolomInteraktif<CatatanOlahan>[] = [
    {
      id: 'catatan',
      label: 'Catatan olahan',
      tetap: true,
      lebar: 'flex-[2] min-w-[200px]',
      render: (c) => <SelUtama judul={c.typeName} keterangan={`${tanggalSingkat(c.recordedOn)}${c.note ? ` · ${c.note}` : ''}`} />
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'w-[144px] shrink-0', render: (c) => <p className="text-sm text-tinta-900">{c.komunitasName}</p> },
    { id: 'jumlah', label: 'Jumlah', lebar: 'w-[96px] shrink-0', render: (c) => <p className="text-sm font-semibold text-tinta-900">{kg2(c.quantityKg)}</p> },
    {
      id: 'pasar',
      label: 'Dipakai Pasar',
      lebar: 'w-[132px] shrink-0',
      render: (c) =>
        c.jumlahProduk > 0 ? <Lencana varian="daun">{formatNumber(c.jumlahProduk)} produk · sisa {kg2(c.sisaKg)}</Lencana> : <p className="text-xs text-tinta-700">Belum dipakai</p>
    },
    { id: 'oleh', label: 'Dicatat oleh', lebar: 'w-[132px] shrink-0', defaultVisible: false, render: (c) => <p className="text-sm text-tinta-900">{c.dicatatOleh.name}</p> },
    {
      id: 'aksi',
      label: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      render: (c) => (
        <Tombol
          varian="sekunder"
          aria-label={`Detail catatan ${c.typeName} ${tanggalSingkat(c.recordedOn)}`}
          onClick={(e) => {
            e.stopPropagation();
            setPilihId(c.id);
          }}
        >
          Detail
        </Tombol>
      )
    }
  ];

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Pengolahan
        </nav>
      }
      judul="Pengolahan"
      subjudul={`Catatan hasil olahan ${isSuperAdminUser(session?.user) ? 'semua komunitas' : 'komunitas di wilayah Anda'}, ${dari || sampai ? labelPeriode(dari, sampai) : 'semua periode'}. Admin dapat mengoreksi atau menghapus dengan alasan.`}
    />
  );

  if (status === 'loading' || (query.isPending && !query.data)) {
    return (
      <>
        {judul}
        <MemuatTabel label="Memuat catatan olahan" />
      </>
    );
  }
  if (query.isError && !query.data) {
    return (
      <>
        {judul}
        <KeadaanGagal keterangan={pesanGalat(query.error, 'Catatan olahan belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void query.refetch()} />
      </>
    );
  }
  const lap = laporan.data;
  const maksJenis = Math.max(1, ...(lap?.perJenis ?? []).map((j) => j.kg));
  const maksKom = Math.max(1, ...(lap?.perKomunitas ?? []).map((k) => k.kg));

  return (
    <>
      {judul}
      <div className="flex flex-wrap items-start gap-6">
        <KartuRingkasan nada="gelap" judul="Total olahan" nilai={kg2(query.data?.ringkasan.totalKg ?? 0)} keterangan="sesuai filter tabel" />
        <KartuRingkasan judul="Catatan" nilai={formatNumber(total)} keterangan="catatan olahan" />
        <KartuRingkasan judul="Jenis olahan" nilai={lap ? formatNumber(lap.perJenis.length) : '—'} keterangan="pada periode ini" />
        <KartuRingkasan judul="Komunitas" nilai={lap ? formatNumber(lap.perKomunitas.length) : '—'} keterangan="mencatat olahan" />
      </div>

      {lap && (lap.perJenis.length > 0 || lap.perKomunitas.length > 0) ? (
        <div className="flex flex-col items-stretch gap-6 min-[1200px]:flex-row">
          {[
            { id: 'jenis', judul: 'Olahan per jenis', baris: lap.perJenis.slice(0, 5).map((j) => ({ k: j.name, nama: j.name, kg: j.kg, maks: maksJenis })) },
            { id: 'komunitas', judul: 'Olahan per komunitas', baris: lap.perKomunitas.slice(0, 5).map((k) => ({ k: k.komunitasId, nama: k.name, kg: k.kg, maks: maksKom })) }
          ].map((b) => (
            <section key={b.id} aria-label={b.judul} className="flex min-w-0 flex-1 flex-col gap-2 rounded-r1-20 bg-kartu p-5">
              <h2 className="text-lg font-bold text-hutan-900">{b.judul}</h2>
              <ul className="flex flex-col">
                {b.baris.map((r) => (
                  <li key={r.k} className="flex min-h-11 items-center gap-3">
                    <span className="w-32 shrink-0 truncate text-sm font-semibold text-tinta-900">{r.nama}</span>
                    <span className="h-2 min-w-0 flex-1 rounded-full bg-krem-50" aria-hidden="true">
                      <span className="block h-2 rounded-full bg-hutan-700" style={{ width: `${Math.max(2, (r.kg / r.maks) * 100)}%` }} />
                    </span>
                    <span className="w-24 shrink-0 text-right text-sm font-semibold text-tinta-900">{kg2(r.kg)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      <TabelInteraktif
        idTabel="admin-pengolahan"
        labelTabel="Daftar catatan olahan"
        kolom={kolom}
        baris={items}
        kunci={(c) => c.id}
        labelBaris={(c) => `Catatan ${c.typeName}, ${c.komunitasName}`}
        state={tabel}
        total={total}
        memuat={query.isFetching && !query.data}
        galat={query.isError ? pesanGalat(query.error, 'Catatan olahan gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
        onCobaLagi={() => void query.refetch()}
        kosong={{ judul: 'Belum ada catatan olahan', keterangan: 'Tidak ada catatan olahan yang cocok dengan filter ini.' }}
        cari={{ label: 'Cari jenis, catatan, pencatat, atau komunitas', placeholder: 'Cari jenis, catatan, pencatat, atau komunitas' }}
        filter={
          <>
            <PilihanBercari
              label="Komunitas"
              opsi={opsiKomunitas}
              nilai={komunitasFilter}
              onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v, jenis: undefined })}
              placeholderCari="Ketik nama komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
            <PilihanBercari label="Jenis" opsi={opsiJenis} nilai={jenisFilter} onUbah={(v) => tabel.aturParam({ jenis: v === SEMUA ? undefined : v })} placeholderCari="Cari jenis olahan…" />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(['komunitas', 'jenis'])}
        aksiBar={
          <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
            Ekspor
          </Tombol>
        }
        kunciDipilih={pilihId}
        onPilih={(c) => setPilihId(c.id)}
        pintasan={{ buka: (c) => setPilihId(c.id) }}
        satuan="catatan, terbaru dulu"
      />

      <PanelCatatan
        catatan={dipilih}
        onTutup={() => setPilihId(null)}
        navigasi={{
          posisi: indeks >= 0 ? `${formatNumber((tabel.halaman - 1) * UKURAN + indeks + 1)} dari ${formatNumber(total)} catatan` : '',
          onSebelumnya: indeks > 0 ? () => pindah(-1) : undefined,
          onBerikutnya: indeks >= 0 && indeks < items.length - 1 ? () => pindah(1) : undefined
        }}
      />

      <DialogEkspor
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        judul="Ekspor catatan olahan"
        objek="Catatan sesuai filter yang sedang aktif"
        url="/reports/export"
        params={{ bagian: 'olahan-catatan', dateFrom: dari || undefined, dateTo: sampai || undefined, komunitasId, typeId: jenisFilter === SEMUA ? undefined : jenisFilter }}
        selaluKirimFormat
        ringkasan={[
          { label: 'Komunitas', nilai: komunitasFilter === SEMUA ? 'Semua' : namaKomunitas },
          { label: 'Jenis', nilai: jenisFilter === SEMUA ? 'Semua' : namaJenis },
          { label: 'Periode', nilai: labelPeriode(dari, sampai) },
          { label: 'Jumlah', nilai: `${formatNumber(total)} catatan` }
        ]}
        jumlah={total}
        batas={BATAS_EKSPOR}
        satuan="catatan"
        onSelesai={(h) => tampilkanToastBerhasil('Ekspor olahan selesai', h.jumlah != null ? `${formatNumber(h.jumlah)} catatan. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.')}
      />
    </>
  );
}
