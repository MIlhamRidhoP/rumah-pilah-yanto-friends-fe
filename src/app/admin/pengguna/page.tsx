'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatNumber } from '@/lib/format';
import { enumAtauKosong } from '@/lib/query-aman';
import { GLOBAL_ROLE_LABEL, KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import {
  BarFilter,
  DialogEkspor,
  DialogMassalAdmin,
  JudulHalaman,
  KartuRingkasan,
  Lencana,
  MemuatRingkasan,
  MemuatTabel,
  PilihanBercari,
  SelUtama,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type HasilMassal,
  type KolomInteraktif,
  type StateTabelUrl
} from '@/components/admin-1';
import { isSuperAdminUser, type PaginatedData, type UserSummary } from '@green-community/types';
import {
  adalahSuperAdmin,
  kodeAnggota,
  keanggotaanUtama,
  labelPeran,
  LABEL_STATUS,
  namaKomunitas,
  pesanGalat,
  peranLain,
  sisaHari,
  teksJenjang,
  UKURAN_HALAMAN,
  VARIAN_STATUS,
  type AkunTerhapus,
  type DataTerhapus,
  type KeanggotaanKomunitas,
  type Segmen
} from './data';
import { DialogAksiAkun, type AksiAkun } from './dialog-aksi';
import { DialogBuatAkunAdmin, DialogTambahPengguna, DialogUbahPeran, DialogUbahProfil, DialogUbahWilayah } from './dialog-formulir';
import { DialogPeranKomunitas } from './dialog-peran-komunitas';
import { PanelPengguna } from './panel-pengguna';

const SEMUA = 'ALL';
const OPSI_PERAN = [
  { value: SEMUA, label: 'Semua' },
  { value: 'PENGURUS', label: KOMUNITAS_ROLE_LABEL.PENGURUS },
  { value: 'PETUGAS', label: KOMUNITAS_ROLE_LABEL.PETUGAS },
  { value: 'ANGGOTA', label: KOMUNITAS_ROLE_LABEL.ANGGOTA },
  { value: 'ADMIN', label: 'Admin' }
];
const OPSI_STATUS = [
  { value: SEMUA, label: 'Semua' },
  { value: 'ACTIVE', label: LABEL_STATUS.ACTIVE },
  { value: 'INACTIVE', label: LABEL_STATUS.INACTIVE },
  { value: 'SUSPENDED', label: LABEL_STATUS.SUSPENDED }
];

/*
 * Admin 1.0 / Pengguna dan peran (section 150470): Normal 154528, massal 269631, panel peran berjenjang 270348, dialog alasan 271114,
 * Tim admin 233883, Terhapus 235071, Admin Wilayah 242120, Tambah pengguna 182272, Ekspor 189969, tablet 273113 dan 273439.
 * Endpoint: GET /users, /users/stats, /users/deleted, /users/export (csv|xlsx|pdf); POST /users/bulk-status, /users/community-account, /users/:id/restore,
 * /users/:id/global-role; PATCH /users/:id, /status, /password, /membership; DELETE /users/:id.
 * Aksi yang mengubah akun memakai alasan wajib 5..300 (Admin A2). Admin Wilayah: tanpa kartu ringkasan, Tim admin, dan Akun terhapus.
 */
/** Cari, urut, dan paginasi di sisi klien untuk segmen Tim admin dan Akun terhapus (BE mengirim seluruh daftar sekaligus). */
function olahLokal<T>(items: T[], tabel: StateTabelUrl, teksCari: (r: T) => string, nilaiUrut: Record<string, (r: T) => string | number>) {
  const q = tabel.cari.trim().toLowerCase();
  const disaring = q ? items.filter((r) => teksCari(r).toLowerCase().includes(q)) : items;
  const ambil = tabel.urut ? nilaiUrut[tabel.urut.kolom] : undefined;
  const urut = ambil && tabel.urut ? [...disaring].sort((a, b) => {
    const x = ambil(a);
    const y = ambil(b);
    const h = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id');
    return tabel.urut?.arah === 'desc' ? -h : h;
  }) : disaring;
  const mulai = (tabel.halaman - 1) * tabel.ukuranHalaman;
  return { total: urut.length, halaman: urut.slice(mulai, mulai + tabel.ukuranHalaman) };
}

export default function PenggunaPage() {
  return (
    <Suspense fallback={null}>
      <Pengguna />
    </Suspense>
  );
}

function Pengguna() {
  const { data: session, status } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const enabled = status === 'authenticated';
  const user = session?.user;
  const superAdmin = isSuperAdminUser(user);
  const adminGlobal = Boolean(user?.globalRole);
  const diriId = user?.id;

  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_HALAMAN });
  const segmenUrl = tabel.param('segmen');
  const segmen: Segmen = superAdmin && (segmenUrl === 'TEAM' || segmenUrl === 'DELETED') ? segmenUrl : 'ALL';
  const peran = tabel.param('peran') ?? SEMUA;
  const statusAkun = tabel.param('status') ?? SEMUA;

  const [pilihanId, setPilihanId] = useState<string | null>(null);
  const [aksi, setAksi] = useState<AksiAkun | null>(null);
  const [tambah, setTambah] = useState(false);
  const [buatAdmin, setBuatAdmin] = useState(false);
  const [ekspor, setEkspor] = useState(false);
  const [massal, setMassal] = useState<{ ke: 'ACTIVE' | 'INACTIVE'; ids: string[]; bersihkan: () => void } | null>(null);
  const [ubahPeran, setUbahPeran] = useState<UserSummary | null>(null);
  const [peranKomunitas, setPeranKomunitas] = useState<KeanggotaanKomunitas | null>(null);
  const [ubahProfil, setUbahProfil] = useState<UserSummary | null>(null);
  const [ubahWilayah, setUbahWilayah] = useState<UserSummary | null>(null);

  const roleFilter = enumAtauKosong(peran, ['ADMIN', 'PENGURUS', 'PETUGAS', 'ANGGOTA'] as const);
  const statusFilter = enumAtauKosong(statusAkun, ['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const);
  const urut = tabel.urut && (tabel.urut.kolom === 'name' || tabel.urut.kolom === 'status') ? tabel.urut : null;

  const daftar = useQuery({
    queryKey: ['users', 'list', tabel.cari, roleFilter, statusFilter, tabel.halaman, urut?.kolom, urut?.arah],
    queryFn: () =>
      api<PaginatedData<UserSummary>>('/users', {
        query: { search: tabel.cari || undefined, roleFilter, status: statusFilter, page: tabel.halaman, pageSize: UKURAN_HALAMAN, sortBy: urut?.kolom, sortOrder: urut?.arah }
      }),
    enabled: enabled && segmen === 'ALL',
    placeholderData: keepPreviousData
  });
  const stats = useQuery({ queryKey: ['users', 'stats'], queryFn: () => api<{ total: number }>('/users/stats'), enabled: enabled && superAdmin });
  const tim = useQuery({
    queryKey: ['users', 'team'],
    queryFn: () => api<PaginatedData<UserSummary>>('/users', { query: { roleFilter: 'ADMIN', page: 1, pageSize: 100, sortBy: 'name', sortOrder: 'asc' } }),
    enabled: enabled && superAdmin
  });
  const terhapus = useQuery({ queryKey: ['users', 'deleted'], queryFn: () => api<DataTerhapus>('/users/deleted'), enabled: enabled && superAdmin });
  const hitungPengurus = useQuery({
    queryKey: ['users', 'count', 'PENGURUS'],
    queryFn: () => api<PaginatedData<UserSummary>>('/users', { query: { roleFilter: 'PENGURUS', page: 1, pageSize: 1 } }),
    enabled: enabled && superAdmin
  });
  const hitungPetugas = useQuery({
    queryKey: ['users', 'count', 'PETUGAS'],
    queryFn: () => api<PaginatedData<UserSummary>>('/users', { query: { roleFilter: 'PETUGAS', page: 1, pageSize: 1 } }),
    enabled: enabled && superAdmin
  });

  const baris = useMemo(() => daftar.data?.items ?? [], [daftar.data]);
  const indeksDipilih = pilihanId ? baris.findIndex((u) => u.id === pilihanId) : -1;
  const dipilih = indeksDipilih >= 0 ? baris[indeksDipilih] : null;

  const adaTim = tim.data?.items ?? [];
  const jumlahSuper = adaTim.filter(adalahSuperAdmin).length;
  const jumlahStaf = hitungPengurus.data && hitungPetugas.data ? hitungPengurus.data.total + hitungPetugas.data.total : undefined;
  const jendela = terhapus.data?.recoveryWindowDays ?? 30;

  const filterAktif: FilterAktif[] = [
    ...(peran !== SEMUA ? [{ kunci: 'peran', label: `Peran: ${OPSI_PERAN.find((o) => o.value === peran)?.label ?? peran}` }] : []),
    ...(statusAkun !== SEMUA ? [{ kunci: 'status', label: `Status: ${OPSI_STATUS.find((o) => o.value === statusAkun)?.label ?? statusAkun}` }] : [])
  ];
  const KUNCI_FILTER = ['peran', 'status'];

  const segmenBar = [
    { id: 'ALL', label: 'Semua pengguna' },
    ...(superAdmin
      ? [
          { id: 'TEAM', label: `Tim admin${tim.data ? ` (${formatNumber(tim.data.total)})` : ''}` },
          { id: 'DELETED', label: `Akun terhapus${terhapus.data ? ` (${formatNumber(terhapus.data.total)})` : ''}` }
        ]
      : [])
  ];
  const pindahSegmen = (id: string) => {
    setPilihanId(null);
    tabel.aturParam({ segmen: id === 'ALL' ? undefined : id, q: undefined, peran: undefined, status: undefined, urut: undefined });
  };

  const kolom: KolomInteraktif<UserSummary>[] = [
    {
      id: 'name',
      label: 'Pengguna',
      lebar: 'flex-[2]',
      sortable: true,
      render: (u) => <SelUtama judul={u.name} keterangan={kodeAnggota(u) ?? u.email} />
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'flex-[1.4]', render: (u) => <p className="truncate text-sm text-tinta-900">{namaKomunitas(u) ?? '—'}</p> },
    {
      id: 'peran',
      label: 'Peran',
      lebar: 'w-[260px] shrink-0',
      render: (u) => {
        const p = labelPeran(u);
        const utama = keanggotaanUtama(u);
        const jenjang = u.globalRole || !utama ? null : teksJenjang(utama.role);
        const lain = u.globalRole ? 0 : peranLain(u, utama).length;
        return (
          <div className="flex flex-col items-start gap-0.5">
            {p ? <Lencana varian={p.varian}>{jenjang ? `${p.label} · ${jenjang}` : p.label}</Lencana> : <span className="text-sm text-tinta-700">—</span>}
            {lain > 0 && !jenjang ? <span className="whitespace-nowrap text-xs text-tinta-700">+{lain} peran</span> : null}
          </div>
        );
      }
    },
    {
      id: 'status',
      label: 'Status',
      lebar: 'w-[116px] shrink-0',
      sortable: true,
      render: (u) => <Lencana varian={VARIAN_STATUS[u.status] ?? 'nonaktif'}>{LABEL_STATUS[u.status] ?? u.status}</Lencana>
    },
    { id: 'aktif', label: 'Terakhir aktif', lebar: 'w-[140px] shrink-0', defaultVisible: false, render: (u) => <p className="text-sm text-tinta-900">{u.lastActiveAt ? formatDate(u.lastActiveAt) : '—'}</p> },
    { id: 'gabung', label: 'Bergabung', lebar: 'w-[120px] shrink-0', defaultVisible: false, render: (u) => <p className="text-sm text-tinta-900">{formatDate(u.createdAt)}</p> }
  ];

  const kolomTim: KolomInteraktif<UserSummary>[] = [
    {
      id: 'name',
      label: 'Pengguna',
      lebar: 'flex-[2]',
      sortable: true,
      render: (u) => <SelUtama judul={u.name} keterangan={u.id === diriId ? `${u.email} · akun Anda` : u.email} />
    },
    {
      id: 'peran',
      label: 'Peran',
      lebar: 'w-[168px] shrink-0',
      render: (u) => {
        const p = labelPeran(u);
        return p ? <Lencana varian={p.varian}>{p.label}</Lencana> : <span className="text-sm text-tinta-700">—</span>;
      }
    },
    {
      id: 'status',
      label: 'Status',
      lebar: 'w-[104px] shrink-0',
      sortable: true,
      render: (u) => <Lencana varian={VARIAN_STATUS[u.status] ?? 'nonaktif'}>{LABEL_STATUS[u.status] ?? u.status}</Lencana>
    },
    {
      id: 'aksi',
      label: 'Aksi',
      lebar: 'w-[260px] shrink-0',
      render: (u) => {
        if (u.id === diriId) return <p className="text-sm text-tinta-900">Akun sendiri</p>;
        // Wilayah dan cabut hanya untuk Admin Wilayah (REGIONAL_ADMIN) bukan Super Admin; BE menolak selain Super Admin.
        // Tombol hanya untuk viewer Super Admin (segmen Tim admin pun hanya muncul untuk Super Admin); Admin Wilayah tidak melihatnya.
        if (!superAdmin || adalahSuperAdmin(u) || u.globalRole !== 'REGIONAL_ADMIN') return <p className="text-sm text-tinta-700">—</p>;
        return (
          <div className="flex items-center gap-2">
            <Tombol varian="sekunder" aria-label={`Ubah wilayah ${u.name}`} onClick={() => setUbahWilayah(u)}>
              Ubah wilayah
            </Tombol>
            <Tombol varian="sekunder" aria-label={`Cabut akses admin ${u.name}`} onClick={() => setAksi({ jenis: 'cabut', user: u })}>
              Cabut…
            </Tombol>
          </div>
        );
      }
    }
  ];

  const kolomTerhapus: KolomInteraktif<AkunTerhapus>[] = [
    { id: 'name', label: 'Pengguna', lebar: 'flex-[2]', sortable: true, render: (a) => <SelUtama judul={a.name} keterangan={a.email} /> },
    { id: 'dihapus', label: 'Dihapus', lebar: 'w-[132px] shrink-0', sortable: true, render: (a) => <p className="text-sm text-tinta-900">{formatDate(a.deletedAt)}</p> },
    {
      id: 'batas',
      label: 'Batas pemulihan',
      lebar: 'w-[168px] shrink-0',
      sortable: true,
      render: (a) => <SelUtama judul={formatDate(a.recoverableUntil)} keterangan={`tersisa ${sisaHari(a.recoverableUntil)} hari`} />
    },
    {
      id: 'aksi',
      label: 'Aksi',
      lebar: 'w-[116px] shrink-0',
      render: (a) => (
        <Tombol varian="sekunder" aria-label={`Pulihkan akun ${a.name}`} onClick={() => setAksi({ jenis: 'pulihkan', akun: a, jendelaHari: jendela })}>
          Pulihkan
        </Tombol>
      )
    }
  ];

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Pengguna dan peran
        </nav>
      }
      judul="Pengguna dan peran"
      subjudul={
        superAdmin
          ? 'Cari akun, atur peran dan status, dan kelola tim admin. Tindakan peran global hanya untuk Super Admin.'
          : 'Cari akun di wilayah Anda, lalu atur peran komunitas dan statusnya.'
      }
      aksi={
        adminGlobal ? (
          <>
            <Tombol varian="sekunder" onClick={() => setTambah(true)}>
              Tambah pengguna
            </Tombol>
            {superAdmin ? <Tombol onClick={() => setBuatAdmin(true)}>Buat akun admin</Tombol> : null}
          </>
        ) : undefined
      }
    />
  );

  const segarkan = () => {
    for (const k of ['users', 'users-stats', 'users-deleted', 'users-team', 'admin-team']) void queryClient.invalidateQueries({ queryKey: [k] });
  };

  const dialog = (
    <>
      <DialogAksiAkun aksi={aksi} onTutup={() => setAksi(null)} />
      <DialogTambahPengguna buka={tambah} onBukaBerubah={setTambah} />
      <DialogBuatAkunAdmin buka={buatAdmin} onBukaBerubah={setBuatAdmin} />
      <DialogUbahPeran user={ubahPeran} onTutup={() => setUbahPeran(null)} />
      <DialogUbahProfil user={ubahProfil} onTutup={() => setUbahProfil(null)} />
      <DialogUbahWilayah user={ubahWilayah} onTutup={() => setUbahWilayah(null)} />
      <DialogEkspor
        buka={ekspor}
        onBukaBerubah={setEkspor}
        judul="Ekspor pengguna"
        objek="Semua pengguna sesuai filter"
        url="/users/export"
        selaluKirimFormat
        params={{ search: tabel.cari || undefined, roleFilter, status: statusFilter }}
        ringkasan={[
          { label: 'Jumlah akun', nilai: daftar.data ? `${formatNumber(daftar.data.total)} akun` : '—' },
          { label: 'Pencarian', nilai: tabel.cari || 'Kosong' },
          { label: 'Peran', nilai: OPSI_PERAN.find((o) => o.value === peran)?.label ?? 'Semua' },
          { label: 'Status', nilai: OPSI_STATUS.find((o) => o.value === statusAkun)?.label ?? 'Semua' }
        ]}
        jumlah={daftar.data?.total}
        satuan="akun"
        catatan={
          <p className="text-xs text-tinta-700">
            Akun terhapus tidak disertakan. Berkas berisi data pribadi: simpan di tempat aman. Ekspor tercatat di Jejak audit atas nama Anda.
          </p>
        }
        onSelesai={(h) => tampilkanToastBerhasil('Ekspor pengguna selesai', h.jumlah != null ? `${formatNumber(h.jumlah)} akun. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.')}
      />
      {massal ? (
        <DialogMassalAdmin
          buka
          onBukaBerubah={(b) => !b && setMassal(null)}
          judul={massal.ke === 'INACTIVE' ? 'Nonaktifkan akun terpilih?' : 'Aktifkan kembali akun terpilih?'}
          objek={`${formatNumber(massal.ids.length)} akun dipilih`}
          labelAksi={massal.ke === 'INACTIVE' ? 'Nonaktifkan semua' : 'Aktifkan semua'}
          dampak={
            massal.ke === 'INACTIVE'
              ? 'Semua sesi akun terpilih langsung diakhiri. Akun admin dan akun Anda sendiri dilewati; hasilnya ditampilkan per akun. Maksimal 100 akun.'
              : 'Akun terpilih bisa masuk lagi dengan kata sandinya. Akun admin dan akun Anda sendiri dilewati. Maksimal 100 akun.'
          }
          jalankan={(alasan) => api<HasilMassal>('/users/bulk-status', { method: 'POST', body: { userIds: massal.ids, status: massal.ke, reason: alasan } })}
          onSelesai={(h) => {
            segarkan();
            massal.bersihkan();
            tampilkanToastBerhasil(`${h.berhasil} akun diproses`, h.dilewati > 0 ? `${h.dilewati} dilewati. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.');
          }}
        />
      ) : null}
    </>
  );

  const kartu = superAdmin ? (
    <div className="flex flex-wrap items-start gap-6">
      <KartuRingkasan nada="gelap" judul="Akun terdaftar" nilai={stats.data ? formatNumber(stats.data.total) : '—'} keterangan="semua peran dan status" />
      <KartuRingkasan
        judul={`${KOMUNITAS_ROLE_LABEL.PENGURUS} dan ${KOMUNITAS_ROLE_LABEL.PETUGAS}`}
        nilai={jumlahStaf !== undefined ? formatNumber(jumlahStaf) : '—'}
        keterangan="jumlah per peran di komunitas"
      />
      <KartuRingkasan
        judul="Tim admin"
        nilai={tim.data ? formatNumber(tim.data.total) : '—'}
        keterangan={tim.data ? `${jumlahSuper} ${GLOBAL_ROLE_LABEL.SUPER_ADMIN}, ${tim.data.total - jumlahSuper} ${GLOBAL_ROLE_LABEL.REGIONAL_ADMIN}` : undefined}
      />
      <KartuRingkasan judul="Akun terhapus" nilai={terhapus.data ? formatNumber(terhapus.data.total) : '—'} keterangan={`bisa dipulihkan dalam ${jendela} hari`} />
    </div>
  ) : null;

  const pilihanSegmen = segmenBar.length > 1 ? <BarFilter segmen={segmenBar} segmenAktif={segmen} onSegmen={pindahSegmen} labelSegmen="Daftar pengguna" /> : null;

  const lokalTim = olahLokal(adaTim, tabel, (u) => `${u.name} ${u.email}`, { name: (u) => u.name, status: (u) => LABEL_STATUS[u.status] ?? u.status });
  const lokalTerhapus = olahLokal(terhapus.data?.items ?? [], tabel, (a) => `${a.name} ${a.email}`, {
    name: (a) => a.name,
    dihapus: (a) => new Date(a.deletedAt).getTime(),
    batas: (a) => new Date(a.recoverableUntil).getTime()
  });

  let isi: React.ReactNode;
  if (segmen === 'TEAM') {
    isi = (
      <TabelInteraktif
        idTabel="admin-pengguna-tim"
        labelTabel="Tim admin"
        kolom={kolomTim}
        baris={lokalTim.halaman}
        kunci={(u) => u.id}
        labelBaris={(u) => `Admin ${u.name}`}
        state={tabel}
        total={lokalTim.total}
        memuat={tim.isPending}
        galat={tim.isError ? pesanGalat(tim.error, 'Tim admin tidak dapat dimuat.') : undefined}
        onCobaLagi={() => void tim.refetch()}
        kosong={{ judul: 'Belum ada admin', keterangan: 'Akun admin yang dibuat akan tampil di sini.' }}
        cari={{ label: 'Cari nama atau email admin', placeholder: 'Cari nama atau email' }}
        onHapusSemuaFilter={() => tabel.aturUlang([])}
        satuan="akun admin"
      />
    );
  } else if (segmen === 'DELETED') {
    isi = (
      <TabelInteraktif
        idTabel="admin-pengguna-terhapus"
        labelTabel="Akun terhapus"
        kolom={kolomTerhapus}
        baris={lokalTerhapus.halaman}
        kunci={(a) => a.id}
        labelBaris={(a) => `Akun terhapus ${a.name}`}
        state={tabel}
        total={lokalTerhapus.total}
        memuat={terhapus.isPending}
        galat={terhapus.isError ? pesanGalat(terhapus.error, 'Daftar akun terhapus tidak dapat dimuat.') : undefined}
        onCobaLagi={() => void terhapus.refetch()}
        kosong={{ judul: 'Tidak ada akun terhapus', keterangan: `Akun yang dihapus bisa dipulihkan di sini selama ${jendela} hari.` }}
        cari={{ label: 'Cari nama atau email akun terhapus', placeholder: 'Cari nama atau email' }}
        onHapusSemuaFilter={() => tabel.aturUlang([])}
        satuan="akun"
      />
    );
  } else {
    isi = (
      <TabelInteraktif
        idTabel="admin-pengguna"
        labelTabel="Daftar pengguna"
        kolom={kolom}
        baris={baris}
        kunci={(u) => u.id}
        labelBaris={(u) => `Pengguna ${u.name}`}
        state={tabel}
        total={daftar.data?.total ?? 0}
        memuat={daftar.isPending}
        galat={daftar.isError && !daftar.data ? pesanGalat(daftar.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi. Filter yang dipilih tetap tersimpan.') : undefined}
        onCobaLagi={() => void daftar.refetch()}
        kosong={{ judul: 'Belum ada pengguna', keterangan: 'Akun yang terdaftar akan tampil di sini.' }}
        cari={{ label: 'Cari nama atau email', placeholder: 'Cari nama atau email' }}
        filter={
          <>
            <PilihanBercari label="Peran" opsi={OPSI_PERAN} nilai={peran} onUbah={(v) => tabel.aturParam({ peran: v === SEMUA ? undefined : v })} />
            <PilihanBercari label="Status" opsi={OPSI_STATUS} nilai={statusAkun} onUbah={(v) => tabel.aturParam({ status: v === SEMUA ? undefined : v })} />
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
        aksiMassal={
          adminGlobal
            ? ({ terpilih, bersihkan }) => {
                const ids = terpilih.filter((u) => u.id !== diriId && !u.globalRole).map((u) => u.id);
                return (
                  <>
                    <Tombol varian="sekunder" disabled={ids.length === 0} onClick={() => setMassal({ ke: 'INACTIVE', ids, bersihkan })}>
                      Nonaktifkan
                    </Tombol>
                    <Tombol varian="sekunder" disabled={ids.length === 0} onClick={() => setMassal({ ke: 'ACTIVE', ids, bersihkan })}>
                      Aktifkan
                    </Tombol>
                  </>
                );
              }
            : undefined
        }
        kunciDipilih={dipilih?.id ?? null}
        onPilih={(u) => setPilihanId(u.id)}
        pintasan={{ buka: (u) => setPilihanId(u.id) }}
        satuan="akun"
      />
    );
  }

  if (segmen === 'ALL' && daftar.isPending && !daftar.data) {
    return (
      <>
        {judul}
        <p className="sr-only" role="status">
          Memuat pengguna…
        </p>
        {superAdmin ? <MemuatRingkasan jumlah={4} /> : null}
        <MemuatTabel />
      </>
    );
  }

  return (
    <>
      {judul}
      {kartu}
      {pilihanSegmen}
      {isi}
      <PanelPengguna
        u={dipilih}
        superAdmin={superAdmin}
        diri={dipilih?.id === diriId}
        indeks={indeksDipilih}
        jumlah={baris.length}
        onSebelumnya={indeksDipilih > 0 ? () => setPilihanId(baris[indeksDipilih - 1].id) : undefined}
        onBerikutnya={indeksDipilih >= 0 && indeksDipilih < baris.length - 1 ? () => setPilihanId(baris[indeksDipilih + 1].id) : undefined}
        onTutup={() => setPilihanId(null)}
        onPeran={() => dipilih && setUbahPeran(dipilih)}
        onProfil={() => dipilih && setUbahProfil(dipilih)}
        onAksi={setAksi}
        onUbahPeranKomunitas={setPeranKomunitas}
      />
      <DialogPeranKomunitas user={dipilih} keanggotaan={peranKomunitas} onTutup={() => setPeranKomunitas(null)} />
      {dialog}
    </>
  );
}
