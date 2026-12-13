'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { CircleAlert, Gift, Keyboard, Receipt, Settings2, ShieldAlert, Users, type LucideIcon } from 'lucide-react';
import type { AdminQueueItem, AdminQueueJenis, AnomalyKind, AnomalyTingkat } from '@green-community/types';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import {
  JudulHalaman,
  KeadaanGagal,
  KeadaanKosong,
  Lencana,
  MemuatRingkasan,
  MemuatTabel,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif
} from '@/components/admin-1';
import { useOpsiKomunitas } from '@/components/admin-shell-1/opsi-komunitas';
import { DialogMassal, type ModeMassal } from './dialog-massal';
import { DialogPintasan } from './dialog-pintasan';
import { PanelAturan } from './panel-aturan';
import { PanelButir } from './panel-butir';
import {
  LABEL_JENIS,
  LABEL_KEPARAHAN,
  LABEL_KIND,
  UKURAN_HALAMAN,
  URUT_KEPARAHAN,
  kunciButir,
  pengaju,
  pesanGalat,
  umurLabel,
  useDaftarAntrean
} from './data';

const SEMUA = 'ALL';
const JENIS_URUT: AdminQueueJenis[] = ['ANOMALI', 'SETORAN_MENUNGGU', 'PENDAFTARAN_KOMUNITAS', 'PENUKARAN_HADIAH', 'MODERASI_FEED'];
const IKON_JENIS: Record<AdminQueueJenis, LucideIcon> = { ANOMALI: CircleAlert, SETORAN_MENUNGGU: Receipt, PENDAFTARAN_KOMUNITAS: Users, PENUKARAN_HADIAH: Gift, MODERASI_FEED: ShieldAlert };
const KIND_URUT: AnomalyKind[] = ['BERAT_TIDAK_LAZIM', 'SETORAN_GANDA', 'SELISIH_KERTAS', 'SELISIH_PENYELESAIAN', 'KODE_TIDAK_DI_KATALOG', 'MENUNGGU_LAMA', 'KOREKSI_BERULANG', 'PENARIKAN_DITOLAK'];

/** Warna keparahan: strip kiri baris (merah/kuning/hijau) dan lencana (frame 150502). */
const STRIP: Record<AnomalyTingkat, string> = { TINGGI: 'bg-bahaya-600', SEDANG: 'bg-kuning-500', RENDAH: 'bg-daun-600' };
const LENCANA: Record<AnomalyTingkat, 'bahaya' | 'peringatan' | 'netral'> = { TINGGI: 'bahaya', SEDANG: 'peringatan', RENDAH: 'netral' };
const BAR: Record<AnomalyTingkat, string> = { TINGGI: 'bg-bahaya-600', SEDANG: 'bg-kuning-500', RENDAH: 'bg-daun-600' };

export default function AntreanPage() {
  // useSearchParams (state tabel di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Antrean />
    </Suspense>
  );
}

