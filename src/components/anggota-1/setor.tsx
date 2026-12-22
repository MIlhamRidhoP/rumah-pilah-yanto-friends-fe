'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, CircleAlert, Inbox } from 'lucide-react';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { KeadaanGagal1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { KOMUNITAS_ROLE_LABEL, WASTE_FACILITY_LABEL } from '@/lib/labels';
import { formatKg } from '@/lib/format';
import { HIDDEN_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';
import { BagianNonaktif1 } from './nonaktif';
import { AppBarDetail1, tanggalPendek1, rupiah1 } from './umum';

interface QrSaya {
  membershipId: string;
  memberCode: string;
  komunitasId: string;
  qrDataUrl: string;
}

function useQrSaya() {
  const api = useApi();
  const { membership, bacaSaja } = useActiveMembership();
  return useQuery({
    queryKey: ['qr-me', membership?.komunitasId],
    queryFn: () => api<QrSaya>('/qr/me', { query: { komunitasId: membership?.komunitasId } }),
    // T7: BE menjawab 404 untuk keanggotaan nonaktif; QR tidak diminta.
    enabled: !!membership && !bacaSaja
  });
}

/** Kartu QR anggota (node 20876): putih, radius 28, bingkai QR 210 radius 16 putih dengan QR 150 di tengah (padding 30, 29 + garis 1), pemisah tiket bergaris putus, kode 26/700 hutan/900. */
function KartuQr1({ judul, isi, petunjuk }: { judul: string; isi?: string; petunjuk: string }) {
  const qr = useQrSaya();
  return (
    <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-r1-28 border border-krem-200 bg-kartu p-5 text-center">
      <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">{judul}</h2>
      {isi ? <p className="text-[13px] leading-4 text-tinta-500">{isi}</p> : null}
      <div className="flex h-[210px] w-[210px] items-center justify-center rounded-r1-16 border border-pasir-200 bg-white p-[29px]">
        {qr.data ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr.data.qrDataUrl} alt="Kode QR anggota" className="h-full w-full" />
        ) : qr.isError ? (
          <CircleAlert className="h-10 w-10 text-bahaya-600" aria-label="Kode QR gagal dimuat" />
        ) : (
          <div role="status" aria-label="Memuat kode QR" className="h-full w-full animate-pulse rounded-r1-12 bg-krem-200" />
        )}
      </div>
      {/* pemisah tiket (node 20881): garis putus dengan lekukan di kiri dan kanan kartu */}
      <div aria-hidden="true" className="relative -mx-5 h-5 self-stretch">
        <div className="absolute inset-x-[35px] top-[9px] h-0.5 rounded-[1px] bg-krem-200" />
        <span className="absolute -left-2.5 top-0 h-5 w-5 rounded-full border border-krem-200 bg-krem-50" />
        <span className="absolute -right-2.5 top-0 h-5 w-5 rounded-full border border-krem-200 bg-krem-50" />
      </div>
      <p className="text-xs font-bold leading-[15px] tracking-[0.08em] text-tinta-500">KODE ANGGOTA</p>
      <p className="text-[26px] font-bold leading-[31px] tracking-[0.04em] text-hutan-900">{qr.data?.memberCode ?? '—'}</p>
      <p className="text-[13px] leading-4 text-tinta-500">{petunjuk}</p>
    </div>
  );
}

