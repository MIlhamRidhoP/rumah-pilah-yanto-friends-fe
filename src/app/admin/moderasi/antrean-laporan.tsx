'use client';

import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatNumber } from '@/lib/format';
import {
  DialogKonfirmasiBerisiko,
  Lencana,
  PilihanBercari,
  Tombol,
  TabelInteraktif,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type KolomInteraktif
} from '@/components/admin-1';
import type { KomunitasSummary } from '@green-community/types';
import { DialogMassalModerasi } from './dialog-massal';
import { LencanaStatusLaporan, PanelLaporan, labelPemutus } from './panel-laporan';
import {
  LABEL_JENIS,
  labelUmur,
  muatUlangModerasi,
  pesanGalat,
  type DetailPostingan,
  type HalamanAntrean,
  type ItemAntrean,
  type JenisTarget,
  type StatusModerasi
} from './data';

const UKURAN = 8;
const SEMUA = 'ALL';
const STATUS_BAWAAN: StatusModerasi = 'PENDING';

const OPSI_JENIS = [
  { value: SEMUA, label: 'Semua' },
  { value: 'POST', label: LABEL_JENIS.POST },
  { value: 'COMMENT', label: LABEL_JENIS.COMMENT },
  { value: 'RATING', label: LABEL_JENIS.RATING }
];
const OPSI_STATUS = [
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'APPROVED', label: 'Dibiarkan' },
  { value: 'REMOVED', label: 'Disembunyikan' }
];

const konteks = (i: ItemAntrean) => {
  const penulis = i.preview.authorName ?? 'Penulis tidak diketahui';
  if (i.targetType === 'COMMENT') return i.parentPostSnippet ? `${penulis} · di postingan «${i.parentPostSnippet}»` : `${penulis} · komentar`;
  if (i.targetType === 'RATING') return `${penulis} · menilai ${i.komunitasName ?? 'komunitas'}`;
  return `${penulis} · postingan`;
};

/**
 * Antrean laporan Admin 1.0 (frame Normal 161494): tabel interaktif GET /moderation/queue (cari, filter Komunitas/Jenis/Status, centang,
 * massal Biarkan/Sembunyikan), panel samping (285312, 285901), sembunyikan dengan alasan baku (PATCH /moderation/queue/:id, A4-D4),
 * pulihkan komentar (POST /moderation/comments/:id/restore, 287025). State di URL: `q`, `hal`, `status`, `jenis`, `komunitas`.
 * Halaman pemanggil wajib membungkus komponen ini dengan <Suspense>.
 */
