'use client';

import { Suspense, useMemo, useState, type ComponentType } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { enumAtauKosong } from '@/lib/query-aman';
import { BesiIcon, ElektronikIcon, KacaIcon, KertasIcon, LogamIcon, OrganikIcon, PlastikIcon } from '@/components/icons/waste-facility-icons';
import {
  BarFilter,
  DialogAlasanAdmin,
  JudulHalaman,
  KeadaanGagal,
  KeadaanKosong,
  Lencana,
  MemuatTabel,
  PilihanBercari,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif
} from '@/components/admin-1';
import { cn } from '@/lib/utils';
import { isSuperAdminUser, type KomunitasSummary, type PaginatedData } from '@green-community/types';
import {
  KATEGORI,
  labelKategori,
  labelSatuan,
  LABEL_STATUS,
  pesanGalat,
  rupiah,
  VARIAN_STATUS,
  type ItemKatalog,
  type Lingkup
} from './data';
import { DialogArsipkanItem, DialogHapusItem } from './dialog-arsip';
import { DialogBandingkanHarga } from './dialog-bandingkan';
import { DialogImporCsv } from './dialog-impor';
import { DialogTambahItem, DialogUbahItem, muatUlangKatalog } from './dialog-item';
import { DialogRiwayatHarga } from './dialog-riwayat';
import { PanelHarga } from './panel-harga';
import { useStatusSesiStabil } from '@/hooks/use-sesi-siap';

const PAGE_SIZE = 11;
const SEMUA = 'ALL';
const STATUS_BAWAAN = 'BAWAAN';
const KUNCI_FILTER = ['komunitas', 'kategori', 'status'];

type Ikon = ComponentType<{ className?: string }>;

// Ikon jenis di rel kategori. Seng dan kawat memakai ikon Besi, Lain memakai ikon kotak (belum ada ikon khusus).
const IKON_KATEGORI: Record<string, Ikon> = {
  PLASTIK: PlastikIcon,
  KERTAS: KertasIcon,
  BESI: BesiIcon,
  LOGAM: LogamIcon,
  SENG_KAWAT: BesiIcon,
  KACA: KacaIcon,
  ELEKTRONIK: ElektronikIcon,
  ORGANIK: OrganikIcon,
  LAIN: Package
};

const OPSI_STATUS = [
  { value: STATUS_BAWAAN, label: 'Aktif dan menunggu' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'PENDING', label: 'Menunggu harga' },
  { value: 'ARCHIVED', label: 'Diarsipkan' }
];

