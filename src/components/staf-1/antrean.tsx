'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { ChevronRight, Info, X } from 'lucide-react';
import { AppBarAntrean1 } from '@/components/pwa-1/app-bar';
import { BarisSetoran1 } from '@/components/pwa-1/baris-setoran';
import { picuCentangSukses1 } from '@/components/pwa-1/centang-sukses';
import { TarikSegarkan1 } from '@/components/pwa-1/tarik-segarkan';
import { Banner1, BarisRincian1, KartuHasil1, KeadaanGagal1, KeadaanKosong1, Lencana1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogAlasan1, DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { AppBarDetail1, rupiah1 } from '@/components/anggota-1/umum';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useAntrean, usePencairanBelumAktif } from '@/hooks/use-antrean';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatNumber } from '@/lib/format';
import { invalidateDomains } from '@/lib/query-keys';
import { cn, initialsOf } from '@/lib/utils';
import type { AntreanItem, AntreanKind } from '@green-community/types';

/*
 * Antrean gabungan Pengurus 1.0 (section 2: Semua 82743, Semua dengan Pengajuan koreksi 249802, Filter Setoran 93689, Pencairan belum aktif 84201,
 * Poin saja 84016, Gagal 83831, Memuat 83646, Semua beres 83273). Data dari GET /komunitas/:id/antrean (counts + items tertua dulu).
 * Aksi memakai endpoint yang sudah ada, tanpa logika uang baru: pencairan PATCH savings/withdrawal-requests/:id/resolve, bergabung
 * PATCH komunitas/:id/join-requests/:id, koreksi POST correction-requests/:id/{approve,reject}. Setoran dibuka di layar Verifikasi.
 */

/** Filter lewat URL: /app/antrean?jenis=pencairan|setoran|bergabung|koreksi (tautan dari Monitoring). */
const JENIS_URL: Record<string, AntreanKind> = { setoran: 'SETORAN', pencairan: 'PENCAIRAN', bergabung: 'BERGABUNG', koreksi: 'KOREKSI' };

const PRATINJAU_SEMUA = 2;
const PRATINJAU_FILTER = 3;
const ALASAN_MAKS = 300;

/**
 * Item PENCAIRAN: `balance` (saldo tabungan rupiah) kini dikirim BE dan bertipe di AntreanItem; `note` (catatan anggota) belum dikirim BE, dibaca hanya bila ada.
 * Bila `balance` tidak ada, baris Saldo tidak ditampilkan dan pemeriksaan "Saldo tidak cukup" dilakukan BE saat Setujui (pesan galatnya tampil apa adanya).
 */
type ItemPencairan = AntreanItem & { note?: string | null };

/** "Selasa, 17 Nov 2026" (frame Rincian pengajuan 89451). */
const tanggalPanjang = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

const hariUsia = (jam: number) => Math.floor(jam / 24);

/** Hasil Setujui/Tolak (frame Setujui berhasil 89879, Tolak berhasil 90450). */
interface HasilPencairan {
  jenis: 'setuju' | 'tolak';
  item: ItemPencairan;
  alasan?: string;
  tanggal: string;
}

const AVATAR_BARIS = ['bg-daun-100 text-hutan-900', 'bg-langit-100 text-langit-700', 'bg-limau-100 text-limau-900'];

const GRUP: { kind: AntreanKind; judul: string; chip: string; href: string }[] = [
  { kind: 'SETORAN', judul: 'Setoran menunggu verifikasi', chip: 'Setoran', href: '/app/verifikasi' },
  { kind: 'PENCAIRAN', judul: 'Pengajuan pencairan', chip: 'Pencairan', href: '/app/kelola/pencairan' },
  { kind: 'BERGABUNG', judul: 'Permintaan bergabung', chip: 'Bergabung', href: '/app/kelola/bergabung' },
  { kind: 'KOREKSI', judul: 'Pengajuan koreksi', chip: 'Koreksi', href: '/app/pendataan/koreksi/pengajuan' }
];

