'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { WAITING_POLL_MS } from '@/lib/query-keys';
import { isSuperAdminUser, RewardFulfillmentMethod, type KomunitasSummary, type PaginatedData } from '@green-community/types';
import {
  DialogAlasanAdmin,
  DialogEkspor,
  DialogMassalAdmin,
  JudulHalaman,
  KartuRingkasan,
  KeadaanGagal,
  KeadaanKosong,
  MemuatRingkasan,
  MemuatTabel,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tabel,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type HasilMassal,
  type KolomTabel
} from '@/components/admin-1';
import { DialogBatalkanPenukaran } from './aksi-penukaran';
import { DialogHapusHadiah, DialogTambahHadiah, DialogUbahHadiah } from './dialog-hadiah';
import { PanelHadiah } from './panel-hadiah';
import { PanelPenukaran } from './panel-penukaran';
import { PanelProses } from './panel-proses';
import { Segmen } from './segmen';
import {
  chipFilterKatalog,
  keteranganUrut,
  KOLOM_KATALOG,
  OPSI_DIBUAT,
  OPSI_LINGKUP,
  OPSI_STATUS,
  saringHadiah,
  SEMUA,
  urutkanKatalog
} from './tabel-hadiah';
import {
  bisaKelolaHadiah,
  giliranAdmin,
  LABEL_METODE_PENDEK,
  labelUmur,
  muatUlangHadiah,
  namaHadiah,
  perluAlasan,
  pesanGalat,
  poin,
  umurHari,
  type HadiahAdmin,
  type PenukaranAdmin
} from './data';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

type StatusPenukaran = 'PENDING' | 'FULFILLED' | 'CANCELLED';
const UKURAN_RIWAYAT = 10;
const UKURAN_KATALOG = 8;
/** Batas baris ekspor di BE (EXPORT_MAX_ROWS). */
const BATAS_BARIS_EKSPOR = 10000;

const KOLOM_ANGGOTA: KolomTabel<PenukaranAdmin> = {
  id: 'anggota',
  judul: 'Anggota',
  lebar: 'flex-1',
  render: (r) => <SelUtama judul={r.anggotaName} keterangan={r.komunitasName} />
};
const KOLOM_HADIAH: KolomTabel<PenukaranAdmin> = {
  id: 'hadiah',
  judul: 'Hadiah',
  lebar: 'flex-1',
  render: (r) => (
    <SelUtama
      judul={namaHadiah(r)}
      keterangan={`${LABEL_METODE_PENDEK[r.fulfillmentMethod] ?? r.fulfillmentMethod} · ${poin(r.pointsSpent)}`}
    />
  )
};

function BagianGiliran({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-base font-bold text-hutan-900">{judul}</h3>
      {children}
    </section>
  );
}

const tabelDalamKartu = 'min-w-0 rounded-none bg-transparent p-0';

/*
 * Hadiah dan penukaran Admin 1.0 (section 150472): Normal 158387, panel hadiah 278152, panel penukaran 278795, massal 279432, alasan 280017,
 * tambah 174764, Admin Wilayah 280617, tablet 281296. Katalog = tabel interaktif (cari, chip Lingkup/Komunitas/Status/Dibuat oleh, Atur kolom,
 * centang); state di URL (`q`, `urut`, `hal`, `lingkup`, `komunitas`, `status`, `dibuat`). GET /rewards tanpa paginasi, jadi saring/urut/halaman di klien.
 */
export default function HadiahPage() {
  // useSearchParams (state tabel di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Hadiah />
    </Suspense>
  );
}

type KeputusanStatus = { hadiah: HadiahAdmin; aktif: boolean };
type Massal = { terpilih: HadiahAdmin[]; bersihkan: () => void; aktif: boolean };