function RelKategori({ nilai, onUbah, hitungan, total }: { nilai: string; onUbah: (v: string) => void; hitungan: Record<string, number>; total?: number }) {
  const butir = [{ value: SEMUA, label: 'Semua', jumlah: total }, ...KATEGORI.map((k) => ({ value: k, label: labelKategori(k), jumlah: hitungan[k] ?? 0 }))];
  return (
    <nav
      aria-label="Kategori"
      className="flex flex-col gap-1 rounded-r1-20 bg-kartu px-2 py-3 min-[1360px]:w-[184px] min-[1360px]:shrink-0"
    >
      <p className="px-3 text-sm font-bold text-hutan-900">Kategori</p>
      <div className="flex flex-wrap gap-1 min-[1360px]:flex-col">
        {butir.map((b) => {
          const aktif = b.value === nilai;
          const Ikon = IKON_KATEGORI[b.value];
          return (
            <button
              key={b.value}
              type="button"
              aria-pressed={aktif}
              onClick={() => onUbah(b.value)}
              className={cn(
                'flex h-11 items-center gap-2 rounded-[10px] px-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 min-[1360px]:w-full',
                aktif ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-900 hover:bg-krem-50'
              )}
            >
              {Ikon ? <Ikon className="h-6 w-6 shrink-0" /> : null}
              <span className="min-w-0 flex-1 truncate">{b.label}</span>
              {b.jumlah !== undefined ? <span className={cn('text-xs font-semibold', aktif ? 'text-white' : 'text-tinta-700')}>{formatNumber(b.jumlah)}</span> : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/*
 * Katalog dan harga Admin 1.0 (section 150472): Normal 160843, impor CSV 175276, bandingkan harga 276586, dialog alasan Admin 277130,
 * tablet 276005. Toolbar interaktif (cari, chip Komunitas/Kategori/Status, urut lewat kepala kolom, Atur kolom, Impor CSV);
 * state di URL (`lingkup`, `komunitas`, `kategori`, `status`, `q`, `urut`, `hal`). Admin pada katalog komunitas wajib beralasan.
 */
export default function KatalogHargaPage() {
  // useSearchParams (state tabel di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <KatalogHarga />
    </Suspense>
  );
}

function KatalogHarga() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const status = useStatusSesiStabil();
  const superAdmin = isSuperAdminUser(session?.user);
  const wilayah = session?.user?.regionScope;
  const siap = status === 'authenticated';

  const tabel = useStateTabelUrl({ ukuranHalaman: PAGE_SIZE, urutBawaan: { kolom: 'category', arah: 'asc' } });
  const lingkupUrl = tabel.param('lingkup');
  const kategori = tabel.param('kategori') ?? SEMUA;
  const statusFilter = tabel.param('status') ?? STATUS_BAWAAN;
  const komunitasUrl = tabel.param('komunitas');

  const [pilihanId, setPilihanId] = useState<string | null>(null);
  const [tambah, setTambah] = useState(false);
  const [impor, setImpor] = useState(false);
  const [ubah, setUbah] = useState<ItemKatalog | null>(null);
  const [riwayat, setRiwayat] = useState<ItemKatalog | null>(null);
  const [arsip, setArsip] = useState<ItemKatalog | null>(null);
  const [hapus, setHapus] = useState<ItemKatalog | null>(null);
  const [bandingkan, setBandingkan] = useState<ItemKatalog | null>(null);
  const [aktifkanAlasan, setAktifkanAlasan] = useState<ItemKatalog | null>(null);

  // GET /komunitas: BE sudah membatasi Admin Wilayah ke kecamatannya.
  const komunitasQuery = useQuery({
    queryKey: ['komunitas-scope-options'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled: siap
  });
  const daftarKomunitas = useMemo(() => komunitasQuery.data?.items ?? [], [komunitasQuery.data]);

  // Super Admin membuka katalog acuan lebih dulu; Admin Wilayah hanya bisa melihat acuan, jadi mulai dari katalog komunitas.
  const lingkup: Lingkup = lingkupUrl === 'ACUAN' || lingkupUrl === 'KOMUNITAS' ? lingkupUrl : superAdmin ? 'ACUAN' : 'KOMUNITAS';
  const acuan = lingkup === 'ACUAN';
  // Bawaan: komunitas pertama yang sudah APPROVED dan tidak ditangguhkan (bukan pendaftaran/ditolak), cadangan komunitas pertama (audit L13).
  const komunitasBawaan = daftarKomunitas.find((k) => k.verificationStatus === 'APPROVED' && !k.suspendedAt) ?? daftarKomunitas[0];
  const komunitasId = acuan ? undefined : (komunitasUrl ?? komunitasBawaan?.id);
  const komunitas = daftarKomunitas.find((k) => k.id === komunitasId);
  const bisaUbah = !acuan || superAdmin;
  const bisaTambah = bisaUbah && (acuan || Boolean(komunitasId));
  const siapDiminta = siap && (acuan || Boolean(komunitasId));
  const kunciKatalog = komunitasId ?? 'ACUAN';
  // Admin (global) pada katalog komunitas wajib beralasan 5..300; katalog acuan hanya Super Admin dan tanpa alasan (BE A3).
  const perluAlasan = !acuan;
  const urut = tabel.urut;

  const daftarQuery = useQuery({
    queryKey: ['waste-catalog-admin', kunciKatalog, tabel.cari, kategori, statusFilter, tabel.halaman, urut],
    queryFn: () =>
      api<PaginatedData<ItemKatalog>>('/waste-catalog', {
        query: {
          komunitasId,
          search: tabel.cari.trim() || undefined,
          category: enumAtauKosong(kategori, KATEGORI),
          status: enumAtauKosong(statusFilter, ['ACTIVE', 'PENDING', 'ARCHIVED'] as const),
          page: tabel.halaman,
          pageSize: PAGE_SIZE,
          sortBy: enumAtauKosong(urut?.kolom, ['sku', 'name', 'category', 'currentPrice', 'updatedAt'] as const),
          sortOrder: urut ? enumAtauKosong(urut.arah, ['asc', 'desc'] as const) : undefined
        }
      }),
    enabled: siapDiminta,
    placeholderData: keepPreviousData
  });

  // Satu panggilan tanpa filter (maks. 500) untuk hitungan per kategori. Belum ada endpoint agregat di BE.
  const semuaQuery = useQuery({
    queryKey: ['waste-catalog-admin-all', kunciKatalog],
    queryFn: () => api<PaginatedData<ItemKatalog>>('/waste-catalog', { query: { komunitasId, page: 1, pageSize: 500 } }),
    enabled: siapDiminta
  });

  // Harga acuan untuk kolom pembanding di katalog komunitas: dicocokkan per SKU dari daftar acuan yang sama (tanpa endpoint baru).
  const acuanQuery = useQuery({
    queryKey: ['waste-catalog-admin-all', 'ACUAN'],
    queryFn: () => api<PaginatedData<ItemKatalog>>('/waste-catalog', { query: { page: 1, pageSize: 500 } }),
    enabled: siap && !acuan
  });
  const acuanPerSku = useMemo(() => new Map((acuanQuery.data?.items ?? []).map((i) => [i.sku, i])), [acuanQuery.data]);

  const hitungan = useMemo(() => {
    const h: Record<string, number> = {};
    for (const i of semuaQuery.data?.items ?? []) h[i.category] = (h[i.category] ?? 0) + 1;
    return h;
  }, [semuaQuery.data]);

  const [galatAktif, tampilkanGalat] = useState<string | undefined>();
  const aktifkan = useMutation({
    mutationFn: ({ item, alasan }: { item: ItemKatalog; alasan?: string }) =>
      api(`/waste-catalog/${item.id}`, { method: 'PATCH', body: { status: item.currentPrice == null ? 'PENDING' : 'ACTIVE', ...(alasan ? { reason: alasan } : {}) } }),
    onSuccess: (_d, { item }) => {
      muatUlangKatalog(queryClient);
      setAktifkanAlasan(null);
      tampilkanToastBerhasil('Item diaktifkan kembali', `${item.name} · ${item.sku}`);
    },
    onError: (err) => tampilkanGalat(pesanGalat(err, 'Gagal mengaktifkan item.'))
  });
  const baris = useMemo(() => daftarQuery.data?.items ?? [], [daftarQuery.data]);
  const total = daftarQuery.data?.total ?? 0;
  // Katalog acuan: item pertama otomatis terpilih agar panel harga langsung terisi; katalog komunitas: panel muncul saat baris dipilih.
  const dipilih = baris.find((b) => b.id === pilihanId) ?? (acuan ? (baris[0] ?? null) : null);

  const filterAktif: FilterAktif[] = [
    ...(!acuan && komunitasUrl ? [{ kunci: 'komunitas', label: `Komunitas: ${komunitas?.name ?? komunitasUrl}` }] : []),
    ...(kategori !== SEMUA ? [{ kunci: 'kategori', label: `Kategori: ${labelKategori(kategori)}` }] : []),
    ...(statusFilter !== STATUS_BAWAAN ? [{ kunci: 'status', label: `Status: ${OPSI_STATUS.find((o) => o.value === statusFilter)?.label ?? statusFilter}` }] : [])
  ];
  const muatUlang = () => {
    void daftarQuery.refetch();
    void semuaQuery.refetch();
    void komunitasQuery.refetch();
  };

  const objekKatalog = acuan ? 'Katalog acuan platform' : (komunitas?.name ?? 'Katalog komunitas');
  const subjudul = acuan
    ? superAdmin
      ? 'Katalog acuan platform. Hanya Super Admin yang dapat mengubahnya.'
      : 'Katalog acuan platform. Anda hanya dapat melihatnya; hanya Super Admin yang dapat mengubahnya.'
    : superAdmin
      ? 'Katalog milik tiap komunitas, disalin dari acuan platform saat disetujui.'
      : `Katalog komunitas di wilayah ${wilayah ?? 'Anda'}. Acuan platform diubah Super Admin.`;
  const pita = acuan
    ? 'Mengubah harga acuan tidak mengubah harga di komunitas. Tiap komunitas memakai salinannya sendiri untuk menilai setoran.'
    : `Harga di sini hanya berlaku untuk ${komunitas?.name ?? 'komunitas terpilih'}. Acuan platform tidak berubah. Perubahan oleh Admin wajib beralasan dan Pengurus komunitas diberi tahu.`;

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Katalog dan harga
        </nav>
      }
      judul="Katalog dan harga"
      subjudul={subjudul}
      aksi={
        <>
          {acuan && superAdmin ? (
            <Tombol varian="sekunder" onClick={() => setImpor(true)}>
              Impor CSV
            </Tombol>
          ) : null}
          {bisaTambah ? <Tombol onClick={() => setTambah(true)}>Tambah item</Tombol> : null}
        </>
      }
    />
  );

  if (status === 'loading' || komunitasQuery.isPending) {
    return (
      <>
        {judul}
        <MemuatTabel label="Memuat katalog dan harga" />
      </>
    );
  }
  if (komunitasQuery.isError && !acuan) {
    return (
      <>
        {judul}
        <KeadaanGagal keterangan={pesanGalat(komunitasQuery.error, 'Daftar komunitas gagal dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={muatUlang} />
      </>
    );
  }

  const aksiBaris = (r: ItemKatalog, lebar: 'kecil' | 'biasa') => (
    <div className="flex items-center gap-1">
      {bisaUbah ? (
        <Tombol
          varian="sekunder"
          aria-label={`Ubah ${r.name}`}
          className={cn(lebar === 'kecil' ? 'w-11 px-0 text-xs' : 'px-4')}
          onClick={(e) => {
            e.stopPropagation();
            setUbah(r);
          }}
        >
          Ubah
        </Tombol>
      ) : null}
      <Tombol
        varian="sekunder"
        aria-label={`Riwayat harga ${r.name}`}
        className={cn(lebar === 'kecil' ? 'px-2 text-xs' : 'px-4')}
        onClick={(e) => {
          e.stopPropagation();
          setRiwayat(r);
        }}
      >
        Riwayat
      </Tombol>
    </div>
  );

  const kolomItem: KolomInteraktif<ItemKatalog> = {
    id: 'name',
    label: 'Item',
    lebar: acuan ? 'min-w-[160px] flex-1' : 'min-w-[180px] flex-[2]',
    sortable: true,
    render: (r) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="break-words text-sm font-semibold text-tinta-900">{r.name}</p>
        <p className="break-words text-xs text-tinta-700">
          {r.sku} · {labelKategori(r.category)} · {labelSatuan(r.uom)}
        </p>
      </div>
    )
  };
  const kolomHarga: KolomInteraktif<ItemKatalog> = {
    id: 'currentPrice',
    label: acuan ? 'Harga' : 'Harga komunitas',
    lebar: acuan ? 'w-[110px] shrink-0' : 'w-[150px] shrink-0',
    sortable: true,
    render: (r) =>
      r.currentPrice == null ? (
        <p className="text-sm font-semibold text-tinta-900">–</p>
      ) : (
        <div className="flex flex-col items-start gap-1">
          <p className="text-sm font-semibold text-tinta-900">{rupiah(Number(r.currentPrice))}</p>
          {acuan ? <Lencana varian="netral">Acuan</Lencana> : null}
          {r.scheduledPrice ? <Lencana varian="peringatan">Terjadwal</Lencana> : null}
        </div>
      )
  };
  const kolomStatus: KolomInteraktif<ItemKatalog> = {
    id: 'status',
    label: 'Status',
    lebar: acuan ? 'w-[120px] shrink-0' : 'w-[130px] shrink-0',
    render: (r) => <Lencana varian={VARIAN_STATUS[r.status]}>{LABEL_STATUS[r.status]}</Lencana>
  };
  const kolomLain: KolomInteraktif<ItemKatalog>[] = [
    { id: 'category', label: 'Kategori', lebar: 'w-[120px] shrink-0', sortable: true, defaultVisible: false, render: (r) => <p className="text-sm text-tinta-900">{labelKategori(r.category)}</p> },
    {
      id: 'updatedAt',
      label: 'Terakhir diubah',
      lebar: 'w-[130px] shrink-0',
      sortable: true,
      defaultVisible: false,
      render: (r) => <p className="text-sm text-tinta-900">{new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(r.updatedAt))}</p>
    }
  ];
  const kolom: KolomInteraktif<ItemKatalog>[] = acuan
    ? [kolomItem, kolomHarga, kolomStatus, ...kolomLain, { id: 'aksi', label: 'Aksi', lebar: 'w-[118px] shrink-0', tetap: false, render: (r) => aksiBaris(r, 'kecil') }]
    : [
        kolomItem,
        kolomHarga,
        {
          id: 'acuan',
          label: 'Harga acuan',
          lebar: 'w-[120px] shrink-0',
          render: (r) => {
            const a = acuanPerSku.get(r.sku);
            return <p className="text-sm text-tinta-900">{a?.currentPrice == null ? '–' : rupiah(Number(a.currentPrice))}</p>;
          }
        },
        kolomStatus,
        ...kolomLain,
        { id: 'aksi', label: 'Aksi', lebar: 'w-[190px] shrink-0', tetap: false, render: (r) => aksiBaris(r, 'biasa') }
      ];

  const segmenAcuan = superAdmin ? 'Acuan platform' : 'Acuan (lihat saja)';

  let isi: React.ReactNode;
  if (daftarQuery.isPending && siapDiminta) {
    isi = <MemuatTabel label="Memuat daftar item" />;
  } else if (daftarQuery.isError && !daftarQuery.data) {
    isi = (
      <KeadaanGagal
        keterangan={pesanGalat(daftarQuery.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi. Filter yang dipilih tetap tersimpan.')}
        onCobaLagi={muatUlang}
      />
    );
  } else if (!acuan && !komunitasId) {
    isi = <KeadaanKosong judul="Belum ada komunitas" keterangan={superAdmin ? 'Katalog komunitas muncul setelah ada komunitas yang terdaftar.' : 'Belum ada komunitas di wilayah Anda.'} />;
  } else {
    const panel = dipilih ? (
      <div className="flex flex-col gap-2">
        <PanelHarga
          item={dipilih}
          perluAlasan={perluAlasan}
          onBandingkan={setBandingkan}
          bisaUbah={bisaUbah}
          alasanBacaSaja="Katalog acuan hanya diubah Super Admin. Anda dapat melihat harga dan riwayatnya."
          onUbahData={setUbah}
          onArsipkan={setArsip}
          onHapus={setHapus}
          onAktifkan={(i) => {
            tampilkanGalat(undefined);
            if (perluAlasan) setAktifkanAlasan(i);
            else aktifkan.mutate({ item: i });
          }}
          aktifkanSedang={aktifkan.isPending}
          onRiwayat={setRiwayat}
        />
        {galatAktif ? (
          <p role="alert" className="w-[296px] max-w-full rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
            {galatAktif}
          </p>
        ) : null}
      </div>
    ) : null;
    isi = (
      <div className="flex flex-col gap-4 min-[1360px]:flex-row min-[1360px]:items-start">
        {acuan ? <RelKategori nilai={kategori} onUbah={(v) => tabel.aturParam({ kategori: v === SEMUA ? undefined : v })} hitungan={hitungan} total={semuaQuery.data?.total} /> : null}
        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-4">
          <TabelInteraktif
            key={lingkup}
            className="min-w-0 flex-1 basis-[560px]"
            idTabel={`admin-katalog-${lingkup.toLowerCase()}`}
            labelTabel={acuan ? 'Daftar item katalog acuan' : `Daftar item katalog ${komunitas?.name ?? 'komunitas'}`}
            kolom={kolom}
            baris={baris}
            kunci={(r) => r.id}
            labelBaris={(r) => `Item ${r.name}`}
            state={tabel}
            total={total}
            kosong={{
              judul: 'Belum ada item katalog',
              keterangan: acuan ? 'Item yang ditambahkan ke katalog acuan akan tampil di sini.' : 'Katalog komunitas ini belum punya item.'
            }}
            cari={{ label: 'Cari nama atau SKU', placeholder: 'Cari nama atau SKU' }}
            filter={
              <>
                {!acuan ? (
                  <PilihanBercari
                    label="Komunitas"
                    opsi={daftarKomunitas.map((k) => ({ value: k.id, label: k.name }))}
                    nilai={komunitasId ?? ''}
                    onUbah={(v) => {
                      setPilihanId(null);
                      tabel.aturParam({ komunitas: v });
                    }}
                    placeholderCari="Cari komunitas…"
                    teksKosong="Komunitas tidak ditemukan"
                  />
                ) : null}
                {!acuan ? (
                  <PilihanBercari
                    label="Kategori"
                    opsi={[{ value: SEMUA, label: 'Semua' }, ...KATEGORI.map((k) => ({ value: k, label: labelKategori(k) }))]}
                    nilai={kategori}
                    onUbah={(v) => tabel.aturParam({ kategori: v === SEMUA ? undefined : v })}
                  />
                ) : null}
                <PilihanBercari label="Status" opsi={OPSI_STATUS} nilai={statusFilter} onUbah={(v) => tabel.aturParam({ status: v === STATUS_BAWAAN ? undefined : v })} />
              </>
            }
            filterAktif={filterAktif}
            onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
            onHapusSemuaFilter={() => tabel.aturUlang(KUNCI_FILTER)}
            kunciDipilih={dipilih?.id ?? null}
            onPilih={(r) => setPilihanId(r.id)}
            pintasan={{ buka: (r) => setPilihanId(r.id) }}
            satuan="item"
          />
          {panel}
        </div>
      </div>
    );
  }

  return (
    <>
      {judul}

      <div role="note" className="flex items-center gap-3 rounded-r1-16 bg-kuning-100 p-4 text-sm font-semibold text-kuning-900">
        {pita}
      </div>

      <BarFilter
        segmen={[
          { id: 'ACUAN', label: segmenAcuan },
          { id: 'KOMUNITAS', label: 'Katalog komunitas' }
        ]}
        segmenAktif={lingkup}
        onSegmen={(id) => {
          setPilihanId(null);
          tabel.aturParam({ lingkup: id, kategori: undefined, urut: undefined });
        }}
        labelSegmen="Lingkup katalog"
      />

      {isi}

      <DialogTambahItem buka={tambah} onBukaBerubah={setTambah} komunitasId={komunitasId} objek={objekKatalog} />
      <DialogImporCsv buka={impor} onBukaBerubah={setImpor} />
      <DialogUbahItem
        item={ubah}
        perluAlasan={perluAlasan}
        onTutup={() => setUbah(null)}
        onArsipkan={(i) => {
          setUbah(null);
          setArsip(i);
        }}
      />
      <DialogRiwayatHarga item={riwayat} namaKatalog={acuan ? null : (komunitas?.name ?? null)} onTutup={() => setRiwayat(null)} />
      <DialogArsipkanItem item={arsip} acuan={acuan} perluAlasan={perluAlasan} onTutup={() => setArsip(null)} />
      <DialogHapusItem item={hapus} perluAlasan={perluAlasan} onTutup={() => setHapus(null)} />
      <DialogBandingkanHarga item={bandingkan} onTutup={() => setBandingkan(null)} />
      <DialogAlasanAdmin
        buka={aktifkanAlasan !== null}
        onBukaBerubah={(b) => !b && setAktifkanAlasan(null)}
        judul="Aktifkan kembali item?"
        objek={aktifkanAlasan ? `${aktifkanAlasan.name} · ${aktifkanAlasan.sku}` : undefined}
        labelAksi="Aktifkan kembali"
        onKonfirmasi={(alasan) => aktifkanAlasan && aktifkan.mutate({ item: aktifkanAlasan, alasan })}
        sedangMemproses={aktifkan.isPending}
        galat={galatAktif}
      />
    </>
  );
}
