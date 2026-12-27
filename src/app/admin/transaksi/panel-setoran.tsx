'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { formatDate, formatDateTime, formatKg, formatRupiah } from '@/lib/format';
import { REWARD_DISPLAY_LABEL, TRANSACTION_STATUS_LABEL, wasteTypeLabel } from '@/lib/labels';
import { recorderLabel, recorderName } from '@/components/payout/self-recorded-notice';
import { hasRupiah, isRupiahFinal } from '@/components/payout/cash-payout-row';
import type { WasteTransactionLogEntry } from '@green-community/types';
import {
  alasanTolak,
  hargaTercatat,
  jumlahKoreksi,
  labelBisaLagi,
  labelVerifikasiOleh,
  namaDenganKode,
  nilaiNol,
  pengingatTerakhir,
  peranVerifikator,
  rincianTimbangan,
  STATUS_LENCANA,
  tanggalPanjang,
  terlambat,
  umurHari,
  type DetailSetoran
} from './helpers';

export type { DetailSetoran };

/** Nilai rupiah dan penanda dibayar tunai (menggantikan CashPayoutRow lama). Tombol membuka dialog konfirmasi di halaman. */
function BlokBayarTunai({ detail, onUbah }: { detail: DetailSetoran; onUbah: () => void }) {
  if (!hasRupiah(detail)) return null;
  const tanpaNilai = detail.hasUnpricedLines && (detail.rupiahValue === null || detail.rupiahValue === 0) && detail.cashPaidAmount === null;
  if (tanpaNilai) {
    return (
      <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-3">
        <p className="text-xs font-semibold text-tinta-700">Nilai rupiah</p>
        <p className="text-sm font-semibold text-tinta-900">Belum bisa dinilai</p>
        <p className="text-xs text-tinta-700">Barang pada setoran ini belum memiliki harga di Daftar Harga komunitas.</p>
      </div>
    );
  }
  if (detail.rupiahValue === null) return null;
  const estimasi = !isRupiahFinal(detail);
  return (
    <div className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-3">
      <div className="flex flex-col gap-0.5">
        {/* UK12: asal angka disebut (harga katalog sebelum penyelesaian, nilai akhir dari bank sampah sesudahnya). */}
        <p className="text-xs font-semibold text-tinta-700">{estimasi ? 'Estimasi rupiah (harga katalog)' : 'Nilai akhir (bank sampah)'}</p>
        <p className="text-sm font-semibold text-tinta-900">Rp {formatRupiah(detail.rupiahValue)}</p>
      </div>
      <p className={detail.cashPaidAt ? 'text-xs font-semibold text-hutan-700' : 'text-xs font-semibold text-bahaya-600'}>
        {detail.cashPaidAt ? `Sudah dibayar · ${formatDateTime(detail.cashPaidAt)}` : estimasi ? 'Belum dibayar' : 'Menunggu dibayar'}
      </p>
      {estimasi && !detail.cashPaidAt ? <p className="text-xs text-tinta-700">Nilai mengikuti harga katalog. Setoran Bank dicatat di kas komunitas dan tidak mengubah nilai ini.</p> : null}
      <Tombol varian="sekunder" onClick={onUbah}>
        {detail.cashPaidAt ? 'Batalkan penanda bayar' : 'Tandai dibayar'}
      </Tombol>
    </div>
  );
}

/** Status pengingat per setoran: dari jejak (WASTE_REMINDER_SENT) atau jawaban 429/200 terakhir BE. */
export interface StatusPengingat {
  terakhir?: string | null;
  bisaLagiPada?: string | null;
}

const kotakInfo = 'flex flex-col gap-1 rounded-r1-12 p-3';

/**
 * Panel samping setoran Admin (frame 273897, lebar 520): kepala (judul, anggota, lencana), rincian, info pemisahan tugas dan Setoran
 * Bank, jejak, lalu aksi: Verifikasi (dengan alasan bila pemisahan tugas) / Koreksi, Ingatkan Petugas / Lihat jejak, Tolak / Hapus.
 * Kaki lekat: Sebelumnya, Berikutnya, posisi di daftar. Pemanggilan endpoint ada di halaman.
 */
