'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Info, MoreVertical } from 'lucide-react';
import { toast } from 'sonner';
import { AppBarDetail1 as AppBarDetailAnggota1 } from '@/components/anggota-1/umum';
import type { AdminArticle } from '@/components/pengetahuan/article-editor';
import { KNOWLEDGE_KIND_LABEL } from '@/components/pengetahuan/labels';
import { LencanaKode1 } from '@/components/pwa-1/catat';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, Tombol1, type VarianLencana1 } from '@/components/pwa-1/elemen';
import { AksiBawah1, AppBarDetail1 } from '@/components/pwa-1/koreksi';
import { DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { isiKonfirmasiTerbit1, PenyuntingPengetahuan1 } from './pengetahuan-editor';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { formatDate, formatNumber } from '@/lib/format';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import type { KnowledgeKind, KnowledgeStatus, PaginatedData } from '@green-community/types';

/*
 * Pengetahuan kelola staf 1.0 (Pengurus 1.0 section 26: Daftar 125109, Daftar Arsip 125483, Menu aksi konten 125573/134066/134203,
 * Terbitkan konfirmasi 125663, Tarik dari terbit 125753, Hapus konfirmasi 125843, Hapus ditolak 133946, Memuat 125347, Kosong 125380, Gagal 125399,
 * Tanpa hak (Petugas) 128767). Data dan payload SAMA dengan layar lama: GET /knowledge-hub/articles, PATCH /knowledge-hub/articles/:id/status {status},
 * DELETE /knowledge-hub/articles/:id, GET /knowledge-hub/articles/missing-guide-codes. Penyunting konten: PenyuntingPengetahuan1 (pengetahuan-editor.tsx).
 */

interface MissingGuideItem {
  sku: string;
  name: string;
  category: string;
}

const LABEL_STATUS: Record<KnowledgeStatus, string> = { DRAFT: 'Draf', TAYANG: 'Terbit', ARSIP: 'Arsip' };
const VARIAN_STATUS: Record<KnowledgeStatus, VarianLencana1> = { DRAFT: 'menunggu', TAYANG: 'terverifikasi', ARSIP: 'netral' };
const FILTER: { label: string; value: KnowledgeStatus | undefined }[] = [
  { label: 'Semua', value: undefined },
  { label: 'Draf', value: 'DRAFT' },
  { label: 'Terbit', value: 'TAYANG' },
  { label: 'Arsip', value: 'ARSIP' }
];

function pesanGalat(e: unknown, bawaan: string): string {
  return e instanceof ApiError ? e.message : bawaan;
}

export function PengetahuanKelolaStaf1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS' ? membership : null;
  const [filter, setFilter] = useState<KnowledgeStatus | undefined>(undefined);
  const [menu, setMenu] = useState<AdminArticle | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<null | { tipe: 'terbit' | 'tarik' | 'hapus'; item: AdminArticle }>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [antreanBuka, setAntreanBuka] = useState(false);
  const detailKomunitas = useKomunitasDetail(pengurus?.komunitasId, { enabled: !!pengurus });
  const [editor, setEditor] = useState<{ article: AdminArticle | null; kind?: KnowledgeKind; kode?: string[] } | null>(null);

  const artikel = useQuery({
    queryKey: ['pengurus-articles', pengurus?.komunitasId, filter],
    queryFn: () => api<PaginatedData<AdminArticle>>('/knowledge-hub/articles', { query: { includeUnpublished: true, status: filter, pageSize: 50 } }),
    enabled: !!pengurus,
    retry: 1
  });
  const tanpaPanduan = useQuery({
    queryKey: ['missing-guide-codes', pengurus?.komunitasId],
    queryFn: () => api<{ komunitasId: string | null; items: MissingGuideItem[] }>('/knowledge-hub/articles/missing-guide-codes', { query: { komunitasId: pengurus?.komunitasId } }),
    enabled: !!pengurus,
    retry: 1
  });

  const segarkan = () => {
    for (const key of ['pengurus-articles', 'missing-guide-codes', 'knowledge-list', 'knowledge-article', 'knowledge-guide-codes']) void queryClient.invalidateQueries({ queryKey: [key] });
  };
  const ubahStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: KnowledgeStatus }) => api(`/knowledge-hub/articles/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: (_d, v) => {
      segarkan();
      toast.success(v.status === 'TAYANG' ? 'Konten diterbitkan' : v.status === 'ARSIP' ? 'Konten diarsipkan' : 'Konten dikembalikan ke draf');
      setKonfirmasi(null);
    },
    onError: (e) => {
      setKonfirmasi(null);
      setGalat(pesanGalat(e, 'Gagal mengubah status konten'));
    }
  });
  const hapus = useMutation({
    mutationFn: (id: string) => api(`/knowledge-hub/articles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      toast.success('Konten dihapus permanen');
      setKonfirmasi(null);
    },
    onError: (e) => {
      setKonfirmasi(null);
      setGalat(pesanGalat(e, 'Gagal menghapus konten'));
    }
  });

  if (!membership) return null;
  if (!pengurus) {
    return (
      <div>
        <AppBarDetailAnggota1 judul="Kelola pengetahuan" onKembali={() => router.push('/app/pengetahuan')} />
        <div className="px-5">
          <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan="Hanya Pengurus yang bisa menulis dan mengelola konten Pengetahuan komunitas." />
        </div>
      </div>
    );
  }

  if (editor) {
    return (
      <PenyuntingPengetahuan1
        article={editor.article}
        komunitasId={pengurus.komunitasId}
        initialKind={editor.kind}
        initialCodes={editor.kode}
        onClose={() => setEditor(null)}
      />
    );
  }

  const daftar = (artikel.data?.items ?? []).filter((a) => a.komunitasId === pengurus.komunitasId);
  // Konten pusat (frame 128739): hanya lihat, dikelola Admin. Hanya yang terbit; dibuka di halaman baca Anggota.
  const pusat = (artikel.data?.items ?? []).filter((a) => a.komunitasId === null && a.status === 'TAYANG');
  const kosongKode = tanpaPanduan.data?.items ?? [];

  return (
    <div className="pb-28">
      <AppBarDetail1 judul="Kelola Pengetahuan" onKembali={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3 px-4">
        <p className="text-sm text-tinta-500">
          {pengurus.komunitasName}
          {typeof detailKomunitas.data?.memberCount === 'number' ? ` · ${formatNumber(detailKomunitas.data.memberCount)} anggota` : ''}
        </p>
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Status konten">
          {FILTER.map((f) => (
            <Chip1 key={f.label} aktif={filter === f.value} onClick={() => setFilter(f.value)}>
              {f.label}
            </Chip1>
          ))}
        </div>
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        {artikel.isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat konten" />
        ) : artikel.isError && !artikel.data ? (
          <KeadaanGagal1 judul="Konten belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void artikel.refetch()} />
        ) : daftar.length === 0 ? (
          <KeadaanKosong1 judul="Belum ada konten komunitas" keterangan="Tulis panduan pemilahan, SOP, atau artikel khusus komunitas. Draf hanya terlihat oleh penulisnya dan admin." />
        ) : (
          daftar.map((item) => (
            <article key={item.id} className="flex flex-col gap-2 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Lencana1 varian={VARIAN_STATUS[item.status]}>{LABEL_STATUS[item.status]}</Lencana1>
                  <Lencana1>{KNOWLEDGE_KIND_LABEL[item.kind]}</Lencana1>
                </div>
                <button
                  type="button"
                  aria-label={`Menu aksi ${item.title}`}
                  onClick={() => (setGalat(null), setMenu(item))}
                  className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tinta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  <MoreVertical className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <h2 className="text-base font-bold text-tinta-900">{item.title}</h2>
              {item.summary || item.excerpt ? <p className="line-clamp-2 text-sm text-tinta-500">{item.summary || item.excerpt}</p> : null}
              {item.wasteTypes.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {item.wasteTypes.map((w) => (
                    <LencanaKode1 key={w.code} kode={`${w.code} · ${w.name}`} />
                  ))}
                </div>
              ) : null}
              <p className="text-sm text-tinta-500">
                {item.visibility === 'PUBLIK' ? 'Publik' : 'Khusus anggota'} · Diubah {formatDate(item.updatedAt)}
              </p>
            </article>
          ))
        )}

        {pusat.length > 0 ? (
          <section className="flex flex-col gap-2.5" aria-label="Konten pusat">
            <Banner1>
              <span className="block text-base font-bold">Dikelola Admin</span>
              FAQ dan konten pusat hanya dapat diubah oleh Admin.
            </Banner1>
            {pusat.map((item) => (
              <Link key={item.id} href={`/app/pengetahuan/${item.slug}`} className="flex flex-col gap-2 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                <span className="flex flex-wrap items-center gap-2">
                  <Lencana1 varian="terverifikasi">Terbit</Lencana1>
                  <Lencana1>Pusat</Lencana1>
                </span>
                <span className="text-base font-bold text-tinta-900">{item.title}</span>
                {item.summary || item.excerpt ? <span className="line-clamp-2 text-sm text-tinta-500">{item.summary || item.excerpt}</span> : null}
              </Link>
            ))}
          </section>
        ) : null}

        {/* Baris / Antrean (125135): satu baris yang dibuka menjadi daftar kode tanpa panduan. */}
        {tanpaPanduan.isError ? (
          <p role="alert" className="text-sm font-bold text-bahaya-600">
            Daftar jenis sampah tanpa panduan belum bisa dimuat.
          </p>
        ) : kosongKode.length > 0 ? (
          <button type="button" onClick={() => setAntreanBuka(true)} className="flex min-h-[64px] w-full items-center gap-3 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-kuning-100 text-kuning-900">
              <Info className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold text-tinta-900">{formatNumber(kosongKode.length)} jenis sampah belum punya panduan</span>
              <span className="block text-sm text-tinta-500">
                {kosongKode.slice(0, 2).map((k) => `${k.name} ${k.sku}`).join(' dan ')}
                {kosongKode.length > 2 ? ' dan lainnya' : ''}. Ketuk untuk menulis panduannya.
              </span>
            </span>
            <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <AksiBawah1>
        <Tombol1 onClick={() => setEditor({ article: null })}>Tulis konten baru</Tombol1>
      </AksiBawah1>

      <SheetBawah1 buka={antreanBuka} onTutup={() => setAntreanBuka(false)} judul="Jenis sampah belum punya panduan" deskripsi="Tulis panduan untuk melengkapi tombol Cara memilah.">
        <div className="flex flex-col gap-2.5">
          {kosongKode.map((k) => (
            <div key={k.sku} className="flex items-center justify-between gap-3 border-t border-krem-200 pt-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <LencanaKode1 kode={k.sku} />
                  <span className="truncate text-sm font-bold text-tinta-900">{k.name}</span>
                </div>
                <p className="mt-0.5 text-sm text-tinta-500">{CATALOG_CATEGORY_LABEL[k.category] ?? k.category}</p>
              </div>
              <Tombol1
                varian="garis"
                className="h-11 w-auto shrink-0 px-4"
                onClick={() => {
                  setAntreanBuka(false);
                  setEditor({ article: null, kind: 'PANDUAN', kode: [k.sku] });
                }}
              >
                Tulis panduan
              </Tombol1>
            </div>
          ))}
        </div>
      </SheetBawah1>

      <SheetBawah1 buka={!!menu} onTutup={() => setMenu(null)} judul={menu?.title ?? 'Aksi konten'}>
        {menu ? (
          <div className="flex flex-col gap-2.5">
            <Tombol1
              varian="garis"
              onClick={() => {
                const item = menu;
                setMenu(null);
                setEditor({ article: item });
              }}
            >
              Ubah
            </Tombol1>
            {menu.status !== 'TAYANG' ? (
              <Tombol1
                onClick={() => {
                  setKonfirmasi({ tipe: 'terbit', item: menu });
                  setMenu(null);
                }}
              >
                Terbitkan
              </Tombol1>
            ) : (
              <Tombol1
                varian="garis"
                onClick={() => {
                  setKonfirmasi({ tipe: 'tarik', item: menu });
                  setMenu(null);
                }}
              >
                Tarik dari terbit
              </Tombol1>
            )}
            {menu.status === 'ARSIP' ? (
              <Tombol1
                varian="bahaya"
                onClick={() => {
                  setKonfirmasi({ tipe: 'hapus', item: menu });
                  setMenu(null);
                }}
              >
                Hapus permanen
              </Tombol1>
            ) : null}
            <Tombol1 varian="teks" onClick={() => setMenu(null)}>
              Tutup
            </Tombol1>
          </div>
        ) : null}
      </SheetBawah1>

      <DialogKonfirmasi1
        buka={konfirmasi?.tipe === 'terbit'}
        onTutup={() => setKonfirmasi(null)}
        judul="Terbitkan konten ini?"
        isi={konfirmasi ? isiKonfirmasiTerbit1(konfirmasi.item.title, konfirmasi.item.visibility) : ''}
        labelYa="Ya, terbitkan"
        labelBatal="Batal"
        sejajar
        sibuk={ubahStatus.isPending}
        onYa={() => konfirmasi && ubahStatus.mutate({ id: konfirmasi.item.id, status: 'TAYANG' })}
      />
      <DialogKonfirmasi1
        buka={konfirmasi?.tipe === 'tarik'}
        onTutup={() => setKonfirmasi(null)}
        judul={`Tarik ${konfirmasi?.item.title ?? 'konten'} dari terbit?`}
        isi="Konten tidak lagi terlihat oleh pembaca dan masuk ke Arsip."
        labelYa="Ya, tarik"
        labelBatal="Batal"
        sibuk={ubahStatus.isPending}
        onYa={() => konfirmasi && ubahStatus.mutate({ id: konfirmasi.item.id, status: 'ARSIP' })}
      />
      <DialogKonfirmasi1
        buka={konfirmasi?.tipe === 'hapus'}
        onTutup={() => setKonfirmasi(null)}
        judul={`Hapus permanen ${konfirmasi?.item.title ?? 'konten'}?`}
        isi="Konten yang dihapus permanen dari Arsip tidak dapat dikembalikan. Tindakan ini dicatat di log."
        labelYa="Ya, hapus"
        labelBatal="Batal"
        sibuk={hapus.isPending}
        onYa={() => konfirmasi && hapus.mutate(konfirmasi.item.id)}
      />
    </div>
  );
}
