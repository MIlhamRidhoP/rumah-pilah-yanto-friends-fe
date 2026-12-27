'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, CircleAlert, Gift } from 'lucide-react';
import { toast } from 'sonner';
import { showsPoints } from '@/components/payout/cash-payout-row';
import { KeadaanGagal1, KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { buatKunciIdempoten } from '@/lib/catat-setoran';
import { formatDateTime } from '@/lib/format';
import { REWARD_CATEGORY_LABEL, REWARD_FULFILLMENT_METHOD_LABEL } from '@/lib/labels';
import { invalidateDomains } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import type { PaginatedData, PointsBalance, RewardCatalogItemSummary, RewardRedemptionResult, RewardRedemptionSummary } from '@green-community/types';
import { BagianNonaktif1 } from './nonaktif';
import { AppBarDetail1, BarStok1, kelasDialog, tanggalPendek1, teksStok1 } from './umum';
import { IsiDialog } from '@/components/ui/isi-dialog';
import { GambarAtau } from '@/components/ui/gambar-atau';

/*
 * Hadiah & Penukaran Anggota 1.0 (Anggota 1.0 section 11: Katalog 145840, Detail 146448 / 146567 / 147200, Konfirmasi tukar 147244,
 * Berhasil 147302, Gagal tukar 147498, Riwayat penukaran 147422, Detail penukaran 147659).
 * Data BE (5b5829e): GET /rewards?komunitasId= (scope GLOBAL|KOMUNITAS, komunitasName), GET /rewards/:id, POST /rewards/:id/redeem (code),
 * GET /rewards/redemptions?membershipId= (code), GET /rewards/redemptions/:id (code), POST /rewards/redemptions/:id/cancel.
 * Label "Usulan" desain tidak tampil.
 */

type Lingkup = 'GLOBAL' | 'KOMUNITAS';
type Hadiah = RewardCatalogItemSummary & { scope: Lingkup; komunitasName: string | null };
type Penukaran = RewardRedemptionSummary & { code: string | null };
type HasilTukar = RewardRedemptionResult & { code: string };

const poin = (n: number) => `${n.toLocaleString('id-ID')} pts`;
const pembuat = (scope: Lingkup) => (scope === 'GLOBAL' ? 'Dibuat oleh Admin' : 'Dibuat oleh Pengurus');

/** Status penukaran (desain: Menunggu diambil, Sudah diambil, Dibatalkan dengan poin kembali). */
const STATUS: Record<string, { label: string; kelas: string }> = {
  PENDING: { label: 'Menunggu diambil', kelas: 'bg-kuning-100 text-kuning-900' },
  FULFILLED: { label: 'Sudah diambil', kelas: 'bg-daun-100 text-hutan-700' },
  CANCELLED: { label: 'Dibatalkan, poin kembali', kelas: 'bg-krem-200 text-tinta-900' }
};

function LencanaStatus1({ status }: { status: string }) {
  const st = STATUS[status] ?? { label: status, kelas: 'bg-krem-200 text-tinta-900' };
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-3 py-[5px] text-sm font-bold leading-[17px]', st.kelas)}>{st.label}</span>;
}

/** Lencana / Lingkup (node 146052): Komunitas daun/100 + hutan/700, Global langit/100 + langit/700. */
function LencanaLingkup1({ scope }: { scope: Lingkup }) {
  return (
    <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-bold leading-[17px]', scope === 'GLOBAL' ? 'bg-langit-100 text-langit-700' : 'bg-daun-100 text-hutan-700')}>
      {scope === 'GLOBAL' ? 'Global' : 'Komunitas'}
    </span>
  );
}

function Baris1({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm leading-[17px] text-tinta-500">{label}</span>
      <span className={cn('text-right text-base font-bold leading-[19px] text-tinta-900', className)}>{children}</span>
    </div>
  );
}

const kelasKartuInfo = 'flex flex-col gap-3.5 rounded-r1-20 border border-krem-200 bg-kartu p-4';
const kelasBarAksi = 'fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md flex-col gap-2.5 bg-kartu px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4';

function useHadiahData() {
  const api = useApi();
  const { membership } = useActiveMembership();
  const membershipId = membership?.membershipId;
  const komunitasId = membership?.komunitasId;
  const komunitas = useKomunitasDetail(komunitasId);
  const saldo = useQuery({
    queryKey: ['points-balance', membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membershipId}/balance`),
    enabled: !!membershipId
  });
  // Mode imbalan Rupiah saja: layar Hadiah tidak tampil (catatan frame 145840); BE juga menolak penukaran.
  const modeRupiah = !!komunitas.data && !showsPoints(komunitas.data.rewardDisplay);
  return { api, membership, membershipId, komunitasId, saldo, modeRupiah };
}

function useRiwayatPenukaran(membershipId: string | undefined, aktif = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['reward-redemptions', membershipId],
    queryFn: () => api<PaginatedData<Penukaran>>('/rewards/redemptions', { query: { membershipId, pageSize: 50 } }),
    enabled: !!membershipId && aktif
  });
}

/** Dialog sejajar dua tombol (node 147288): judul 18/700, isi 14, Batal + tombol utama. */
function DialogSejajar1({
  buka,
  onTutup,
  judul,
  isi,
  labelUtama,
  onUtama,
  sibuk,
  bahaya
}: {
  buka: boolean;
  onTutup: () => void;
  judul: string;
  isi: string;
  labelUtama: string;
  onUtama: () => void;
  sibuk?: boolean;
  bahaya?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog
          className={cn(kelasDialog, 'top-[min(330px,max(1rem,calc(100dvh-213px)))] max-w-[350px] -translate-y-0 items-center gap-3 p-[22px] text-center')}
        >
          <DialogPrimitive.Title className="w-full text-lg font-bold leading-[22px]">{judul}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="w-full text-sm leading-[17px] text-tinta-700">{isi}</DialogPrimitive.Description>
          <div className="flex w-full gap-3">
            <Tombol1 varian="garis" className="h-14 flex-1 px-4 text-base" onClick={onTutup}>
              Batal
            </Tombol1>
            <Tombol1 varian={bahaya ? 'bahaya' : 'primer'} className="h-14 flex-1 px-4 text-base" disabled={sibuk} onClick={onUtama}>
              {sibuk ? 'Memproses...' : labelUtama}
            </Tombol1>
          </div>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Kepala hadiah (node 146045): gradien daun/100 ke limau/100, lingkar putih berisi gambar hadiah; ikon kado bila tanpa gambar. */
function IkonHadiah1({ ukuran, gambar }: { ukuran: 56 | 96; gambar?: string | null }) {
  return (
    <span aria-hidden="true" className={cn('flex items-center justify-center overflow-hidden rounded-full bg-kartu text-tinta-900', ukuran === 96 ? 'h-24 w-24' : 'h-14 w-14')}>
      <GambarAtau url={gambar}>
        <Gift className="h-10 w-10" strokeWidth={1.2} />
      </GambarAtau>
    </span>
  );
}

function KartuHadiah1({ hadiah, saldo, lihatSaja }: { hadiah: Hadiah; saldo: number; lihatSaja?: boolean }) {
  const habis = hadiah.stock !== null && hadiah.stock <= 0;
  const selisih = hadiah.costPoints - saldo;
  const cara = REWARD_FULFILLMENT_METHOD_LABEL[hadiah.fulfillmentMethod] ?? hadiah.fulfillmentMethod;
  const nonaktif = habis || selisih > 0;
  return (
    <Link
      href={`/app/hadiah/${hadiah.id}`}
      className="block overflow-hidden rounded-r1-20 border border-krem-200 bg-kartu shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <div className="flex h-[88px] items-center justify-between bg-gradient-to-r from-daun-100 to-limau-100 p-4">
        <IkonHadiah1 ukuran={56} gambar={hadiah.imageUrl} />
        <LencanaLingkup1 scope={hadiah.scope} />
      </div>
      <div className="flex flex-col gap-2 p-4">
        <p className="text-lg font-bold leading-[22px] text-tinta-900">{hadiah.name}</p>
        <p className="text-sm leading-[17px] text-tinta-500">
          {REWARD_CATEGORY_LABEL[hadiah.category] ?? hadiah.category} · {cara}
        </p>
        <p className="text-sm leading-[17px] text-tinta-500">{pembuat(hadiah.scope)}</p>
        <div className="flex items-center justify-between gap-2">
          <p className="text-2xl font-bold leading-[29px] text-hutan-700">{poin(hadiah.costPoints)}</p>
          {hadiah.stock !== null ? <p className="text-sm font-semibold leading-[17px] text-tinta-500">{teksStok1(hadiah.stock, hadiah.initialStock)}</p> : null}
        </div>
        {hadiah.stock !== null && !habis ? <BarStok1 stock={hadiah.stock} initialStock={hadiah.initialStock} /> : null}
        {lihatSaja ? null : (
          <span className={cn('flex h-14 items-center justify-center rounded-full px-7 text-base font-bold leading-[19px]', nonaktif ? 'bg-nonaktif-bg text-tinta-500' : 'bg-daun-600 text-white')}>
            {habis ? 'Stok habis' : selisih > 0 ? `Kurang ${poin(selisih)}` : 'Tukar sekarang'}
          </span>
        )}
      </div>
    </Link>
  );
}

/** Kartu saldo (node 145848): hutan/900 radius 28, riak, koin dan tunas. */
function KartuSaldo1({ saldo }: { saldo: number | undefined }) {
  return (
    <div className="relative flex flex-col gap-1.5 overflow-hidden rounded-r1-28 bg-hutan-900 p-5 text-white">
      <svg aria-hidden="true" viewBox="0 0 350 166" fill="none" className="absolute right-0 top-0 h-[166px] w-[350px] max-w-none">
        <circle className="stroke-kartu" cx="300" cy="60" r="100" strokeOpacity="0.078" strokeWidth="1.2" />
        <circle className="stroke-kartu" cx="300" cy="60" r="76" strokeOpacity="0.122" strokeWidth="1.2" />
        <circle className="stroke-limau-400" cx="300" cy="60" r="52" strokeOpacity="0.18" strokeWidth="1.2" />
        <circle className="stroke-limau-400 fill-limau-400" cx="300" cy="60" r="28" fillOpacity="0.22" strokeOpacity="0.22" strokeWidth="1.2" />
        <path className="fill-limau-400" transform="translate(288 48)" d="M0 0C8 0 14 3 14 9C6 9 0 6 0 0Z" fillOpacity="0.349" />
        <path className="fill-limau-400" transform="translate(300 44)" d="M14 0C6 0 0 3 0 9C8 9 14 6 14 0Z" fillOpacity="0.349" />
      </svg>
      <p className="relative text-sm font-bold leading-[17px] text-limau-100">POIN ANDA</p>
      <p className="relative text-[42px] font-bold leading-[51px]">{saldo === undefined ? '—' : poin(saldo)}</p>
      <p className="relative text-sm leading-[17px] text-hutan-100">Tukar dengan hadiah dari komunitas Anda</p>
    </div>
  );
}

/** Kerangka kartu (node 146430): kepala 56, judul 20, meta 14, tombol 48. */
function KerangkaKartu1() {
  return (
    <div aria-hidden="true" className="flex h-[208px] flex-col gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-4 motion-safe:animate-pulse">
      <div className="h-14 rounded-r1-14 bg-krem-200" />
      <div className="mt-[3px] h-5 w-[220px] rounded-lg bg-krem-200" />
      <div className="h-3.5 w-40 rounded-lg bg-krem-200" />
      <div className="h-12 rounded-full bg-krem-200" />
    </div>
  );
}

function KerangkaDaftar1({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
      <span className="sr-only">{label}</span>
      <KerangkaKartu1 />
      <KerangkaKartu1 />
    </div>
  );
}

/** Katalog (145840; Kosong 146333, Gagal 146360, Memuat 146400) dan Riwayat penukaran (147422; Kosong 147570, Gagal 147599, Memuat 147629). */
export function HadiahAnggota1({ lihatSaja = false }: { lihatSaja?: boolean }) {
  const params = useSearchParams();
  // Petugas (menu Lainnya, "Penukaran hadiah (lihat saja)"): hanya katalog; riwayat penukaran dan tukar poin milik Anggota.
  if (lihatSaja) return <KatalogHadiah1 lihatSaja />;
  return params.get('tab') === 'riwayat' ? <RiwayatPenukaran1 /> : <KatalogHadiah1 />;
}

function KatalogHadiah1({ lihatSaja = false }: { lihatSaja?: boolean }) {
  // Anggota nonaktif memakai katalog lihat-saja yang sama, tetapi kembali ke Beranda (tidak punya menu Lainnya).
  const { bacaSaja } = useActiveMembership();
  const tujuanKembali = lihatSaja && !bacaSaja ? '/app/lainnya' : '/app';
  const router = useRouter();
  const { api, komunitasId, saldo, modeRupiah } = useHadiahData();
  const rewards = useQuery({
    queryKey: ['rewards', komunitasId],
    queryFn: () => api<Hadiah[]>('/rewards', { query: { komunitasId } }),
    // T7: akun nonaktif tidak boleh membaca katalog (BE 403), jadi tidak diminta.
    enabled: !!komunitasId && !modeRupiah && !bacaSaja
  });
  React.useEffect(() => {
    if (modeRupiah) router.replace(tujuanKembali);
  }, [modeRupiah, router, tujuanKembali]);
  if (modeRupiah) return null;

  const daftar = (rewards.data ?? []).filter((h) => h.isActive !== false);
  const urut = [...daftar].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.costPoints - b.costPoints);
  return (
    <div>
      <AppBarDetail1 judul={lihatSaja ? 'Hadiah' : 'Tukar Poin'} onKembali={() => router.push(tujuanKembali)} />
      <div className="flex flex-col gap-3.5 px-5 pb-6 pt-1">
        {lihatSaja ? null : <KartuSaldo1 saldo={saldo.data?.balance} />}
        {bacaSaja ? (
          <BagianNonaktif1 />
        ) : rewards.isLoading ? (
          <KerangkaDaftar1 label="Memuat hadiah" />
        ) : rewards.isError ? (
          <KeadaanGagal1
            judul="Hadiah belum bisa dimuat"
            keterangan="Periksa koneksi internet Anda, lalu coba lagi. Poin Anda tidak berkurang."
            galat={rewards.error}
            onCobaLagi={() => {
              void rewards.refetch();
              void saldo.refetch();
            }}
          />
        ) : urut.length === 0 ? (
          <KeadaanKosong1 ikon={<Gift className="h-6 w-6 text-daun-600" />} judul="Belum ada hadiah" keterangan={lihatSaja ? 'Pengurus belum menambah hadiah. Cek lagi nanti.' : 'Pengurus belum menambah hadiah. Cek lagi nanti; poin Anda tetap aman.'} />
        ) : (
          <>
            {lihatSaja ? null : (
              <Link
                href="/app/hadiah?tab=riwayat"
                className="inline-flex h-12 items-center self-start rounded-full pr-5 text-base font-bold leading-[19px] text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                Riwayat penukaran
              </Link>
            )}
            <h2 className="text-xl font-bold leading-6 text-tinta-900">Hadiah tersedia</h2>
            {urut.map((h) => (
              <KartuHadiah1 key={h.id} hadiah={h} saldo={saldo.data?.balance ?? 0} lihatSaja={lihatSaja} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function RiwayatPenukaran1() {
  const router = useRouter();
  const { membershipId } = useHadiahData();
  const penukaran = useRiwayatPenukaran(membershipId);
  return (
    <div>
      <AppBarDetail1 judul="Riwayat Penukaran" onKembali={() => router.push('/app/hadiah')} />
      <div className="flex flex-col gap-3.5 px-5 pb-6 pt-1">
        {penukaran.isLoading ? (
          <KerangkaDaftar1 label="Memuat riwayat penukaran" />
        ) : penukaran.isError ? (
          <KeadaanGagal1 judul="Riwayat belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi. Poin dan penukaran Anda tidak berubah." onCobaLagi={() => void penukaran.refetch()} />
        ) : (penukaran.data?.items.length ?? 0) === 0 ? (
          <KeadaanKosong1 ikon={<Gift className="h-6 w-6 text-daun-600" />} judul="Belum ada penukaran" keterangan="Hadiah yang Anda tukar akan tampil di sini. Poin Anda tetap aman." />
        ) : (
          penukaran.data?.items.map((r) => (
            <Link
              key={r.id}
              href={`/app/hadiah/penukaran/${r.id}`}
              className="flex flex-col gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 bg-daun-100 text-tinta-900">
                  <Gift className="h-6 w-6" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-base font-bold leading-[19px] text-tinta-900">{r.reward?.name ?? 'Hadiah'}</p>
                  <p className="text-sm leading-[17px] text-tinta-500">
                    {tanggalPendek1(r.redeemedAt)}
                    {r.code ? ` · ${r.code}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <LencanaStatus1 status={r.status} />
                <p className={cn('text-base font-bold leading-[19px]', r.status === 'CANCELLED' ? 'text-hutan-700' : 'text-bahaya-600')}>
                  {r.status === 'CANCELLED' ? '+' : '-'}
                  {poin(r.pointsSpent)}
                </p>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}

/** Kotak kode penukaran (node 147316): hutan/900 radius 16, label limau/400 14/700, kode putih 32/700. */
function KotakKode1({ kode }: { kode: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-r1-16 bg-hutan-900 p-3">
      <p className="text-sm font-bold leading-[17px] text-limau-400">KODE PENUKARAN</p>
      <p className="break-all text-center text-[32px] font-bold leading-[39px] text-white">{kode}</p>
    </div>
  );
}

/**
 * Kunci idempoten penukaran, disimpan di tab sampai hasilnya pasti: bila sinyal putus setelah server mencatat penukaran, menukar lagi hadiah yang sama
 * (juga setelah halaman dimuat ulang) mengembalikan penukaran itu, bukan memotong poin dua kali.
 */
const kunciTukarKey = (membershipId: string | undefined, rewardId: string) => `rp:tukar:${membershipId ?? ''}:${rewardId}`;
function ambilKunciTukar(key: string): string {
  try {
    const lama = sessionStorage.getItem(key);
    if (lama) return lama;
    const baru = buatKunciIdempoten();
    sessionStorage.setItem(key, baru);
    return baru;
  } catch {
    return buatKunciIdempoten();
  }
}
function buangKunciTukar(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // diabaikan
  }
}

/** Detail hadiah (146448 Poin cukup, 146567 Poin kurang, 147200 Stok habis), Konfirmasi tukar (147244), Berhasil (147302), Gagal tukar (147498). */
export function HadiahDetail1({ id, lihatSaja = false }: { id: string; lihatSaja?: boolean }) {
  const { bacaSaja } = useActiveMembership();
  const tujuanKembali = lihatSaja && !bacaSaja ? '/app/lainnya' : '/app';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { api, membershipId, saldo, modeRupiah } = useHadiahData();
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const [hasil, setHasil] = React.useState<HasilTukar | null>(null);
  const [galat, setGalat] = React.useState<{ pesan: string; belumPasti: boolean } | null>(null);
  const kunciTukar = React.useRef('');

  const detail = useQuery({
    queryKey: ['rewards', 'detail', id],
    queryFn: () => api<Hadiah>(`/rewards/${id}`),
    enabled: !modeRupiah && !bacaSaja,
    retry: false
  });
  React.useEffect(() => {
    if (modeRupiah) router.replace(tujuanKembali);
  }, [modeRupiah, router, tujuanKembali]);

  const tukar = useMutation({
    mutationFn: () => {
      if (!kunciTukar.current) kunciTukar.current = ambilKunciTukar(kunciTukarKey(membershipId, id));
      return api<HasilTukar>(`/rewards/${id}/redeem`, { method: 'POST', body: { membershipId, clientRequestId: kunciTukar.current }, timeoutMs: 20_000 });
    },
    onSuccess: (data) => {
      kunciTukar.current = '';
      buangKunciTukar(kunciTukarKey(membershipId, id));
      setGalat(null);
      void invalidateDomains(queryClient, 'poin');
      setKonfirmasi(false);
      setHasil(data);
    },
    onError: (e) => {
      setKonfirmasi(false);
      // Tanpa jawaban (atau 5xx) penukaran mungkin sudah tercatat: kunci dipertahankan. Ditolak server = pasti tidak tercatat.
      const belumPasti = e instanceof ApiError && (e.status === 0 || e.status >= 500);
      if (!belumPasti) {
        kunciTukar.current = '';
        buangKunciTukar(kunciTukarKey(membershipId, id));
      }
      setGalat({
        belumPasti,
        pesan: belumPasti
          ? 'Koneksi terputus sebelum ada jawaban server. Tekan Coba lagi untuk memastikan. Poin Anda tidak akan dipotong dua kali.'
          : e instanceof ApiError
            ? e.message
            : 'Stok hadiah habis atau poin Anda berubah. Poin Anda tidak dikurangi.'
      });
    }
  });

  if (modeRupiah) return null;
  const hadiah = detail.data;
  const ke = (href: string) => () => router.push(href);

  if (hasil && hadiah) {
    return (
      <div className="pb-[190px]">
        <AppBarDetail1 judul="Penukaran" onKembali={ke('/app/hadiah')} />
        <div className="flex flex-col items-center gap-3.5 px-5 pb-4 pt-2">
          <span aria-hidden="true" className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-daun-100 text-hutan-900">
            <Check className="h-6 w-6" />
          </span>
          <h2 className="text-2xl font-bold leading-[29px] text-tinta-900">Penukaran berhasil</h2>
          <p role="status" className="max-w-[330px] text-center text-base leading-[19px] text-tinta-500">
            {hadiah.fulfillmentMethod === 'AMBIL_DI_KOMUNITAS' ? 'Poin Anda sudah dipakai. Ambil hadiah di komunitas dengan kode di bawah.' : 'Poin Anda sudah dipakai. Pantau statusnya di riwayat penukaran.'}
          </p>
          <div className={cn(kelasKartuInfo, 'w-full')}>
            <KotakKode1 kode={hasil.code} />
            <Baris1 label="Hadiah">{hasil.rewardName}</Baris1>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm leading-[17px] text-tinta-500">Status</span>
              <LencanaStatus1 status={hasil.status} />
            </div>
            {hadiah.fulfillmentInfo ? <Baris1 label="Ambil di">{hadiah.fulfillmentInfo}</Baris1> : null}
            <Baris1 label="Poin dipakai" className="text-bahaya-600">
              -{poin(hasil.pointsSpent)}
            </Baris1>
            <Baris1 label="Sisa poin Anda" className="text-hutan-700">
              {poin(hasil.balanceAfter)}
            </Baris1>
          </div>
        </div>
        <div className={kelasBarAksi}>
          <Tombol1 className="h-14 text-base" onClick={ke('/app/hadiah?tab=riwayat')}>
            Lihat riwayat penukaran
          </Tombol1>
          <Tombol1 varian="garis" className="h-14 text-base" onClick={ke('/app/hadiah')}>
            Kembali ke katalog hadiah
          </Tombol1>
        </div>
      </div>
    );
  }

  if (galat) {
    return (
      <div>
        <AppBarDetail1 judul="Detail Hadiah" onKembali={ke('/app/hadiah')} />
        <div className="flex flex-col gap-3.5 px-5 pt-1">
          <div role="alert" className="flex flex-col items-center gap-2.5 rounded-r1-24 border border-bahaya-300 bg-bahaya-50 p-6 text-center">
            <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-bahaya-300 bg-bahaya-100">
              <CircleAlert className="h-6 w-6 text-bahaya-600" />
            </span>
            <h2 className="text-base font-bold leading-[19px] text-bahaya-600">{galat.belumPasti ? 'Penukaran belum pasti' : 'Penukaran belum berhasil'}</h2>
            <p className="max-w-[280px] text-sm leading-[17px] text-tinta-500">{galat.pesan}</p>
          </div>
          <Tombol1
            className="h-14 text-base"
            disabled={tukar.isPending}
            onClick={() => {
              if (galat.belumPasti) return tukar.mutate();
              setGalat(null);
              void detail.refetch();
              void saldo.refetch();
            }}
          >
            {tukar.isPending ? 'Memeriksa...' : 'Coba lagi'}
          </Tombol1>
          <Tombol1 varian="teks" className="h-12 text-base" onClick={ke('/app/hadiah')}>
            Kembali ke katalog hadiah
          </Tombol1>
        </div>
      </div>
    );
  }

  if (detail.isLoading || (!lihatSaja && saldo.isLoading)) {
    return (
      <div>
        <AppBarDetail1 judul="Detail Hadiah" onKembali={ke('/app/hadiah')} />
        <div role="status" aria-busy="true" className="flex flex-col gap-3.5 px-5 pt-1">
          <span className="sr-only">Memuat hadiah</span>
          <div className="h-[168px] rounded-r1-28 bg-krem-200 motion-safe:animate-pulse" />
          <div className="h-[29px] w-[234px] rounded-lg bg-krem-200 motion-safe:animate-pulse" />
          <div className="h-[221px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }
  if (bacaSaja) {
    return (
      <div>
        <AppBarDetail1 judul="Detail Hadiah" onKembali={ke('/app/hadiah')} />
        <div className="px-5 pb-8 pt-1">
          <BagianNonaktif1 />
        </div>
      </div>
    );
  }
  if (detail.isError || (!lihatSaja && saldo.isError) || !hadiah) {
    const tidakAda = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <div>
        <AppBarDetail1 judul="Detail Hadiah" onKembali={ke('/app/hadiah')} />
        <div className="px-5 pb-8 pt-1">
          {tidakAda ? (
            <KeadaanKosong1 ikon={<Gift className="h-6 w-6 text-daun-600" />} judul="Hadiah tidak ditemukan" keterangan="Hadiah ini sudah tidak tersedia." aksi={<Tombol1 onClick={ke('/app/hadiah')}>Lihat hadiah lain</Tombol1>} />
          ) : (
            <KeadaanGagal1
              judul="Hadiah belum bisa dimuat"
              keterangan="Periksa koneksi internet Anda, lalu coba lagi. Poin Anda tidak berkurang."
              galat={detail.error ?? saldo.error}
              onCobaLagi={() => {
                void detail.refetch();
                void saldo.refetch();
              }}
            />
          )}
        </div>
      </div>
    );
  }

  const saldoPoin = saldo.data?.balance ?? 0;
  const habis = hadiah.stock !== null && hadiah.stock <= 0;
  const selisih = hadiah.costPoints - saldoPoin;
  const kurang = selisih > 0;
  const bisa = !habis && !kurang;
  const cara = REWARD_FULFILLMENT_METHOD_LABEL[hadiah.fulfillmentMethod] ?? hadiah.fulfillmentMethod;
  const keterangan = lihatSaja
    ? 'Katalog hadiah komunitas, hanya untuk dilihat. Penukaran dilakukan Anggota lewat akunnya.'
    : habis
    ? 'Stok hadiah ini sedang habis. Poin Anda tidak berkurang; cek lagi setelah Pengurus menambah stok.'
    : kurang
      ? 'Poin Anda belum cukup. Setor sampah lagi untuk menambah poin; hadiah ini tetap bisa ditukar nanti.'
      : hadiah.fulfillmentInfo
        ? `Poin berkurang saat penukaran berhasil. Hadiah diserahkan Pengurus di ${hadiah.fulfillmentInfo}; tunjukkan kode penukaran Anda.`
        : 'Poin berkurang saat penukaran berhasil. Anda bisa memantau statusnya di riwayat penukaran.';

  return (
    <div className={lihatSaja ? 'pb-4' : 'pb-[112px]'}>
      <AppBarDetail1 judul="Detail Hadiah" onKembali={ke('/app/hadiah')} />
      <div className="flex flex-col gap-3.5 px-5 pb-4 pt-1">
        <div className="flex h-[168px] items-center justify-center rounded-r1-28 bg-gradient-to-r from-daun-100 to-limau-100">
          <IkonHadiah1 ukuran={96} gambar={hadiah.imageUrl} />
        </div>
        <h2 className="text-2xl font-bold leading-[29px] text-tinta-900">{hadiah.name}</h2>
        <div className="flex items-center gap-2.5">
          <LencanaLingkup1 scope={hadiah.scope} />
          <span className="text-sm leading-[17px] text-tinta-500">{pembuat(hadiah.scope)}</span>
        </div>
        <div className={kelasKartuInfo}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm leading-[17px] text-tinta-500">Harga</span>
            <span className="text-lg font-bold leading-[22px] text-hutan-700">{poin(hadiah.costPoints)}</span>
          </div>
          {hadiah.stock !== null ? (
            <Baris1 label="Stok" className={habis ? 'text-bahaya-600' : undefined}>
              {teksStok1(hadiah.stock, hadiah.initialStock)}
            </Baris1>
          ) : null}
          {hadiah.stock !== null && !habis ? <BarStok1 stock={hadiah.stock} initialStock={hadiah.initialStock} /> : null}
          <Baris1 label="Cara serah">{cara}</Baris1>
          {hadiah.fulfillmentInfo ? <Baris1 label="Tempat">{hadiah.fulfillmentInfo}</Baris1> : null}
          {hadiah.provider ? <Baris1 label="Penyedia">{hadiah.provider}</Baris1> : null}
          {lihatSaja ? null : <Baris1 label="Poin Anda">{poin(saldoPoin)}</Baris1>}
          {!lihatSaja && !habis && kurang ? (
            <Baris1 label="Poin yang kurang" className="text-bahaya-600">
              {poin(selisih)}
            </Baris1>
          ) : null}
          {!lihatSaja && bisa ? (
            <Baris1 label="Sisa setelah tukar" className="text-hutan-700">
              {poin(saldoPoin - hadiah.costPoints)}
            </Baris1>
          ) : null}
        </div>
        <p className="text-sm leading-[17px] text-tinta-500">{keterangan}</p>
      </div>
      {lihatSaja ? null : (
      <div className={kelasBarAksi}>
        <button
          type="button"
          aria-disabled={!bisa || undefined}
          onClick={() => {
            if (bisa) setKonfirmasi(true);
          }}
          className={cn(
            'inline-flex h-14 w-full items-center justify-center rounded-full px-7 text-base font-bold leading-[19px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2',
            bisa ? 'bg-daun-600 text-white hover:bg-hutan-700' : 'cursor-not-allowed bg-nonaktif-bg text-tinta-500'
          )}
        >
          {habis ? 'Stok habis' : kurang ? `Kurang ${poin(selisih)}` : 'Tukar sekarang'}
        </button>
      </div>
      )}
      <DialogSejajar1
        buka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        judul={`Tukar ${hadiah.name}?`}
        isi={`Poin Anda akan berkurang ${poin(hadiah.costPoints)}. Sisa poin Anda ${poin(saldoPoin - hadiah.costPoints)}.${hadiah.fulfillmentInfo ? ` Hadiah diambil di ${hadiah.fulfillmentInfo}.` : ''}`}
        labelUtama="Ya, tukar"
        sibuk={tukar.isPending}
        onUtama={() => tukar.mutate()}
      />
    </div>
  );
}

/** Detail penukaran (147659): kode, status, tempat, waktu; batalkan hanya selama PENDING (POST /rewards/redemptions/:id/cancel). */
export function DetailPenukaran1({ id }: { id: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const api = useApi();
  const { membershipId } = useHadiahData();
  const [batal, setBatal] = React.useState(false);

  const q = useQuery({
    queryKey: ['reward-redemptions', 'detail', id],
    queryFn: () => api<Penukaran>(`/rewards/redemptions/${id}`),
    enabled: !!membershipId,
    retry: false
  });

  const batalkan = useMutation({
    mutationFn: () => api(`/rewards/redemptions/${id}/cancel`, { method: 'POST', body: {} }),
    onSuccess: () => {
      void invalidateDomains(queryClient, 'poin');
      setBatal(false);
      toast.success('Penukaran dibatalkan dan poin Anda dikembalikan');
    },
    onError: (e) => {
      setBatal(false);
      toast.error(e instanceof ApiError ? e.message : 'Gagal membatalkan penukaran');
    }
  });

  const kembali = () => router.push('/app/hadiah?tab=riwayat');
  const r = q.data;
  const bar = (isi: React.ReactNode) => (
    <div>
      <AppBarDetail1 judul="Detail Penukaran" onKembali={kembali} />
      <div className="px-5 pb-8 pt-1">{isi}</div>
    </div>
  );
  if (q.isLoading || !membershipId) {
    return bar(
      <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
        <span className="sr-only">Memuat penukaran</span>
        <div className="h-[322px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />
      </div>
    );
  }
  if (q.isError || !r) {
    const tidakAda = q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 403);
    return bar(
      tidakAda ? (
        <KeadaanKosong1 ikon={<Gift className="h-6 w-6 text-daun-600" />} judul="Penukaran tidak ditemukan" keterangan="Penukaran ini tidak ada di riwayat Anda." aksi={<Tombol1 onClick={kembali}>Kembali ke riwayat</Tombol1>} />
      ) : (
        <KeadaanGagal1 judul="Penukaran belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
      )
    );
  }

  const tempat = r.fulfillmentInfo;
  const pending = r.status === 'PENDING';
  return (
    <div className="pb-[190px]">
      <AppBarDetail1 judul="Detail Penukaran" onKembali={kembali} />
      <div className="flex flex-col items-center gap-3.5 px-5 pb-4 pt-2">
        <h2 className="text-2xl font-bold leading-[29px] text-tinta-900">{pending ? 'Tunjukkan kode ini' : (r.reward?.name ?? 'Hadiah')}</h2>
        {pending ? (
          <p className="max-w-[330px] text-center text-base leading-[19px] text-tinta-500">{tempat ? `Di ${tempat}, Pengurus menyerahkan hadiah lalu menandai Sudah diambil.` : 'Pengurus menyerahkan hadiah lalu menandai Sudah diambil.'}</p>
        ) : null}
        <div className={cn(kelasKartuInfo, 'w-full')}>
          {r.code ? <KotakKode1 kode={r.code} /> : null}
          <Baris1 label="Hadiah">{r.reward?.name ?? 'Hadiah'}</Baris1>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm leading-[17px] text-tinta-500">Status</span>
            <LencanaStatus1 status={r.status} />
          </div>
          {tempat ? <Baris1 label="Ambil di">{tempat}</Baris1> : null}
          <Baris1 label="Tanggal">{formatDateTime(r.redeemedAt)}</Baris1>
          <Baris1 label={r.status === 'CANCELLED' ? 'Poin kembali' : 'Poin dipakai'} className={r.status === 'CANCELLED' ? 'text-hutan-700' : 'text-bahaya-600'}>
            {r.status === 'CANCELLED' ? '+' : '-'}
            {poin(r.pointsSpent)}
          </Baris1>
          {r.status === 'CANCELLED' && r.cancelReason ? <Baris1 label="Alasan batal">{r.cancelReason}</Baris1> : null}
        </div>
      </div>
      <div className={kelasBarAksi}>
        <Tombol1 className="h-14 text-base" onClick={kembali}>
          Kembali ke riwayat
        </Tombol1>
        {pending ? (
          <Tombol1 varian="garis" className="h-14 text-base" onClick={() => setBatal(true)}>
            Batalkan penukaran
          </Tombol1>
        ) : null}
      </div>
      <DialogSejajar1
        buka={batal}
        onTutup={() => setBatal(false)}
        judul="Batalkan penukaran ini?"
        isi={`${r.reward?.name ?? 'Hadiah'}: ${poin(r.pointsSpent)} akan dikembalikan ke saldo Anda.`}
        labelUtama="Ya, batalkan"
        bahaya
        sibuk={batalkan.isPending}
        onUtama={() => batalkan.mutate()}
      />
    </div>
  );
}