/** Setor Anggota 1.0 (frame 20397, 31540, 31477, 30505, 20398). */
export function SetorAnggota1() {
  const api = useApi();
  const { membership } = useActiveMembership();
  const { data: komunitas } = useKomunitasDetail(membership?.komunitasId);
  const qr = useQrSaya();
  const pending = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'menunggu'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { anggotaMembershipId: membership!.membershipId, status: 'SUBMITTED', pageSize: 50 } }),
    enabled: !!membership
  });
  if (!membership) return <NoKomunitasNotice title="Setor Sampah" />;

  const menunggu = (pending.data?.items ?? []).filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType));
  const pencatat = KOMUNITAS_ROLE_LABEL.PETUGAS ?? 'Petugas';
  // Mode Rupiah saja: "Saldo masuk"; selain itu "Poin masuk" (frame 31540 vs 20397).
  const masuk = komunitas?.rewardDisplay && !showsPoints(komunitas.rewardDisplay) ? 'Saldo' : 'Poin';
  const lapor = komunitas?.selfReportEnabled !== false;
  const pertama = menunggu[0];

  return (
    <div>
      <AppBarDetail1 judul="Setor Sampah" />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        {menunggu.length === 0 ? <p className="text-sm leading-[17px] text-tinta-500">Pilih cara setor</p> : null}
        {menunggu.length > 0 ? (
          <div role="status" className="flex flex-col gap-1 rounded-r1-20 bg-langit-100 p-3.5">
            <p className="text-sm font-bold leading-[17px] text-langit-700">{menunggu.length} setoran menunggu verifikasi</p>
            <p className="text-[13px] leading-4 text-tinta-900">
              {WASTE_FACILITY_LABEL[pertama.wasteType] ?? pertama.wasteType} {formatKg(pertama.totalWeightKg)} kg{pertama.totalValue > 0 && showsRupiah(pertama.rewardDisplay) ? ` · ${rupiah1(pertama.totalValue)}` : ''}, ditimbang {tanggalPendek1(pertama.weighedAt)}. {masuk} masuk setelah {pencatat} memverifikasi.
            </p>
            <Link href="/app/riwayat?status=SUBMITTED" className="inline-flex min-h-11 items-center text-sm font-bold text-langit-700">
              Lihat di Riwayat →
            </Link>
          </div>
        ) : null}
        {qr.isError ? (
          <KeadaanGagal1 judul="Kode QR gagal dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." galat={qr.error} onCobaLagi={() => void qr.refetch()} />
        ) : (
          <KartuQr1
            judul={`Scan QR ke ${pencatat}`}
            isi={`${pencatat} menimbang & mencatat langsung. ${masuk} masuk setelah ${pencatat} memverifikasi.`}
            petunjuk={`Tunjukkan kode ini ke ${pencatat} saat menyetor.`}
          />
        )}
        {lapor ? (
          <Link
            href="/app/setor/lapor-mandiri"
            className="flex min-h-[72px] items-center gap-3 rounded-r1-22 border border-pasir-200 bg-kartu px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-tinta-900">Lapor Mandiri</span>
              <span className="block text-[13px] text-tinta-500">Catat setoran sendiri, lalu dicek {pencatat} sebelum sah.</span>
            </span>
            <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
          </Link>
        ) : (
          <div className="flex flex-col gap-1 rounded-r1-22 bg-krem-200 p-4" aria-disabled="true">
            <p className="text-sm font-bold leading-[17px] text-tinta-500">Lapor Mandiri</p>
            <p className="text-[13px] leading-4 text-tinta-500">Nonaktif sementara — semua setoran kini lewat {pencatat}.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** QR saya / Normal (frame 20401): kartu QR anggota saja. */
export function QrSaya1() {
  const { membership, bacaSaja } = useActiveMembership();
  const qr = useQrSaya();
  if (!membership) return <NoKomunitasNotice title="QR Setor Saya" />;
  const pencatat = KOMUNITAS_ROLE_LABEL.PETUGAS ?? 'Petugas';
  return (
    <div>
      <AppBarDetail1 judul="QR Saya" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {bacaSaja ? (
          <BagianNonaktif1 keterangan="Kode QR dipakai untuk menyetor, dan setoran dimatikan selama akun dinonaktifkan Pengurus. Hubungi Pengurus." />
        ) : qr.isError ? (
          <KeadaanGagal1 judul="Kode QR gagal dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." galat={qr.error} onCobaLagi={() => void qr.refetch()} />
        ) : (
          <KartuQr1 judul="Kode QR Anda" petunjuk={`Tunjukkan kode ini ke ${pencatat} saat menyetor.`} />
        )}
      </div>
    </div>
  );
}

/** Lapor Mandiri / Nonaktif (frame 22475): keadaan kosong dan tombol "Buka QR Setor". */
export function LaporMandiriNonaktif1() {
  const pencatat = KOMUNITAS_ROLE_LABEL.PETUGAS ?? 'Petugas';
  return (
    <div>
      <AppBarDetail1 judul="Lapor Mandiri" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        <p className="text-sm text-tinta-500">Setor Sampah</p>
        <div className="flex flex-col items-center gap-3 rounded-r1-24 bg-kartu p-8 text-center">
          <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-daun-100 text-hutan-900">
            <Inbox className="h-9 w-9" />
          </span>
          <h2 className="text-base font-bold text-tinta-900">Lapor Mandiri nonaktif</h2>
          <p className="text-sm text-tinta-700">Nonaktif sementara — semua setoran kini lewat {pencatat}.</p>
        </div>
        <Link href="/app/setor" className="inline-flex h-[52px] items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
          Buka QR Setor
        </Link>
      </div>
    </div>
  );
}

