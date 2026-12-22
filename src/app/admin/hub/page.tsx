'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isSuperAdminUser, type KnowledgeKind, type KnowledgeStatus, type PaginatedData } from '@green-community/types';
import { useActionCooldown } from '@/hooks/use-action-cooldown';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import {
  BarFilter,
  DialogAlasanAdmin,
  DialogKonfirmasiBerisiko,
  JudulHalaman,
  KartuRingkasan,
  KeadaanGagal,
  KeadaanKosong,
  Lencana,
  MemuatRingkasan,
  MemuatTabel,
  PilihanBercari,
  TabelInteraktif,
  Tombol,
  tampilkanToastBerhasil,
  useStateTabelUrl,
  type FilterAktif,
  type HasilMassal,
  type KolomInteraktif
} from '@/components/admin-1';
import type { AdminArticle } from '@/components/pengetahuan/article-editor';
import { KNOWLEDGE_KIND_LABEL, KNOWLEDGE_KINDS } from '@/components/pengetahuan/labels';
import { DialogKonten, StatusLencana, type AwalKonten } from './dialog-konten';
import { DialogMassalKonten } from './dialog-massal';
import { KartuFaq } from './kartu-faq';
import { PanelKonten } from './panel-konten';
import { LABEL_AKSES, LABEL_STATUS, muatUlangKonten, pesanGalat, SEMUA, tanggalPendek, URUTAN_STATUS, type KomunitasOpsi } from './data';

/**
 * Pengetahuan dan FAQ Admin 1.0 (section 150477): Normal 156759, panel samping 288002, massal 288582, Mode ubah urutan FAQ 289113,
 * Dialog arsipkan konten komunitas 289633, tablet 290184. Tabel interaktif (cari, chip Lingkup/Komunitas/Jenis/Status, Atur kolom, centang);
 * state di URL (`pemilik`, `komunitas`, `jenis`, `status`, `q`, `hal`). Segmen Semua / Milik pusat / Milik komunitas disaring di SERVER lewat
 * `owner=PUSAT|KOMUNITAS`. Angka ringkasan dari GET /knowledge-hub/summary.
 * A4-D6: konten komunitas hanya Lihat + Arsipkan (alasan wajib 5..300), tanpa Ubah. Massal (A4-D5) hanya konten pusat.
 * BUTUH BE, sengaja tidak ditampilkan: nama pembuat konten (kolom Pemilik memakai "Konten pusat/komunitas"), jumlah pembaca.
 */

type Pemilik = 'semua' | 'pusat' | 'komunitas';
type Dialog =
  | { jenis: 'tulis'; awal?: AwalKonten }
  | { jenis: 'ubah'; artikel: AdminArticle }
  | { jenis: 'faq'; artikel: AdminArticle | null }
  | { jenis: 'hapus'; artikel: AdminArticle };

interface KodeTanpaPanduan {
  sku: string;
  name: string;
  category: string;
}

interface Hitungan {
  DRAFT: number;
  TAYANG: number;
  ARSIP: number;
  total: number;
}
interface RingkasanPengetahuan {
  total: number;
  perStatus: Hitungan;
  pusat: Hitungan;
  komunitas: Hitungan;
}

const UKURAN_HALAMAN = 8;

