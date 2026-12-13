'use client';

import { Suspense, useState } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import * as React from 'react';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatNumber } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import {
  JudulHalaman,
  KartuRingkasan,
  Lencana,
  KeadaanGagal,
  KeadaanKosong,
  MemuatRingkasan,
  MemuatTabel,
  PanelSamping,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif
} from '@/components/admin-1';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { DialogEksporAudit } from './dialog-ekspor';
import { PanelPeristiwa, type Peristiwa } from './panel-peristiwa';
import { useOpsiKomunitas } from '@/components/admin-shell-1/opsi-komunitas';
import { LABEL_RISIKO, VARIAN_RISIKO, olehAdmin, risikoAksi } from './risiko';
import { LABEL_OBJEK, labelAksi, labelObjek, waktuWib } from './label';

const PAGE_SIZE = 10;
const SEMUA = 'ALL';

interface HalamanAudit {
  items: Peristiwa[];
  total: number;
  page: number;
  pageSize: number;
}

const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export default function JejakAuditPage() {
  // useSearchParams (periode di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <JejakAudit />
    </Suspense>
  );
}

const judul = (aksi?: React.ReactNode) => (
  <JudulHalaman
    remahRoti={
      <nav aria-label="Remah roti">
        Admin <span aria-hidden="true">/</span> Jejak audit
      </nav>
    }
    judul="Jejak audit"
    subjudul="Siapa melakukan apa, kapan, dan pada objek mana. Peristiwa penting di platform, dicatat otomatis."
    aksi={aksi}
  />
);

/** Keadaan Admin Wilayah (frame 241236): BE menolak (403); pesannya ditampilkan apa adanya. Admin Wilayah hanya boleh melihat komunitas sewilayahnya (filter komunitasId lintas wilayah ditolak 403). */
function KeadaanHanyaSuperAdmin({ pesan }: { pesan: string }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-r1-20 bg-kartu p-12 text-center">
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-r1-36 bg-kuning-100" aria-hidden="true">
        <Lock className="h-8 w-8 text-hutan-900" strokeWidth={2} />
      </span>
      <h2 className="text-xl font-bold leading-6 text-hutan-900">Hanya untuk Super Admin</h2>
      <p className="max-w-[600px] text-sm text-tinta-700">{pesan}</p>
    </div>
  );
}

