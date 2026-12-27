'use client';

import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Map as IkonPeta } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { labelPeriode as fmtPeriode } from '@/lib/periode';
import { formatDate, formatKg, formatNumber } from '@/lib/format';
import { REWARD_DISPLAY_LABEL } from '@/lib/labels';
import {
  DialogEkspor,
  DialogMassalAdmin,
  JudulHalaman,
  KartuRingkasan,
  Lencana,
  MemuatRingkasan,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type HasilMassal,
  type KolomInteraktif
} from '@/components/admin-1';
import { isSuperAdminUser, type KomunitasStatsAdmin } from '@green-community/types';
import { useDaftarKomunitas } from '../pengguna/data';
import {
  kondisiKomunitas,
  labelUmurLalu,
  OPSI_KONDISI_KOMUNITAS,
  OPSI_MODE_IMBALAN,
  OPSI_STATUS_KOMUNITAS,
  pesanGalat,
  sedangMenunggu,
  umurHari,
  type BarisKomunitas,
  type HalamanKomunitas
} from './data';
import { DialogAksiKomunitas, type AksiKomunitas } from './dialog-aksi';
import { DialogTambahKomunitas } from './dialog-tambah';
import { KartuMenungguVerifikasi } from './kartu-menunggu';
import { PanelKomunitas } from './panel-komunitas';
import { enumAtauKosong } from '@/lib/query-aman';

const UKURAN_HALAMAN = 10;
const SEMUA = 'ALL';
/** Kolom urut yang diterima BE untuk GET /komunitas (peka huruf besar-kecil). */
const SORT_KOMUNITAS = ['name', 'verificationStatus', 'createdAt', 'weightKg', 'depositCount', 'pendingOlderThan48h', 'memberCount'] as const;

/*
 * Komunitas Admin 1.0 (section 150469): Normal 153742, panel samping 264352, massal 263660, atur kolom 268291, Terhapus 233007 (rute /riwayat),
 * peta layar penuh 265245 (rute /peta). Tabel interaktif: cari, chip Wilayah/Status/Mode/Kondisi di URL, urut (server), Atur kolom, Ekspor
 * CSV/Excel/PDF. Kolom Berat memakai periode "Bulan ini" (A2-D7); BE mengirim agregat per baris. Status "Ditangguhkan" = ?suspended=true.
 */
export default function KomunitasAdminPage() {
  return (
    <Suspense fallback={null}>
      <KomunitasAdmin />
    </Suspense>
  );
}