function Hadiah() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const status = useStatusSesiStabil();
  const superAdmin = isSuperAdminUser(session?.user);
  const wilayah = session?.user?.regionScope;
  const siap = status === 'authenticated';

  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_KATALOG });
  const filterKatalog = {
    cari: tabel.cari,
    lingkup: tabel.param('lingkup') ?? SEMUA,
    komunitas: tabel.param('komunitas') ?? SEMUA,
    status: tabel.param('status') ?? SEMUA,
    dibuat: tabel.param('dibuat') ?? SEMUA
  };

  const [tab, setTab] = useState<StatusPenukaran>('PENDING');
  const [komunitasId, setKomunitasId] = useState(SEMUA);
  const [halaman, setHalaman] = useState(1);
  const [pilihId, setPilihId] = useState<string | null>(null);
  const [lihatId, setLihatId] = useState<string | null>(null);
  const [batalkan, setBatalkan] = useState<PenukaranAdmin | null>(null);

  const [hadiahId, setHadiahId] = useState<string | null>(null);
  const [tambah, setTambah] = useState(false);
  const [ubah, setUbah] = useState<HadiahAdmin | null>(null);
  const [hapus, setHapus] = useState<HadiahAdmin | null>(null);
  const [keputusan, setKeputusan] = useState<KeputusanStatus | null>(null);
  const [massal, setMassal] = useState<Massal | null>(null);
  const [eksporBuka, setEksporBuka] = useState(false);
  const [galatStatus, setGalatStatus] = useState<string | undefined>();

  // GET /rewards (admin: includeUnavailable). BE mengirim lingkup, komunitas, pembuat, dan redemptionCount (A4); Admin Wilayah hanya melihat wilayahnya.
  const hadiahQuery = useQuery({
    queryKey: ['rewards-admin'],
    queryFn: () => api<HadiahAdmin[]>('/rewards', { query: { includeUnavailable: true } }),
    enabled: siap
  });
  // GET /komunitas: BE sudah membatasi Admin Wilayah ke wilayahnya (kunci sama dengan halaman Katalog dan harga).
  const komunitasQuery = useQuery({
    queryKey: ['komunitas-scope-options'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled: siap
  });
  const daftarKomunitas = useMemo(() => komunitasQuery.data?.items ?? [], [komunitasQuery.data]);
  const komunitasDipilih = daftarKomunitas.find((k) => k.id === komunitasId);
  const filterKomunitas = komunitasId === SEMUA ? {} : { komunitasId };
  const namaKomunitas = (id: string) => daftarKomunitas.find((k) => k.id === id)?.name ?? 'Komunitas';

  // GET /rewards/redemptions/manage (dipagari wilayah oleh BE). Menunggu: satu panggilan untuk ringkasan dan dua antrean.
  const menungguQuery = useQuery({
    queryKey: ['reward-redemptions-manage', 'admin', 'PENDING', komunitasId],
    queryFn: () =>
      api<PaginatedData<PenukaranAdmin>>('/rewards/redemptions/manage', {
        query: { status: 'PENDING', ...filterKomunitas, pageSize: 100 }
      }),
    enabled: siap,
    refetchInterval: WAITING_POLL_MS
  });
  const riwayatQuery = useQuery({
    queryKey: ['reward-redemptions-manage', 'admin', tab, komunitasId, halaman],
    queryFn: () =>
      api<PaginatedData<PenukaranAdmin>>('/rewards/redemptions/manage', {
        query: { status: tab, ...filterKomunitas, page: halaman, pageSize: UKURAN_RIWAYAT }
      }),
    enabled: siap && tab !== 'PENDING',
    placeholderData: keepPreviousData
  });

  const ubahStatus = useMutation({
    mutationFn: ({ id, isActive, reason }: { id: string; isActive: boolean; reason?: string }) =>
      api(`/rewards/${id}`, { method: 'PATCH', body: { isActive, ...(reason ? { reason } : {}) } }),
    onSuccess: (_d, v) => {
      muatUlangHadiah(queryClient);
      void queryClient.invalidateQueries({ queryKey: ['rewards-admin'] });
      tampilkanToastBerhasil(v.isActive ? 'Hadiah diaktifkan' : 'Hadiah dinonaktifkan');
      setKeputusan(null);
    },
    onError: (err) => setGalatStatus(pesanGalat(err, 'Gagal mengubah status hadiah.'))
  });

  const menunggu = useMemo(
    () => [...(menungguQuery.data?.items ?? [])].sort((a, b) => a.redeemedAt.localeCompare(b.redeemedAt)),
    [menungguQuery.data]
  );
  const antreanAdmin = menunggu.filter((r) => giliranAdmin(r.fulfillmentMethod));
  const antreanPengurus = menunggu.filter((r) => !giliranAdmin(r.fulfillmentMethod));
  const jumlahDigital = antreanAdmin.filter((r) => r.fulfillmentMethod === RewardFulfillmentMethod.DIGITAL).length;
  const jumlahPartner = antreanAdmin.length - jumlahDigital;
  const terlama = menunggu[0];

  const riwayat = riwayatQuery.data?.items ?? [];
  const totalRiwayat = riwayatQuery.data?.total ?? 0;
  const totalHalaman = Math.max(1, Math.ceil(totalRiwayat / UKURAN_RIWAYAT));
  const dari = totalRiwayat === 0 ? 0 : (halaman - 1) * UKURAN_RIWAYAT + 1;
  const sampai = Math.min(totalRiwayat, halaman * UKURAN_RIWAYAT);

  // Panel proses di samping antrean hanya untuk giliran Admin yang menunggu; riwayat dan antrean Pengurus dibuka di panel samping 520.
  const dipilih = tab === 'PENDING' ? (antreanAdmin.find((r) => r.id === pilihId) ?? antreanAdmin[0] ?? null) : null;
  const daftarLihat = tab === 'PENDING' ? menunggu : riwayat;
  const indeksLihat = lihatId ? daftarLihat.findIndex((r) => r.id === lihatId) : -1;
  const penukaranDilihat = indeksLihat >= 0 ? daftarLihat[indeksLihat] : null;

  const semuaHadiah = useMemo(() => hadiahQuery.data ?? [], [hadiahQuery.data]);
  const hadiahTersaring = useMemo(
    () => urutkanKatalog(saringHadiah(semuaHadiah, filterKatalog), tabel.urut),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [semuaHadiah, filterKatalog.cari, filterKatalog.lingkup, filterKatalog.komunitas, filterKatalog.status, filterKatalog.dibuat, tabel.urut]
  );
  const mulai = (tabel.halaman - 1) * UKURAN_KATALOG;
  const hadiahHalaman = hadiahTersaring.slice(mulai, mulai + UKURAN_KATALOG);
  const indeksHadiah = hadiahId ? hadiahTersaring.findIndex((h) => h.id === hadiahId) : -1;
  const hadiahDipilih = indeksHadiah >= 0 ? hadiahTersaring[indeksHadiah] : null;
  const filterAktif = chipFilterKatalog(filterKatalog, namaKomunitas);
  const KUNCI_FILTER = ['lingkup', 'komunitas', 'status', 'dibuat'];

  const muatUlang = () => {
    void hadiahQuery.refetch();
    void menungguQuery.refetch();
    void komunitasQuery.refetch();
    if (tab !== 'PENDING') void riwayatQuery.refetch();
  };

  // Aktif/nonaktif satu hadiah: hadiah komunitas buatan Pengurus lewat dialog alasan Admin (A4-D1), selain itu langsung.
  const aturAktif = (h: HadiahAdmin, aktif: boolean) => {
    setGalatStatus(undefined);
    if (perluAlasan(h)) setKeputusan({ hadiah: h, aktif });
    else ubahStatus.mutate({ id: h.id, isActive: aktif });
  };

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Hadiah dan penukaran
        </nav>
      }
      judul="Hadiah dan penukaran"
      subjudul="Proses penukaran digital dan partner, pantau yang diambil di komunitas, dan kelola katalog Global dan komunitas."
      aksi={
        <>
          <Tombol onClick={() => setTambah(true)}>Tambah hadiah</Tombol>
          <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
            Ekspor penukaran
          </Tombol>
        </>
      }
    />
  );

  if (status === 'loading' || (hadiahQuery.isPending && menungguQuery.isPending)) {
    return (
      <>
        {judul}
        <MemuatRingkasan label="Memuat ringkasan penukaran" />
        <MemuatTabel label="Memuat hadiah dan penukaran" />
      </>
    );
  }
  if (hadiahQuery.isError && menungguQuery.isError) {
    return (
      <>
        {judul}
        <KeadaanGagal
          keterangan={pesanGalat(menungguQuery.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi.')}
          onCobaLagi={muatUlang}
        />
      </>
    );
  }

  const ketTotal = komunitasDipilih ? komunitasDipilih.name : superAdmin ? 'semua komunitas' : `komunitas di wilayah ${wilayah ?? 'Anda'}`;
  const hariTerlama = terlama ? umurHari(terlama.redeemedAt) : 0;

  const kolomUmur: KolomTabel<PenukaranAdmin> = {
    id: 'umur',
    judul: 'Umur',
    lebar: 'w-[72px] shrink-0',
    render: (r) => <p className="text-sm font-semibold text-tinta-900">{labelUmur(r.redeemedAt)}</p>
  };
  const kolomAdmin: KolomTabel<PenukaranAdmin>[] = [
    KOLOM_ANGGOTA,
    KOLOM_HADIAH,
    kolomUmur,
    {
      id: 'aksi',
      judul: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      render: (r) => (
        <Tombol varian="sekunder" aria-label={`Proses ${namaHadiah(r)} untuk ${r.anggotaName}`} onClick={() => setPilihId(r.id)}>
          Proses
        </Tombol>
      )
    }
  ];
  const kolomPengurus: KolomTabel<PenukaranAdmin>[] = [
    KOLOM_ANGGOTA,
    KOLOM_HADIAH,
    kolomUmur,
    {
      id: 'aksi',
      judul: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      render: (r) => (
        <Tombol varian="sekunder" aria-label={`Lihat ${namaHadiah(r)} untuk ${r.anggotaName}`} onClick={() => setLihatId(r.id)}>
          Lihat
        </Tombol>
      )
    }
  ];
  const kolomRiwayat: KolomTabel<PenukaranAdmin>[] = [
    KOLOM_ANGGOTA,
    KOLOM_HADIAH,
    {
      id: 'tanggal',
      judul: tab === 'FULFILLED' ? 'Selesai' : 'Dibatalkan',
      lebar: 'w-[96px] shrink-0',
      render: (r) => {
        const t = tab === 'FULFILLED' ? r.fulfilledAt : r.cancelledAt;
        return (
          <p className="text-sm text-tinta-900">
            {t ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(t)) : '–'}
          </p>
        );
      }
    },
    {
      id: 'aksi',
      judul: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      render: (r) => (
        <Tombol varian="sekunder" aria-label={`Lihat ${namaHadiah(r)} untuk ${r.anggotaName}`} onClick={() => setLihatId(r.id)}>
          Lihat
        </Tombol>
      )
    }
  ];

  let isiAntrean: React.ReactNode;
  if (tab === 'PENDING') {
    if (menungguQuery.isPending) isiAntrean = <MemuatTabel label="Memuat antrean penukaran" />;
    else if (menungguQuery.isError)
      isiAntrean = (
        <KeadaanGagal
          keterangan={pesanGalat(menungguQuery.error, 'Antrean penukaran gagal dimuat. Periksa koneksi lalu coba lagi.')}
          onCobaLagi={() => void menungguQuery.refetch()}
        />
      );
    else if (menunggu.length === 0)
      isiAntrean = (
        <KeadaanKosong
          judul="Tidak ada penukaran menunggu"
          keterangan={
            komunitasDipilih
              ? `Belum ada penukaran yang menunggu di ${komunitasDipilih.name}.`
              : 'Penukaran baru dari Anggota akan muncul di sini.'
          }
        />
      );
    else
      isiAntrean = (
        <div className="flex flex-col gap-4">
          <BagianGiliran judul={`Giliran Admin: digital dan partner (${antreanAdmin.length})`}>
            {antreanAdmin.length === 0 ? (
              <p className="rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-700">Tidak ada penukaran digital atau partner yang menunggu.</p>
            ) : (
              <Tabel
                className={tabelDalamKartu}
                labelTabel="Antrean giliran Admin"
                kolom={kolomAdmin}
                baris={antreanAdmin}
                kunci={(r) => r.id}
                labelBaris={(r) => `Penukaran ${namaHadiah(r)} oleh ${r.anggotaName}`}
                kunciDipilih={dipilih?.id ?? null}
                onPilih={(r) => setPilihId(r.id)}
              />
            )}
          </BagianGiliran>
          <BagianGiliran judul={`Giliran Pengurus: diambil di komunitas (${antreanPengurus.length})`}>
            {antreanPengurus.length === 0 ? (
              <p className="rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-700">Tidak ada penukaran yang menunggu diambil di komunitas.</p>
            ) : (
              <Tabel
                className={tabelDalamKartu}
                labelTabel="Antrean giliran Pengurus"
                kolom={kolomPengurus}
                baris={antreanPengurus}
                kunci={(r) => r.id}
                labelBaris={(r) => `Penukaran ${namaHadiah(r)} oleh ${r.anggotaName}`}
                onPilih={(r) => setLihatId(r.id)}
              />
            )}
          </BagianGiliran>
        </div>
      );
  } else if (riwayatQuery.isPending) isiAntrean = <MemuatTabel label="Memuat penukaran" />;
  else if (riwayatQuery.isError && !riwayatQuery.data)
    isiAntrean = (
      <KeadaanGagal
        keterangan={pesanGalat(riwayatQuery.error, 'Daftar penukaran gagal dimuat. Periksa koneksi lalu coba lagi.')}
        onCobaLagi={() => void riwayatQuery.refetch()}
      />
    );
  else if (totalRiwayat === 0)
    isiAntrean = (
      <KeadaanKosong
        judul={tab === 'FULFILLED' ? 'Belum ada penukaran selesai' : 'Belum ada penukaran dibatalkan'}
        keterangan="Penukaran dengan status ini akan tampil di sini."
      />
    );
  else
    isiAntrean = (
      <BagianGiliran judul={tab === 'FULFILLED' ? 'Selesai, tanggal tukar terbaru di atas' : 'Dibatalkan, tanggal tukar terbaru di atas'}>
        <Tabel
          className={tabelDalamKartu}
          labelTabel={tab === 'FULFILLED' ? 'Penukaran selesai' : 'Penukaran dibatalkan'}
          kolom={kolomRiwayat}
          baris={riwayat}
          kunci={(r) => r.id}
          labelBaris={(r) => `Penukaran ${namaHadiah(r)} oleh ${r.anggotaName}`}
          kunciDipilih={lihatId}
          onPilih={(r) => setLihatId(r.id)}
          paginasi={{
            ringkasan: `${formatNumber(dari)}–${formatNumber(sampai)} dari ${formatNumber(totalRiwayat)} penukaran`,
            onSebelumnya: halaman > 1 ? () => setHalaman((p) => p - 1) : undefined,
            onBerikutnya: halaman < totalHalaman ? () => setHalaman((p) => p + 1) : undefined
          }}
        />
      </BagianGiliran>
    );

  const jumlahMenunggu = menungguQuery.data?.total ?? menunggu.length;
  const katalogKosong = !hadiahQuery.isPending && !hadiahQuery.isError && semuaHadiah.length === 0;

  return (
    <>
      {judul}

      <div className="flex flex-wrap items-stretch gap-6" aria-label="Ringkasan penukaran">
        <KartuRingkasan nada="gelap" judul="Menunggu diproses" nilai={formatNumber(jumlahMenunggu)} keterangan={ketTotal} />
        <KartuRingkasan
          judul="Giliran Admin"
          nilai={formatNumber(antreanAdmin.length)}
          keterangan={`${jumlahDigital} digital, ${jumlahPartner} partner`}
        />
        <KartuRingkasan judul="Giliran Pengurus" nilai={formatNumber(antreanPengurus.length)} keterangan="diambil di komunitas" />
        <KartuRingkasan
          judul="Menunggu terlama"
          nilai={terlama ? (hariTerlama === 0 ? 'Hari ini' : `${hariTerlama} hari`) : '–'}
          keterangan={terlama ? `${terlama.anggotaName}, ${terlama.komunitasName}` : 'Tidak ada yang menunggu'}
        />
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section id="antrean-penukaran" aria-label="Antrean penukaran" className="flex min-w-0 flex-1 basis-[420px] flex-col gap-4 rounded-r1-20 bg-kartu p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmen
              label="Status penukaran"
              opsi={[
                { id: 'PENDING', label: `Menunggu (${formatNumber(jumlahMenunggu)})` },
                { id: 'FULFILLED', label: 'Selesai' },
                { id: 'CANCELLED', label: 'Dibatalkan' }
              ]}
              nilai={tab}
              onUbah={(id) => {
                setTab(id as StatusPenukaran);
                setHalaman(1);
                setPilihId(null);
                setLihatId(null);
              }}
            />
            <PilihanBercari
              label="Komunitas"
              opsi={[{ value: SEMUA, label: 'Semua' }, ...daftarKomunitas.map((k) => ({ value: k.id, label: k.name }))]}
              nilai={komunitasId}
              onUbah={(v) => {
                setKomunitasId(v);
                setHalaman(1);
                setPilihId(null);
                setLihatId(null);
              }}
              placeholderCari="Cari komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
          </div>
          {isiAntrean}
        </section>
        {dipilih && antreanAdmin.length > 0 ? <PanelProses p={dipilih} onBatalkan={setBatalkan} /> : null}
      </div>

      {galatStatus ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galatStatus}
        </p>
      ) : null}
      {!superAdmin ? (
        <p role="note" className="rounded-r1-12 bg-kuning-100 p-3 text-sm font-semibold text-kuning-900">
          Hadiah Global hanya dapat diubah Super Admin. Anda dapat melihatnya, mengubah hadiah komunitas di {wilayah ? `wilayah ${wilayah}` : 'wilayah Anda'}, dan memproses penukaran.
        </p>
      ) : null}

      {hadiahQuery.isPending ? (
        <MemuatTabel label="Memuat katalog hadiah" />
      ) : (
        <TabelInteraktif
          idTabel="admin-hadiah-katalog"
          labelTabel="Katalog hadiah"
          kolom={KOLOM_KATALOG}
          baris={hadiahHalaman}
          kunci={(h) => h.id}
          labelBaris={(h) => `Hadiah ${h.name}`}
          state={tabel}
          total={hadiahTersaring.length}
          galat={hadiahQuery.isError && !hadiahQuery.data ? pesanGalat(hadiahQuery.error, 'Katalog hadiah gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
          onCobaLagi={() => void hadiahQuery.refetch()}
          kosong={
            katalogKosong
              ? { judul: 'Belum ada hadiah', keterangan: 'Hadiah yang ditambahkan akan tampil di sini dan bisa ditukar Anggota dengan poin.' }
              : { judul: 'Tidak ada hadiah yang cocok', keterangan: 'Ubah kata kunci atau filter, lalu coba lagi.' }
          }
          cari={{ label: 'Cari nama hadiah atau kategori', placeholder: 'Cari nama hadiah atau kategori' }}
          filter={
            <>
              <PilihanBercari label="Lingkup" opsi={OPSI_LINGKUP} nilai={filterKatalog.lingkup} onUbah={(v) => tabel.aturParam({ lingkup: v === SEMUA ? undefined : v })} />
              <PilihanBercari
                label="Komunitas"
                opsi={[{ value: SEMUA, label: 'Semua' }, ...daftarKomunitas.map((k) => ({ value: k.id, label: k.name }))]}
                nilai={filterKatalog.komunitas}
                onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v })}
                placeholderCari="Cari komunitas…"
                teksKosong="Komunitas tidak ditemukan"
              />
              <PilihanBercari label="Status" opsi={OPSI_STATUS} nilai={filterKatalog.status} onUbah={(v) => tabel.aturParam({ status: v === SEMUA ? undefined : v })} />
              <PilihanBercari label="Dibuat oleh" opsi={OPSI_DIBUAT} nilai={filterKatalog.dibuat} onUbah={(v) => tabel.aturParam({ dibuat: v === SEMUA ? undefined : v })} />
            </>
          }
          filterAktif={filterAktif}
          onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
          onHapusSemuaFilter={() => tabel.aturUlang(KUNCI_FILTER)}
          aksiMassal={({ terpilih, bersihkan }) => (
            <>
              <Tombol varian="bahayaGaris" onClick={() => setMassal({ terpilih, bersihkan, aktif: false })}>
                Nonaktifkan {formatNumber(terpilih.length)}…
              </Tombol>
              <Tombol onClick={() => setMassal({ terpilih, bersihkan, aktif: true })}>Aktifkan {formatNumber(terpilih.length)}</Tombol>
            </>
          )}
          kunciDipilih={hadiahId}
          onPilih={(h) => setHadiahId(h.id)}
          pintasan={{ buka: (h) => setHadiahId(h.id) }}
          satuan={`hadiah, ${keteranganUrut(tabel.urut)}`}
        />
      )}

      <PanelHadiah
        hadiah={hadiahDipilih}
        superAdmin={superAdmin}
        wilayah={wilayah}
        sedangMengubahStatus={ubahStatus.isPending}
        posisi={indeksHadiah >= 0 ? `${formatNumber(indeksHadiah + 1)} dari ${formatNumber(hadiahTersaring.length)} hadiah` : ''}
        onSebelumnya={indeksHadiah > 0 ? () => setHadiahId(hadiahTersaring[indeksHadiah - 1].id) : undefined}
        onBerikutnya={indeksHadiah >= 0 && indeksHadiah < hadiahTersaring.length - 1 ? () => setHadiahId(hadiahTersaring[indeksHadiah + 1].id) : undefined}
        onTutup={() => setHadiahId(null)}
        onUbah={(h) => setUbah(h)}
        onHapus={(h) => setHapus(h)}
        onAktif={aturAktif}
        onLihatPenukaran={(h) => {
          // Riwayat penukaran dipersempit ke komunitas hadiah (hadiah Global: semua komunitas); BE belum menyaring per hadiah.
          setHadiahId(null);
          setTab('FULFILLED');
          setHalaman(1);
          setKomunitasId(h.komunitasId ?? SEMUA);
          document.getElementById('antrean-penukaran')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      <PanelPenukaran
        penukaran={penukaranDilihat}
        posisi={indeksLihat >= 0 ? `${formatNumber(indeksLihat + 1)} dari ${formatNumber(daftarLihat.length)} ${tab === 'PENDING' ? 'menunggu' : 'penukaran'}` : ''}
        onSebelumnya={indeksLihat > 0 ? () => setLihatId(daftarLihat[indeksLihat - 1].id) : undefined}
        onBerikutnya={indeksLihat >= 0 && indeksLihat < daftarLihat.length - 1 ? () => setLihatId(daftarLihat[indeksLihat + 1].id) : undefined}
        onTutup={() => setLihatId(null)}
        onBatalkan={(p) => {
          setLihatId(null);
          setBatalkan(p);
        }}
      />

      <DialogTambahHadiah buka={tambah} onBukaBerubah={setTambah} superAdmin={superAdmin} komunitas={daftarKomunitas.map((k) => ({ id: k.id, name: k.name }))} />
      <DialogUbahHadiah hadiah={ubah} onTutup={() => setUbah(null)} />
      <DialogHapusHadiah hadiah={hapus} onTutup={() => setHapus(null)} />
      <DialogBatalkanPenukaran penukaran={batalkan} onTutup={() => setBatalkan(null)} />

      <DialogAlasanAdmin
        buka={Boolean(keputusan)}
        onBukaBerubah={(b) => !b && !ubahStatus.isPending && setKeputusan(null)}
        judul={keputusan?.aktif ? 'Aktifkan hadiah komunitas' : 'Nonaktifkan hadiah komunitas'}
        objek={keputusan ? `${keputusan.hadiah.name} · ${keputusan.hadiah.komunitasName ?? 'komunitas'} · dibuat Pengurus` : undefined}
        ringkasan={
          keputusan
            ? [
                { label: 'Status (lama menjadi baru)', nilai: keputusan.aktif ? 'Nonaktif menjadi Aktif' : 'Aktif menjadi Nonaktif' },
                { label: 'Berlaku', nilai: keputusan.aktif ? 'Segera, tampil lagi ke Anggota' : 'Segera, hilang dari Anggota' },
                { label: 'Pemberitahuan', nilai: 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.' }
              ]
            : undefined
        }
        labelAksi={keputusan?.aktif ? 'Aktifkan hadiah' : 'Nonaktifkan hadiah'}
        sedangMemproses={ubahStatus.isPending}
        galat={galatStatus}
        onKonfirmasi={(alasan) => keputusan && ubahStatus.mutate({ id: keputusan.hadiah.id, isActive: keputusan.aktif, reason: alasan })}
      />

      <DialogMassalAdmin
        buka={Boolean(massal)}
        onBukaBerubah={(b) => !b && setMassal(null)}
        judul={massal?.aktif ? 'Aktifkan hadiah' : 'Nonaktifkan hadiah'}
        objek={massal ? `${formatNumber(massal.terpilih.length)} hadiah dipilih` : ''}
        labelAksi={massal?.aktif ? `Aktifkan ${massal.terpilih.length}` : `Nonaktifkan ${massal?.terpilih.length ?? 0}`}
        dampak={
          massal
            ? (() => {
                const global = massal.terpilih.filter((h) => h.scope === 'GLOBAL').length;
                const pengurus = massal.terpilih.filter(perluAlasan).length;
                const kebal = massal.terpilih.filter((h) => !bisaKelolaHadiah(h, superAdmin)).length;
                return (
                  <>
                    {formatNumber(massal.terpilih.length)} dipilih: {formatNumber(global)} Global, {formatNumber(massal.terpilih.length - global)} komunitas
                    ({formatNumber(pengurus)} buatan Pengurus). Satu alasan berlaku untuk semua. Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.
                    {kebal > 0 ? ` ${formatNumber(kebal)} hadiah Global dilewati karena hanya Super Admin yang dapat mengubahnya.` : ''}
                  </>
                );
              })()
            : undefined
        }
        jalankan={(alasan) =>
          api<HasilMassal>('/rewards/bulk-active', {
            method: 'PATCH',
            body: { ids: massal?.terpilih.map((h) => h.id) ?? [], isActive: massal?.aktif ?? false, reason: alasan }
          })
        }
        onSelesai={() => {
          massal?.bersihkan();
          muatUlangHadiah(queryClient);
          void queryClient.invalidateQueries({ queryKey: ['rewards-admin'] });
        }}
      />

      <DialogEkspor
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        judul="Ekspor riwayat penukaran"
        objek="Penukaran sesuai filter yang sedang aktif"
        url="/rewards/redemptions/export"
        params={{ komunitasId: komunitasId === SEMUA ? undefined : komunitasId, status: tab }}
        selaluKirimFormat
        ringkasan={[
          { label: 'Komunitas', nilai: komunitasDipilih ? komunitasDipilih.name : ketTotal },
          { label: 'Status', nilai: tab === 'PENDING' ? 'Menunggu' : tab === 'FULFILLED' ? 'Selesai' : 'Dibatalkan' }
        ]}
        jumlah={tab === 'PENDING' ? jumlahMenunggu : totalRiwayat}
        batas={BATAS_BARIS_EKSPOR}
        satuan="penukaran"
      />
    </>
  );
}