export function AntreanLaporan({
  siap,
  alasanBaku,
  galatAlasan,
  komunitas,
  onLihatPostingan
}: {
  siap: boolean;
  alasanBaku: string[];
  galatAlasan?: string;
  komunitas: KomunitasSummary[];
  onLihatPostingan: (id: string) => void;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN });
  const statusParam = tabel.param('status');
  const status: StatusModerasi = statusParam === 'APPROVED' || statusParam === 'REMOVED' ? statusParam : STATUS_BAWAAN;
  const jenis = tabel.param('jenis') ?? SEMUA;
  const komunitasFilter = tabel.param('komunitas') ?? SEMUA;

  const [pilihId, setPilihId] = useState<string | null>(null);
  const [sembunyi, setSembunyi] = useState<ItemAntrean | null>(null);
  const [pulihkan, setPulihkan] = useState<ItemAntrean | null>(null);
  const [alasanDialog, setAlasanDialog] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const [massal, setMassal] = useState<{ aksi: 'APPROVE' | 'REMOVE'; terpilih: ItemAntrean[]; bersihkan: () => void } | null>(null);

  const antrean = useQuery({
    queryKey: ['moderasi-queue', status, jenis, komunitasFilter, tabel.cari, tabel.halaman],
    queryFn: () =>
      api<HalamanAntrean>('/moderation/queue', {
        query: {
          status,
          ...(jenis === SEMUA ? {} : { targetType: jenis }),
          ...(komunitasFilter === SEMUA ? {} : { komunitasId: komunitasFilter }),
          ...(tabel.cari.trim() ? { search: tabel.cari.trim() } : {}),
          page: tabel.halaman,
          pageSize: UKURAN
        }
      }),
    enabled: siap,
    placeholderData: keepPreviousData
  });

  const items = antrean.data?.items ?? [];
  const total = antrean.data?.total ?? 0;
  const indeks = pilihId ? items.findIndex((i) => i.id === pilihId) : -1;
  const dipilih = indeks >= 0 ? items[indeks] : null;

  const detailPost = useQuery({
    queryKey: ['moderasi-post-detail', dipilih?.targetId],
    queryFn: () => api<DetailPostingan>(`/moderation/posts/${dipilih?.targetId}`),
    enabled: siap && dipilih?.targetType === 'POST',
    retry: false
  });

  const keputusan = useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'APPROVE' | 'REMOVE'; reason?: string }) =>
      // A4-D4: REMOVE wajib membawa alasan baku (BE menolak 400 bila kosong atau di luar daftar baku).
      api(`/moderation/queue/${id}`, { method: 'PATCH', body: action === 'REMOVE' ? { action, reason } : { action } }),
    onSuccess: (_d, v) => {
      muatUlangModerasi(queryClient);
      setSembunyi(null);
      setPilihId(null);
      setGalat(undefined);
      if (v.action === 'REMOVE') tampilkanToastBerhasil('Konten disembunyikan', 'Penulis diberi tahu beserta alasannya.');
      else tampilkanToastBerhasil('Laporan ditutup', 'Konten tetap tayang.');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memproses laporan. Coba lagi.'))
  });

  const pulihkanKomentar = useMutation({
    mutationFn: (id: string) => api(`/moderation/comments/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      muatUlangModerasi(queryClient);
      setPulihkan(null);
      setPilihId(null);
      setGalat(undefined);
      tampilkanToastBerhasil('Komentar dipulihkan', 'Komentar tayang kembali di postingan induk.');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memulihkan komentar. Coba lagi.'))
  });

  const sibuk = keputusan.isPending || pulihkanKomentar.isPending;
  const adaFilter = status !== STATUS_BAWAAN || jenis !== SEMUA || komunitasFilter !== SEMUA;
  const filterAktif: FilterAktif[] = [
    ...(komunitasFilter !== SEMUA ? [{ kunci: 'komunitas', label: `Komunitas: ${komunitas.find((k) => k.id === komunitasFilter)?.name ?? 'dipilih'}` }] : []),
    ...(jenis !== SEMUA ? [{ kunci: 'jenis', label: `Jenis: ${LABEL_JENIS[jenis as JenisTarget] ?? jenis}` }] : []),
    ...(status !== STATUS_BAWAAN ? [{ kunci: 'status', label: `Status: ${OPSI_STATUS.find((o) => o.value === status)?.label}` }] : [])
  ];

  function bukaSembunyikan(item: ItemAntrean) {
    setGalat(undefined);
    setAlasanDialog('');
    setSembunyi(item);
  }
  function bukaPulihkan(item: ItemAntrean) {
    setGalat(undefined);
    setPulihkan(item);
  }
  const pindah = (arah: -1 | 1) => {
    const t = items[indeks + arah];
    if (t) {
      setPilihId(t.id);
      setGalat(undefined);
    }
  };

  const kolom: KolomInteraktif<ItemAntrean>[] = [
    {
      id: 'konten',
      label: 'Konten yang dilaporkan',
      lebar: 'min-w-0 flex-1',
      render: (r) => (
        <div className="flex flex-col gap-1">
          <p className="line-clamp-2 text-sm font-semibold text-tinta-900">{r.preview.snippet ?? 'Konten tidak ditemukan'}</p>
          <p className="line-clamp-2 text-xs text-tinta-700">{konteks(r)}</p>
          <div className="flex">
            <Lencana varian="netral">{LABEL_JENIS[r.targetType]}</Lencana>
          </div>
        </div>
      )
    },
    {
      id: 'komunitas',
      label: 'Komunitas · Pelapor',
      lebar: 'w-[200px] shrink-0',
      render: (r) => (
        <div className="flex flex-col gap-0.5">
          <p className="truncate text-xs font-semibold text-tinta-900">{r.komunitasName ?? 'Tanpa komunitas'}</p>
          <p className="truncate text-xs text-tinta-700">Pelapor: {r.reporterName ?? 'tidak diketahui'}</p>
        </div>
      )
    },
    {
      id: 'alasan',
      label: 'Alasan',
      lebar: 'w-[112px] shrink-0',
      render: (r) => <p className="line-clamp-2 text-sm font-semibold text-tinta-900">{r.reportReason?.trim() || 'Tanpa alasan'}</p>
    },
    {
      id: 'umur',
      label: 'Umur',
      lebar: 'w-[76px] shrink-0',
      render: (r) => <p className="text-xs text-tinta-900">{labelUmur(r.createdAt)}</p>
    },
    {
      id: 'status',
      label: 'Status',
      lebar: 'w-[190px] shrink-0',
      render: (r) => <LencanaStatusLaporan item={r} />
    }
  ];

  const posisiPanel = indeks >= 0 ? `${formatNumber((tabel.halaman - 1) * UKURAN + indeks + 1)} dari ${formatNumber(total)} laporan` : '';

  return (
    <>
      <TabelInteraktif
        idTabel="admin-moderasi-laporan"
        labelTabel="Antrean laporan"
        kolom={kolom}
        baris={items}
        kunci={(r) => r.id}
        labelBaris={(r) => `Laporan ${LABEL_JENIS[r.targetType].toLowerCase()} ${r.preview.authorName ?? ''}`.trim()}
        state={tabel}
        total={total}
        memuat={antrean.isPending}
        galat={antrean.isError && !antrean.data ? pesanGalat(antrean.error, 'Laporan gagal dimuat. Periksa koneksi lalu coba lagi.') : undefined}
        onCobaLagi={() => void antrean.refetch()}
        kosong={{
          judul: status === 'PENDING' ? 'Tidak ada laporan menunggu' : status === 'APPROVED' ? 'Belum ada laporan yang dibiarkan' : 'Belum ada konten yang disembunyikan',
          keterangan: adaFilter || tabel.cari ? 'Ubah kata kunci atau filter, lalu coba lagi.' : 'Laporan dari Anggota akan muncul di sini untuk ditinjau.'
        }}
        cari={{ label: 'Cari isi laporan, penulis, atau pelapor', placeholder: 'Cari isi laporan, penulis, atau pelapor' }}
        filter={
          <>
            <PilihanBercari
              label="Komunitas"
              opsi={[{ value: SEMUA, label: 'Semua' }, ...komunitas.map((k) => ({ value: k.id, label: k.name }))]}
              nilai={komunitasFilter}
              onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v })}
              placeholderCari="Cari komunitas…"
              teksKosong="Komunitas tidak ditemukan"
            />
            <PilihanBercari label="Jenis" opsi={OPSI_JENIS} nilai={jenis} onUbah={(v) => tabel.aturParam({ jenis: v === SEMUA ? undefined : v })} placeholderCari="Cari jenis…" />
            <PilihanBercari
              label="Status"
              opsi={OPSI_STATUS}
              nilai={status}
              onUbah={(v) => tabel.aturParam({ status: v === STATUS_BAWAAN ? undefined : v })}
              placeholderCari="Cari status…"
            />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(['komunitas', 'jenis', 'status'])}
        aksiMassal={({ terpilih, bersihkan }) => {
          const menunggu = terpilih.filter((t) => t.status === 'PENDING');
          const bisaSembunyi = menunggu.filter((t) => t.targetType !== 'RATING');
          return (
            <>
              <Tombol varian="bahayaGaris" disabled={bisaSembunyi.length === 0} onClick={() => setMassal({ aksi: 'REMOVE', terpilih, bersihkan })}>
                Sembunyikan {formatNumber(bisaSembunyi.length)}…
              </Tombol>
              <Tombol disabled={menunggu.length === 0} onClick={() => setMassal({ aksi: 'APPROVE', terpilih, bersihkan })}>
                Biarkan {formatNumber(menunggu.length)} tayang
              </Tombol>
            </>
          );
        }}
        kunciDipilih={pilihId}
        onPilih={(r) => {
          setGalat(undefined);
          setPilihId(r.id);
        }}
        pintasan={{ buka: (r) => setPilihId(r.id) }}
        satuan={status === 'PENDING' ? 'laporan, terbaru dulu' : 'laporan'}
      />

      <PanelLaporan
        item={dipilih}
        detailPost={detailPost.data && detailPost.data.id === dipilih?.targetId ? detailPost.data : undefined}
        navigasi={{ posisi: posisiPanel, onSebelumnya: indeks > 0 ? () => pindah(-1) : undefined, onBerikutnya: indeks >= 0 && indeks < items.length - 1 ? () => pindah(1) : undefined }}
        sibuk={sibuk}
        galat={galat && !sembunyi && !pulihkan ? galat : undefined}
        onTutup={() => {
          setPilihId(null);
          setGalat(undefined);
        }}
        onBiarkan={(i) => {
          setGalat(undefined);
          keputusan.mutate({ id: i.id, action: 'APPROVE' });
        }}
        onSembunyikan={bukaSembunyikan}
        onPulihkan={bukaPulihkan}
        onLihatPostingan={onLihatPostingan}
      />

      <DialogKonfirmasiBerisiko
        buka={!!sembunyi}
        onBukaBerubah={(b) => {
          if (!b) setSembunyi(null);
        }}
        judul={sembunyi?.targetType === 'POST' ? 'Sembunyikan postingan?' : 'Sembunyikan komentar?'}
        objek={sembunyi?.preview.authorName ? `${LABEL_JENIS[sembunyi.targetType]} ${sembunyi.preview.authorName}` : undefined}
        ringkasan={
          sembunyi
            ? [
                { label: 'Isi', nilai: sembunyi.preview.snippet ?? 'Konten tidak ditemukan' },
                { label: 'Pelapor', nilai: `${sembunyi.reporterName ?? 'Tidak diketahui'} · ${formatDate(sembunyi.createdAt)}` },
                { label: 'Alasan laporan', nilai: sembunyi.reportReason?.trim() || 'Tanpa alasan' }
              ]
            : undefined
        }
        alasanBaku={{
          opsi: alasanBaku,
          nilai: alasanDialog,
          onUbah: setAlasanDialog,
          bantuan: galatAlasan ?? 'Alasan ini terlihat oleh penulis. Wajib salah satu dari daftar baku.'
        }}
        peringatan={{
          judul: `${sembunyi?.targetType === 'POST' ? 'Postingan' : 'Komentar'} tidak tampil lagi di feed`,
          isi:
            sembunyi?.targetType === 'COMMENT'
              ? 'Penulis diberi tahu beserta alasan di atas. Komentar bisa dipulihkan dari panel laporan ini.'
              : 'Penulis diberi tahu beserta alasan di atas. Belum ada cara menayangkan kembali postingan dari konsol Admin.'
        }}
        labelBahaya={sembunyi?.targetType === 'POST' ? 'Sembunyikan postingan' : 'Sembunyikan komentar'}
        sedangMemproses={keputusan.isPending}
        galat={sembunyi ? galat : undefined}
        onKonfirmasi={() => {
          if (sembunyi && alasanDialog) keputusan.mutate({ id: sembunyi.id, action: 'REMOVE', reason: alasanDialog });
        }}
      />

      <DialogKonfirmasiBerisiko
        buka={!!pulihkan}
        onBukaBerubah={(b) => {
          if (!b) setPulihkan(null);
        }}
        judul="Pulihkan komentar"
        objek={pulihkan ? `${pulihkan.preview.snippet ?? 'Komentar'} · ${pulihkan.komunitasName ?? 'Tanpa komunitas'}` : undefined}
        ringkasan={
          pulihkan
            ? [
                { label: 'Status (lama menjadi baru)', nilai: 'Disembunyikan menjadi Tayang' },
                { label: 'Disembunyikan oleh', nilai: `${labelPemutus(pulihkan)}${pulihkan.reviewedByName ? ` ${pulihkan.reviewedByName}` : ''}${pulihkan.reviewedAt ? `, ${formatDate(pulihkan.reviewedAt)}` : ''}` }
              ]
            : undefined
        }
        peringatan={{
          nada: 'kuning',
          judul: 'Komentar tayang kembali',
          isi: 'Komentar muncul lagi di postingan induk. Pemulihan dicatat di jejak audit dengan nama Admin.'
        }}
        labelBahaya="Pulihkan komentar"
        sedangMemproses={pulihkanKomentar.isPending}
        galat={pulihkan ? galat : undefined}
        onKonfirmasi={() => pulihkan && pulihkanKomentar.mutate(pulihkan.targetId)}
      />

      <DialogMassalModerasi
        aksi={massal?.aksi ?? null}
        terpilih={massal?.terpilih ?? []}
        alasanBaku={alasanBaku}
        onTutup={() => setMassal(null)}
        onSelesai={() => {
          massal?.bersihkan();
        }}
      />
    </>
  );
}