function KomunitasAdmin() {
  const { data: session, status } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const api = useApi();
  const queryClient = useQueryClient();
  const enabled = status === 'authenticated';

  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_HALAMAN });
  const statusFilter = tabel.param('status') ?? SEMUA;
  const wilayah = tabel.param('wilayah') ?? SEMUA;
  const mode = tabel.param('mode') ?? SEMUA;
  const kondisi = tabel.param('kondisi') ?? SEMUA;

  const [pilihanId, setPilihanId] = useState<string | null>(null);
  const [aksi, setAksi] = useState<AksiKomunitas | null>(null);
  const [tambah, setTambah] = useState(false);
  const [ekspor, setEkspor] = useState(false);
  const [massal, setMassal] = useState<{ jenis: 'tangguhkan' | 'pulihkan'; ids: string[]; bersihkan: () => void } | null>(null);

  const daftarKomunitas = useDaftarKomunitas(enabled);
  const wilayahOpsi = useMemo(() => {
    const set = new Map<string, string>();
    for (const k of daftarKomunitas.data?.items ?? []) {
      const n = k.kecamatan?.trim();
      if (n && !set.has(n.toLowerCase())) set.set(n.toLowerCase(), n);
    }
    return [{ value: SEMUA, label: 'Semua' }, ...[...set.values()].sort((a, b) => a.localeCompare(b, 'id')).map((n) => ({ value: n, label: n }))];
  }, [daftarKomunitas.data]);

  // Parameter server: status SUSPENDED = ?suspended=true; selain itu verificationStatus.
  const paramFilter = {
    search: tabel.cari || undefined,
    verificationStatus: enumAtauKosong(statusFilter, ['PENDING', 'REVIEW', 'APPROVED', 'REJECTED'] as const),
    suspended: statusFilter === 'SUSPENDED' ? 'true' : undefined,
    kecamatan: wilayah !== SEMUA ? wilayah : undefined,
    rewardDisplay: enumAtauKosong(mode, ['POINTS', 'RUPIAH', 'BOTH'] as const),
    attention: enumAtauKosong(kondisi, ['true', 'false'] as const)
  };
  const urut = tabel.urut;

  const daftar = useQuery({
    queryKey: ['komunitas-list', paramFilter, urut, tabel.halaman],
    queryFn: () =>
      api<HalamanKomunitas>('/komunitas', {
        query: { ...paramFilter, page: tabel.halaman, pageSize: UKURAN_HALAMAN, sortBy: enumAtauKosong(urut?.kolom, SORT_KOMUNITAS), sortOrder: urut ? enumAtauKosong(urut.arah, ['asc', 'desc'] as const) : undefined }
      }),
    enabled,
    placeholderData: keepPreviousData
  });
  const stats = useQuery({ queryKey: ['komunitas-stats-admin'], queryFn: () => api<KomunitasStatsAdmin>('/komunitas/stats-admin'), enabled });
  // Pendaftaran menunggu (PENDING dan REVIEW) untuk kartu Menunggu verifikasi.
  const menungguQ = useQuery({
    // Ikut kolom pencarian dan urut terbaru dulu, konsisten dengan tabel (audit L10/M9/N12a).
    queryKey: ['komunitas-list', 'menunggu', tabel.cari],
    queryFn: async () => {
      const [a, b] = await Promise.all(
        ['PENDING', 'REVIEW'].map((v) => api<HalamanKomunitas>('/komunitas', { query: { verificationStatus: v, search: tabel.cari || undefined, page: 1, pageSize: 200, sortBy: 'createdAt', sortOrder: 'desc' } }))
      );
      // total dari server (PENDING + REVIEW), sama dengan lencana sidebar; items hanya halaman pertama tiap status.
      return { items: [...a.items, ...b.items], total: a.total + b.total };
    },
    enabled
  });
  const menunggu = useMemo(() => (menungguQ.data?.items ?? []).filter(sedangMenunggu), [menungguQ.data]);
  const totalMenunggu = menungguQ.data?.total ?? stats.data?.pending ?? 0;
  const terlama = menunggu.reduce((maks, k) => Math.max(maks, umurHari(k.createdAt)), 0);

  const baris = useMemo(() => daftar.data?.items ?? [], [daftar.data]);
  const dipilih = pilihanId ? (baris.find((k) => k.id === pilihanId) ?? menunggu.find((k) => k.id === pilihanId) ?? null) : null;
  const periode = daftar.data?.period;
  const labelPeriode = 'Bulan ini';
  const sebutPeriode = periode ? fmtPeriode(periode.dateFrom.slice(0, 10), periode.dateTo.slice(0, 10)) : 'bulan berjalan';

  const filterAktif: FilterAktif[] = [
    ...(wilayah !== SEMUA ? [{ kunci: 'wilayah', label: `Wilayah: ${wilayah}` }] : []),
    ...(statusFilter !== SEMUA ? [{ kunci: 'status', label: `Status: ${OPSI_STATUS_KOMUNITAS.find((o) => o.value === statusFilter)?.label ?? statusFilter}` }] : []),
    ...(mode !== SEMUA ? [{ kunci: 'mode', label: `Mode: ${OPSI_MODE_IMBALAN.find((o) => o.value === mode)?.label ?? mode}` }] : []),
    ...(kondisi !== SEMUA ? [{ kunci: 'kondisi', label: `Kondisi: ${OPSI_KONDISI_KOMUNITAS.find((o) => o.value === kondisi)?.label ?? kondisi}` }] : [])
  ];
  const KUNCI_FILTER = ['wilayah', 'status', 'mode', 'kondisi'];

  const kolom: KolomInteraktif<BarisKomunitas>[] = [
    {
      id: 'name',
      label: 'Komunitas',
      lebar: 'flex-[2]',
      sortable: true,
      render: (r) => <SelUtama judul={r.name} keterangan={[r.kecamatan, r.rewardDisplay ? REWARD_DISPLAY_LABEL[r.rewardDisplay] : null].filter(Boolean).join(' · ')} />
    },
    { id: 'kecamatan', label: 'Wilayah', lebar: 'w-[132px] shrink-0', defaultVisible: false, render: (r) => <p className="truncate text-sm text-tinta-900">{r.kecamatan}</p> },
    { id: 'memberCount', label: 'Anggota', lebar: 'w-[96px] shrink-0', sortable: true, render: (r) => <p className="text-sm font-semibold text-tinta-900">{formatNumber(r.memberCount)}</p> },
    {
      id: 'weightKg',
      label: `Berat · ${labelPeriode}`,
      lebar: 'w-[148px] shrink-0',
      sortable: true,
      render: (r) => <SelUtama judul={r.weightKg !== undefined ? `${formatKg(r.weightKg)} kg` : '—'} keterangan={r.depositCount !== undefined ? `${formatNumber(r.depositCount)} setoran` : undefined} />
    },
    {
      id: 'depositCount',
      label: `Setoran · ${labelPeriode}`,
      lebar: 'w-[132px] shrink-0',
      sortable: true,
      defaultVisible: false,
      render: (r) => <p className="text-sm text-tinta-900">{r.depositCount !== undefined ? formatNumber(r.depositCount) : '—'}</p>
    },
    {
      id: 'rewardDisplay',
      label: 'Mode imbalan',
      lebar: 'w-[132px] shrink-0',
      defaultVisible: false,
      render: (r) => <p className="text-sm text-tinta-900">{r.rewardDisplay ? (REWARD_DISPLAY_LABEL[r.rewardDisplay] ?? r.rewardDisplay) : '—'}</p>
    },
    {
      id: 'pendingOlderThan48h',
      label: 'Kondisi',
      lebar: 'w-[220px] shrink-0',
      sortable: true,
      render: (r) => {
        const k = kondisiKomunitas(r);
        const menungguLama = sedangMenunggu(r) ? umurHari(r.createdAt) : null;
        return (
          <div className="flex flex-col items-start gap-0.5">
            <div className="flex flex-wrap items-center gap-1">
              <Lencana varian={k.varian}>{k.label}</Lencana>
              {r.attention && !r.suspendedAt ? <Lencana varian="peringatan">Perlu perhatian</Lencana> : null}
            </div>
            {menungguLama !== null ? <p className="text-xs text-tinta-700">Diajukan {labelUmurLalu(menungguLama)}</p> : null}
            {!menungguLama && (r.pendingOlderThan48h ?? 0) > 0 ? <p className="text-xs text-tinta-700">{formatNumber(r.pendingOlderThan48h ?? 0)} setoran menunggu lebih dari 48 jam</p> : null}
          </div>
        );
      }
    },
    {
      id: 'createdAt',
      label: 'Terdaftar',
      lebar: 'w-[120px] shrink-0',
      sortable: true,
      defaultVisible: false,
      render: (r) => <p className="text-sm text-tinta-900">{formatDate(r.createdAt)}</p>
    },
    {
      id: 'aksi',
      label: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      tetap: false,
      render: (r) => (
        <Tombol
          varian="sekunder"
          aria-label={`Detail komunitas ${r.name}`}
          onClick={(e) => {
            e.stopPropagation();
            setPilihanId(r.id);
          }}
        >
          Detail
        </Tombol>
      )
    }
  ];

  const segarkan = () => {
    for (const k of ['komunitas-list', 'komunitas-stats-admin', 'komunitas-all', 'komunitas-deleted']) void queryClient.invalidateQueries({ queryKey: [k] });
  };

  const aksiHalaman = (
    <>
      <Link
        href="/admin/komunitas/peta"
        className="inline-flex h-11 items-center justify-center gap-2 rounded-r1-12 border border-hutan-900 px-4 text-sm font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
      >
        <IkonPeta className="h-4 w-4" aria-hidden="true" />
        Lihat peta
      </Link>
      {superAdmin ? (
        <>
          <Link
            href="/admin/komunitas/riwayat"
            className="inline-flex h-11 items-center justify-center rounded-r1-12 border border-hutan-900 px-4 text-sm font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
          >
            Komunitas terhapus
          </Link>
          <Tombol onClick={() => setTambah(true)}>Tambah komunitas</Tombol>
        </>
      ) : null}
    </>
  );

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Komunitas
        </nav>
      }
      judul="Komunitas"
      subjudul={superAdmin ? 'Verifikasi pendaftaran, pantau, dan tangguhkan atau hapus komunitas.' : 'Verifikasi, pantau, dan tangguhkan komunitas di wilayah Anda.'}
      aksi={aksiHalaman}
    />
  );

  const s = stats.data;
  return (
    <>
      {judul}

      {stats.isPending ? (
        <MemuatRingkasan jumlah={3} />
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <KartuRingkasan nada="gelap" judul="Komunitas aktif" nilai={formatNumber(s ? s.approved - s.suspended : 0)} keterangan={s && s.suspended > 0 ? `${formatNumber(s.suspended)} ditangguhkan` : 'tidak ada yang ditangguhkan'} />
          <KartuRingkasan judul="Menunggu verifikasi" nilai={formatNumber(totalMenunggu)} keterangan={totalMenunggu > 0 && menunggu.length > 0 ? `terlama ${terlama} hari` : 'tidak ada pendaftaran'} />
          <KartuRingkasan judul="Total komunitas" nilai={formatNumber(s?.total ?? 0)} keterangan={s ? `${formatNumber(s.rejected)} ditolak` : undefined} />
        </div>
      )}

      <KartuMenungguVerifikasi baris={menunggu} total={totalMenunggu} onAksi={setAksi} onLihatSemua={() => tabel.aturParam({ status: 'PENDING' })} />

      <TabelInteraktif
        idTabel="admin-komunitas"
        labelTabel="Daftar komunitas"
        kolom={kolom}
        baris={baris}
        kunci={(r) => r.id}
        labelBaris={(r) => (/^komunitas\b/i.test(r.name) ? r.name : `Komunitas ${r.name}`)}
        state={tabel}
        total={daftar.data?.total ?? 0}
        memuat={daftar.isPending}
        galat={daftar.isError && !daftar.data ? pesanGalat(daftar.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi. Filter yang dipilih tetap tersimpan.') : undefined}
        onCobaLagi={() => void daftar.refetch()}
        kosong={{ judul: 'Belum ada komunitas', keterangan: 'Komunitas yang terdaftar dan pendaftaran baru akan tampil di sini.' }}
        cari={{ label: 'Cari nama atau alamat komunitas', placeholder: 'Cari nama atau alamat' }}
        filter={
          <>
            <PilihanBercari label="Wilayah" opsi={wilayahOpsi} nilai={wilayah} onUbah={(v) => tabel.aturParam({ wilayah: v === SEMUA ? undefined : v })} />
            <PilihanBercari label="Status" opsi={OPSI_STATUS_KOMUNITAS} nilai={statusFilter} onUbah={(v) => tabel.aturParam({ status: v === SEMUA ? undefined : v })} />
            <PilihanBercari label="Mode" opsi={OPSI_MODE_IMBALAN} nilai={mode} onUbah={(v) => tabel.aturParam({ mode: v === SEMUA ? undefined : v })} />
            <PilihanBercari label="Kondisi" opsi={OPSI_KONDISI_KOMUNITAS} nilai={kondisi} onUbah={(v) => tabel.aturParam({ kondisi: v === SEMUA ? undefined : v })} />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(KUNCI_FILTER)}
        aksiBar={
          <Tombol varian="sekunder" onClick={() => setEkspor(true)}>
            Ekspor
          </Tombol>
        }
        aksiMassal={({ terpilih, bersihkan }) => (
          <>
            <Tombol varian="sekunder" onClick={() => setMassal({ jenis: 'tangguhkan', ids: terpilih.map((k) => k.id), bersihkan })}>
              Tangguhkan
            </Tombol>
            <Tombol varian="sekunder" onClick={() => setMassal({ jenis: 'pulihkan', ids: terpilih.map((k) => k.id), bersihkan })}>
              Pulihkan
            </Tombol>
          </>
        )}
        kunciDipilih={dipilih?.id ?? null}
        onPilih={(r) => setPilihanId(r.id)}
        pintasan={{ buka: (r) => setPilihanId(r.id) }}
        satuan="komunitas"
      />

      <PanelKomunitas row={dipilih} labelPeriode={labelPeriode} superAdmin={superAdmin} onTutup={() => setPilihanId(null)} onAksi={setAksi} />
      <DialogAksiKomunitas aksi={aksi} onUbah={setAksi} />
      <DialogTambahKomunitas buka={tambah} onBukaBerubah={setTambah} />

      <DialogEkspor
        buka={ekspor}
        onBukaBerubah={setEkspor}
        judul="Ekspor daftar komunitas"
        objek="Sesuai filter yang sedang aktif"
        url="/komunitas/export"
        params={{ ...paramFilter, sortBy: enumAtauKosong(urut?.kolom, SORT_KOMUNITAS), sortOrder: urut ? enumAtauKosong(urut.arah, ['asc', 'desc'] as const) : undefined }}
        ringkasan={[
          { label: 'Jumlah komunitas', nilai: daftar.data ? `${formatNumber(daftar.data.total)} komunitas` : '—' },
          { label: 'Pencarian', nilai: tabel.cari || 'Kosong' },
          { label: 'Periode berat dan setoran', nilai: `${labelPeriode} (${sebutPeriode})` },
          ...(filterAktif.length > 0 ? [{ label: 'Filter', nilai: filterAktif.map((f) => f.label).join('; ') }] : [])
        ]}
        jumlah={daftar.data?.total}
        satuan="komunitas"
        onSelesai={(h) => tampilkanToastBerhasil('Ekspor komunitas selesai', h.jumlah != null ? `${formatNumber(h.jumlah)} komunitas. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.')}
      />

      {massal ? (
        <DialogMassalAdmin
          buka
          onBukaBerubah={(b) => !b && setMassal(null)}
          judul={massal.jenis === 'tangguhkan' ? 'Tangguhkan komunitas terpilih?' : 'Pulihkan komunitas terpilih?'}
          objek={`${formatNumber(massal.ids.length)} komunitas dipilih`}
          labelAksi={massal.jenis === 'tangguhkan' ? 'Tangguhkan semua' : 'Pulihkan semua'}
          dampak={
            massal.jenis === 'tangguhkan'
              ? 'Setoran dan aktivitas Pasar berhenti sementara di komunitas terpilih. Pengurus diberi tahu. Yang tidak memenuhi syarat dilewati, lengkap dengan alasannya. Maksimal 100 komunitas.'
              : 'Setoran dan aktivitas Pasar bisa berjalan lagi di komunitas terpilih. Pengurus dan Petugas diberi tahu. Yang tidak ditangguhkan dilewati. Maksimal 100 komunitas.'
          }
          jalankan={(alasan) => api<HasilMassal>(massal.jenis === 'tangguhkan' ? '/komunitas/bulk-suspend' : '/komunitas/bulk-unsuspend', { method: 'POST', body: { komunitasIds: massal.ids, reason: alasan } })}
          onSelesai={(h) => {
            segarkan();
            massal.bersihkan();
            tampilkanToastBerhasil(`${h.berhasil} komunitas diproses`, h.dilewati > 0 ? `${h.dilewati} dilewati. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.');
          }}
        />
      ) : null}
    </>
  );
}
