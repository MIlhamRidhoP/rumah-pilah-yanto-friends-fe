'use client';

import { Suspense, useState } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDateTime, formatNumber } from '@/lib/format';
import { isSuperAdminUser, type KomunitasSummary, type PaginatedData } from '@green-community/types';
import {
  JudulHalaman,
  KeadaanGagal,
  KeadaanKosong,
  KolomCariTabel,
  Lencana,
  MemuatTabel,
  PilihanBercari,
  SelUtama,
  Tabel,
  Tombol,
  type KolomTabel
} from '@/components/admin-1';
import { AntreanLaporan } from './antrean-laporan';
import { DialogDetailPostingan, DialogSembunyikanPostingan, DialogTampilkanPostingan, DialogTulisPostingan, DialogUbahPostingan, VARIAN_STATUS } from './dialog-postingan';
import { LABEL_STATUS_POSTINGAN, pesanGalat, type BarisPostingan, type DetailPostingan, type StatusModerasi } from './data';

const UKURAN = 10;
const SEMUA = 'ALL';

const OPSI_STATUS = [
  { value: SEMUA, label: 'Semua' },
  { value: 'APPROVED', label: LABEL_STATUS_POSTINGAN.APPROVED },
  { value: 'PENDING', label: LABEL_STATUS_POSTINGAN.PENDING },
  { value: 'REMOVED', label: LABEL_STATUS_POSTINGAN.REMOVED }
];

type KunciUrut = 'status' | 'createdAt' | 'commentCount';

export default function ModerasiPage() {
  // Antrean laporan memakai useSearchParams (state tabel di URL): wajib dibungkus Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Moderasi />
    </Suspense>
  );
}

