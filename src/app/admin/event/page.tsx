'use client';

import { Suspense, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { isSuperAdminUser, type PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import {
  JudulHalaman,
  KeadaanGagal,
  KeadaanKosong,
  Lencana,
  MemuatTabel,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif
} from '@/components/admin-1';
import { DialogBagikanPoin, DialogBatalkanEvent, DialogHapusEvent, BarisCentang, useCentang } from './dialog-peserta';
import { DialogKelolaEvent, PanelBuatEvent } from './form-event';
import { PanelEvent, type TabPanel } from './panel-event';
import {
  bisaDiubah,
  labelDibuatOleh,
  labelSasaran,
  LABEL_STATUS,
  pesanGalat,
  statusEvent,
  tanggalSingkat,
  useDaftarKomunitas,
  useDetailEvent,
  VARIAN_STATUS,
  waktuLengkap,
  type EventItem
} from './data';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

/**
 * Event Admin 1.0 (section 150475): Normal 159973, panel Detail 281803, panel Peserta 282366, Batalkan 282911, alasan Admin 283437,
 * Bagikan poin 283963 (award-preview), Kelola 182826 (lingkup), Admin Wilayah 284489, tablet 284892. Tabel interaktif (cari, chip
 * Lingkup/Komunitas/Status/Dibuat oleh, Atur kolom, paginasi); state di URL (`lingkup`, `komunitas`, `status`, `oleh`, `q`, `urut`, `hal`).
 * Data dari GET /events (lingkup dan komunitas disaring BE; cari, status, dibuat oleh, urut, halaman disaring di FE karena BE belum
 * punya parameter itu). Hak akses: Super Admin mengelola semua; Admin Wilayah mengelola event komunitas di wilayahnya dan hanya membaca
 * event Global (BE menolak 403). Aksi massal tidak ada untuk event (keputusan A4-D5).
 */

const SEMUA = 'ALL';
const UKURAN_HALAMAN = 8;
const BELUM_DIBAGI = 'BELUM_DIBAGI';
/** Batas event yang diambil sekali jalan: dikumpulkan per halaman karena BE menolak pageSize > 100 (400). */
const AMBIL_MAKS = 500;
const UKURAN_AMBIL = 100;

const OPSI_LINGKUP = [
  { value: SEMUA, label: 'Semua' },
  { value: 'GLOBAL', label: 'Global' },
  { value: 'KOMUNITAS', label: 'Komunitas' }
];
const OPSI_STATUS = [
  { value: SEMUA, label: 'Semua' },
  { value: 'AKAN_DATANG', label: 'Akan datang' },
  { value: 'BERLANGSUNG', label: 'Berlangsung' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: BELUM_DIBAGI, label: 'Poin belum dibagi' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' }
];
const OPSI_PEMBUAT = [
  { value: SEMUA, label: 'Semua' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'PENGURUS', label: 'Pengurus' }
];

const poinBelumDibagi = (e: EventItem) => statusEvent(e) === 'SELESAI' && !e.pointsAwardedAt;

function KartuPoin({ event, onLihatSemua, onBagikan }: { event: EventItem; onLihatSemua: () => void; onBagikan: () => void }) {
  const detail = useDetailEvent(event.id);
  const { ubah, galat } = useCentang(event.id);
  const peserta = detail.data?.participants ?? [];
  const memenuhi = peserta.filter((p) => !!p.qualifiedAt).length;
  const tampil = peserta.slice(0, 4);
  return (
    <section aria-label={`Poin event ${event.title}`} className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-5">
      <h2 className="text-sm font-bold text-hutan-900">Event selesai: poin belum dibagikan</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Lencana varian={event.scope === 'KOMUNITAS' ? 'daun' : 'hutan'}>{event.scope === 'KOMUNITAS' ? 'Komunitas' : 'Global'}</Lencana>
        <Lencana varian="peringatan">Poin belum dibagikan</Lencana>
      </div>
      <p className="text-lg font-bold leading-[22px] text-hutan-900">{event.title}</p>
      <p className="text-xs text-tinta-700">
        {tanggalSingkat(event.startsAt)} · Dibuat oleh {labelDibuatOleh(event)} · {formatNumber(event.pointsReward)} poin per peserta memenuhi syarat
      </p>
      {detail.isPending ? (
        <p role="status" className="py-3 text-sm text-tinta-700">
          Memuat peserta…
        </p>
      ) : detail.isError ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-r1-12 bg-bahaya-100 p-3">
          <p className="text-sm font-semibold text-bahaya-600">{pesanGalat(detail.error, 'Peserta belum bisa dimuat.')}</p>
          <Tombol varian="sekunder" onClick={() => void detail.refetch()}>
            Coba lagi
          </Tombol>
        </div>
      ) : peserta.length === 0 ? (
        <p className="py-3 text-sm text-tinta-700">Belum ada peserta terdaftar.</p>
      ) : (
        <>
          <ul aria-label="Peserta" className="flex flex-col gap-0.5">
            {tampil.map((p) => (
              <BarisCentang key={p.id} p={p} tercentang={!!p.qualifiedAt} terkunci={ubah.isPending} onUbah={(v) => ubah.mutate({ pesertaId: p.id, memenuhi: v })} />
            ))}
          </ul>
          <p className="text-xs text-tinta-700">
            {memenuhi} dari {peserta.length} peserta memenuhi syarat; {tampil.length} ditampilkan. Jumlah akhir tampil di konfirmasi.
          </p>
          {galat ? (
            <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
              {galat}
            </p>
          ) : null}
          <Tombol varian="sekunder" className="w-full bg-krem-50" onClick={onLihatSemua}>
            Lihat semua peserta
          </Tombol>
          <div className="h-px bg-krem-200" aria-hidden="true" />
          <p className="text-xs text-hutan-900">Poin hanya bisa dibagikan sekali. Setelah itu centang tidak bisa diubah.</p>
          <div>
            <Tombol disabled={memenuhi === 0} onClick={onBagikan}>
              {memenuhi > 0 ? `Bagikan ${formatNumber(event.pointsReward)} poin ke peserta tercentang…` : 'Centang peserta memenuhi syarat dulu'}
            </Tombol>
          </div>
        </>
      )}
    </section>
  );
}

type Dialog = { jenis: 'bagikan' | 'ubah' | 'batalkan' | 'hapus'; id: string };

export default function EventPage() {
  // useSearchParams (state tabel di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <EventAdmin />
    </Suspense>
  );
}

function EventAdmin() {
  const api = useApi();
  const { data: session } = useSession();
  const status = useStatusSesiStabil();
  const superAdmin = isSuperAdminUser(session?.user);
  const siap = status === 'authenticated';
  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_HALAMAN, urutBawaan: { kolom: 'mulai', arah: 'desc' } });

  const lingkup = tabel.param('lingkup') ?? SEMUA;
  const komunitasFilter = tabel.param('komunitas') ?? SEMUA;
  const statusFilter = tabel.param('status') ?? SEMUA;
  const pembuatFilter = tabel.param('oleh') ?? SEMUA;

  const [pilihId, setPilihId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabPanel>('detail');
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const daftarKomunitas = useDaftarKomunitas();
  const komunitas = useMemo(() => daftarKomunitas.data?.items ?? [], [daftarKomunitas.data]);
  const komunitasWilayah = useMemo(() => (superAdmin ? null : new Set(komunitas.map((k) => k.id))), [superAdmin, komunitas]);

  const query = useQuery({
    queryKey: ['admin-events', lingkup, komunitasFilter],
    queryFn: async () => {
      const ambil = (page: number) =>
        api<PaginatedData<EventItem>>('/events', {
          query: {
            page,
            pageSize: UKURAN_AMBIL,
            scope: lingkup === SEMUA ? undefined : lingkup,
            komunitasId: komunitasFilter === SEMUA ? undefined : komunitasFilter
          }
        });
      const pertama = await ambil(1);
      const items = [...pertama.items];
      for (let page = 2; items.length < pertama.total && items.length < AMBIL_MAKS && page <= AMBIL_MAKS / UKURAN_AMBIL; page++) {
        const lanjut = await ambil(page);
        if (lanjut.items.length === 0) break;
        items.push(...lanjut.items);
      }
      return { ...pertama, items };
    },
    enabled: siap,
    placeholderData: keepPreviousData
  });
  const semua = useMemo(() => query.data?.items ?? [], [query.data]);

  const tersaring = useMemo(() => {
    const q = tabel.cari.trim().toLowerCase();
    const hasil = semua.filter((e) => {
      const s = statusEvent(e);
      if (statusFilter === BELUM_DIBAGI ? !poinBelumDibagi(e) : statusFilter !== SEMUA && s !== statusFilter) return false;
      if (pembuatFilter !== SEMUA && labelDibuatOleh(e).toUpperCase() !== pembuatFilter) return false;
      if (q && !`${e.title} ${e.location ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const kolom = tabel.urut?.kolom ?? 'mulai';
    const arah = tabel.urut?.arah === 'asc' ? 1 : -1;
    const kunci = (e: EventItem) => (kolom === 'peserta' ? e.participantCount : kolom === 'poin' ? e.pointsReward : new Date(e.startsAt).getTime());
    return [...hasil].sort((a, b) => (kunci(a) - kunci(b)) * arah);
  }, [semua, tabel.cari, tabel.urut, statusFilter, pembuatFilter]);

  const total = tersaring.length;
  const halamanAkhir = Math.max(1, Math.ceil(total / UKURAN_HALAMAN));
  const halaman = Math.min(tabel.halaman, halamanAkhir);
  const items = tersaring.slice((halaman - 1) * UKURAN_HALAMAN, halaman * UKURAN_HALAMAN);
  const indeks = pilihId ? items.findIndex((e) => e.id === pilihId) : -1;
  const dipilih = pilihId ? (semua.find((e) => e.id === pilihId) ?? null) : null;
  const kartuPoin = useMemo(
    () =>
      semua
        .filter((e) => poinBelumDibagi(e) && bisaDiubah(e, superAdmin))
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0],
    [semua, superAdmin]
  );
  const eventDialog = dialog ? (semua.find((e) => e.id === dialog.id) ?? null) : null;

  const pindah = (arah: -1 | 1) => {
    const t = items[indeks + arah];
    if (t) setPilihId(t.id);
  };
  const bukaPanel = (e: EventItem, t: TabPanel = 'detail') => {
    setPilihId(e.id);
    setTab(t);
  };

  const kolom: KolomInteraktif<EventItem>[] = [
    {
      id: 'mulai',
      label: 'Event',
      sortable: true,
      tetap: true,
      lebar: 'flex-1 min-w-0',
      render: (e) => (
        <div className="flex min-w-0 flex-col gap-1">
          <SelUtama judul={e.title} keterangan={`${waktuLengkap(e.startsAt)} · ${e.location ?? 'Lokasi belum ditentukan'}`} />
          <div className="flex">
            <Lencana varian={e.scope === 'KOMUNITAS' ? 'daun' : 'hutan'}>{e.scope === 'KOMUNITAS' ? 'Komunitas' : 'Global'}</Lencana>
          </div>
        </div>
      )
    },
    {
      id: 'dibuat',
      label: 'Dibuat oleh · Sasaran',
      lebar: 'w-[200px] shrink-0',
      render: (e) => <SelUtama judul={labelDibuatOleh(e)} keterangan={labelSasaran(e)} />
    },
    {
      id: 'peserta',
      label: 'Peserta',
      sortable: true,
      lebar: 'w-[112px] shrink-0',
      render: (e) => <SelUtama judul={`${formatNumber(e.participantCount)} peserta`} keterangan={e.capacity !== null ? `kapasitas ${formatNumber(e.capacity)}` : 'tanpa batas'} />
    },
    {
      id: 'poin',
      label: 'Poin',
      sortable: true,
      lebar: 'w-[76px] shrink-0',
      render: (e) => <p className="text-xs text-tinta-900">{formatNumber(e.pointsReward)} poin</p>
    },
    {
      id: 'status',
      label: 'Status',
      lebar: 'w-[120px] shrink-0',
      render: (e) => {
        const s = statusEvent(e);
        if (poinBelumDibagi(e)) return <Lencana varian="peringatan">Belum dibagi</Lencana>;
        return <Lencana varian={VARIAN_STATUS[s]}>{LABEL_STATUS[s]}</Lencana>;
      }
    }
  ];

  const filterAktif: FilterAktif[] = [
    ...(lingkup !== SEMUA ? [{ kunci: 'lingkup', label: `Lingkup: ${OPSI_LINGKUP.find((o) => o.value === lingkup)?.label ?? lingkup}` }] : []),
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${komunitas.find((k) => k.id === komunitasFilter)?.name ?? '…'}` }] : []),
    ...(statusFilter !== SEMUA ? [{ kunci: 'status', label: `Status: ${OPSI_STATUS.find((o) => o.value === statusFilter)?.label ?? statusFilter}` }] : []),
    ...(pembuatFilter !== SEMUA ? [{ kunci: 'oleh', label: `Dibuat oleh: ${OPSI_PEMBUAT.find((o) => o.value === pembuatFilter)?.label ?? pembuatFilter}` }] : [])
  ];

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Event
        </nav>
      }
      judul="Event"
      subjudul="Jadwal event Global dan Komunitas, peserta yang memenuhi syarat, dan pembagian poin."
    />
  );

  if (status === 'loading' || (query.isPending && !query.data)) {
    return (
      <>
        {judul}
        <MemuatTabel label="Memuat event" />
      </>
    );
  }
  if (query.isError && !query.data) {
    return (
      <>
        {judul}
        <KeadaanGagal keterangan={pesanGalat(query.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void query.refetch()} />
      </>
    );
  }

  const tanpaFilter = filterAktif.length === 0 && !tabel.cari;
  const kosongSemua = semua.length === 0 && tanpaFilter;

  return (
    <>
      {judul}
      {query.data && query.data.total > semua.length ? (
        <p role="note" className="rounded-r1-12 bg-kartu px-4 py-3 text-xs text-tinta-700">
          Menampilkan {formatNumber(semua.length)} dari {formatNumber(query.data.total)} event.
        </p>
      ) : null}

      {kosongSemua ? (
        <KeadaanKosong judul="Belum ada event" keterangan="Buat event lewat panel Buat event di bawah." />
      ) : (
        <TabelInteraktif
          idTabel="admin-event"
          labelTabel="Daftar event"
          kolom={kolom}
          baris={items}
          kunci={(e) => e.id}
          labelBaris={(e) => `Event ${e.title}`}
          state={tabel}
          total={total}
          memuat={query.isFetching && !query.data}
          galat={query.isError ? pesanGalat(query.error, 'Event gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
          onCobaLagi={() => void query.refetch()}
          kosong={{ judul: 'Tidak ada event', keterangan: 'Tidak ada event yang cocok dengan filter ini.' }}
          cari={{ label: 'Cari judul atau lokasi event', placeholder: 'Cari judul atau lokasi event' }}
          filter={
            <>
              <PilihanBercari label="Lingkup" opsi={OPSI_LINGKUP} nilai={lingkup} onUbah={(v) => tabel.aturParam({ lingkup: v === SEMUA ? undefined : v })} />
              <PilihanBercari
                label="Komunitas"
                opsi={[{ value: SEMUA, label: 'Semua' }, ...komunitas.map((k) => ({ value: k.id, label: k.name }))]}
                nilai={komunitasFilter}
                onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v })}
                placeholderCari="Ketik nama komunitas…"
                teksKosong="Komunitas tidak ditemukan"
              />
              <PilihanBercari label="Status" opsi={OPSI_STATUS} nilai={statusFilter} onUbah={(v) => tabel.aturParam({ status: v === SEMUA ? undefined : v })} />
              <PilihanBercari label="Dibuat oleh" opsi={OPSI_PEMBUAT} nilai={pembuatFilter} onUbah={(v) => tabel.aturParam({ oleh: v === SEMUA ? undefined : v })} />
            </>
          }
          filterAktif={filterAktif}
          onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
          onHapusSemuaFilter={() => tabel.aturUlang(['lingkup', 'komunitas', 'status', 'oleh'])}
          kunciDipilih={pilihId}
          onPilih={(e) => bukaPanel(e)}
          pintasan={{ buka: (e) => bukaPanel(e) }}
          satuan={`event, ${tabel.urut?.arah === 'asc' ? 'terlama' : 'terbaru'} dulu`}
        />
      )}

      <div className="flex flex-col items-start gap-6 min-[1200px]:flex-row">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-6">
          {kartuPoin ? <KartuPoin event={kartuPoin} onLihatSemua={() => bukaPanel(kartuPoin, 'peserta')} onBagikan={() => setDialog({ jenis: 'bagikan', id: kartuPoin.id })} /> : null}
        </div>
        <PanelBuatEvent superAdmin={superAdmin} />
      </div>

      <PanelEvent
        event={dipilih}
        tab={tab}
        onTab={setTab}
        onTutup={() => setPilihId(null)}
        superAdmin={superAdmin}
        komunitasWilayah={komunitasWilayah}
        navigasi={{
          posisi: indeks >= 0 ? `${formatNumber((halaman - 1) * UKURAN_HALAMAN + indeks + 1)} dari ${formatNumber(total)} event` : '',
          onSebelumnya: indeks > 0 ? () => pindah(-1) : undefined,
          onBerikutnya: indeks >= 0 && indeks < items.length - 1 ? () => pindah(1) : undefined
        }}
        onBagikan={() => dipilih && setDialog({ jenis: 'bagikan', id: dipilih.id })}
        onUbah={() => dipilih && setDialog({ jenis: 'ubah', id: dipilih.id })}
        onBatalkan={() => dipilih && setDialog({ jenis: 'batalkan', id: dipilih.id })}
        onHapus={() => dipilih && setDialog({ jenis: 'hapus', id: dipilih.id })}
      />

      {dialog && eventDialog ? (
        dialog.jenis === 'bagikan' ? (
          <DialogBagikanPoin event={eventDialog} namaAdmin={session?.user?.name ?? undefined} peranAdmin={superAdmin ? 'Super Admin' : 'Admin Wilayah'} onTutup={() => setDialog(null)} />
        ) : dialog.jenis === 'ubah' ? (
          <DialogKelolaEvent event={eventDialog} onTutup={() => setDialog(null)} onHapus={() => setDialog({ jenis: 'hapus', id: eventDialog.id })} />
        ) : dialog.jenis === 'batalkan' ? (
          <DialogBatalkanEvent event={eventDialog} onTutup={() => setDialog(null)} />
        ) : (
          <DialogHapusEvent event={eventDialog} onTutup={() => setDialog(null)} />
        )
      ) : null}
    </>
  );
}
