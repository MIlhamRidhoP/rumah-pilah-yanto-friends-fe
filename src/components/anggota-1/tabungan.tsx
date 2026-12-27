'use client';

import { syaratSetorBerlaku } from '@/lib/syarat-tarik';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import { History, Recycle, Wallet } from 'lucide-react';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { Badge1Pengajuan } from './tabungan-bagian';
import { Banner1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useSavingsBalance, useSavingsConfig, useSavingsLedger } from '@/hooks/use-savings';
import { ApiError } from '@/lib/api-client';
import { formatKg } from '@/lib/format';
import { galatBatasPencairan, PESAN_DITANGGUHKAN, petunjukBatasPencairan } from '@/lib/batas-pencairan';
import { wasteTypeLabel } from '@/lib/labels';
import { invalidateDomains } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import type { PaginatedData, PointsBalance, PointsLedgerEntrySummary, SavingsLedgerEntrySummary, WasteTransactionSummary } from '@green-community/types';
import { AppBarDetail1, DialogBahaya1, kelasDialog, rupiah1, tanggalPendek1 } from './umum';
import { IsiDialog } from '@/components/ui/isi-dialog';

interface PengajuanTarik {
  id: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  note: string | null;
  rejectionReason: string | null;
  createdAt: string;
  processedAt: string | null;
}

const JUDUL_BUKU: Record<SavingsLedgerEntrySummary['type'], string> = { SETORAN: 'Setoran', SALDO_AWAL: 'Saldo awal', PENARIKAN: 'Penarikan', KOREKSI: 'Koreksi' };