function Moderasi() {
  const api = useApi();
  const { data: session, status: statusSesi } = useSession();
  const siap = statusSesi === 'authenticated';
  const wilayah = isSuperAdminUser(session?.user) ? null : session?.user?.regionScope;

  const [cari, setCari] = useState('');
  const [status, setStatus] = useState(SEMUA);
  const [komunitasId, setKomunitasId] = useState(SEMUA);
  const [halaman, setHalaman] = useState(1);
  const [urut, setUrut] = useState<{ kunci: KunciUrut; arah: 'asc' | 'desc' }>({ kunci: 'createdAt', arah: 'desc' });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [ubah, setUbah] = useState<DetailPostingan | null>(null);
  const [sembunyi, setSembunyi] = useState<DetailPostingan | null>(null);
  const [tampilkan, setTampilkan] = useState<DetailPostingan | null>(null);
  const [menulis, setMenulis] = useState(false);

  // GET /moderation/reasons: daftar alasan baku (keputusan tim No. 76), satu sumber untuk semua dialog.
  const alasan = useQuery({
    queryKey: ['moderasi-reasons'],
    queryFn: () => api<{ reasons: string[] }>('/moderation/reasons'),
    enabled: siap,
    staleTime: Infinity
  });
  const alasanBaku = alasan.data?.reasons ?? [];

  // GET /komunitas: BE sudah membatasi Admin Wilayah ke wilayahnya.
  const komunitasQuery = useQuery({
    queryKey: ['komunitas-scope-options'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled: siap
  });
  const daftarKomunitas = komunitasQuery.data?.items ?? [];

  // GET /moderation/posts: dipagari wilayah oleh BE; postingan global (tanpa komunitas) tetap tampil.
  const posting = useQuery({
    queryKey: ['moderasi-posts', cari, status, komunitasId, halaman, urut.kunci, urut.arah],
    queryFn: () =>
      api<PaginatedData<BarisPostingan>>('/moderation/posts', {
        query: {
          search: cari.trim() || undefined,
          status: status === SEMUA ? undefined : status,
          komunitasId: komunitasId === SEMUA ? undefined : komunitasId,
          page: halaman,
          pageSize: UKURAN,
          sortBy: urut.kunci,
          sortOrder: urut.arah
        }
      }),
    enabled: siap,
    placeholderData: keepPreviousData
  });

  const baris = posting.data?.items ?? [];
  const total = posting.data?.total ?? 0;
  const totalHalaman = Math.max(1, Math.ceil(total / UKURAN));
  const dari = total === 0 ? 0 : (halaman - 1) * UKURAN + 1;
  const sampai = Math.min(total, halaman * UKURAN);
  const filterAktif = Boolean(cari.trim() || status !== SEMUA || komunitasId !== SEMUA);

  function ubahUrut(kunci: KunciUrut) {
    setUrut((u) => ({ kunci, arah: u.kunci === kunci && u.arah === 'desc' ? 'asc' : 'desc' }));
    setHalaman(1);
  }
  const kolomUrut = (kunci: KunciUrut, label: string): KolomTabel<BarisPostingan>['urut'] =>
    urut.kunci === kunci ? { arah: urut.arah, onUbah: () => ubahUrut(kunci), label: `Urutkan ${label}` } : { arah: 'desc', onUbah: () => ubahUrut(kunci), label: `Urutkan ${label}` };

  const kolom: KolomTabel<BarisPostingan>[] = [
    {
      id: 'isi',
      judul: 'Isi',
      lebar: 'flex-1',
      render: (r) => <SelUtama judul={r.content.replace(/\s+/g, ' ')} keterangan={r.komunitasName ?? 'Tanpa komunitas'} />
    },
    { id: 'penulis', judul: 'Penulis', lebar: 'w-[150px] shrink-0', render: (r) => <p className="truncate text-sm text-tinta-900">{r.author.name}</p> },
    {
      id: 'komentar',
      judul: 'Komentar',
      lebar: 'w-[96px] shrink-0',
      urut: kolomUrut('commentCount', 'komentar'),
      render: (r) => <p className="text-sm text-tinta-900">{formatNumber(r.commentCount)}</p>
    },
    {
      id: 'status',
      judul: 'Status',
      lebar: 'w-[150px] shrink-0',
      urut: kolomUrut('status', 'status'),
      render: (r) => <Lencana varian={VARIAN_STATUS[r.status]}>{LABEL_STATUS_POSTINGAN[r.status as StatusModerasi]}</Lencana>
    },
    {
      id: 'dibuat',
      judul: 'Dibuat',
      lebar: 'w-[150px] shrink-0',
      urut: kolomUrut('createdAt', 'tanggal dibuat'),
      render: (r) => <p className="text-xs text-tinta-700">{formatDateTime(r.createdAt)}</p>
    },
    {
      id: 'aksi',
      judul: 'Aksi',
      lebar: 'w-[92px] shrink-0',
      render: (r) => (
        <Tombol varian="sekunder" aria-label={`Detail postingan ${r.author.name}`} onClick={() => setDetailId(r.id)}>
          Detail
        </Tombol>
      )
    }
  ];

  let isiTabel: React.ReactNode;
  if (posting.isPending) isiTabel = <MemuatTabel label="Memuat postingan" />;
  else if (posting.isError && !posting.data)
    isiTabel = (
      <KeadaanGagal
        keterangan={pesanGalat(posting.error, 'Daftar postingan gagal dimuat. Periksa koneksi lalu coba lagi.')}
        onCobaLagi={() => void posting.refetch()}
      />
    );
  else if (total === 0)
    isiTabel = (
      <KeadaanKosong
        judul={filterAktif ? 'Tidak ada postingan yang cocok' : 'Belum ada postingan'}
        keterangan={filterAktif ? 'Ubah kata kunci, status, atau komunitas, lalu coba lagi.' : 'Postingan Anggota dan Admin akan tampil di sini.'}
        aksi={
          filterAktif
            ? {
                label: 'Atur ulang filter',
                onKlik: () => {
                  setCari('');
                  setStatus(SEMUA);
                  setKomunitasId(SEMUA);
                  setHalaman(1);
                }
              }
            : { label: 'Tulis postingan', onKlik: () => setMenulis(true) }
        }
      />
    );
  else
    isiTabel = (
      <Tabel
        className="min-w-0 rounded-none bg-transparent p-0"
        labelTabel="Semua postingan"
        kolom={kolom}
        baris={baris}
        kunci={(r) => r.id}
        labelBaris={(r) => `Postingan ${r.author.name}`}
        onPilih={(r) => setDetailId(r.id)}
        paginasi={{
          ringkasan: `${formatNumber(dari)}–${formatNumber(sampai)} dari ${formatNumber(total)} postingan`,
          onSebelumnya: halaman > 1 ? () => setHalaman((p) => p - 1) : undefined,
          onBerikutnya: halaman < totalHalaman ? () => setHalaman((p) => p + 1) : undefined
        }}
      />
    );

  return (
    <>
      <JudulHalaman
        remahRoti={
          <nav aria-label="Remah roti">
            Admin <span aria-hidden="true">/</span> Feed dan moderasi
          </nav>
        }
        judul="Feed dan moderasi"
        subjudul={
          wilayah
            ? `Tinjau laporan dari komunitas di wilayah ${wilayah}, lalu biarkan tayang atau sembunyikan.`
            : 'Tinjau laporan dari semua komunitas, lalu biarkan tayang atau sembunyikan dengan alasan baku.'
        }
      />

      <AntreanLaporan siap={siap} alasanBaku={alasanBaku} komunitas={daftarKomunitas} galatAlasan={alasan.isError ? pesanGalat(alasan.error, 'Daftar alasan gagal dimuat.') : undefined} onLihatPostingan={setDetailId} />

      <section aria-label="Semua postingan" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Semua postingan</h2>
          <KolomCariTabel
            aria-label="Cari isi postingan"
            placeholder="Cari isi postingan"
            value={cari}
            onChange={(e) => {
              setCari(e.target.value);
              setHalaman(1);
            }}
          />
          <PilihanBercari
            label="Status"
            opsi={OPSI_STATUS}
            nilai={status}
            onUbah={(v) => {
              setStatus(v);
              setHalaman(1);
            }}
            placeholderCari="Cari status…"
          />
          <PilihanBercari
            label="Komunitas"
            opsi={[{ value: SEMUA, label: 'Semua' }, ...daftarKomunitas.map((k) => ({ value: k.id, label: k.name }))]}
            nilai={komunitasId}
            onUbah={(v) => {
              setKomunitasId(v);
              setHalaman(1);
            }}
            placeholderCari="Cari komunitas…"
            teksKosong="Komunitas tidak ditemukan"
          />
          <Tombol varian="sekunder" onClick={() => setMenulis(true)}>
            Tulis postingan
          </Tombol>
        </div>
        {isiTabel}
      </section>

      <DialogDetailPostingan
        id={detailId}
        onTutup={() => setDetailId(null)}
        onUbah={(d) => {
          setDetailId(null);
          setUbah(d);
        }}
        onSembunyikan={(d) => {
          setDetailId(null);
          setSembunyi(d);
        }}
        onTampilkan={(d) => {
          setDetailId(null);
          setTampilkan(d);
        }}
      />
      <DialogTampilkanPostingan post={tampilkan} onTutup={() => setTampilkan(null)} />
      <DialogUbahPostingan post={ubah} alasanBaku={alasanBaku} onTutup={() => setUbah(null)} />
      <DialogSembunyikanPostingan post={sembunyi} alasanBaku={alasanBaku} onTutup={() => setSembunyi(null)} />
      <DialogTulisPostingan buka={menulis} onTutup={() => setMenulis(false)} komunitas={daftarKomunitas} namaPenulis={session?.user?.name ?? undefined} />
    </>
  );
}