function JejakAudit() {
  const { status } = useSession();
  const api = useApi();
  const enabled = status === 'authenticated';
  const { dari, sampai } = usePeriode();

  // Cari, filter Tindakan/Objek, dan halaman disimpan di query URL (q, aksi, objek, hal); periode dikelola usePeriode.
  const tabel = useStateTabelUrl({ ukuranHalaman: PAGE_SIZE });
  const cari = tabel.cari;
  const aksi = tabel.param('aksi') ?? SEMUA;
  const objek = tabel.param('objek') ?? SEMUA;
  const komunitas = tabel.param('komunitas') ?? SEMUA;
  const opsiKomunitas = useOpsiKomunitas();
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set());
  const page = tabel.halaman;
  const [terpilih, setTerpilih] = useState<string | null>(null);
  const [eksporBuka, setEksporBuka] = useState(false);

  const filter = {
    action: aksi === SEMUA ? undefined : aksi,
    entityType: objek === SEMUA ? undefined : objek,
    komunitasId: komunitas === SEMUA ? undefined : komunitas,
    search: cari.trim() || undefined,
    dateFrom: dari || undefined,
    dateTo: sampai || undefined
  };
  const filterAktif = Boolean(filter.action || filter.entityType || filter.komunitasId || filter.search || dari || sampai);

  const daftar = useQuery({
    queryKey: ['admin-audit-logs', filter, page],
    queryFn: () => api<HalamanAudit>('/audit-logs', { query: { ...filter, page, pageSize: PAGE_SIZE } }),
    enabled,
    placeholderData: keepPreviousData,
    retry: (n, err) => !(err instanceof ApiError && err.status === 403) && n < 2
  });
  const daftarAksi = useQuery({
    queryKey: ['admin-audit-logs', 'actions'],
    queryFn: () => api<{ items: string[] }>('/audit-logs/actions'),
    enabled: enabled && daftar.isSuccess
  });

  const data = daftar.data;
  const items = React.useMemo(() => data?.items ?? [], [data]);
  const total = data?.total ?? 0;
  const peristiwa = items.find((p) => p.id === terpilih) ?? null;

  // "Tampilkan N kejadian lagi": peristiwa berurutan dengan tindakan, pelaku, dan jenis objek sama dilipat ke yang terbaru.
  const { tampil, lipatan } = React.useMemo(() => {
    const kunciRun = (p: Peristiwa) => `${p.action}|${p.actor?.id ?? '-'}|${p.entityType}`;
    const tampil: Peristiwa[] = [];
    const lipatan: { id: string; jumlah: number }[] = [];
    let i = 0;
    while (i < items.length) {
      let j = i + 1;
      while (j < items.length && kunciRun(items[j]) === kunciRun(items[i])) j++;
      const id = items[i].id;
      const buka = terbuka.has(id);
      if (j - i > 1) lipatan.push({ id, jumlah: j - i - 1 });
      tampil.push(...(buka || j - i === 1 ? items.slice(i, j) : [items[i]]));
      i = j;
    }
    return { tampil, lipatan: lipatan.filter((l) => !terbuka.has(l.id)) };
  }, [items, terbuka]);

  const opsiAksi = [
    { value: SEMUA, label: 'Semua' },
    ...(daftarAksi.data?.items ?? []).map((k) => ({ value: k, label: labelAksi(k) === k ? k : `${labelAksi(k)} (${k})` }))
  ];
  const opsiObjek = [{ value: SEMUA, label: 'Semua' }, ...Object.entries(LABEL_OBJEK).map(([value, label]) => ({ value, label }))];

  function ubahFilter(perubahan: Record<string, string | undefined>) {
    tabel.aturParam(perubahan);
    setTerpilih(null);
  }
  function aturUlang() {
    tabel.aturUlang(['aksi', 'objek', 'komunitas']);
    setTerpilih(null);
  }

  if (!enabled || (daftar.isPending && !daftar.isError)) {
    return (
      <>
        {judul()}
        <p className="sr-only" role="status">
          Memuat jejak audit…
        </p>
        <MemuatRingkasan jumlah={1} />
        <MemuatTabel />
      </>
    );
  }

  if (daftar.isError && !data) {
    const err = daftar.error;
    if (err instanceof ApiError && err.status === 403) {
      return (
        <>
          {judul()}
          <KeadaanHanyaSuperAdmin pesan={err.message} />
        </>
      );
    }
    return (
      <>
        {judul()}
        <KeadaanGagal
          keterangan={pesanGalat(err, 'Server tidak merespons. Periksa koneksi lalu coba lagi. Filter yang dipilih tetap tersimpan.')}
          onCobaLagi={() => void daftar.refetch()}
        />
      </>
    );
  }

  const kolom: KolomInteraktif<Peristiwa>[] = [
    {
      id: 'waktu',
      label: 'Waktu',
      lebar: 'w-[84px] shrink-0',
      render: (p) => {
        const w = waktuWib(p.createdAt);
        return <SelUtama judul={w.tanggal} keterangan={`${w.jam} WIB`} />;
      }
    },
    {
      id: 'tindakan',
      label: 'Tindakan',
      lebar: 'flex-[2]',
      render: (p) => <SelUtama judul={`${labelAksi(p.action)}${olehAdmin(p.diff) ? ' oleh Admin' : ''}`} keterangan={labelObjek(p.entityType)} />
    },
    {
      id: 'pelaku',
      label: 'Pelaku',
      lebar: 'w-[150px] shrink-0',
      render: (p) => <SelUtama judul={p.actor?.name ?? 'Sistem'} keterangan={olehAdmin(p.diff) ? 'oleh Admin' : (p.actor?.email ?? 'tanpa pelaku orang')} />
    },
    {
      id: 'risiko',
      label: 'Risiko',
      lebar: 'w-[90px] shrink-0',
      render: (p) => {
        const r = risikoAksi(p.action);
        return <Lencana varian={VARIAN_RISIKO[r]}>{LABEL_RISIKO[r]}</Lencana>;
      }
    },
    {
      id: 'objek',
      label: 'Objek',
      lebar: 'w-[150px] shrink-0',
      defaultVisible: false,
      render: (p) => <SelUtama judul={labelObjek(p.entityType)} keterangan={p.entityId} />
    }
  ];

  const filterAktifChip: FilterAktif[] = [
    ...(filter.search ? [{ kunci: 'q', label: `Pelaku: ${filter.search}` }] : []),
    ...(filter.action ? [{ kunci: 'aksi', label: `Tindakan: ${labelAksi(filter.action)}` }] : []),
    ...(filter.entityType ? [{ kunci: 'objek', label: `Objek: ${labelObjek(filter.entityType)}` }] : []),
    ...(filter.komunitasId ? [{ kunci: 'komunitas', label: `Komunitas: ${opsiKomunitas.data?.find((o) => o.value === filter.komunitasId)?.label ?? 'dipilih'}` }] : [])
  ];

  const barisEkspor = [
    { label: 'Pelaku', nilai: filter.search ?? 'Semua' },
    { label: 'Tindakan', nilai: filter.action ? labelAksi(filter.action) : 'Semua' },
    { label: 'Objek', nilai: filter.entityType ? labelObjek(filter.entityType) : 'Semua' },
    { label: 'Komunitas', nilai: filter.komunitasId ? (opsiKomunitas.data?.find((o) => o.value === filter.komunitasId)?.label ?? 'Dipilih') : 'Semua' },
    { label: 'Periode', nilai: labelPeriode(dari, sampai) },
    { label: 'Jumlah', nilai: `${formatNumber(total)} peristiwa` }
  ];
  const tautan =
    peristiwa?.entityType === 'Komunitas' ? { href: `/admin/komunitas/${peristiwa.entityId}`, label: 'Lihat komunitas' } : undefined;

  const sepenuhnyaKosong = total === 0 && !filterAktif;

  return (
    <>
      {judul(
        sepenuhnyaKosong ? undefined : (
          <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
            Ekspor ({formatNumber(total)})
          </Tombol>
        )
      )}

      {sepenuhnyaKosong ? (
        <KeadaanKosong judul="Belum ada peristiwa" keterangan="Peristiwa penting yang dicatat platform akan tampil di sini." />
      ) : (
        <>
          <div className="flex flex-wrap items-start gap-6">
            <KartuRingkasan nada="gelap" judul="Peristiwa" nilai={formatNumber(total)} keterangan={`${labelPeriode(dari, sampai)}${filterAktif ? ', sesuai filter' : ''}`} />
          </div>

          <TabelInteraktif
            idTabel="jejak-audit"
            labelTabel="Daftar peristiwa"
            kolom={kolom}
            baris={tampil}
            kunci={(p) => p.id}
            labelBaris={(p) => `${labelAksi(p.action)}, ${waktuWib(p.createdAt).penuh}`}
            state={tabel}
            total={total}
            satuan="peristiwa"
            kosong={{ judul: 'Tidak ada peristiwa', keterangan: 'Tidak ada tindakan yang cocok dengan filter ini.' }}
            cari={{ label: 'Cari pelaku (nama atau email)' }}
            filter={
              <>
                <PilihanBercari
                  label="Tindakan"
                  opsi={opsiAksi}
                  nilai={aksi}
                  onUbah={(v) => ubahFilter({ aksi: v === SEMUA ? undefined : v })}
                  placeholderCari="Cari tindakan…"
                  teksKosong="Tindakan tidak ditemukan"
                />
                <PilihanBercari
                  label="Komunitas"
                  opsi={opsiKomunitas.data ?? [{ value: SEMUA, label: 'Semua' }]}
                  nilai={komunitas}
                  onUbah={(v) => ubahFilter({ komunitas: v === SEMUA ? undefined : v })}
                  placeholderCari="Cari komunitas…"
                />
                <PilihanBercari label="Objek" opsi={opsiObjek} nilai={objek} onUbah={(v) => ubahFilter({ objek: v === SEMUA ? undefined : v })} placeholderCari="Cari jenis objek…" />
              </>
            }
            filterAktif={filterAktifChip}
            onHapusFilter={(k) => ubahFilter(k === 'q' ? { q: undefined } : { [k]: undefined })}
            onHapusSemuaFilter={aturUlang}
            kunciDipilih={terpilih}
            onPilih={(p) => setTerpilih(p.id)}
            pintasan={{ buka: (p) => setTerpilih(p.id) }}
          />
          {lipatan.length > 0 ? (
            <ul className="flex flex-wrap gap-4 px-2" aria-label="Peristiwa yang dilipat">
              {lipatan.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setTerbuka((s) => new Set(s).add(l.id))}
                    className="min-h-11 rounded-r1-12 px-2 text-sm font-semibold text-hutan-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    Tampilkan {l.jumlah} kejadian lagi
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}

      <PanelSamping
        buka={peristiwa !== null}
        onBukaBerubah={(b) => (b ? undefined : setTerpilih(null))}
        judul={peristiwa ? `${labelAksi(peristiwa.action)}${olehAdmin(peristiwa.diff) ? ' oleh Admin' : ''}` : 'Peristiwa'}
        keterangan={peristiwa ? waktuWib(peristiwa.createdAt).penuh : undefined}
      >
        {peristiwa ? <PanelPeristiwa p={peristiwa} tautan={tautan} dalamPanelSamping /> : null}
      </PanelSamping>

      <DialogEksporAudit
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        baris={barisEkspor}
        jumlah={total}
        params={filter}
        onSelesai={(hasil) => tampilkanToastBerhasil('Berkas diunduh', hasil.jumlah === null ? undefined : `${formatNumber(hasil.jumlah)} peristiwa dalam berkas.`)}
      />
    </>
  );
}
