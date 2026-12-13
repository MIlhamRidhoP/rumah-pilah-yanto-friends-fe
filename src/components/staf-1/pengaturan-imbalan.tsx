'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CatalogItemStatus, RewardDisplay, type PaginatedData, type WasteCatalogItemSummary } from '@green-community/types';
import { toast } from 'sonner';
import { AppBarDetail1, Banner1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SheetKurs1 } from './pengaturan-kurs';

/*
 * Mode imbalan Pengurus 1.0 (Pengaturan / Mode imbalan 113899, konversi diblokir 113985, Konfirmasi konversi ke Poin 113960; catatan 114720, 114721, 114722).
 * Ukuran dari node: konten padding 6/16/16/16 jarak 14; intro 14/400 tinta/500; Segmen / Mode krem/200 radius 16 padding 4 jarak 4 (sel 60, radius 12,
 * label 14/700; sel terpilih hutan/900 bertulisan krem/50; lencana "Berlaku sekarang" 12/700, limau/400 di sel terpilih dan hutan/700 di sel biasa);
 * kartu dampak radius 16 padding 14 jarak 4 (judul 16/700, isi 14/400), kartu terpilih daun/100 bergaris daun/600 tebal 2; Aksi bawah putih padding 12/16/16/16
 * jarak 12 dengan Batal (garis) dan Simpan ("Simpan perubahan" bila ada perubahan, nonaktif bila tidak).
 * Endpoint: PATCH /komunitas/:id { rewardDisplay, confirmConvertSavings }; pratinjau GET /komunitas/:id/reward-display/conversion-preview (hanya Pengurus).
 * Beralih ke Poin saja dihitung dari pratinjau BE: diblokir bila ada pengajuan pencairan menunggu, buku tabungan belum aktif, atau kurs belum diatur;
 * kurs diatur lewat Sheet Kurs rupiah ke poin (pengaturan-kurs.tsx);
 * bila ada saldo, Sheet Konfirmasi konversi tampil dan permintaan membawa confirmConvertSavings:true. Petugas hanya melihat (banner info, tanpa Aksi bawah).
 */

const PILIHAN: { nilai: RewardDisplay; label: string; judul: string; isi: string }[] = [
  { nilai: RewardDisplay.POINTS, label: 'Poin saja', judul: 'Poin saja', isi: 'Anggota hanya mengumpulkan poin. Penarikan tabungan Rupiah mati. Syarat tarik tidak berlaku.' },
  { nilai: RewardDisplay.RUPIAH, label: 'Rupiah saja', judul: 'Rupiah saja', isi: 'Anggota hanya punya saldo Rupiah. Penukaran hadiah dengan poin mati. Syarat tarik berlaku.' },
  { nilai: RewardDisplay.BOTH, label: 'Poin & Rupiah', judul: 'Poin & Rupiah', isi: 'Poin dan saldo Rupiah sama-sama tampil. Penarikan dan penukaran hadiah aktif. Syarat tarik berlaku.' }
];

interface PratinjauKonversi {
  currentMode: RewardDisplay;
  ledgerWriteEnabled?: boolean;
  canConvert?: boolean;
  blockedReason?: string | null;
  pendingWithdrawalRequests: number;
  rate: { month: string; rupiahPerPoint: number } | null;
  affectedMemberCount: number;
  totalRupiah: number;
  totalPoints: number;
}

/** Teks alasan (1) dari catatan 114722, dengan jumlah pengajuan (K5); alasan lain memakai teks BE apa adanya. */
function pesanBlokir(p: PratinjauKonversi): string {
  if (p.pendingWithdrawalRequests > 0) {
    return `Masih ada ${p.pendingWithdrawalRequests} pengajuan pencairan yang menunggu. Selesaikan atau tolak pengajuan itu sebelum beralih ke mode Poin saja.`;
  }
  return p.blockedReason ?? '';
}