function BarisBuku1({ e, setoran }: { e: SavingsLedgerEntrySummary; setoran?: WasteTransactionSummary }) {
  const minus = e.amount < 0;
  // Desain: "Setoran Kertas". Jenis diambil dari setoran sumber entri (sourceTransactionId); bila tidak ditemukan, "Setoran".
  const judul = e.type === 'SETORAN' && setoran ? `Setoran ${wasteTypeLabel(setoran)}` : JUDUL_BUKU[e.type];
  return (
    <div className="flex min-h-[62px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5">
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 bg-langit-100 text-tinta-900">
        <Wallet className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-[18px] text-tinta-900">{judul}</span>
        <span className="mt-1 block text-xs leading-[15px] text-tinta-500">{tanggalPendek1(e.type === 'SETORAN' ? e.occurredAt : e.createdAt)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className={cn('text-base font-bold', minus ? 'text-bahaya-600' : 'text-hutan-700')}>{`${minus ? '-' : e.type === 'SALDO_AWAL' ? '' : '+'}${rupiah1(Math.abs(e.amount))}`}</span>
        <span className="text-xs text-tinta-500">Saldo {rupiah1(e.balanceAfter)}</span>
      </span>
    </div>
  );
}

/** Baris buku poin (node 31082): judul 15/700 satu baris, sub "tanggal · jenis kg" (jenis dari setoran sumber bila ada). */
function BarisPoin1({ e, setoran }: { e: PointsLedgerEntrySummary; setoran?: WasteTransactionSummary }) {
  // BE menyimpan penukaran (REDEEM) sebagai angka positif, jadi arah dibaca dari jenis entri, bukan hanya dari tandanya.
  const minus = e.type === 'REDEEM' || e.points < 0;
  // Desain: judul "Setoran Plastik", sub "tanggal · item kg". BE belum membawa item per setoran, jadi sub memakai berat total.
  const sub = [tanggalPendek1(e.createdAt), setoran ? `${formatKg(setoran.totalWeightKg)} kg` : ''].filter(Boolean).join(' · ');
  const judul = setoran && !minus ? `Setoran ${wasteTypeLabel(setoran)}` : e.description.replace(/ ?(?<![a-z0-9])c[a-z0-9]{24}(?![a-z0-9])/g, '').trim() || 'Poin';
  return (
    <div className="flex min-h-[78px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5">
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 bg-langit-100 text-tinta-900">
        {minus ? <History className="h-6 w-6" /> : <Recycle className="h-6 w-6" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold leading-[18px] text-tinta-900">{judul}</span>
        <span className="mt-1 block text-xs leading-[15px] text-tinta-500">{sub}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className={cn('text-base font-bold', minus ? 'text-bahaya-600' : 'text-hutan-700')}>{`${minus ? '-' : '+'}${Math.abs(e.points).toLocaleString('id-ID')} pts`}</span>
        <span className="text-xs text-tinta-500">Total {e.balanceAfter.toLocaleString('id-ID')} pts</span>
      </span>
    </div>
  );
}

type Fase = 'isi' | 'terkirim' | 'ditolak';

/** Dialog Tarik Saldo (frame 21359, 28859, 28769, 29129, 29039, 28949): POST /savings/:id/withdrawal-requests. Syarat dari BE (withdrawMinDeposits). */
function DialogTarikSaldo1({ buka, onTutup, membershipId, saldoTersedia, jumlahSetor, syarat, ditolak, batasMin, batasMaks, ditangguhkan }: { buka: boolean; onTutup: () => void; membershipId: string; saldoTersedia: number; jumlahSetor: number; syarat: number; ditolak?: PengajuanTarik; batasMin?: number | null; batasMaks?: number | null; ditangguhkan?: boolean }) {
  const api = useApi();
  const qc = useQueryClient();
  const kurangiGerak = useReducedMotion();
  const [teks, setTeks] = useState('');
  const [fase, setFase] = useState<Fase>(ditolak ? 'ditolak' : 'isi');
  const [terkirim, setTerkirim] = useState(0);
  const nominal = Number(teks.replace(/\D/g, '')) || 0;
  const terpenuhi = syarat === 0 || jumlahSetor >= syarat;
  const sisa = Math.max(0, syarat - jumlahSetor);
  const lebih = nominal > saldoTersedia;
  // Batas pencairan komunitas (BE tahap 2): FE hanya pengantar, BE tetap menolak dengan 400/423.
  const petunjukBatas = petunjukBatasPencairan(batasMin, batasMaks);
  const galatBatas = galatBatasPencairan(nominal, batasMin, batasMaks);
  const valid = terpenuhi && nominal > 0 && !lebih && !galatBatas && !ditangguhkan;
  const kirim = useMutation({
    mutationFn: () => api(`/savings/${membershipId}/withdrawal-requests`, { method: 'POST', body: { amount: nominal } }),
    onSuccess: () => {
      setTerkirim(nominal);
      setFase('terkirim');
      void qc.invalidateQueries({ queryKey: ['savings-withdrawal-requests', membershipId] });
      void invalidateDomains(qc, 'setoran');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Pengajuan belum bisa dikirim. Coba lagi.')
  });
  const tutup = () => {
    setTeks('');
    setFase(ditolak ? 'ditolak' : 'isi');
    onTutup();
  };
  const keterangan =
    syarat === 0
      ? `Anda bisa menarik saldo kapan saja. Saldo tersedia ${rupiah1(saldoTersedia)}.`
      : terpenuhi
        ? `Syarat terpenuhi: ${Math.min(jumlahSetor, syarat)}/${syarat} setor. Anda bisa menarik saldo. Saldo tersedia ${rupiah1(saldoTersedia)}.`
        : `Syarat: ${syarat}× setor. Progres ${jumlahSetor}/${syarat}.`;
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? tutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog className={cn(kelasDialog, 'max-w-[318px] p-[22px] shadow-r1-sheet')}>
          {fase === 'terkirim' ? (
            <>
              <DialogPrimitive.Title className="text-xl font-bold leading-6">Pengajuan terkirim</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[13px] leading-4 text-tinta-500">
                Pengajuan penarikan {rupiah1(terkirim)} menunggu persetujuan Pengurus. Anda akan diberi tahu setelah diproses.
              </DialogPrimitive.Description>
              <Badge1Pengajuan status="PENDING" />
            </>
          ) : fase === 'ditolak' && ditolak ? (
            <>
              <DialogPrimitive.Title className="text-xl font-bold leading-6">Pengajuan ditolak</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[13px] leading-4 text-tinta-500">
                {ditolak.rejectionReason ? `Alasan dari Pengurus: ${ditolak.rejectionReason}` : 'Pengajuan Anda ditolak oleh Pengurus.'} Silakan ajukan lagi dengan nominal lebih kecil atau hubungi Pengurus.
              </DialogPrimitive.Description>
              <Badge1Pengajuan status="REJECTED" />
              <Tombol1 onClick={() => setFase('isi')}>Ajukan lagi</Tombol1>
            </>
          ) : (
            <>
              <DialogPrimitive.Title className="text-xl font-bold leading-6">Tarik Saldo</DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-[13px] leading-4 text-tinta-500">{keterangan}</DialogPrimitive.Description>
              {syarat > 0 && !terpenuhi ? (
                <div role="progressbar" aria-label="Progres syarat tarik saldo" aria-valuenow={Math.min(jumlahSetor, syarat)} aria-valuemin={0} aria-valuemax={syarat} className="h-2 overflow-hidden rounded bg-krem-200">
                  {/* Bar mengisi saat dialog dibuka (700 ms ease-out); kurangi gerak: langsung terisi. */}
                  <motion.div
                    className="h-full rounded bg-kuning-500"
                    initial={kurangiGerak ? false : { width: '0%' }}
                    animate={{ width: `${Math.min(100, (jumlahSetor / syarat) * 100)}%` }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                  />
                </div>
              ) : syarat > 0 ? (
                <div aria-hidden="true" className="h-2 rounded bg-daun-600" />
              ) : null}
              <label className="sr-only" htmlFor="nominal-tarik">
                Nominal penarikan (Rp)
              </label>
              <div className={cn('flex h-14 items-center rounded-[18px] border px-4', lebih ? 'border-bahaya-600 bg-bahaya-50' : 'border-krem-200 bg-krem-50')}>
                <span className="mr-1.5 text-[22px] font-bold text-tinta-900">Rp</span>
                <input
                  id="nominal-tarik"
                  inputMode="numeric"
                  placeholder="0"
                  value={teks === '' ? '' : nominal.toLocaleString('id-ID')}
                  onChange={(e) => setTeks(e.target.value)}
                  disabled={!terpenuhi}
                  aria-invalid={lebih || undefined}
                  className="min-w-0 flex-1 bg-transparent text-[22px] font-bold text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none"
                />
              </div>
              {lebih ? <p role="alert" className="text-[13px] font-bold text-bahaya-600">Nominal melebihi saldo {rupiah1(saldoTersedia)}</p> : null}
              {!lebih && galatBatas ? <p role="alert" className="text-[13px] font-bold text-bahaya-600">{galatBatas}</p> : null}
              {!lebih && !galatBatas && petunjukBatas ? <p className="text-xs text-tinta-500">{petunjukBatas}</p> : null}
              {ditangguhkan ? <p role="alert" className="text-[13px] font-bold text-bahaya-600">{PESAN_DITANGGUHKAN}</p> : null}
              {!terpenuhi ? <p className="text-xs font-bold text-kuning-900">Tersisa {sisa} setoran lagi · tombol terkunci</p> : null}
              <Tombol1 disabled={!valid || kirim.isPending} onClick={() => kirim.mutate()} className="h-12 bg-hutan-700 aria-disabled:bg-krem-200 aria-disabled:text-tinta-500">
                {kirim.isPending ? 'Mengirim...' : 'Ajukan Penarikan'}
              </Tombol1>
            </>
          )}
          <Tombol1 varian="garis" onClick={tutup} className="text-tinta-900">
            Tutup
          </Tombol1>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Tabungan Anggota 1.0 (frame 20931, 31018, 30006, 20932 dan enam dialog Tarik Saldo). Data: /savings dan /points-wallet. */
export function TabunganAnggota1() {
  const api = useApi();
  const qc = useQueryClient();
  const router = useRouter();
  const sp = useSearchParams();
  const { membership, bacaSaja } = useActiveMembership();
  const { data: komunitas } = useKomunitasDetail(membership?.komunitasId);
  const { data: konfig } = useSavingsConfig();
  const [dialog, setDialog] = useState(false);
  const id = membership?.membershipId;
  const mode = komunitas?.rewardDisplay;
  const adaRupiah = mode ? showsRupiah(mode) : true;
  const adaPoin = mode ? showsPoints(mode) : true;
  const aktifTabungan = konfig?.ledgerWriteEnabled ?? true;
  const tab = !adaRupiah || (adaPoin && sp.get('tab') === 'poin') ? 'poin' : 'buku';
  const saldo = useSavingsBalance(adaRupiah ? id : undefined);
  const buku = useSavingsLedger(adaRupiah ? id : undefined, 20);
  const poin = useQuery({ queryKey: ['points-balance', id], queryFn: () => api<PointsBalance>(`/points-wallet/${id}/balance`), enabled: !!id && adaPoin, retry: 1 });
  const bukuPoin = useQuery({
    queryKey: ['points-ledger', id],
    queryFn: () => api<PaginatedData<PointsLedgerEntrySummary>>(`/points-wallet/${id}/ledger`, { query: { pageSize: 30 } }),
    enabled: !!id && adaPoin && tab === 'poin',
    retry: 1
  });
  // Jenis dan berat setoran sumber entri: buku poin lewat transactionId, buku tabungan lewat sourceTransactionId.
  const setoranPoin = useQuery({
    queryKey: ['riwayat-setoran', id, 'buku-poin'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { anggotaMembershipId: id, status: 'VERIFIED', page: 1, pageSize: 100 } }),
    enabled: !!id && (adaPoin || adaRupiah),
    retry: 1
  });
  const setoranById = new Map((setoranPoin.data?.items ?? []).map((t) => [t.id, t]));
  const menunggu = useQuery({
    queryKey: ['riwayat-setoran', id, 'tabungan-pending'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { anggotaMembershipId: id, status: 'SUBMITTED', page: 1, pageSize: 20 } }),
    enabled: !!id,
    retry: 1
  });
  const pengajuan = useQuery({
    queryKey: ['savings-withdrawal-requests', id],
    queryFn: () => api<PengajuanTarik[]>(`/savings/${id}/withdrawal-requests`),
    enabled: !!id && adaRupiah && aktifTabungan,
    retry: 1
  });
  const [batalId, setBatalId] = useState<string | null>(null);
  const batal = useMutation({
    mutationFn: (requestId: string) => api(`/savings/withdrawal-requests/${requestId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Pengajuan penarikan dibatalkan');
      setBatalId(null);
      void qc.invalidateQueries({ queryKey: ['savings-withdrawal-requests', id] });
      void invalidateDomains(qc, 'setoran');
    },
    onError: (err) => {
      setBatalId(null);
      toast.error(err instanceof ApiError ? err.message : 'Pengajuan belum bisa dibatalkan. Coba lagi.');
    }
  });
  if (!membership) return <NoKomunitasNotice title="Buku Tabungan" />;

  const b = saldo.data;
  const nilaiMenunggu = (menunggu.data?.items ?? []).reduce((s, t) => s + Number(t.totalValue ?? 0), 0);
  const daftarPengajuan = pengajuan.data ?? [];
  const adaPending = daftarPengajuan.some((r) => r.status === 'PENDING');
  const terakhir = daftarPengajuan[0];
  const ditolak = terakhir?.status === 'REJECTED' ? terakhir : undefined;
  const reserved = daftarPengajuan.filter((r) => r.status === 'PENDING').reduce((s, r) => s + r.amount, 0);
  const tersedia = b ? Math.max(0, b.balance - reserved) : 0;
  // Mode baca-saja (anggota nonaktif): tidak bisa menarik maupun membatalkan pengajuan (BE menolak 403 MEMBERSHIP_INACTIVE).
  const bisaTarik = !bacaSaja && aktifTabungan && !!b && !b.negative && tersedia > 0;
  const gagal = tab === 'buku' ? saldo.isError || buku.isError : poin.isError;
  const baris = buku.data?.items ?? [];

  const pilih = (t: 'buku' | 'poin') => router.replace(t === 'poin' ? '/app/tabungan?tab=poin' : '/app/tabungan', { scroll: false });

  return (
    <div>
      <AppBarDetail1 judul="Buku Tabungan" onKembali={() => router.push('/app')} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        {tab === 'buku' && !aktifTabungan ? (
          <KeadaanKosong1 judul="Tabungan Rupiah belum diaktifkan" keterangan="Pencatatan buku tabungan belum aktif. Nilai setoran Anda tetap tercatat di Riwayat." />
        ) : (
          <div className="relative flex flex-col gap-1.5 overflow-hidden rounded-r1-28 bg-hutan-900 p-5 text-white">
            {/* dekor riak, koin dan tunas (node 23497 sampai 23502) */}
            <svg aria-hidden="true" viewBox="0 0 350 166" fill="none" className="absolute right-0 top-0 h-[166px] w-[350px] max-w-none">
              <circle className="stroke-kartu" cx="300" cy="60" r="100" strokeOpacity="0.078" strokeWidth="1.2" />
              <circle className="stroke-kartu" cx="300" cy="60" r="76" strokeOpacity="0.122" strokeWidth="1.2" />
              <circle className="stroke-limau-400" cx="300" cy="60" r="52" strokeOpacity="0.18" strokeWidth="1.2" />
              <circle className="stroke-limau-400 fill-limau-400" cx="300" cy="60" r="28" fillOpacity="0.22" strokeOpacity="0.22" strokeWidth="1.2" />
              <path className="fill-limau-400" transform="translate(288 48)" d="M0 0C8 0 14 3 14 9C6 9 0 6 0 0Z" fillOpacity="0.349" />
              <path className="fill-limau-400" transform="translate(300 44)" d="M14 0C6 0 0 3 0 9C8 9 14 6 14 0Z" fillOpacity="0.349" />
            </svg>
            <p className="relative text-xs font-bold leading-[15px] tracking-[0.08em] text-limau-100">{tab === 'poin' ? 'POIN ANDA' : 'SALDO TABUNGAN'}</p>
            {tab === 'buku' ? (
              saldo.isError ? (
                <p className="relative text-[42px] font-bold leading-[51px] tracking-[-0.02em]">—</p>
              ) : (
                <p className="relative text-[42px] font-bold leading-[51px] tracking-[-0.02em]">{b ? rupiah1(b.balance) : '—'}</p>
              )
            ) : (
              <p className="relative text-[42px] font-bold leading-[51px] tracking-[-0.02em]">{poin.data ? `${poin.data.balance.toLocaleString('id-ID')} pts` : '—'}</p>
            )}
            {tab === 'buku' && nilaiMenunggu > 0 ? (
              <>
                <span className="relative inline-flex min-h-[27px] items-center self-start rounded-full bg-kuning-100 px-3 py-1.5 text-xs font-bold leading-[15px] text-kuning-900">Menunggu verifikasi: {rupiah1(nilaiMenunggu)}</span>
                <p className="relative text-xs leading-[15px] text-hutan-100">Belum masuk saldo</p>
              </>
            ) : tab === 'buku' && b && baris.length === 0 && !buku.isLoading ? (
              <p className="relative text-xs leading-[15px] text-hutan-100">Belum ada transaksi</p>
            ) : tab === 'poin' ? (
              <p className="relative text-xs leading-[15px] text-hutan-100">Poin masuk otomatis setelah verifikasi</p>
            ) : null}
            {tab === 'buku' && adaPending ? <p className="relative text-[13px] font-bold text-kuning-100">Pengajuan penarikan Anda menunggu persetujuan.</p> : null}
            {tab === 'buku' && b?.negative ? <p className="relative text-[13px] font-bold text-kuning-100">Saldo minus karena ada koreksi. Hubungi petugas komunitas Anda.</p> : null}
          </div>
        )}
        {tab === 'buku' && aktifTabungan && bacaSaja ? (
          <p className="rounded-r1-20 bg-krem-200 px-4 py-3 text-center text-[13px] font-bold text-tinta-700">Tarik saldo tidak tersedia: akun Anda dinonaktifkan Pengurus. Saldo tetap aman, hubungi Pengurus.</p>
        ) : null}
        {tab === 'buku' && aktifTabungan && !bacaSaja ? (
          <button
            type="button"
            aria-disabled={!bisaTarik || undefined}
            onClick={() => (bisaTarik ? setDialog(true) : toast.info(b?.negative ? 'Saldo minus: penarikan belum bisa diajukan.' : 'Belum ada saldo yang bisa ditarik.'))}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-kuning-500 px-6 text-[15px] font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2 aria-disabled:bg-krem-200 aria-disabled:text-tinta-700"
          >
            Tarik Saldo
          </button>
        ) : null}
        {tab === 'poin' && bacaSaja ? (
          <p className="rounded-r1-20 bg-krem-200 px-4 py-3 text-center text-[13px] font-bold text-tinta-700">Tukar hadiah tidak tersedia: akun Anda dinonaktifkan Pengurus. Poin tetap aman, hubungi Pengurus.</p>
        ) : null}
        {tab === 'poin' && !bacaSaja ? (
          <>
            <Link href="/app/hadiah" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
              Tukar Poin dengan Hadiah
            </Link>
            <Link href="/app/hadiah?tab=riwayat" className="inline-flex h-12 w-full items-center justify-center rounded-full text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              Riwayat penukaran
            </Link>
          </>
        ) : null}
        {tab === 'buku' && aktifTabungan
          ? daftarPengajuan
              .filter((r) => r.status === 'PENDING')
              .map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded-r1-20 border border-kuning-500 bg-kuning-100 p-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-[18px] text-tinta-900">Penarikan {rupiah1(r.amount)}</span>
                    <span className="mt-1 block text-xs leading-[15px] text-kuning-900">Diajukan {tanggalPendek1(r.createdAt)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <Badge1Pengajuan status="PENDING" />
                    {bacaSaja ? null : (
                      <button type="button" onClick={() => setBatalId(r.id)} className="inline-flex min-h-11 items-center px-1 text-[13px] font-bold text-bahaya-600 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                        Batalkan
                      </button>
                    )}
                  </span>
                </div>
              ))
          : null}
        {adaRupiah && adaPoin ? (
          <div role="tablist" aria-label="Buku" className="flex gap-2">
            {(['buku', 'poin'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => pilih(t)}
                className={cn('h-11 rounded-full px-[18px] text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', tab === t ? 'bg-hutan-900 text-white' : 'border border-krem-200 bg-kartu text-tinta-900')}
              >
                {t === 'buku' ? 'Riwayat Buku' : 'Poin'}
              </button>
            ))}
          </div>
        ) : null}

        {gagal ? (
          <KeadaanGagal1
            judul={tab === 'buku' ? 'Buku tabungan belum bisa dimuat' : 'Poin belum bisa dimuat'}
            keterangan="Periksa koneksi internet, lalu coba lagi."
            onCobaLagi={() => {
              void saldo.refetch();
              void buku.refetch();
              void poin.refetch();
            }}
          />
        ) : tab === 'buku' && aktifTabungan ? (
          buku.isLoading || saldo.isLoading ? (
            <MemuatBaris1 jumlah={4} tinggi={62} label="Memuat buku tabungan" />
          ) : baris.length === 0 ? (
            <KeadaanKosong1 judul="Buku tabungan masih kosong" keterangan="Saldo dan penarikan Anda akan tercatat di sini setelah setoran pertama diverifikasi." />
          ) : (
            baris.map((e) => <BarisBuku1 key={e.id} e={e} setoran={e.sourceTransactionId ? setoranById.get(e.sourceTransactionId) : undefined} />)
          )
        ) : tab === 'poin' ? (
          bukuPoin.isLoading ? (
            <MemuatBaris1 jumlah={4} tinggi={62} label="Memuat riwayat poin" />
          ) : (bukuPoin.data?.items ?? []).length === 0 ? (
            <KeadaanKosong1 judul="Belum ada riwayat poin" keterangan="Poin Anda akan tercatat di sini setelah setoran pertama diverifikasi." />
          ) : (
            (bukuPoin.data?.items ?? []).map((e) => <BarisPoin1 key={e.id} e={e} setoran={e.transactionId ? setoranById.get(e.transactionId) : undefined} />)
          )
        ) : null}
        {tab === 'buku' && ditolak && !adaPending ? (
          <Banner1 varian="galat" judul="Pengajuan ditolak">
            <p className="mt-0.5 font-normal">{ditolak.rejectionReason ?? 'Pengajuan Anda ditolak oleh Pengurus.'}</p>
          </Banner1>
        ) : null}
      </div>
      <DialogBahaya1
        buka={batalId !== null}
        onTutup={() => setBatalId(null)}
        judul="Batalkan pengajuan?"
        isi="Pengajuan penarikan yang menunggu persetujuan akan dibatalkan. Anda bisa mengajukan lagi kapan saja."
        labelYa="Ya, batalkan"
        labelBatal="Kembali"
        sibuk={batal.isPending}
        onYa={() => batalId && batal.mutate(batalId)}
      />
      {b ? <DialogTarikSaldo1 buka={dialog} onTutup={() => setDialog(false)} membershipId={membership.membershipId} saldoTersedia={tersedia} jumlahSetor={b.verifiedDepositCount} syarat={syaratSetorBerlaku(b)} ditolak={ditolak} batasMin={komunitas?.withdrawMinAmount} batasMaks={komunitas?.withdrawMaxAmount} ditangguhkan={!!komunitas?.suspendedAt} /> : null}
    </div>
  );
}