function DialogHapusKonten({ artikel, namaPemilik, onTutup }: { artikel: AdminArticle; namaPemilik: string; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState<string | undefined>();
  const hapus = useMutation({
    mutationFn: () => api(`/knowledge-hub/articles/${artikel.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      muatUlangKonten(queryClient);
      tampilkanToastBerhasil('Konten dihapus', 'Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus konten.'))
  });
  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Hapus permanen konten ini?"
      objek={artikel.title}
      ringkasan={[
        { label: 'Pemilik', nilai: namaPemilik },
        { label: 'Jenis', nilai: KNOWLEDGE_KIND_LABEL[artikel.kind] },
        { label: 'Status', nilai: LABEL_STATUS[artikel.status] }
      ]}
      peringatan={{ judul: 'Tidak dapat dibatalkan', isi: 'Konten dihapus selamanya. Penghapusan tercatat di Jejak audit.' }}
      labelBahaya="Hapus permanen"
      onKonfirmasi={() => hapus.mutate()}
      sedangMemproses={hapus.isPending}
      galat={galat}
    />
  );
}

export default function PengetahuanPage() {
  // useSearchParams (state tabel di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <Pengetahuan />
    </Suspense>
  );
}

function Pengetahuan() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session, status: sesi } = useSession();
  const siap = sesi === 'authenticated';
  // Konten pusat dan FAQ hanya dikelola Super Admin; Admin Wilayah membacanya dan mengurus konten komunitas di wilayahnya.
  const superAdmin = isSuperAdminUser(session?.user);

  const tabel = useStateTabelUrl({ ukuranHalaman: UKURAN_HALAMAN });
  const pemilikMentah = tabel.param('pemilik');
  const pemilik: Pemilik = pemilikMentah === 'pusat' || pemilikMentah === 'komunitas' ? pemilikMentah : 'semua';
  const komunitasFilter = tabel.param('komunitas') ?? SEMUA;
  const jenis = tabel.param('jenis') ?? SEMUA;
  const statusFilter = tabel.param('status') ?? SEMUA;
  const kataKunci = tabel.cari.trim();

  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [dipilihId, setDipilihId] = useState<string | null>(null);
  const [arsipKomunitas, setArsipKomunitas] = useState<AdminArticle | null>(null);
  const [galatArsip, setGalatArsip] = useState<string | undefined>();
  const [massal, setMassal] = useState<{ aksi: 'ARSIP' | 'TAYANG'; pusat: AdminArticle[]; dilewati: number; bersihkan: () => void } | null>(null);
  const [mengubahStatus, mulaiJeda] = useActionCooldown();

  const komunitasQuery = useQuery({
    queryKey: ['editor-komunitas'],
    queryFn: () => api<PaginatedData<KomunitasOpsi>>('/komunitas', { query: { pageSize: 100 } }),
    enabled: siap,
    retry: 1
  });
  const namaKomunitas = useMemo(() => new Map((komunitasQuery.data?.items ?? []).map((k) => [k.id, k.name])), [komunitasQuery.data]);
  const namaPemilik = (a: AdminArticle) => (a.komunitasId ? (namaKomunitas.get(a.komunitasId) ?? 'Komunitas') : 'Pusat');

  const ownerServer = komunitasFilter !== SEMUA ? 'KOMUNITAS' : pemilik === 'pusat' ? 'PUSAT' : pemilik === 'komunitas' ? 'KOMUNITAS' : undefined;
  const daftar = useQuery({
    queryKey: ['admin-articles', 'daftar', { kataKunci, jenis, statusFilter, ownerServer, komunitasFilter, halaman: tabel.halaman }],
    queryFn: () =>
      api<PaginatedData<AdminArticle>>('/knowledge-hub/articles', {
        query: {
          includeUnpublished: true,
          pageSize: UKURAN_HALAMAN,
          page: tabel.halaman,
          ...(kataKunci ? { q: kataKunci } : {}),
          ...(jenis === SEMUA ? {} : { kind: jenis }),
          ...(statusFilter === SEMUA ? {} : { status: statusFilter }),
          ...(ownerServer ? { owner: ownerServer } : {}),
          ...(komunitasFilter === SEMUA ? {} : { komunitasId: komunitasFilter })
        }
      }),
    enabled: siap,
    retry: 1,
    placeholderData: keepPreviousData
  });
  const ringkasanQuery = useQuery({
    queryKey: ['admin-articles', 'ringkasan'],
    queryFn: () => api<RingkasanPengetahuan>('/knowledge-hub/summary'),
    enabled: siap,
    retry: 1
  });
  const faqQuery = useQuery({
    queryKey: ['admin-articles', 'faq'],
    queryFn: () => api<PaginatedData<AdminArticle>>('/knowledge-hub/articles', { query: { includeUnpublished: true, kind: 'FAQ', owner: 'PUSAT', pageSize: 100 } }),
    enabled: siap,
    retry: 1
  });
  const kodeQuery = useQuery({
    queryKey: ['missing-guide-codes', 'pusat'],
    queryFn: () => api<{ komunitasId: string | null; items: KodeTanpaPanduan[] }>('/knowledge-hub/articles/missing-guide-codes'),
    enabled: siap,
    retry: 1
  });

  const [galatStatus, setGalatStatus] = useState<string | undefined>();
  const ubahStatus = useMutation({
    onMutate: () => setGalatStatus(undefined),
    mutationFn: ({ id, next, reason }: { id: string; next: KnowledgeStatus; reason?: string }) =>
      api(`/knowledge-hub/articles/${id}/status`, { method: 'PATCH', body: { status: next, ...(reason ? { reason } : {}) } }),
    onSuccess: (_d, v) => {
      muatUlangKonten(queryClient);
      tampilkanToastBerhasil(v.next === 'TAYANG' ? 'Konten ditayangkan' : v.next === 'ARSIP' ? 'Konten diarsipkan' : 'Status diperbarui', 'Tercatat di jejak audit.');
      mulaiJeda();
    },
    onError: (err) => setGalatStatus(pesanGalat(err, 'Gagal memperbarui status.'))
  });

  const arsipkanKomunitas = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/knowledge-hub/articles/${id}/status`, { method: 'PATCH', body: { status: 'ARSIP', reason } }),
    onSuccess: () => {
      muatUlangKonten(queryClient);
      tampilkanToastBerhasil('Konten komunitas diarsipkan', 'Pengurus diberi tahu. Tercatat di jejak audit.');
      setArsipKomunitas(null);
      setDipilihId(null);
    },
    onError: (err) => setGalatArsip(pesanGalat(err, 'Gagal mengarsipkan konten.'))
  });

  const baris = useMemo(() => daftar.data?.items ?? [], [daftar.data]);
  const total = daftar.data?.total ?? 0;
  const indeksPilihan = dipilihId ? baris.findIndex((a) => a.id === dipilihId) : -1;
  const dipilih = indeksPilihan >= 0 ? baris[indeksPilihan] : null;

  // Setelah mengarsipkan atau menghapus item terakhir di halaman akhir, kembali ke halaman terakhir yang masih ada.
  const totalHalaman = Math.max(1, Math.ceil(total / UKURAN_HALAMAN));
  useEffect(() => {
    if (daftar.data && tabel.halaman > totalHalaman) tabel.aturHalaman(totalHalaman);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daftar.data, tabel.halaman, totalHalaman]);

  const opsiKomunitas = [{ value: SEMUA, label: 'Semua' }, ...(komunitasQuery.data?.items ?? []).map((k) => ({ value: k.id, label: k.name }))];
  const opsiJenis = [{ value: SEMUA, label: 'Semua' }, ...KNOWLEDGE_KINDS.map((k: KnowledgeKind) => ({ value: k, label: KNOWLEDGE_KIND_LABEL[k] }))];
  const opsiStatus = [{ value: SEMUA, label: 'Semua' }, ...URUTAN_STATUS.map((s) => ({ value: s, label: LABEL_STATUS[s] }))];
  const opsiLingkup = [
    { value: 'semua', label: 'Semua' },
    { value: 'pusat', label: 'Milik pusat' },
    { value: 'komunitas', label: 'Milik komunitas' }
  ];

  const filterAktif: FilterAktif[] = [];
  if (pemilik !== 'semua') filterAktif.push({ kunci: 'pemilik', label: `Lingkup: ${pemilik === 'pusat' ? 'Milik pusat' : 'Milik komunitas'}` });
  if (komunitasFilter !== SEMUA) filterAktif.push({ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas.get(komunitasFilter) ?? 'Dipilih'}` });
  if (jenis !== SEMUA) filterAktif.push({ kunci: 'jenis', label: `Jenis: ${KNOWLEDGE_KIND_LABEL[jenis as KnowledgeKind] ?? jenis}` });
  if (statusFilter !== SEMUA) filterAktif.push({ kunci: 'status', label: `Status: ${LABEL_STATUS[statusFilter as KnowledgeStatus] ?? statusFilter}` });
  const KUNCI_FILTER = ['pemilik', 'komunitas', 'jenis', 'status'];

  const judulHalaman = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Pengetahuan dan FAQ
        </nav>
      }
      judul="Pengetahuan dan FAQ"
      subjudul={superAdmin ? 'Tulis konten dan FAQ pusat, lalu pantau konten komunitas.' : 'Baca konten dan FAQ pusat, lalu pantau konten komunitas di wilayah Anda.'}
      aksi={siap ? <Tombol onClick={() => setDialog({ jenis: 'tulis' })}>{superAdmin ? 'Tulis konten pusat' : 'Tulis konten komunitas'}</Tombol> : undefined}
    />
  );

  if (sesi === 'loading' || (daftar.isPending && !daftar.data)) {
    return (
      <>
        {judulHalaman}
        <MemuatRingkasan jumlah={4} label="Memuat ringkasan konten" />
        <MemuatTabel label="Memuat daftar konten" />
      </>
    );
  }
  if (daftar.isError && !daftar.data) {
    return (
      <>
        {judulHalaman}
        <KeadaanGagal keterangan={pesanGalat(daftar.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void daftar.refetch()} />
      </>
    );
  }

  const ringkasan = ringkasanQuery.data;
  const tidakAdaKonten = (ringkasan ? ringkasan.total === 0 : total === 0) && filterAktif.length === 0 && !kataKunci;
  const faq = faqQuery.data?.items ?? [];
  const faqTayang = faq.filter((a) => a.status === 'TAYANG').length;
  const faqDraf = faq.filter((a) => a.status === 'DRAFT').length;
  const kode = kodeQuery.data?.items ?? [];
  const matikan = ubahStatus.isPending || mengubahStatus;

  const ubahPusat = (a: AdminArticle) => setDialog(a.kind === 'FAQ' ? { jenis: 'faq', artikel: a } : { jenis: 'ubah', artikel: a });

  const kolom: KolomInteraktif<AdminArticle>[] = [
    {
      id: 'judul',
      label: 'Konten',
      lebar: 'min-w-[200px] flex-1',
      render: (a) => (
        <div className="flex flex-col gap-0.5">
          <p className="truncate text-sm font-semibold text-tinta-900">{a.title}</p>
          <p className="truncate text-xs text-tinta-700">
            {[KNOWLEDGE_KIND_LABEL[a.kind], a.wasteTypes.length ? a.wasteTypes.map((w) => `${w.code} ${w.name}`).join(', ') : a.tags[0]].filter(Boolean).join(' · ')}
          </p>
          <span className="mt-0.5 flex">
            <Lencana varian={a.komunitasId ? 'netral' : 'hutan'}>{a.komunitasId ? 'Komunitas' : 'Pusat'}</Lencana>
          </span>
        </div>
      )
    },
    {
      id: 'pemilik',
      label: 'Pemilik',
      lebar: 'w-[200px] shrink-0 max-xl:w-[140px]',
      render: (a) => (
        <div className="flex flex-col gap-0.5">
          <p className="truncate text-xs font-semibold text-tinta-900">{namaPemilik(a)}</p>
          <p className="truncate text-xs text-tinta-700">{a.komunitasId ? 'Konten komunitas' : 'Konten pusat'}</p>
        </div>
      )
    },
    {
      id: 'akses',
      label: 'Akses · Diubah',
      lebar: 'w-[112px] shrink-0',
      render: (a) => (
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-semibold text-tinta-900">{LABEL_AKSES[a.visibility]}</p>
          <p className="text-xs text-tinta-700">{tanggalPendek(a.updatedAt)}</p>
        </div>
      )
    },
    { id: 'jenis', label: 'Jenis', lebar: 'w-[76px] shrink-0 max-xl:hidden', render: (a) => <p className="truncate text-xs text-tinta-900">{KNOWLEDGE_KIND_LABEL[a.kind]}</p> },
    { id: 'status', label: 'Status', lebar: 'w-[96px] shrink-0', render: (a) => <StatusLencana status={a.status} /> }
  ];

  const dialogAktif = dialog ? (
    dialog.jenis === 'tulis' ? (
      <DialogKonten artikel={null} awal={dialog.awal} hanyaKomunitas={!superAdmin} onTutup={() => setDialog(null)} />
    ) : dialog.jenis === 'ubah' ? (
      <DialogKonten artikel={dialog.artikel} onTutup={() => setDialog(null)} />
    ) : dialog.jenis === 'faq' ? (
      <DialogKonten artikel={dialog.artikel} faq onTutup={() => setDialog(null)} />
    ) : (
      <DialogHapusKonten
        artikel={dialog.artikel}
        namaPemilik={namaPemilik(dialog.artikel)}
        onTutup={() => {
          setDialog(null);
          setDipilihId(null);
        }}
      />
    )
  ) : null;

  const pindahPilihan = (arah: -1 | 1) => {
    const t = baris[indeksPilihan + arah];
    if (t) setDipilihId(t.id);
  };

  return (
    <>
      {judulHalaman}

      <div className="flex flex-wrap gap-6">
        <KartuRingkasan
          nada="gelap"
          judul="Konten pusat tayang"
          nilai={ringkasan ? formatNumber(ringkasan.pusat.TAYANG) : '–'}
          keterangan={ringkasanQuery.isError ? 'Belum bisa dimuat' : ringkasan ? `dari ${formatNumber(ringkasan.pusat.total)} konten pusat: ${ringkasan.pusat.DRAFT} draf, ${ringkasan.pusat.ARSIP} arsip` : undefined}
        />
        <KartuRingkasan
          judul="Konten komunitas tayang"
          nilai={ringkasan ? formatNumber(ringkasan.komunitas.TAYANG) : '–'}
          keterangan={
            ringkasanQuery.isError ? 'Belum bisa dimuat' : ringkasan ? `dari ${formatNumber(ringkasan.komunitas.total)} konten komunitas: ${ringkasan.komunitas.DRAFT} draf, ${ringkasan.komunitas.ARSIP} arsip` : undefined
          }
        />
        <KartuRingkasan
          judul="FAQ pusat tayang"
          nilai={faqQuery.data ? formatNumber(faqTayang) : '–'}
          keterangan={faqQuery.isError ? 'Belum bisa dimuat' : faqDraf > 0 ? `${faqDraf} lagi masih Draf` : `dari ${faq.length} FAQ pusat`}
        />
        <KartuRingkasan
          judul="Kode tanpa panduan"
          nilai={kodeQuery.data ? formatNumber(kode.length) : '–'}
          keterangan={kodeQuery.isError ? 'Belum bisa dimuat' : 'dari katalog pusat'}
        />
      </div>

      {galatStatus ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galatStatus}
        </p>
      ) : null}
      {siap && !superAdmin ? (
        <p role="note" className="rounded-r1-12 bg-kuning-100 p-3 text-sm font-semibold text-kuning-900">
          Konten pusat dan FAQ hanya dapat diubah Super Admin. Anda dapat membacanya, serta menulis dan mengarsipkan konten komunitas di wilayah Anda.
        </p>
      ) : null}

      {tidakAdaKonten ? (
        <KeadaanKosong judul="Belum ada konten" keterangan="Tulis artikel, panduan, SOP, atau FAQ pertama." aksi={{ label: superAdmin ? 'Tulis konten pusat' : 'Tulis konten komunitas', onKlik: () => setDialog({ jenis: 'tulis' }) }} />
      ) : (
        <>
          <BarFilter
            className="bg-transparent p-0"
            labelSegmen="Pemilik konten"
            segmen={[
              { id: 'semua', label: 'Semua konten' },
              { id: 'pusat', label: 'Milik pusat' },
              { id: 'komunitas', label: 'Milik komunitas' }
            ]}
            segmenAktif={pemilik}
            onSegmen={(id) => {
              setDipilihId(null);
              tabel.aturParam({ pemilik: id === 'semua' ? undefined : id, ...(id === 'pusat' ? { komunitas: undefined } : {}) });
            }}
          />
          <TabelInteraktif
            idTabel="admin-pengetahuan"
            labelTabel="Daftar konten"
            kolom={kolom}
            baris={baris}
            kunci={(a) => a.id}
            labelBaris={(a) => `Konten ${a.title}, ${namaPemilik(a)}`}
            state={tabel}
            total={total}
            memuat={daftar.isFetching && daftar.isPlaceholderData}
            galat={daftar.isError ? pesanGalat(daftar.error, 'Daftar konten belum bisa dimuat.') : undefined}
            onCobaLagi={() => void daftar.refetch()}
            kosong={{ judul: 'Tidak ada konten', keterangan: 'Belum ada konten pada lingkup ini.' }}
            cari={{ label: 'Cari konten', placeholder: 'Cari judul, tag, atau nama jenis' }}
            filter={
              <>
                <PilihanBercari
                  label="Lingkup"
                  opsi={opsiLingkup}
                  nilai={pemilik}
                  onUbah={(v) => {
                    setDipilihId(null);
                    tabel.aturParam({ pemilik: v === 'semua' ? undefined : v, ...(v === 'pusat' ? { komunitas: undefined } : {}) });
                  }}
                />
                <PilihanBercari
                  label="Komunitas"
                  opsi={opsiKomunitas}
                  nilai={komunitasFilter}
                  onUbah={(v) => tabel.aturParam({ komunitas: v === SEMUA ? undefined : v, ...(v === SEMUA ? {} : { pemilik: 'komunitas' }) })}
                  placeholderCari="Ketik nama komunitas…"
                  teksKosong="Komunitas tidak ditemukan"
                />
                <PilihanBercari label="Jenis" opsi={opsiJenis} nilai={jenis} onUbah={(v) => tabel.aturParam({ jenis: v === SEMUA ? undefined : v })} />
                <PilihanBercari label="Status" opsi={opsiStatus} nilai={statusFilter} onUbah={(v) => tabel.aturParam({ status: v === SEMUA ? undefined : v })} />
              </>
            }
            filterAktif={filterAktif}
            onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
            onHapusSemuaFilter={() => tabel.aturUlang(KUNCI_FILTER)}
            aksiMassal={!superAdmin ? undefined : ({ terpilih, bersihkan }) => {
              const pusat = terpilih.filter((a) => !a.komunitasId);
              const dilewati = terpilih.length - pusat.length;
              return (
                <>
                  {dilewati > 0 ? <p className="text-xs text-limau-100">Konten komunitas hanya dibaca ({dilewati} dilewati).</p> : null}
                  <Tombol varian="sekunder" disabled={pusat.length === 0} onClick={() => setMassal({ aksi: 'ARSIP', pusat, dilewati, bersihkan })}>
                    Arsipkan {pusat.length}…
                  </Tombol>
                  <Tombol disabled={pusat.length === 0} onClick={() => setMassal({ aksi: 'TAYANG', pusat, dilewati, bersihkan })}>
                    Publikasikan {pusat.length}
                  </Tombol>
                </>
              );
            }}
            kunciDipilih={dipilihId}
            onPilih={(a) => setDipilihId(a.id)}
            pintasan={{ buka: (a) => setDipilihId(a.id) }}
            satuan="konten"
          />
        </>
      )}

      <div className="flex flex-wrap items-start gap-6">
        <KartuFaq query={faqQuery} faq={faq} bolehKelola={superAdmin} onTambah={() => setDialog({ jenis: 'faq', artikel: null })} onUbah={(a) => setDialog({ jenis: 'faq', artikel: a })} />

        <section aria-label="Kode katalog tanpa panduan" className="flex min-w-[280px] flex-1 flex-col gap-3 rounded-r1-20 bg-kartu p-5">
          <h2 className="text-lg font-bold text-hutan-900">Kode katalog tanpa panduan</h2>
          {kodeQuery.isPending ? (
            <p role="status" className="py-4 text-sm text-tinta-700">
              Memuat kode katalog…
            </p>
          ) : kodeQuery.isError ? (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-r1-12 bg-bahaya-100 p-3">
              <p className="text-sm font-semibold text-bahaya-600">{pesanGalat(kodeQuery.error, 'Kode katalog belum bisa dimuat.')}</p>
              <Tombol varian="sekunder" onClick={() => void kodeQuery.refetch()}>
                Coba lagi
              </Tombol>
            </div>
          ) : kode.length === 0 ? (
            <p className="py-4 text-sm text-tinta-700">Semua kode aktif sudah punya Panduan tayang.</p>
          ) : (
            <>
              <p className="text-xs text-tinta-700">{kode.length} kode aktif belum punya Panduan tayang.</p>
              <ul className="flex max-h-[360px] flex-col gap-2 overflow-y-auto">
                {kode.map((k) => (
                  <li key={k.sku} className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-3">
                    <p className="text-sm font-semibold text-tinta-900">
                      {k.sku} · {k.name}
                    </p>
                    {superAdmin ? (
                      <Tombol varian="sekunder" aria-label={`Tulis panduan ${k.sku}`} onClick={() => setDialog({ jenis: 'tulis', awal: { kind: 'PANDUAN', codes: [k.sku] } })}>
                        Tulis panduan
                      </Tombol>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <PanelKonten
        artikel={dipilih}
        namaPemilik={dipilih ? namaPemilik(dipilih) : ''}
        onTutup={() => setDipilihId(null)}
        posisi={dipilih ? `${formatNumber((tabel.halaman - 1) * UKURAN_HALAMAN + indeksPilihan + 1)} dari ${formatNumber(total)} konten` : ''}
        onSebelumnya={indeksPilihan > 0 ? () => pindahPilihan(-1) : undefined}
        onBerikutnya={indeksPilihan >= 0 && indeksPilihan < baris.length - 1 ? () => pindahPilihan(1) : undefined}
        sibuk={matikan}
        bolehKelolaPusat={superAdmin}
        onUbah={ubahPusat}
        onStatus={(a, next) => ubahStatus.mutate({ id: a.id, next })}
        onHapus={(a) => setDialog({ jenis: 'hapus', artikel: a })}
        onArsipkanKomunitas={(a) => {
          setGalatArsip(undefined);
          setArsipKomunitas(a);
        }}
      />

      <DialogAlasanAdmin
        buka={Boolean(arsipKomunitas)}
        onBukaBerubah={(b) => !b && setArsipKomunitas(null)}
        judul="Arsipkan konten komunitas"
        objek={arsipKomunitas ? `${arsipKomunitas.title} · ${namaPemilik(arsipKomunitas)}` : undefined}
        ringkasan={[
          { label: 'Status (lama menjadi baru)', nilai: `${arsipKomunitas ? LABEL_STATUS[arsipKomunitas.status] : ''} menjadi Arsip` },
          { label: 'Pemilik', nilai: arsipKomunitas ? `Pengurus ${namaPemilik(arsipKomunitas)}` : '' }
        ]}
        labelAksi="Arsipkan konten"
        sedangMemproses={arsipkanKomunitas.isPending}
        galat={galatArsip}
        onKonfirmasi={(reason) => arsipKomunitas && arsipkanKomunitas.mutate({ id: arsipKomunitas.id, reason })}
      />

      <DialogMassalKonten
        buka={Boolean(massal)}
        onBukaBerubah={(b) => !b && setMassal(null)}
        aksi={massal?.aksi ?? 'ARSIP'}
        jumlahPusat={massal?.pusat.length ?? 0}
        jumlahKomunitasDilewati={massal?.dilewati ?? 0}
        jalankan={() => api<HasilMassal>('/knowledge-hub/articles/bulk-status', { method: 'PATCH', body: { ids: (massal?.pusat ?? []).map((a) => a.id), status: massal?.aksi ?? 'ARSIP' } })}
        onSelesai={() => {
          muatUlangKonten(queryClient);
          massal?.bersihkan();
          setDipilihId(null);
        }}
      />

      {dialogAktif}
    </>
  );
}