export function ModeImbalan1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const petugas = membership?.role === 'PETUGAS';
  const detail = useKomunitasDetail(komunitasId, { enabled: pengurus || petugas });
  const d = detail.data;
  const sekarang = d?.rewardDisplay ?? null;

  const [pilih, setPilih] = useState<RewardDisplay | null>(null);
  const [sheetKonversi, setSheetKonversi] = useState(false);
  const [sheetKurs, setSheetKurs] = useState(false);
  const terpilih = pilih ?? sekarang;
  const berubah = !!sekarang && !!terpilih && terpilih !== sekarang;
  const keRuPoin = berubah && terpilih === RewardDisplay.POINTS;

  const pratinjau = useQuery({
    queryKey: ['reward-conversion-preview', komunitasId],
    queryFn: () => api<PratinjauKonversi>(`/komunitas/${komunitasId}/reward-display/conversion-preview`),
    enabled: !!komunitasId && pengurus && keRuPoin,
    staleTime: 0,
    gcTime: 0
  });
  const p = pratinjau.data;
  const diblokir = keRuPoin && !!p && (p.pendingWithdrawalRequests > 0 || !!p.blockedReason || p.canConvert === false);

  const katalog = useQuery({
    queryKey: ['waste-catalog', komunitasId, 'priced-count'],
    queryFn: () => api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', { query: { komunitasId, pageSize: 100 } }),
    enabled: !!komunitasId && pengurus && berubah && terpilih !== RewardDisplay.POINTS
  });
  const tanpaHarga = katalog.isSuccess && (katalog.data?.items ?? []).filter((i) => i.status === CatalogItemStatus.ACTIVE && (i.currentPrice ?? 0) > 0).length === 0;

  const simpan = useMutation({
    mutationFn: ({ ke, konversi }: { ke: RewardDisplay; konversi: boolean }) =>
      api(`/komunitas/${komunitasId}`, { method: 'PATCH', body: { rewardDisplay: ke, ...(konversi ? { confirmConvertSavings: true } : {}) } }),
    onSuccess: async (_data, v) => {
      toast.success(v.konversi ? 'Mode diubah ke Poin saja dan saldo tabungan warga telah dikonversi menjadi poin.' : 'Mode imbalan komunitas diperbarui.');
      setSheetKonversi(false);
      await queryClient.invalidateQueries({ queryKey: ['komunitas-detail', komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['savings-balance'] });
      void queryClient.invalidateQueries({ queryKey: ['savings-ledger'] });
      void queryClient.invalidateQueries({ queryKey: ['points-balance'] });
      router.push('/app/kelola/pengaturan');
    },
    onError: (e) => {
      setSheetKonversi(false);
      toast.error(e instanceof ApiError ? e.message : 'Mode imbalan belum bisa disimpan. Coba lagi.');
      // Kondisi BE bisa berubah sejak pratinjau (mis. pengajuan baru masuk): muat ulang agar blokirnya tampil.
      void pratinjau.refetch();
    }
  });

  const tekanSimpan = () => {
    if (!berubah || !terpilih || simpan.isPending) return;
    if (keRuPoin) {
      if (!p || diblokir) return;
      setSheetKonversi(true);
      return;
    }
    simpan.mutate({ ke: terpilih, konversi: false });
  };

  const kembali = () => router.push('/app/kelola/pengaturan');

  if (membership && !pengurus && !petugas) {
    return (
      <div>
        <AppBarDetail1 judul="Mode imbalan" onKembali={kembali} />
        <div className="px-4">
          <KeadaanKosong1 judul="Tanpa hak ubah" keterangan="Mode imbalan hanya bisa dibuka oleh Pengurus." />
        </div>
      </div>
    );
  }

  const memuat = detail.isLoading || !membership;
  const akanKonversi = !!p && p.affectedMemberCount > 0;

  return (
    <div className={cn(pengurus && 'pb-28')}>
      <AppBarDetail1 judul="Mode imbalan" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-4 pb-4 pt-1.5">
        {memuat ? (
          <MemuatBaris1 jumlah={4} tinggi={85} label="Memuat mode imbalan" />
        ) : detail.isError || !d || !sekarang ? (
          <KeadaanGagal1 judul="Mode imbalan belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void detail.refetch()} />
        ) : (
          <>
            {petugas ? <Banner1 varian="info">Anda hanya bisa melihat setelan ini. Hanya Pengurus yang bisa mengubahnya.</Banner1> : null}
            <p className="text-sm text-tinta-500">Pilih apa yang tampil dan dihitung untuk anggota komunitas.</p>

            {/* Segmen / Mode (node 114808): tiga sel 60, lencana "Berlaku sekarang" pada mode yang tersimpan. */}
            <div role="radiogroup" aria-label="Mode imbalan" className="flex gap-1 rounded-r1-16 bg-krem-200 p-1">
              {PILIHAN.map((o) => {
                const aktif = terpilih === o.nilai;
                const berlaku = sekarang === o.nilai;
                return (
                  <button
                    key={o.nilai}
                    type="button"
                    role="radio"
                    aria-checked={aktif}
                    disabled={petugas}
                    onClick={() => setPilih(o.nilai === sekarang ? null : o.nilai)}
                    className={cn(
                      'flex h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-r1-12 p-1 text-center text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:cursor-default',
                      aktif ? 'bg-hutan-900 text-krem-50' : 'text-tinta-900'
                    )}
                  >
                    <span className="leading-[17px]">{o.label}</span>
                    {berlaku ? <span className={cn('text-xs font-bold leading-[15px]', aktif ? 'text-limau-400' : 'text-hutan-700')}>Berlaku sekarang</span> : null}
                  </button>
                );
              })}
            </div>

            {keRuPoin && pratinjau.isLoading ? <MemuatBaris1 jumlah={1} tinggi={56} label="Memeriksa konversi saldo" /> : null}
            {keRuPoin && pratinjau.isError ? (
              <Banner1 varian="galat">
                <p className="font-bold">Pratinjau konversi saldo belum bisa dimuat.</p>
                <button type="button" onClick={() => void pratinjau.refetch()} className="mt-1 min-h-11 text-sm font-bold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                  Coba lagi
                </button>
              </Banner1>
            ) : null}
            {diblokir && p ? (
              <>
                <Banner1 varian="galat">
                  <p className="font-bold">{pesanBlokir(p)}</p>
                </Banner1>
                {p.pendingWithdrawalRequests > 0 ? (
                  <Link href="/app/kelola/pencairan" className="flex min-h-11 w-fit items-center px-3 text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                    Buka Pencairan ({p.pendingWithdrawalRequests})
                  </Link>
                ) : !p.rate || p.rate.rupiahPerPoint <= 0 ? (
                  // Kurs rupiah ke poin: Sheet Kurs 1.0 (seksi 17), sama dengan kartu "Kurs rupiah ke poin" di Daftar Pengaturan.
                  <button type="button" onClick={() => setSheetKurs(true)} className="flex min-h-11 w-fit items-center px-3 text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                    Atur kurs komunitas
                  </button>
                ) : null}
              </>
            ) : null}
            {berubah && tanpaHarga ? <Banner1 varian="peringatan">Belum ada item katalog aktif yang berharga. Setoran barang tanpa harga ditandai &ldquo;Belum bisa dinilai&rdquo;.</Banner1> : null}

            {PILIHAN.map((o) => {
              const aktif = terpilih === o.nilai;
              return (
                <div key={o.nilai} className={cn('flex flex-col gap-1 rounded-r1-16 p-[14px]', aktif ? 'border-2 border-daun-600 bg-daun-100' : 'bg-kartu')}>
                  <h2 className="text-base font-bold leading-[19px] text-tinta-900">{o.judul}</h2>
                  <p className="text-sm text-tinta-500">{o.isi}</p>
                </div>
              );
            })}
          </>
        )}
      </div>

      {pengurus && d && sekarang ? (
        // Aksi bawah (frame 113899): putih, padding 12/16/16/16, jarak 12; Batal garis dan Simpan.
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-md gap-3 bg-kartu px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
          <Tombol1 varian="garis" className="h-12 flex-1" onClick={kembali}>
            Batal
          </Tombol1>
          <Tombol1 className="h-12 flex-1" disabled={!berubah || simpan.isPending || diblokir || (keRuPoin && !p)} onClick={tekanSimpan}>
            {simpan.isPending ? 'Menyimpan…' : berubah ? 'Simpan perubahan' : 'Simpan'}
          </Tombol1>
        </div>
      ) : null}

      <SheetKurs1 buka={sheetKurs} onTutup={() => setSheetKurs(false)} komunitasId={komunitasId} onTersimpan={() => void pratinjau.refetch()} />

      {/* Sheet / Konfirmasi konversi (frame 113960): judul 18/700 rata kiri, pratinjau krem/50, peringatan bahaya/50, Aksi Batal + Ya, konversi (bahaya). */}
      <SheetBawah1 buka={sheetKonversi} onTutup={() => (simpan.isPending ? undefined : setSheetKonversi(false))} judul="Beralih ke Poin saja?" judulTersembunyi rapat>
        <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Beralih ke Poin saja?</h2>
        {akanKonversi && p?.rate ? (
          <>
            <p className="text-sm text-tinta-500">Saldo Rupiah semua anggota dikonversi menjadi poin sekarang.</p>
            <div className="flex flex-col gap-2.5 rounded-r1-16 bg-krem-50 p-[14px] text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-tinta-500">Anggota terdampak</span>
                <span className="font-bold text-tinta-900">{formatNumber(p.affectedMemberCount)} anggota</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-tinta-500">Total saldo Rupiah</span>
                <span className="font-bold text-tinta-900">Rp {formatRupiah(p.totalRupiah)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-tinta-500">Kurs komunitas</span>
                <span className="font-bold text-tinta-900">Rp {formatRupiah(p.rate.rupiahPerPoint)} per poin</span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-tinta-500">Total poin diterima anggota</span>
                <span className="text-base font-bold text-hutan-700">{formatNumber(p.totalPoints)} pts</span>
              </div>
            </div>
            <div className="rounded-r1-14 border border-bahaya-300 bg-bahaya-50 p-3 text-sm text-tinta-900">
              Setelah dikonversi, saldo Rupiah warga menjadi Rp 0 dan hanya bisa ditukar hadiah sebagai poin (tidak dapat dicairkan tunai).
            </div>
          </>
        ) : (
          <p className="text-sm text-tinta-500">Tidak ada saldo Rupiah anggota yang perlu dikonversi. Penarikan tabungan Rupiah dimatikan dan syarat tarik tidak berlaku.</p>
        )}
        <div className="flex gap-3">
          <Tombol1 varian="garis" className="h-12 flex-1" disabled={simpan.isPending} onClick={() => setSheetKonversi(false)}>
            Batal
          </Tombol1>
          <Tombol1
            className={cn('h-12 flex-1', akanKonversi && 'bg-bahaya-600 hover:bg-bahaya-600')}
            disabled={simpan.isPending}
            onClick={() => simpan.mutate({ ke: RewardDisplay.POINTS, konversi: akanKonversi })}
          >
            {simpan.isPending ? 'Menyimpan…' : akanKonversi ? 'Ya, konversi' : 'Ya, beralih'}
          </Tombol1>
        </div>
      </SheetBawah1>
    </div>
  );
}