export function PanelSetoran({
  buka,
  onTutup,
  detail,
  memuat,
  galat,
  onCobaLagi,
  logs,
  sibuk,
  bisaKoreksi,
  pengingat,
  navigasi,
  onVerifikasi,
  onKoreksi,
  onJejak,
  onBayar,
  onTolak,
  onHapus,
  onIngatkan
}: {
  buka: boolean;
  onTutup: () => void;
  detail: DetailSetoran | undefined;
  memuat: boolean;
  galat: boolean;
  onCobaLagi: () => void;
  logs: WasteTransactionLogEntry[] | undefined;
  sibuk: boolean;
  bisaKoreksi: boolean;
  pengingat: StatusPengingat;
  navigasi: { posisi: string; onSebelumnya?: () => void; onBerikutnya?: () => void };
  onVerifikasi: () => void;
  onKoreksi: () => void;
  onJejak: () => void;
  onBayar: () => void;
  onTolak: () => void;
  onHapus: () => void;
  onIngatkan: () => void;
}) {
  const kaki = (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Tombol varian="sekunder" aria-label="Setoran sebelumnya" disabled={!navigasi.onSebelumnya} onClick={navigasi.onSebelumnya}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Sebelumnya
        </Tombol>
        <Tombol varian="sekunder" aria-label="Setoran berikutnya" disabled={!navigasi.onBerikutnya} onClick={navigasi.onBerikutnya}>
          Berikutnya
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Tombol>
      </div>
      <p className="text-xs text-tinta-700" aria-live="polite">
        {navigasi.posisi}
      </p>
    </div>
  );

  if (!detail) {
    return (
      <PanelSamping buka={buka} onBukaBerubah={(b) => !b && onTutup()} judul="Setoran" footer={kaki}>
        {galat ? (
          <div role="alert" className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-bahaya-600">Gagal memuat detail setoran.</p>
            <Tombol varian="sekunder" onClick={onCobaLagi}>
              Coba lagi
            </Tombol>
          </div>
        ) : (
          <p role="status" className="text-sm text-tinta-700">
            {memuat ? 'Memuat detail…' : 'Memuat…'}
          </p>
        )}
      </PanelSamping>
    );
  }

  const menunggu = detail.status === 'SUBMITTED';
  const umur = umurHari(detail.createdAt);
  const labelStatus = TRANSACTION_STATUS_LABEL[detail.status] ?? detail.status;
  const pencatat = detail.selfReported ? 'Lapor mandiri' : (recorderLabel(detail) ?? '—');
  const koreksi = jumlahKoreksi(logs);
  const alasan = detail.status === 'REJECTED' ? alasanTolak(detail) : null;
  // UQ09/No. 36: mode imbalan yang tersimpan pada setoran (cadangan mode komunitas).
  const modeImbalan = detail.depositRewardDisplay ?? detail.rewardDisplay;
  const pencatatSendiri = detail.selfRecorded ? recorderName(detail) : null;
  const pemisahan = labelVerifikasiOleh(detail.verifikasiOleh);
  const peran = peranVerifikator(detail.verifikasiOleh);
  const terkunci = Boolean(detail.settlement);
  const terakhirIngatkan = pengingat.terakhir ?? pengingatTerakhir(logs);
  // Throttle 24 jam: dari jawaban BE (nextAllowedAt) atau dihitung dari pengingat terakhir di jejak.
  const bisaLagiDariJejak = terakhirIngatkan ? new Date(new Date(terakhirIngatkan).getTime() + 24 * 3_600_000).toISOString() : null;
  const batasLagi = pengingat.bisaLagiPada ?? bisaLagiDariJejak;
  const tunggu = batasLagi && new Date(batasLagi).getTime() > Date.now() ? batasLagi : null;

  const rincian = [
    { label: 'Komunitas', nilai: detail.komunitasName },
    { label: detail.selfReported ? 'Sumber' : 'Dicatat oleh', nilai: pencatat },
    ...(detail.status === 'VERIFIED' ? [{ label: 'Diverifikasi oleh', nilai: detail.verifiedByName ?? 'Tidak tercatat' }] : []),
    { label: 'Tanggal timbang', nilai: tanggalPanjang(detail.weighedAt) },
    { label: 'Rincian timbangan', nilai: rincianTimbangan(detail) },
    { label: 'Harga tercatat', nilai: nilaiNol(detail) && detail.hasUnpricedLines ? `${hargaTercatat(detail)} (belum ada harga katalog)` : hargaTercatat(detail) },
    { label: detail.depositRewardDisplay ? 'Mode saat setoran dicatat' : 'Mode imbalan', nilai: REWARD_DISPLAY_LABEL[modeImbalan] ?? modeImbalan },
    ...(detail.pointsAwarded
      ? [
          {
            label: detail.status === 'VERIFIED' ? 'Poin diterima' : 'Estimasi poin (belum dicairkan)',
            nilai: `${detail.status === 'VERIFIED' ? '+' : '±'}${formatRupiah(detail.pointsAwarded)} poin`
          }
        ]
      : []),
    ...(detail.notes ? [{ label: 'Catatan', nilai: detail.notes }] : []),
    ...(alasan ? [{ label: 'Alasan penolakan', nilai: alasan }] : [])
  ];

  return (
    <PanelSamping
      buka={buka}
      onBukaBerubah={(b) => !b && onTutup()}
      judul={`${wasteTypeLabel(detail)} ${formatKg(detail.totalWeightKg)} kg`}
      keterangan={[detail.anggotaName ? namaDenganKode(detail.anggotaName, detail.memberCode) : detail.selfReported ? 'Lapor mandiri' : 'Tanpa anggota', detail.komunitasName].join(' · ')}
      footer={kaki}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          <Lencana varian={menunggu ? (terlambat(umur) ? 'bahaya' : 'peringatan') : (STATUS_LENCANA[detail.status] ?? 'netral')}>
            {menunggu ? `${labelStatus} · ${umur === 0 ? 'hari ini' : `${umur} hari`}` : labelStatus}
          </Lencana>
          {pemisahan ? <Lencana varian="netral">{pemisahan}</Lencana> : null}
          {detail.selfReported ? <Lencana varian="daun">Lapor mandiri</Lencana> : null}
          {nilaiNol(detail) ? <Lencana varian="peringatan">Nilai Rp 0 (tanpa harga)</Lencana> : null}
          {terkunci ? <Lencana varian="hutan">Masuk Setoran Bank</Lencana> : null}
        </div>

        <dl className="flex flex-col gap-3 rounded-r1-12 bg-krem-50 p-4">
          {rincian.map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-4 text-sm">
              <dt className="shrink-0 text-tinta-700">{r.label}</dt>
              <dd className="text-right font-semibold text-tinta-900">{r.nilai}</dd>
            </div>
          ))}
        </dl>

        {pemisahan && menunggu ? (
          <div className={`${kotakInfo} bg-kuning-100`}>
            <p className="text-sm font-bold text-kuning-900">Pemisahan tugas</p>
            <p className="text-sm text-tinta-900">
              Setoran ini seharusnya diverifikasi {peran} komunitas. Verifikasi massal melewatinya. Admin memverifikasi satu per satu dengan alasan wajib; Pengurus komunitas diberi tahu.
            </p>
          </div>
        ) : null}
        {terkunci ? (
          <div className={`${kotakInfo} bg-krem-50`}>
            <p className="text-sm font-bold text-hutan-900">Masuk Setoran Bank</p>
            <p className="text-sm text-tinta-900">
              Bagian dari penyelesaian Setoran Bank{detail.settlement ? ` (dikonfirmasi ${formatDate(detail.settlement.confirmedAt)})` : ''}. Koreksi dan hapus ditolak sampai penyelesaian dibatalkan di Detail komunitas.
            </p>
          </div>
        ) : null}
        {detail.selfRecorded ? (
          <div className={`${kotakInfo} bg-kuning-100`}>
            <p className="text-xs font-semibold text-kuning-900">Dicatat atas nama pencatat sendiri</p>
            <p className="text-xs text-tinta-900">
              Dicatat {pencatatSendiri ? `oleh ${pencatatSendiri} ` : ''}atas nama pencatat sendiri{menunggu ? '. Periksa berat dan nilainya dengan teliti sebelum memverifikasi.' : '.'}
            </p>
          </div>
        ) : null}
        <BlokBayarTunai detail={detail} onUbah={onBayar} />
        <div className={`${kotakInfo} bg-krem-50`}>
          <p className="text-xs font-semibold text-tinta-700">Jejak setoran</p>
          <p className="text-xs text-tinta-900">
            {formatDate(detail.createdAt)}, dicatat {pencatat}.
            {koreksi === null ? '' : koreksi > 0 ? ` Dikoreksi ${koreksi} kali.` : ' Belum ada koreksi.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-[10px]">
          {menunggu ? (
            <Tombol varian="primer" disabled={sibuk} onClick={onVerifikasi}>
              {detail.verifikasiOleh ? 'Verifikasi dengan alasan…' : 'Verifikasi'}
            </Tombol>
          ) : null}
          {bisaKoreksi ? (
            <Tombol varian="sekunder" disabled={sibuk || terkunci} onClick={onKoreksi}>
              Koreksi…
            </Tombol>
          ) : null}
          {menunggu ? (
            <Tombol varian="sekunder" disabled={sibuk || Boolean(tunggu)} onClick={onIngatkan}>
              {tunggu ? labelBisaLagi(tunggu) : 'Ingatkan Petugas'}
            </Tombol>
          ) : null}
          <Tombol varian="sekunder" onClick={onJejak}>
            Lihat jejak lengkap
          </Tombol>
        </div>
        {menunggu ? (
          <p className="text-xs text-tinta-700">
            Ingatkan Petugas: dikirim sekali per 24 jam per setoran. Terakhir diingatkan: {terakhirIngatkan ? formatDateTime(terakhirIngatkan) : 'belum pernah'}.
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-[10px]">
          {menunggu ? (
            <Tombol varian="bahayaGaris" disabled={sibuk} onClick={onTolak}>
              Tolak…
            </Tombol>
          ) : null}
          <Tombol varian="bahayaGaris" disabled={sibuk || terkunci} onClick={onHapus}>
            Hapus…
          </Tombol>
        </div>
        <p className="text-xs text-tinta-700">Tolak, koreksi, dan hapus oleh Admin wajib beralasan 5–300 karakter. Verifikasi butuh alasan bila setoran terkena pemisahan tugas. Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.</p>
      </div>
    </PanelSamping>
  );
}