/** "5,50" (frame 249802: dua desimal). */
const kg2 = (n: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const tanggalPendek = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

/** Usia pengajuan: "Menunggu 3 hari" (pencairan), "Kemarin", "2 jam lalu" (frame 82743, 249802). */
function usiaPengajuan(kind: AntreanKind, jam: number): string {
  if (kind === 'PENCAIRAN' && jam >= 24) return `Menunggu ${Math.floor(jam / 24)} hari`;
  if (jam < 1) return 'Baru saja';
  if (jam < 24) return `${jam} jam lalu`;
  if (jam < 48) return 'Kemarin';
  return `${Math.floor(jam / 24)} hari lalu`;
}

function ChipSegmen1({ label, aktif, nonaktif, onKlik }: { label: string; aktif: boolean; nonaktif?: boolean; onKlik: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      aria-disabled={nonaktif || undefined}
      onClick={() => {
        if (!nonaktif) onKlik();
      }}
      className={cn(
        'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-5 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        aktif ? 'border-hutan-900 bg-hutan-900 text-krem-50' : nonaktif ? 'cursor-not-allowed border-garis-kolom bg-krem-200 text-tinta-700' : 'border-garis-kolom bg-kartu text-tinta-900'
      )}
    >
      {label}
      {aktif ? <X className="h-5 w-5" aria-hidden="true" /> : null}
    </button>
  );
}

/** Kartu yang hilang dari daftar setelah aksi keluar dengan menyusut dan memudar; kartu di bawahnya bergeser halus (layout). Kurangi gerak: hilang langsung. */
function BungkusKeluar1({ children }: { children: React.ReactNode }) {
  const kurangiGerak = useReducedMotion();
  return (
    <motion.div
      layout={kurangiGerak ? false : 'position'}
      exit={kurangiGerak ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.92, transition: { duration: 0.22, ease: 'easeIn' } }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

function JudulGrup1({ judul, jumlah, href, label }: { judul: string; jumlah: number; href: string; label: string }) {
  return (
    // Frame 82743: judul 16/700 (lebar 226 di Inter) tanpa potong; area ketuk tautan 92312 = 44 tinggi, padding kiri 12 (teks 14/700 lebar 106), rata kanan, tanpa gap.
    // Judul boleh turun ke baris kedua bila font cadangan lebih lebar; tidak dipotong dengan elipsis.
    <div className="flex min-h-11 items-center justify-between">
      <h2 className="min-w-0 flex-1 whitespace-nowrap py-1 text-base font-bold leading-5 text-tinta-900">{judul}</h2>
      <Link href={href} aria-label={`Lihat semua ${label}`} className="inline-flex h-11 shrink-0 items-center whitespace-nowrap pl-3 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
        Lihat semua ({formatNumber(jumlah)})
      </Link>
    </div>
  );
}

/** Kartu / Pengajuan (set 82316, Normal): kartu putih radius 20, padding 16, jarak 12; kepala avatar 44 + nama 16/700 + sub 14; kotak data krem/50 radius 14; dua tombol 48. */
function KartuPengajuan1({
  item,
  indeks,
  sub,
  keterangan,
  nilai,
  nilaiKecil,
  terkunci,
  sembunyiSetuju,
  labelTolak,
  labelSetuju,
  sibuk,
  onTolak,
  onSetuju,
  onRincian
}: {
  item: AntreanItem;
  indeks: number;
  sub?: string;
  keterangan: string;
  nilai?: string;
  /** Nilai teks bebas (alasan koreksi): huruf 16/700 maks 3 baris, bukan angka besar. */
  nilaiKecil?: string;
  /** Alasan Setujui terkunci (pencairan anggota baru belum memenuhi syarat setoran): baris peringatan dan tombol Setujui mati. */
  terkunci?: string;
  /** Pengajuan koreksi milik pengguna sendiri: tombol Setujui disembunyikan, diganti teks kecil "Pengajuan Anda". */
  sembunyiSetuju?: boolean;
  labelTolak: string;
  labelSetuju: string;
  sibuk: boolean;
  onTolak: () => void;
  onSetuju: () => void;
  /** Buka sheet rincian (hanya pencairan: Rincian pengajuan 89451). */
  onRincian?: () => void;
}) {
  const kepalaDanData = (
    <>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold', AVATAR_BARIS[indeks % AVATAR_BARIS.length])}>
          {initialsOf(item.title)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="truncate text-base font-bold leading-5 text-tinta-900">{item.title}</p>
          {sub ? <p className="text-sm leading-[17px] text-tinta-500">{sub}</p> : null}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-r1-14 bg-krem-50 p-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm leading-[17px] text-tinta-500">{keterangan}</p>
          {nilai ? <p className="text-xl font-bold leading-6 text-tinta-900">{nilai}</p> : null}
          {nilaiKecil ? <p className="line-clamp-3 text-base font-bold leading-5 text-tinta-900">{nilaiKecil}</p> : null}
        </div>
        <Lencana1 varian="menunggu" className="shrink-0">
          {usiaPengajuan(item.kind, item.ageHours)}
        </Lencana1>
      </div>
    </>
  );
  return (
    <article aria-label={`${item.title}, ${keterangan}`} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
      {onRincian ? (
        <button type="button" onClick={onRincian} aria-label={`Rincian pengajuan ${item.title}`} className="flex flex-col gap-3 rounded-r1-14 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          {kepalaDanData}
        </button>
      ) : (
        kepalaDanData
      )}
      {terkunci ? (
        // Alasan terkunci (frame 90572, 90688): ikon info 24 + teks 14/400 tinta/500, jarak 8, tanpa kotak.
        <p role="status" className="flex items-start gap-2 text-sm leading-[17px] text-tinta-500">
          <Info className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
          <span>{terkunci}</span>
        </p>
      ) : null}
      <div className="flex gap-3">
        <Tombol1 varian="bahaya" className="flex-1 px-2" disabled={sibuk} onClick={onTolak}>
          {labelTolak}
        </Tombol1>
        {sembunyiSetuju ? (
          <p className="flex h-12 flex-1 items-center justify-center px-2 text-sm font-bold text-tinta-500">Pengajuan Anda</p>
        ) : (
          <Tombol1 className="h-12 flex-1 px-2 aria-disabled:text-tinta-500" disabled={sibuk || !!terkunci} onClick={onSetuju}>
            {labelSetuju}
          </Tombol1>
        )}
      </div>
    </article>
  );
}

/**
 * Alasan Setujui terkunci: aturan anggota baru (withdrawRule) lebih dulu, lalu saldo tidak cukup bila BE mengirim `balance` (frame 90688/90572).
 * Tanpa `balance` pemeriksaan saldo tetap dilakukan BE saat Setujui dan galatnya tampil di banner.
 */
function alasanTerkunci(it: ItemPencairan): string | undefined {
  if (it.withdrawRule && !it.withdrawRule.eligible) {
    // Teks alasan yang tampil di frame 90572 (varian Terkunci).
    return `Pencairan butuh minimal ${formatNumber(it.withdrawRule.minDeposits)} setoran terverifikasi (baru ${formatNumber(it.withdrawRule.verifiedDeposits)})`;
  }
  if (typeof it.balance === 'number' && it.amount !== undefined && it.balance < it.amount) {
    return `Saldo tidak cukup: saldo ${it.title} ${rupiah1(it.balance)}, pengajuan ${rupiah1(it.amount)}.`;
  }
  return undefined;
}

/** Frame Pencairan / Memuat (91470): kerangka kartu 208 dan 148 (radius 20), lalu teks "Memuat pengajuan pencairan…". */
function MemuatPencairan1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 px-4">
      <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
        <div className="h-5 w-[180px] rounded-lg bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-3.5 w-60 max-w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-14 rounded-r1-14 bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-12 rounded-r1-24 bg-krem-200 motion-safe:animate-pulse" />
      </div>
      <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4 shadow-r1-kartu">
        <div className="h-5 w-[180px] rounded-lg bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-3.5 w-60 max-w-full rounded-[7px] bg-krem-200 motion-safe:animate-pulse" />
        <div className="h-14 rounded-r1-14 bg-krem-200 motion-safe:animate-pulse" />
      </div>
      <p className="text-sm leading-[17px] text-tinta-500">Memuat pengajuan pencairan…</p>
    </div>
  );
}

function MemuatAntrean1() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 px-4">
      <span className="sr-only">Memuat antrean</span>
      <div className="h-7 w-40 rounded-full bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[84px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[84px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-5 w-32 rounded-full bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[140px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      <div className="h-[140px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
    </div>
  );
}

export function AntreanPengurus1() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const belumAktif = usePencairanBelumAktif();
  const jenisUrl = useSearchParams().get('jenis');
  const filterUrl = jenisUrl ? (JENIS_URL[jenisUrl.toLowerCase()] ?? null) : null;
  const [filter, setFilterState] = useState<AntreanKind | null>(filterUrl);
  // Ikuti perubahan ?jenis= (tautan dari Monitoring) dan jaga URL tetap sama dengan chip yang dipilih.
  useEffect(() => setFilterState(filterUrl), [filterUrl]);
  const setFilter = (k: AntreanKind | null) => {
    setFilterState(k);
    const nama = k ? Object.keys(JENIS_URL).find((n) => JENIS_URL[n] === k) : null;
    router.replace(nama ? `/app/antrean?jenis=${nama}` : '/app/antrean', { scroll: false });
  };
  const antrean = useAntrean({ kind: filter ?? undefined, limit: filter ? 50 : 200 });
  const [setujuPencairan, setSetujuPencairan] = useState<AntreanItem | null>(null);
  const [tolakPencairan, setTolakPencairan] = useState<AntreanItem | null>(null);
  const [terima, setTerima] = useState<AntreanItem | null>(null);
  const [tolakGabung, setTolakGabung] = useState<AntreanItem | null>(null);
  const [setujuKoreksi, setSetujuKoreksi] = useState<AntreanItem | null>(null);
  const [tolakKoreksi, setTolakKoreksi] = useState<AntreanItem | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [rincian, setRincian] = useState<ItemPencairan | null>(null);
  const [hasil, setHasil] = useState<HasilPencairan | null>(null);

  // Petugas hanya punya antrean setoran: layar Verifikasi yang sudah ada.
  useEffect(() => {
    if (membership && !pengurus) router.replace('/app/verifikasi');
  }, [membership, pengurus, router]);

  const tutupSemua = () => {
    setSetujuPencairan(null);
    setTolakPencairan(null);
    setTerima(null);
    setTolakGabung(null);
    setSetujuKoreksi(null);
    setTolakKoreksi(null);
  };
  const berhasil = (pesan: string) => {
    tutupSemua();
    setGalat(null);
    void queryClient.invalidateQueries({ queryKey: ['antrean'] });
    toast.success(pesan);
    picuCentangSukses1();
  };
  const gagal = (e: unknown, cadangan: string) => {
    tutupSemua();
    setGalat(e instanceof ApiError ? e.message : cadangan);
    void queryClient.invalidateQueries({ queryKey: ['antrean'] });
  };

  const prosesPencairan = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api(`/savings/withdrawal-requests/${id}/resolve`, { method: 'PATCH', body: { status, ...(reason ? { reason } : {}) } }),
    onSuccess: (_d, v) => {
      void queryClient.invalidateQueries({ queryKey: ['savings-withdrawal-requests-komunitas', komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['savings-balance'] });
      void queryClient.invalidateQueries({ queryKey: ['savings-ledger'] });
      // Hasil tampil sebagai layar penuh (Setujui berhasil 89879, Tolak berhasil 90450), bukan toast.
      const it = antrean.data?.items.find((i) => i.id === v.id) as ItemPencairan | undefined;
      tutupSemua();
      setRincian(null);
      setGalat(null);
      void queryClient.invalidateQueries({ queryKey: ['antrean'] });
      picuCentangSukses1();
      if (it) setHasil({ jenis: v.status === 'APPROVED' ? 'setuju' : 'tolak', item: it, alasan: v.reason, tanggal: new Date().toISOString() });
      else toast.success(v.status === 'APPROVED' ? 'Pencairan disetujui dan dicatat di buku tabungan' : 'Pengajuan pencairan ditolak');
    },
    onError: (e) => {
      setRincian(null);
      gagal(e, 'Gagal memproses pengajuan pencairan');
    }
  });
  const prosesGabung = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api(`/komunitas/${komunitasId}/join-requests/${id}`, { method: 'PATCH', body: { status, ...(reason ? { reason } : {}) } }),
    onSuccess: (_d, v) => {
      void queryClient.invalidateQueries({ queryKey: ['join-requests', komunitasId] });
      if (v.status === 'APPROVED') void queryClient.invalidateQueries({ queryKey: ['komunitas-members'] });
      berhasil(v.status === 'APPROVED' ? 'Permintaan diterima' : 'Permintaan ditolak');
    },
    onError: (e) => gagal(e, 'Gagal memperbarui permintaan')
  });
  const prosesKoreksi = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: 'APPROVED' | 'REJECTED'; note?: string }) =>
      status === 'APPROVED' ? api(`/correction-requests/${id}/approve`, { method: 'POST' }) : api(`/correction-requests/${id}/reject`, { method: 'POST', body: { note } }),
    onSuccess: (_d, v) => {
      void queryClient.invalidateQueries({ queryKey: ['correction-requests'] });
      // Koreksi disetujui = setoran, poin, dan saldo berubah.
      if (v.status === 'APPROVED') void invalidateDomains(queryClient, 'setoran');
      berhasil(v.status === 'APPROVED' ? 'Pengajuan disetujui. Koreksi sudah diterapkan ke setoran.' : 'Pengajuan ditolak. Petugas akan melihat alasannya.');
    },
    onError: (e) => gagal(e, 'Gagal memproses pengajuan koreksi')
  });
  const sibuk = prosesPencairan.isPending || prosesGabung.isPending || prosesKoreksi.isPending;

  if (membership && !pengurus) return <MemuatAntrean1 />;

  if (hasil) {
    const it = hasil.item;
    const sisa = (antrean.data?.items ?? []).filter((i) => i.kind === 'PENCAIRAN' && i.id !== it.id);
    const sisaTeks = sisa.length === 0 ? 'Antrean pencairan kosong.' : `Sisa antrean: ${formatNumber(sisa.length)} pengajuan (${rupiah1(sisa.reduce((a, i) => a + (i.amount ?? 0), 0))}).`;
    const setuju = hasil.jenis === 'setuju';
    const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(hasil.tanggal));
    return (
      <div className="flex flex-col pb-4">
        <AppBarDetail1 judul="Pencairan" />
        <div className="px-4 pt-2">
          <KartuHasil1
            varian={setuju ? 'sukses' : 'ditolak'}
            judul={setuju ? 'Pencairan disetujui' : 'Pengajuan ditolak'}
            keterangan={setuju ? `Disetujui oleh ${session?.user?.name ?? 'Pengurus'} · Pengurus · ${tgl}. ${sisaTeks}` : hasil.alasan ? `Alasan: ${hasil.alasan}` : undefined}
            aksi={
              <Tombol1 className="w-full" onClick={() => setHasil(null)}>
                Selesai
              </Tombol1>
            }
          >
            <div className="flex flex-col gap-2">
              <BarisRincian1 label="Anggota">{it.title}</BarisRincian1>
              {it.memberCode ? <BarisRincian1 label="Kode">{it.memberCode}</BarisRincian1> : null}
              <BarisRincian1 label="Nominal">{rupiah1(it.amount ?? 0)}</BarisRincian1>
              {setuju ? (
                <>
                  <BarisRincian1 label="Dicatat sebagai">Penarikan</BarisRincian1>
                  <BarisRincian1 label="Uang">Diserahkan di luar aplikasi</BarisRincian1>
                  {typeof it.balance === 'number' ? <BarisRincian1 label={`Saldo ${it.title}`}>{`${rupiah1(it.balance)} → ${rupiah1(it.balance - (it.amount ?? 0))}`}</BarisRincian1> : null}
                  {it.note ? <BarisRincian1 label="Catatan">{it.note}</BarisRincian1> : null}
                </>
              ) : (
                <>
                  <BarisRincian1 label="Status">{`Ditolak · ${tgl}`}</BarisRincian1>
                  {typeof it.balance === 'number' ? <BarisRincian1 label={`Saldo ${it.title}`}>{`Tetap ${rupiah1(it.balance)}`}</BarisRincian1> : null}
                  {sisa.length > 0 ? <BarisRincian1 label="Sisa antrean">{`${formatNumber(sisa.length)} pengajuan (${rupiah1(sisa.reduce((a, i) => a + (i.amount ?? 0), 0))})`}</BarisRincian1> : null}
                </>
              )}
            </div>
          </KartuHasil1>
        </div>
      </div>
    );
  }

  const data = antrean.data;
  const poinSaja = !!data && !data.pencairanAktif;
  const sembunyiPencairan = poinSaja || belumAktif;
  const hitung = (k: AntreanKind) => {
    if (!data) return 0;
    const c = data.counts;
    return k === 'SETORAN' ? c.setoran : k === 'PENCAIRAN' ? c.pencairan : k === 'BERGABUNG' ? c.bergabung : c.koreksi;
  };
  const totalTampil = data ? (belumAktif ? data.counts.total - data.counts.pencairan : data.counts.total) : 0;
  // Chip: Poin saja tidak menampilkan chip Pencairan (84016); Pencairan belum aktif menampilkannya redup tanpa hitungan (84201).
  const chip = GRUP.filter((g) => !(g.kind === 'PENCAIRAN' && poinSaja));
  const grupTampil = GRUP.filter((g) => !(g.kind === 'PENCAIRAN' && sembunyiPencairan) && (!filter || filter === g.kind));
  // Filter Pencairan menampilkan semua kartu (Daftar menunggu 88713), filter lain 3 baris.
  const pratinjau = filter === 'PENCAIRAN' ? 50 : filter ? PRATINJAU_FILTER : PRATINJAU_SEMUA;

  const baris = (kind: AntreanKind) => (data?.items ?? []).filter((i) => i.kind === kind && !(kind === 'PENCAIRAN' && sembunyiPencairan)).slice(0, pratinjau);

  const renderBaris = (it: AntreanItem, i: number) => {
    if (it.kind === 'SETORAN') {
      const nilai = it.amount !== undefined ? rupiah1(it.amount) : it.points !== undefined ? `${formatNumber(it.points)} pts` : null;
      // Pemisahan tugas: setoran yang tidak boleh Anda proses tetap tampil, dengan lencana dan keterangan singkat.
      const bukanHakAnda = it.bisaSayaVerifikasi === false && it.verifikasiOleh != null;
      const pemisahan = it.verifikasiOleh === 'PETUGAS_SAJA' ? 'Setoran milik Pengurus — pemisahan tugas' : 'Setoran pribadi Petugas — pemisahan tugas';
      const catatan = bukanHakAnda ? pemisahan : it.flags.atasNamaPetugas ? 'Atas nama Petugas' : it.flags.atasNamaPengurus ? 'Atas nama Pengurus' : it.flags.berubahSetelahDicek ? 'Berubah setelah sesi dicek' : undefined;
      // Frame 82743: chip kode jenis (lineCodes, "K-02 +1" bila beberapa) + "jenis kg"; sub "dd MMM · pts". Tanpa kode: jenis kg masuk ke sub.
      const kode = it.lineCodes ?? [];
      const chipKode = kode.length > 0 ? (kode.length > 1 ? `${kode[0]} +${kode.length - 1}` : kode[0]) : undefined;
      const poinTeks = it.amount !== undefined && it.points !== undefined ? `${formatNumber(it.points)} pts` : null;
      return (
        <BarisSetoran1
          key={it.id}
          gayaPengurus
          nama={it.title}
          kodeJenis={chipKode ? { kode: chipKode, teks: it.subtitle } : undefined}
          sub={[tanggalPendek(it.createdAt), chipKode ? null : it.subtitle, poinTeks].filter(Boolean).join(' · ')}
          nilai={nilai}
          lencana={
            bukanHakAnda
              ? { label: it.verifikasiOleh === 'PETUGAS_SAJA' ? 'Diverifikasi Petugas' : 'Diverifikasi Pengurus', varian: 'netral' }
              : { label: 'Menunggu verifikasi', varian: 'menunggu' }
          }
          catatan={catatan}
          ariaLabel={`Setoran ${it.title}, ${it.subtitle}`}
          onKlik={() => router.push('/app/verifikasi')}
        />
      );
    }
    if (it.kind === 'PENCAIRAN') {
      return (
        <KartuPengajuan1
          key={it.id}
          item={it}
          indeks={i}
          sub={it.memberCode ?? `Diajukan ${tanggalPendek(it.createdAt)}`}
          keterangan="Pengajuan pencairan"
          nilai={it.amount !== undefined ? rupiah1(it.amount) : undefined}
          terkunci={alasanTerkunci(it as ItemPencairan)}
          labelTolak="Tolak"
          labelSetuju="Setujui"
          sibuk={sibuk}
          onTolak={() => setTolakPencairan(it)}
          onSetuju={() => setSetujuPencairan(it)}
          onRincian={() => setRincian(it as ItemPencairan)}
        />
      );
    }
    if (it.kind === 'BERGABUNG') {
      return (
        <KartuPengajuan1
          key={it.id}
          item={it}
          indeks={i}
          keterangan={it.subtitle}
          nilai={it.rtRw ?? undefined}
          labelTolak="Tolak"
          labelSetuju="Terima"
          sibuk={sibuk}
          onTolak={() => setTolakGabung(it)}
          onSetuju={() => setTerima(it)}
        />
      );
    }
    return (
      <KartuPengajuan1
        key={it.id}
        item={it}
        indeks={i}
        sub={it.requestedByName ? `Diajukan oleh ${it.requestedByName}` : 'Mengajukan koreksi setoran'}
        keterangan={it.subtitle}
        nilai={it.beforeKg !== undefined ? `${kg2(it.beforeKg)} kg → ${it.afterKg !== null && it.afterKg !== undefined ? `${kg2(it.afterKg)} kg` : 'dihapus'}` : undefined}
        sembunyiSetuju={!!it.requestedById && it.requestedById === session?.user?.id}
        labelTolak="Tolak"
        labelSetuju="Setujui"
        sibuk={sibuk}
        onTolak={() => setTolakKoreksi(it)}
        onSetuju={() => setSetujuKoreksi(it)}
      />
    );
  };

  return (
    <div className="flex flex-col pb-4">
      <TarikSegarkan1 onSegarkan={() => queryClient.invalidateQueries({ queryKey: ['antrean'] })} />
      <AppBarAntrean1 judul="Antrean" />
      <div className="flex flex-col gap-4">
        <div role="group" aria-label="Jenis antrean" className="no-scrollbar -mb-1 flex gap-2 overflow-x-auto px-4 pb-1">
          {chip.map((g) => {
            const dim = g.kind === 'PENCAIRAN' && belumAktif;
            return (
              <ChipSegmen1
                key={g.kind}
                label={data && !dim ? `${g.chip} ${formatNumber(hitung(g.kind))}` : g.chip}
                aktif={filter === g.kind}
                nonaktif={dim}
                onKlik={() => setFilter(filter === g.kind ? null : g.kind)}
              />
            );
          })}
        </div>

        {antrean.isLoading ? filter === 'PENCAIRAN' ? <MemuatPencairan1 /> : <MemuatAntrean1 /> : null}
        {antrean.isError ? (
          <div className="px-4">
            <KeadaanGagal1
              judul={filter === 'PENCAIRAN' ? 'Pengajuan pencairan belum bisa dimuat' : 'Antrean belum bisa dimuat.'}
              keterangan={filter === 'PENCAIRAN' ? 'Data pengajuan tidak hilang. Ini masalah koneksi, coba lagi sebentar lagi.' : 'Periksa koneksi Anda lalu coba lagi.'}
              onCobaLagi={() => void antrean.refetch()} />
          </div>
        ) : null}

        {data ? (
          <>
            {filter ? (
              <div className="px-4">
                <button type="button" onClick={() => setFilter(null)} className="inline-flex min-h-11 items-center text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                  Tampilkan semua ({formatNumber(totalTampil)})
                </button>
              </div>
            ) : null}
            {galat ? (
              <div className="px-4">
                <Banner1 varian="galat">{galat}</Banner1>
              </div>
            ) : null}
            {poinSaja ? (
              <div className="px-4">
                <Banner1 varian="info">Komunitas Anda memakai poin saja, jadi pencairan rupiah tidak ditampilkan.</Banner1>
              </div>
            ) : belumAktif ? (
              <div className="px-4">
                <div role="status" className="flex min-h-[94px] items-center gap-3 rounded-r1-16 border border-krem-200 bg-kartu p-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-langit-100 text-langit-700">
                    <Info className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold leading-5 text-tinta-900">Pencairan tabungan belum aktif</p>
                    <p className="text-sm leading-[17px] text-tinta-500">Tabungan rupiah belum diaktifkan di komunitas ini, jadi pengajuan belum bisa disetujui.</p>
                  </div>
                </div>
              </div>
            ) : null}

            {filter === 'PENCAIRAN' && !sembunyiPencairan && hitung('PENCAIRAN') === 0 ? (
              // Frame Pencairan / Kosong (91358).
              <div className="flex flex-col gap-3 px-4">
                <KeadaanKosong1 judul="Semua beres" keterangan="Tidak ada pengajuan pencairan yang menunggu. Pengajuan baru dari anggota akan muncul di sini." />
                <Link href="/app/kelola/pencairan" className="inline-flex min-h-11 items-center justify-center gap-1.5 text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                  Lihat riwayat pencairan
                  <ChevronRight className="h-6 w-6 text-tinta-900" aria-hidden="true" />
                </Link>
              </div>
            ) : totalTampil === 0 ? (
              <div className="px-4">
                <KeadaanKosong1 judul="Semua beres" keterangan="Tidak ada setoran, pencairan, atau permintaan bergabung yang menunggu Anda." />
              </div>
            ) : (
              grupTampil.map((g) => {
                const jumlah = hitung(g.kind);
                const daftar = baris(g.kind);
                if (jumlah === 0 || daftar.length === 0) return null;
                return (
                  <section key={g.kind} aria-label={g.judul} className="flex flex-col gap-2 px-4">
                    {filter === 'PENCAIRAN' && g.kind === 'PENCAIRAN' ? (
                      <p className="min-h-11 py-3 text-sm font-bold leading-[17px] text-tinta-900">
                        {formatNumber(jumlah)} pengajuan · total {rupiah1(daftar.reduce((a, i) => a + (i.amount ?? 0), 0))} · tertua {hariUsia(Math.max(...daftar.map((i) => i.ageHours)))} hari
                      </p>
                    ) : (
                      <JudulGrup1 judul={g.judul} jumlah={jumlah} href={g.href} label={g.chip.toLowerCase()} />
                    )}
                    <AnimatePresence initial={false}>
                      {daftar.map((it, i) => (
                        <BungkusKeluar1 key={it.id}>{renderBaris(it, i)}</BungkusKeluar1>
                      ))}
                    </AnimatePresence>
                    {filter === 'PENCAIRAN' && g.kind === 'PENCAIRAN' && daftar.some((x) => alasanTerkunci(x as ItemPencairan)?.startsWith('Saldo tidak cukup')) ? (
                      // Kartu "jalan keluar" (frame 90688): muncul bila ada pengajuan yang terkunci karena saldo.
                      <div className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 bg-kartu p-4">
                        <p className="text-sm font-bold text-hutan-900">Yang bisa Anda lakukan</p>
                        <p className="text-sm text-tinta-900">Tolak dengan alasan, lalu minta anggota mengajukan nominal yang lebih kecil.</p>
                      </div>
                    ) : null}
                    {filter === 'PENCAIRAN' && g.kind === 'PENCAIRAN' ? (
                      <Link href="/app/kelola/pencairan" className="inline-flex min-h-11 items-center justify-center gap-1.5 text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                        Lihat riwayat pencairan
                        <ChevronRight className="h-6 w-6 text-tinta-900" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </section>
                );
              })
            )}
          </>
        ) : null}
      </div>

      <SheetBawah1 buka={!!rincian} onTutup={() => setRincian(null)} judul={rincian ? `Rincian pengajuan ${rincian.title}` : 'Rincian pengajuan'} judulTersembunyi>
        {rincian ? (
          <>
            <div className="flex flex-col gap-2 rounded-r1-16 bg-krem-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-base font-bold leading-5 text-tinta-900">{rincian.title}</p>
                <Lencana1 varian="menunggu" className="shrink-0">
                  {usiaPengajuan('PENCAIRAN', rincian.ageHours)}
                </Lencana1>
              </div>
              {rincian.memberCode ? <p className="text-sm text-tinta-500">{rincian.memberCode}</p> : null}
              <p className="text-[28px] font-bold leading-8 text-hutan-700">{rupiah1(rincian.amount ?? 0)}</p>
              <hr className="border-pasir-200" />
              <BarisRincian1 label="Diajukan">{`${tanggalPanjang(rincian.createdAt)} (${hariUsia(rincian.ageHours)} hari)`}</BarisRincian1>
              <BarisRincian1 label="Cara pengajuan">Lewat aplikasi</BarisRincian1>
              {typeof rincian.balance === 'number' ? <BarisRincian1 label="Saldo tabungan">{rupiah1(rincian.balance)}</BarisRincian1> : null}
            </div>
            {rincian.note ? (
              <div className="flex flex-col gap-1 rounded-r1-16 bg-krem-50 p-4">
                <p className="text-sm text-tinta-500">Catatan dari anggota</p>
                <p className="text-sm font-bold text-tinta-900">{rincian.note}</p>
              </div>
            ) : null}
            <Banner1 varian="info">Jumlah setoran terverifikasi dicek saat Anda menyetujui.</Banner1>
            <div className="flex gap-3">
              <Tombol1 varian="bahaya" className="flex-1 px-2" disabled={sibuk} onClick={() => { setTolakPencairan(rincian); setRincian(null); }}>
                Tolak
              </Tombol1>
              <Tombol1 className="h-12 flex-1 px-2" disabled={sibuk || !!alasanTerkunci(rincian)} onClick={() => { setSetujuPencairan(rincian); setRincian(null); }}>
                Setujui
              </Tombol1>
            </div>
            <Tombol1 varian="teks" className="w-full" onClick={() => setRincian(null)}>
              Tutup
            </Tombol1>
          </>
        ) : null}
      </SheetBawah1>
      <DialogKonfirmasi1
        buka={!!setujuPencairan}
        onTutup={() => setSetujuPencairan(null)}
        judul={setujuPencairan ? `Setujui pencairan ${rupiah1(setujuPencairan.amount ?? 0)}?` : 'Setujui pencairan?'}
        isi={
          setujuPencairan
            ? `${setujuPencairan.title} tercatat menarik ${rupiah1(setujuPencairan.amount ?? 0)} dari tabungan.${typeof (setujuPencairan as ItemPencairan).balance === 'number' ? ` Saldo sesudah: ${rupiah1((setujuPencairan as ItemPencairan).balance! - (setujuPencairan.amount ?? 0))}.` : ''} Uang diserahkan langsung di luar aplikasi.`
            : ''
        }
        labelYa="Ya, setujui"
        sibuk={prosesPencairan.isPending}
        onYa={() => setujuPencairan && prosesPencairan.mutate({ id: setujuPencairan.id, status: 'APPROVED' })}
      />
      <DialogAlasan1
        buka={!!tolakPencairan}
        onTutup={() => setTolakPencairan(null)}
        judul={tolakPencairan ? `Tolak pengajuan ${tolakPencairan.title}?` : 'Tolak pengajuan pencairan?'}
        isi={tolakPencairan ? `Tulis alasan agar ${tolakPencairan.title} tahu kenapa pengajuannya ditolak. Alasan ikut dikirim ke anggota.` : ''}
        labelField="Alasan penolakan"
        aksiPadat
        placeholder="Mis. kas tunai belum tersedia"
        maksimum={ALASAN_MAKS}
        labelAksi="Tolak"
        sibuk={prosesPencairan.isPending}
        onKirim={(alasan) => tolakPencairan && prosesPencairan.mutate({ id: tolakPencairan.id, status: 'REJECTED', reason: alasan })}
      />
      <DialogKonfirmasi1
        buka={!!terima}
        onTutup={() => setTerima(null)}
        judul="Terima permintaan?"
        isi={terima ? `${terima.title} akan menjadi anggota komunitas ini.` : ''}
        labelYa="Ya, terima"
        sibuk={prosesGabung.isPending}
        onYa={() => terima && prosesGabung.mutate({ id: terima.id, status: 'APPROVED' })}
      />
      <DialogAlasan1
        buka={!!tolakGabung}
        onTutup={() => setTolakGabung(null)}
        judul="Tolak permintaan?"
        isi={tolakGabung ? `${tolakGabung.title} akan diberi tahu bahwa permintaannya ditolak.` : ''}
        labelField="Alasan"
        placeholder="Mis. di luar wilayah RT/RW komunitas"
        maksimum={ALASAN_MAKS}
        labelAksi="Tolak"
        sibuk={prosesGabung.isPending}
        onKirim={(alasan) => tolakGabung && prosesGabung.mutate({ id: tolakGabung.id, status: 'REJECTED', reason: alasan })}
      />
      <DialogKonfirmasi1
        buka={!!setujuKoreksi}
        onTutup={() => setSetujuKoreksi(null)}
        judul="Setujui koreksi ini?"
        isi={setujuKoreksi ? 'Koreksi akan diterapkan ke setoran. Poin dan saldo anggota ikut dihitung ulang.' : ''}
        labelYa="Ya, setujui"
        sibuk={prosesKoreksi.isPending}
        onYa={() => setujuKoreksi && prosesKoreksi.mutate({ id: setujuKoreksi.id, status: 'APPROVED' })}
      />
      <DialogAlasan1
        buka={!!tolakKoreksi}
        onTutup={() => setTolakKoreksi(null)}
        judul="Tolak pengajuan ini?"
        isi="Setoran tidak berubah. Petugas akan melihat alasan penolakan Anda."
        labelField="Alasan penolakan"
        placeholder="Mis. berat sudah sesuai timbangan"
        maksimum={ALASAN_MAKS}
        labelAksi="Ya, tolak"
        sibuk={prosesKoreksi.isPending}
        onKirim={(note) => tolakKoreksi && prosesKoreksi.mutate({ id: tolakKoreksi.id, status: 'REJECTED', note: note.trim() })}
      />
    </div>
  );
}
