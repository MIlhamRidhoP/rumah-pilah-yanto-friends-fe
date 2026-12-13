'use client';

import { useId, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AreaIsian, Isian, KolomIsian, Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { formatDate, formatDateTime } from '@/lib/format';
import { RewardFulfillmentMethod } from '@green-community/types';
import { useSelesaikanPenukaran } from './aksi-penukaran';
import { giliranAdmin, LABEL_METODE, labelUmur, namaHadiah, PANEL_TABLET, poin, type PenukaranAdmin } from './data';

export interface PanelPenukaranProps {
  penukaran: PenukaranAdmin | null;
  posisi: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
  onTutup: () => void;
  onBatalkan: (p: PenukaranAdmin) => void;
}

/**
 * Panel samping Penukaran 520 (frame 278795/279364): kode, anggota, komunitas, poin, pemroses (nama dari BE), riwayat. Digital dan partner
 * diselesaikan Admin (kode wajib untuk digital); yang diambil di komunitas diserahkan Pengurus/Petugas (A4-D3), Admin hanya melihat dan
 * boleh membatalkan dengan alasan wajib. Batal memakai DialogBatalkanPenukaran di halaman.
 */
export function PanelPenukaran(props: PanelPenukaranProps) {
  if (!props.penukaran) return null;
  return <Isi key={props.penukaran.id} {...props} penukaran={props.penukaran} />;
}

function Isi({ penukaran: p, posisi, onSebelumnya, onBerikutnya, onTutup, onBatalkan }: PanelPenukaranProps & { penukaran: PenukaranAdmin }) {
  const id = useId();
  const [catatan, setCatatan] = useState('');
  const serah = useSelesaikanPenukaran(onTutup);
  const menunggu = p.status === 'PENDING';
  const digital = p.fulfillmentMethod === RewardFulfillmentMethod.DIGITAL;
  const admin = giliranAdmin(p.fulfillmentMethod);
  const kodeKurang = digital && catatan.trim().length === 0;
  const pemroses =
    p.status === 'FULFILLED' ? (p.fulfilledByName ?? 'Tidak tercatat') : p.status === 'CANCELLED' ? (p.cancelledByName ?? 'Tidak tercatat') : 'Belum diproses';

  const riwayat =
    p.status === 'PENDING'
      ? `${formatDateTime(p.redeemedAt)} ditukar ${p.anggotaName}. Belum diproses. Setelah selesai atau dibatalkan, nama pemroses atau pembatal dan waktunya dicatat di sini.`
      : p.status === 'FULFILLED'
        ? `${formatDateTime(p.redeemedAt)} ditukar ${p.anggotaName}. ${p.fulfilledAt ? formatDateTime(p.fulfilledAt) : ''} selesai oleh ${p.fulfilledByName ?? 'petugas'}.`
        : `${formatDateTime(p.redeemedAt)} ditukar ${p.anggotaName}. ${p.cancelledAt ? formatDateTime(p.cancelledAt) : ''} dibatalkan oleh ${p.cancelledByName ?? 'petugas'}${p.cancelReason ? `: ${p.cancelReason}` : '.'}`;

  return (
    <PanelSamping
      buka
      onBukaBerubah={(b) => !b && !serah.sedang && onTutup()}
      judul={namaHadiah(p)}
      keterangan={`${p.anggotaName} · ${p.komunitasName}`}
      className={PANEL_TABLET}
      lencana={
        <div className="flex flex-wrap gap-2">
          {menunggu ? <Lencana varian="peringatan">Menunggu · {labelUmur(p.redeemedAt).toLowerCase()}</Lencana> : null}
          {p.status === 'FULFILLED' ? <Lencana varian="sukses">Selesai</Lencana> : null}
          {p.status === 'CANCELLED' ? <Lencana varian="nonaktif">Dibatalkan</Lencana> : null}
          <Lencana varian="netral">
            {LABEL_METODE[p.fulfillmentMethod] ?? p.fulfillmentMethod} · giliran {admin ? 'Admin' : 'Pengurus'}
          </Lencana>
        </div>
      }
      footer={
        <>
          <p className="mr-auto text-sm text-tinta-700" aria-live="polite">
            {posisi}
          </p>
          <Tombol varian="sekunder" disabled={!onSebelumnya} onClick={onSebelumnya} aria-label="Penukaran sebelumnya">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Sebelumnya
          </Tombol>
          <Tombol varian="sekunder" disabled={!onBerikutnya} onClick={onBerikutnya} aria-label="Penukaran berikutnya">
            Berikutnya
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Tombol>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <dl className="flex flex-col gap-3 rounded-r1-12 bg-krem-50 p-4">
          {[
            ...(p.code ? [{ label: 'Kode penukaran', nilai: p.code }] : []),
            { label: 'Anggota', nilai: p.anggotaName },
            { label: 'Komunitas', nilai: p.komunitasName },
            { label: 'Poin dipakai', nilai: `${poin(p.pointsSpent)} · ${formatDate(p.redeemedAt)}` },
            { label: p.status === 'CANCELLED' ? 'Dibatalkan oleh' : 'Pemroses', nilai: pemroses },
            ...(p.deliveryNote ? [{ label: 'Keterangan kirim', nilai: p.deliveryNote }] : []),
            ...(p.status === 'CANCELLED' && p.cancelReason ? [{ label: 'Alasan batal', nilai: p.cancelReason }] : [])
          ].map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-4 text-sm">
              <dt className="shrink-0 text-tinta-700">{r.label}</dt>
              <dd className="break-all text-right font-semibold text-tinta-900">{r.nilai}</dd>
            </div>
          ))}
        </dl>

        {!admin ? (
          <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-4">
            <p className="text-sm font-bold text-hutan-900">Penyerahan fisik tetap di komunitas</p>
            <p className="text-sm text-tinta-900">
              Admin memproses jalur digital dan partner. Hadiah ambil-di-komunitas diserahkan Pengurus atau Petugas, Admin hanya melihat.
            </p>
          </div>
        ) : null}
        {menunggu ? (
          <div className="flex flex-col gap-1 rounded-r1-12 bg-kuning-100 p-4">
            <p className="text-sm font-bold text-kuning-900">Alasan batal</p>
            <p className="text-sm text-tinta-900">
              Wajib 5–300 karakter saat membatalkan. {poin(p.pointsSpent)} kembali ke Anggota dan stok terbatas bertambah 1; Anggota diberi tahu. Pengurus komunitas akan diberi tahu. Tercatat di jejak audit. Nama pembatal dan alasannya tampil di riwayat.
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-4">
          <p className="text-xs font-semibold text-tinta-700">Riwayat</p>
          <p className="text-sm text-tinta-900">{riwayat}</p>
        </div>

        {menunggu && admin ? (
          <Isian
            id={`${id}-kode`}
            label={digital ? 'Kode atau keterangan kirim (wajib)' : 'Keterangan atau nomor resi (opsional)'}
            bantuan="Maksimal 500 karakter."
          >
            {digital ? (
              <AreaIsian
                id={`${id}-kode`}
                value={catatan}
                maxLength={500}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Tulis kode voucher"
                className="min-h-[72px]"
                aria-required="true"
              />
            ) : (
              <KolomIsian id={`${id}-kode`} value={catatan} maxLength={500} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: nomor resi" />
            )}
          </Isian>
        ) : null}
        {serah.galat ? (
          <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
            {serah.galat}
          </p>
        ) : null}
        {menunggu ? (
          <div className="grid grid-cols-2 gap-[10px]">
            {admin ? (
              <Tombol disabled={serah.sedang || kodeKurang} onClick={() => serah.selesaikan(p.id, catatan.trim() || undefined)}>
                {serah.sedang ? 'Menyimpan…' : digital ? 'Kirim hadiah' : 'Tandai selesai'}
              </Tombol>
            ) : null}
            <Tombol varian="bahayaGaris" className={admin ? undefined : 'col-span-2'} disabled={serah.sedang} onClick={() => onBatalkan(p)}>
              Batalkan penukaran…
            </Tombol>
          </div>
        ) : null}
        <p className="text-xs text-tinta-700">
          Batalkan dan selesaikan oleh Admin memakai alasan atau kode wajib. Pemroses tercatat di jejak audit.
        </p>
      </div>
    </PanelSamping>
  );
}