function Antrean() {
  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_HALAMAN, urutBawaan: { kolom: 'keparahan', arah: 'asc' } });
  const tab = (tabel.param('tingkat') ?? SEMUA) as AnomalyTingkat | typeof SEMUA;
  const jenis = tabel.param('jenis') ?? SEMUA;
  const komunitas = tabel.param('komunitas') ?? SEMUA;
  // Urut server hanya mengenal umur | keparahan | komunitas (arah tidak dipakai BE).
  const sort = tabel.urut && ['umur', 'keparahan', 'komunitas'].includes(tabel.urut.kolom) ? tabel.urut.kolom : 'keparahan';

  const [terpilihId, setTerpilihId] = React.useState<string | null>(null);
  const [massal, setMassal] = React.useState<{ mode: ModeMassal; butir: AdminQueueItem[]; bersihkan?: () => void } | null>(null);
  const [aturan, setAturan] = React.useState(false);
  const [pintasan, setPintasan] = React.useState(false);
  const opsiKomunitas = useOpsiKomunitas();

  const q = useDaftarAntrean({
    jenis: jenis === SEMUA ? undefined : jenis,
    keparahan: tab === SEMUA ? undefined : tab,
    komunitasId: komunitas === SEMUA ? undefined : komunitas,
    q: tabel.cari.trim() || undefined,
    sort,
    page: tabel.halaman
  });
  const data = q.data;
  const items = React.useMemo(() => data?.items ?? [], [data]);
  const idx = items.findIndex((b) => b.id === terpilihId);
  const terpilih = idx >= 0 ? items[idx] : null;

  // "?" membuka daftar pintasan (tidak saat mengetik atau saat dialog terbuka).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      setPintasan(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Antrean tindakan
        </nav>
      }
      judul="Antrean tindakan"
      subjudul="Semua yang menunggu keputusan Admin, diurutkan menurut keparahan dan umur."
      aksi={
        <div className="flex flex-wrap items-center gap-3">
          <Tombol varian="sekunder" onClick={() => setPintasan(true)} aria-label="Pintasan papan ketik">
            <Keyboard className="h-5 w-5" aria-hidden="true" />
            Pintasan
          </Tombol>
          <Tombol varian="sekunder" onClick={() => setAturan(true)}>
            <Settings2 className="h-5 w-5" aria-hidden="true" />
            Aturan anomali
          </Tombol>
        </div>
      }
    />
  );
  const dialogLain = (
    <>
      <PanelAturan buka={aturan} onBukaBerubah={setAturan} />
      <DialogPintasan buka={pintasan} onBukaBerubah={setPintasan} />
    </>
  );

  if (q.isPending) {
    return (
      <>
        {judul}
        <MemuatRingkasan jumlah={2} label="Memuat antrean tindakan" />
        <MemuatTabel />
        {dialogLain}
      </>
    );
  }
  if (q.isError && !data) {
    return (
      <>
        {judul}
        <KeadaanGagal keterangan={pesanGalat(q.error, 'Antrean tindakan tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
        {dialogLain}
      </>
    );
  }
  if (!data) return null;

  const totalSemua = URUT_KEPARAHAN.reduce((n, k) => n + data.perKeparahan[k], 0);
  const adaFilter = tab !== SEMUA || jenis !== SEMUA || komunitas !== SEMUA || tabel.cari.trim().length > 0;
  if (totalSemua === 0 && !adaFilter) {
    return (
      <>
        {judul}
        <KeadaanKosong judul="Tidak ada yang menunggu" keterangan="Semua anomali, setoran, pendaftaran, penukaran, dan laporan Feed sudah ditangani." aksi={{ label: 'Muat ulang', onKlik: () => void q.refetch() }} />
        {dialogLain}
      </>
    );
  }

  const namaKomunitas = (id: string) => opsiKomunitas.data?.find((o) => o.value === id)?.label ?? 'komunitas';
  const opsiJenis = [
    { value: SEMUA, label: 'Semua' },
    ...JENIS_URUT.map((j) => ({ value: j, label: LABEL_JENIS[j] })),
    ...KIND_URUT.map((k) => ({ value: k, label: `Anomali: ${LABEL_KIND[k]}` }))
  ];
  const labelJenis = (v: string) => opsiJenis.find((o) => o.value === v)?.label ?? v;

  const filterAktif: FilterAktif[] = [
    ...(jenis !== SEMUA ? [{ kunci: 'jenis', label: `Jenis: ${labelJenis(jenis)}` }] : []),
    ...(komunitas !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas(komunitas)}` }] : [])
  ];

  const kolom: KolomInteraktif<AdminQueueItem>[] = [
    {
      id: 'item',
      label: 'Item',
      lebar: 'flex-[2]',
      render: (b) => (
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className={cn('h-[44px] w-1 shrink-0 rounded-sm', STRIP[b.keparahan])} />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold uppercase text-tinta-700">
              {b.kind ? LABEL_KIND[b.kind] : LABEL_JENIS[b.jenis]}, {LABEL_KEPARAHAN[b.keparahan]}
            </p>
            <p className="truncate text-sm font-semibold text-tinta-900">{b.ringkasan}</p>
          </div>
        </div>
      )
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'w-[150px] shrink-0', sortable: true, render: (b) => <SelUtama judul={b.komunitasName ?? '—'} /> },
    { id: 'pengaju', label: 'Diajukan oleh', lebar: 'w-[120px] shrink-0', render: (b) => <SelUtama judul={pengaju(b)} /> },
    {
      id: 'umur',
      label: 'Umur',
      lebar: 'w-[80px] shrink-0',
      sortable: true,
      render: (b) => <span className={cn('text-[13px]', b.keparahan === 'TINGGI' ? 'font-bold text-bahaya-600' : 'text-tinta-700')}>{umurLabel(b.umurJam)}</span>
    },
    {
      id: 'keparahan',
      label: 'Keparahan',
      lebar: 'w-[110px] shrink-0',
      sortable: true,
      render: (b) => <Lencana varian={LENCANA[b.keparahan]}>{LABEL_KEPARAHAN[b.keparahan]}</Lencana>
    },
    {
      id: 'aksi',
      label: 'Aksi',
      lebar: 'w-[88px] shrink-0',
      tetap: true,
      render: (b) => (
        <Tombol varian={b.keparahan === 'TINGGI' ? 'primer' : 'sekunder'} onClick={(e) => { e.stopPropagation(); setTerpilihId(b.id); }} aria-label={`${b.jenis === 'MODERASI_FEED' ? 'Buka' : 'Tinjau'}: ${b.ringkasan}`}>
          {b.jenis === 'MODERASI_FEED' ? 'Buka' : 'Tinjau'}
        </Tombol>
      )
    }
  ];

  const tabItem: { id: AnomalyTingkat | typeof SEMUA; label: string; jumlah: number }[] = [
    { id: SEMUA, label: 'Semua', jumlah: totalSemua },
    ...URUT_KEPARAHAN.map((k) => ({ id: k, label: LABEL_KEPARAHAN[k], jumlah: data.perKeparahan[k] }))
  ];
  const lama = data.perKeparahan.TINGGI;

  return (
    <>
      {judul}

      <div className="flex flex-wrap items-stretch gap-6">
        <section aria-label="Menunggu keputusan" className="flex min-w-[240px] flex-col gap-3 rounded-r1-20 bg-kartu p-6">
          <h2 className="text-base font-bold text-hutan-900">Menunggu keputusan</h2>
          <p className="text-[34px] font-bold leading-[42px] text-hutan-900">{formatNumber(totalSemua)}</p>
          <div className="flex h-2 overflow-hidden rounded-full bg-krem-200" aria-hidden="true">
            {URUT_KEPARAHAN.map((k) => (
              <span key={k} className={BAR[k]} style={{ width: totalSemua ? `${(data.perKeparahan[k] / totalSemua) * 100}%` : 0 }} />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-tinta-900">
            {URUT_KEPARAHAN.map((k) => (
              <li key={k} className="flex items-center gap-1">
                <span className={cn('h-2 w-2 rounded-full', BAR[k])} aria-hidden="true" />
                {LABEL_KEPARAHAN[k]} {formatNumber(data.perKeparahan[k])}
              </li>
            ))}
          </ul>
          <p className="text-xs text-tinta-700">{lama > 0 ? `${formatNumber(lama)} butir mendesak.` : 'Tidak ada yang mendesak.'}</p>
        </section>
        <section aria-label="Per jenis antrean" className="flex min-w-0 flex-1 flex-col gap-3 rounded-r1-20 bg-kartu p-6">
          <h2 className="text-base font-bold text-hutan-900">Per jenis antrean</h2>
          <ul className="flex flex-wrap gap-3">
            {JENIS_URUT.map((j) => {
              const Ikon = IKON_JENIS[j];
              const aktif = jenis === j;
              return (
                <li key={j}>
                  <button
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => tabel.aturParam({ jenis: aktif ? undefined : j })}
                    className={cn(
                      'flex min-h-[156px] w-[118px] flex-col items-start gap-[6px] rounded-r1-16 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                      aktif ? 'bg-limau-100 ring-1 ring-hutan-900' : 'bg-krem-50 hover:bg-krem-200'
                    )}
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-kuning-100" aria-hidden="true">
                      <Ikon className="h-5 w-5 text-hutan-900" strokeWidth={2} />
                    </span>
                    <span className="text-[13px] font-semibold leading-4 text-tinta-900">{LABEL_JENIS[j]}</span>
                    <span className="text-[28px] font-bold leading-[34px] text-hutan-900">{formatNumber(data.perJenis[j])}</span>
                    <span className="text-xs text-tinta-700">{data.perJenis[j] === 0 ? 'Kosong' : 'Klik untuk menyaring'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div role="tablist" aria-label="Keparahan" className="flex w-fit max-w-full flex-wrap gap-2">
        {tabItem.map((t) => {
          const aktif = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => tabel.aturParam({ tingkat: t.id === SEMUA ? undefined : t.id })}
              className={cn(
                'flex h-11 items-center rounded-[10px] px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                aktif ? 'bg-hutan-900 text-white' : t.id === 'TINGGI' ? 'bg-bahaya-100 text-bahaya-600' : t.id === 'SEDANG' ? 'bg-kuning-100 text-kuning-900' : 'bg-krem-50 text-hutan-900 hover:bg-krem-200'
              )}
            >
              {t.label} {formatNumber(t.jumlah)}
            </button>
          );
        })}
      </div>

      <TabelInteraktif
        idTabel="antrean-tindakan"
        labelTabel="Daftar antrean tindakan"
        kolom={kolom}
        baris={items}
        kunci={kunciButir}
        labelBaris={(b) => `${b.judul}, ${b.komunitasName ?? ''}, ${LABEL_KEPARAHAN[b.keparahan]}`}
        state={tabel}
        total={data.total}
        memuat={q.isFetching && q.isPlaceholderData}
        satuan="butir"
        kosong={{ judul: 'Tidak ada butir', keterangan: 'Tidak ada butir yang menunggu pada pilihan ini.' }}
        cari={{ label: 'Cari anggota, komunitas, atau nomor' }}
        filter={
          <>
            <PilihanBercari label="Jenis" opsi={opsiJenis} nilai={jenis} onUbah={(v) => tabel.aturParam({ jenis: v === SEMUA ? undefined : v })} placeholderCari="Cari jenis…" />
            <PilihanBercari
              label="Komunitas"
              opsi={opsiKomunitas.data ?? [{ value: SEMUA, label: 'Semua' }]}
              nilai={komunitas}
              onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v })}
              placeholderCari="Cari komunitas…"
            />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(['jenis', 'komunitas', 'tingkat'])}
        kunciDipilih={terpilihId}
        onPilih={(b) => setTerpilihId(b.id)}
        pintasan={{
          buka: (b) => setTerpilihId(b.id),
          tindakan: { r: (b) => b.jenis === 'ANOMALI' && setMassal({ mode: 'ANOMALI', butir: [b] }) }
        }}
        aksiMassal={({ terpilih: dipilih, bersihkan }) => {
          const nAnomali = dipilih.filter((b) => b.jenis === 'ANOMALI').length;
          const nSetoran = dipilih.filter((b) => b.jenis === 'SETORAN_MENUNGGU').length;
          return (
            <>
              <p className="text-xs text-hutan-100">
                {[nAnomali ? `Anomali ${nAnomali}` : '', nSetoran ? `Setoran ${nSetoran}` : ''].filter(Boolean).join(' · ')}
              </p>
              {nAnomali > 0 ? (
                <Tombol varian="sekunder" onClick={() => setMassal({ mode: 'ANOMALI', butir: dipilih, bersihkan })}>
                  Tandai ditinjau
                </Tombol>
              ) : null}
              {nSetoran > 0 ? (
                <Tombol varian="sekunder" onClick={() => setMassal({ mode: 'SETORAN', butir: dipilih, bersihkan })}>
                  Verifikasi setoran
                </Tombol>
              ) : null}
            </>
          );
        }}
      />

      <PanelButir
        butir={terpilih}
        sebelumnya={idx > 0 ? items[idx - 1] : undefined}
        berikutnya={idx >= 0 && idx < items.length - 1 ? items[idx + 1] : undefined}
        onGanti={(b) => setTerpilihId(b.id)}
        onTutup={() => setTerpilihId(null)}
      />
      <DialogMassal
        buka={massal !== null}
        onBukaBerubah={(b) => !b && setMassal(null)}
        mode={massal?.mode ?? 'ANOMALI'}
        butir={massal?.butir ?? []}
        onSelesai={() => massal?.bersihkan?.()}
      />
      {dialogLain}
    </>
  );
}
