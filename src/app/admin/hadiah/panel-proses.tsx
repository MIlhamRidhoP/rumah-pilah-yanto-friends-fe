'use client';

import { useId, useState } from 'react';
import { KolomIsian, Lencana, Tombol, AreaIsian, Isian } from '@/components/admin-1';
import { formatDate } from '@/lib/format';
import { RewardFulfillmentMethod, type ManagedRewardRedemption } from '@green-community/types';
import { giliranAdmin, LABEL_METODE, labelUmur, namaHadiah, poin } from './data';
import { useSelesaikanPenukaran } from './aksi-penukaran';

function Rincian({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-tinta-700">{label}</dt>
      <dd className="break-words text-sm font-semibold text-tinta-900">{nilai}</dd>
    </div>
  );
}

/**
 * Panel proses penukaran (frame Normal, "Panel proses penukaran"; Selesai/Dibatalkan menampilkan rincian saja): lebar 300, radius 20, padding 20.
 * Digital: kode kirim wajib; partner: keterangan opsional (POST fulfill {deliveryNote}). Batalkan membuka dialog alasan.
 */
export function PanelProses({ p, onBatalkan }: { p: ManagedRewardRedemption; onBatalkan: (p: ManagedRewardRedemption) => void }) {
  // key menyetel ulang isian saat penukaran berganti.
  return <IsiPanel key={p.id} p={p} onBatalkan={onBatalkan} />;
}

function IsiPanel({ p, onBatalkan }: { p: ManagedRewardRedemption; onBatalkan: (p: ManagedRewardRedemption) => void }) {
  const id = useId();
  const [catatan, setCatatan] = useState('');
  const serah = useSelesaikanPenukaran();
  const menunggu = p.status === 'PENDING';
  const digital = p.fulfillmentMethod === RewardFulfillmentMethod.DIGITAL;
  const kodeKurang = digital && catatan.trim().length === 0;

  const lencana =
    p.status === 'FULFILLED' ? (
      <Lencana varian="sukses">Selesai</Lencana>
    ) : p.status === 'CANCELLED' ? (
      <Lencana varian="nonaktif">Dibatalkan</Lencana>
    ) : (
      <Lencana varian="peringatan">
        {LABEL_METODE[p.fulfillmentMethod]} · giliran {giliranAdmin(p.fulfillmentMethod) ? 'Admin' : 'Pengurus'}
      </Lencana>
    );

  return (
    <section
      aria-label={`Rincian penukaran ${namaHadiah(p)}`}
      className="flex w-[300px] max-w-full flex-col gap-3 rounded-r1-20 bg-kartu p-5"
    >
      <div className="flex">{lencana}</div>
      <h2 className="break-words text-lg font-bold leading-[22px] text-hutan-900">{namaHadiah(p)}</h2>
      <dl className="flex flex-col gap-3">
        <Rincian label="Anggota" nilai={`${p.anggotaName} · ${p.komunitasName}`} />
        <Rincian label="Poin dipakai" nilai={`${poin(p.pointsSpent)}, ditukar ${formatDate(p.redeemedAt)}`} />
        {menunggu ? <Rincian label="Umur" nilai={labelUmur(p.redeemedAt)} /> : null}
        {p.status === 'FULFILLED' && p.fulfilledAt ? <Rincian label="Diselesaikan" nilai={formatDate(p.fulfilledAt)} /> : null}
        {p.status === 'CANCELLED' && p.cancelledAt ? <Rincian label="Dibatalkan" nilai={formatDate(p.cancelledAt)} /> : null}
        {p.deliveryNote ? <Rincian label="Keterangan kirim" nilai={<span className="break-all">{p.deliveryNote}</span>} /> : null}
        {p.status === 'CANCELLED' && p.cancelReason ? <Rincian label="Alasan pembatalan" nilai={p.cancelReason} /> : null}
      </dl>

      {menunggu ? (
        <>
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
                required
                aria-required="true"
              />
            ) : (
              <KolomIsian
                id={`${id}-kode`}
                value={catatan}
                maxLength={500}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: nomor resi"
              />
            )}
          </Isian>
          <Tombol
            className="w-full"
            disabled={serah.sedang || kodeKurang}
            onClick={() => serah.selesaikan(p.id, catatan.trim() || undefined)}
          >
            {serah.sedang ? 'Menyimpan…' : digital ? 'Kirim hadiah' : 'Tandai selesai'}
          </Tombol>
          {serah.galat ? (
            <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
              {serah.galat}
            </p>
          ) : null}
          <div className="h-px bg-krem-200" aria-hidden="true" />
          <h3 className="text-sm font-bold text-bahaya-600">Batalkan penukaran</h3>
          <p className="text-xs text-tinta-700">
            {poin(p.pointsSpent)} dikembalikan ke Anggota dan stok yang terbatas bertambah 1. Alasan wajib.
          </p>
          <Tombol varian="bahayaGaris" className="w-full" disabled={serah.sedang} onClick={() => onBatalkan(p)}>
            Batalkan penukaran
          </Tombol>
        </>
      ) : (
        <p className="text-xs text-tinta-700">
          {p.status === 'FULFILLED' ? 'Penukaran selesai tidak bisa dibatalkan.' : 'Poin dan stok terbatas sudah dikembalikan.'}
        </p>
      )}
    </section>
  );
}
