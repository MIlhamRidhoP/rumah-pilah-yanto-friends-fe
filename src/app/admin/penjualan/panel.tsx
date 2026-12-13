'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatNumber, formatRupiah } from '@/lib/format';
import { DialogAlasanAdmin, KeadaanGagal, KotakDampak, Lencana, MemuatTabel, PanelSamping, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { pesanGalat, tanggalSingkat, waktuLengkap } from '../event/data';
import { LABEL_JALUR, LABEL_STATUS_JUAL, VARIAN_STATUS_JUAL, useDetailPenjualan, type PenjualanAdmin } from './data';

export interface NavigasiPanel {
  posisi: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
}

const kg = (n: number) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n)} kg`;

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-krem-200 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-semibold text-tinta-700">{label}</dt>
      <dd className="min-w-0 text-right text-sm text-tinta-900">{children}</dd>
    </div>
  );
}

/** Dialog Batalkan (frame 297145): POST /komunitas/:id/sales/:saleId/cancel {reason}; stok kembali otomatis, Pengurus diberi tahu. */
function DialogBatal({ penjualan, onTutup }: { penjualan: PenjualanAdmin; onTutup: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const [galat, setGalat] = React.useState<string | undefined>();
  const batal = useMutation({
    mutationFn: (reason: string) => api(`/komunitas/${penjualan.komunitasId}/sales/${penjualan.id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-penjualan'] });
      void qc.invalidateQueries({ queryKey: ['admin-penjualan-detail'] });
      void qc.invalidateQueries({ queryKey: ['admin-penjualan-laporan'] });
      tampilkanToastBerhasil('Penjualan dibatalkan', 'Stok kembali dan Pengurus diberi tahu. Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal membatalkan penjualan.'))
  });
  return (
    <DialogAlasanAdmin
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Batalkan penjualan?"
      objek={`${penjualan.buyerName} · ${penjualan.komunitasName} · ${tanggalSingkat(penjualan.soldAt)}`}
      ringkasan={[
        { label: 'Nilai', nilai: `Rp ${formatRupiah(penjualan.totalValue)}` },
        { label: 'Berat', nilai: kg(penjualan.totalKg) },
        { label: 'Stok', nilai: 'Kembali ke stok komunitas' }
      ]}
      labelAksi="Batalkan penjualan"
      onKonfirmasi={(r) => {
        setGalat(undefined);
        batal.mutate(r);
      }}
      sedangMemproses={batal.isPending}
      galat={galat}
    />
  );
}

/** Panel penjualan (frame 297540): detail baris dari GET /komunitas/:id/sales/:saleId dan tombol Batalkan (hanya penjualan aktif). */
export function PanelPenjualan({ penjualan, onTutup, navigasi }: { penjualan: PenjualanAdmin | null; onTutup: () => void; navigasi: NavigasiPanel }) {
  const [dialog, setDialog] = React.useState(false);
  React.useEffect(() => setDialog(false), [penjualan?.id]);
  const p = penjualan;
  const detail = useDetailPenjualan(p?.komunitasId, p?.id);
  const d = detail.data;
  return (
    <>
      <PanelSamping
        buka={Boolean(p)}
        onBukaBerubah={(b) => !b && onTutup()}
        judul={p ? `Penjualan ke ${p.buyerName}` : 'Penjualan'}
        keterangan={p ? `${p.komunitasName} · ${tanggalSingkat(p.soldAt)}` : undefined}
        lencana={p ? <Lencana varian={VARIAN_STATUS_JUAL[p.status]}>{LABEL_STATUS_JUAL[p.status]}</Lencana> : undefined}
        footer={
          <>
            <div className="mr-auto flex items-center gap-2">
              <Tombol varian="sekunder" aria-label="Sebelumnya" disabled={!navigasi.onSebelumnya} onClick={navigasi.onSebelumnya}>
                Sebelumnya
              </Tombol>
              <Tombol varian="sekunder" aria-label="Berikutnya" disabled={!navigasi.onBerikutnya} onClick={navigasi.onBerikutnya}>
                Berikutnya
              </Tombol>
              {navigasi.posisi ? <span className="text-xs text-tinta-700">{navigasi.posisi}</span> : null}
            </div>
            {p?.status === 'ACTIVE' ? (
              <Tombol varian="bahayaGaris" onClick={() => setDialog(true)}>
                Batalkan penjualan
              </Tombol>
            ) : null}
            <Tombol varian="sekunder" onClick={onTutup}>
              Tutup
            </Tombol>
          </>
        }
      >
        {p ? (
          <div className="flex flex-col gap-4">
            <dl className="flex flex-col">
              <Baris label="Nilai">Rp {formatRupiah(p.totalValue)}</Baris>
              <Baris label="Berat">{kg(p.totalKg)}</Baris>
              <Baris label="Jalur">{LABEL_JALUR[p.channel]}</Baris>
              <Baris label="Tanggal jual">{tanggalSingkat(p.soldAt)}</Baris>
              <Baris label="Dicatat oleh">{p.dicatatOleh ?? '—'}</Baris>
              <Baris label="Komunitas">
                <Link href={`/admin/komunitas/${p.komunitasId}`} className="font-semibold text-hutan-700 underline-offset-2 hover:underline">
                  {p.komunitasName}
                </Link>
              </Baris>
              {p.note ? <Baris label="Catatan">{p.note}</Baris> : null}
              {p.status === 'CANCELLED' ? (
                <>
                  <Baris label="Alasan batal">{p.cancelReason ?? '—'}</Baris>
                  {p.cancelledAt ? <Baris label="Dibatalkan">{waktuLengkap(p.cancelledAt)}</Baris> : null}
                  {d?.cancelledBy ? <Baris label="Dibatalkan oleh">{d.cancelledBy.name}</Baris> : null}
                </>
              ) : null}
            </dl>
            <section aria-label="Baris penjualan" className="flex flex-col gap-1">
              <h3 className="text-sm font-bold text-hutan-900">Jenis yang dijual</h3>
              {detail.isPending ? (
                <MemuatTabel baris={2} label="Memuat baris penjualan" />
              ) : detail.isError || !d ? (
                <KeadaanGagal className="p-4" keterangan={pesanGalat(detail.error, 'Baris penjualan belum bisa dimuat.')} onCobaLagi={() => void detail.refetch()} />
              ) : (
                <ul className="flex flex-col">
                  {d.lines.map((l) => (
                    <li key={l.id} className="flex items-start justify-between gap-3 border-b border-krem-200 py-3 last:border-b-0">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-tinta-900">{l.name}</span>
                        <span className="block text-xs text-tinta-700">
                          {kg(l.quantityKg)} × Rp {formatNumber(l.pricePerKg)}/kg
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-tinta-900">Rp {formatRupiah(l.value)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {p.status === 'ACTIVE' ? (
              <KotakDampak nada="daun" judul="Batal beralasan">
                Membatalkan mengembalikan stok komunitas. Alasan wajib, Pengurus diberi tahu, dan tindakan tercatat di jejak audit.
              </KotakDampak>
            ) : null}
          </div>
        ) : null}
      </PanelSamping>
      {p && dialog ? <DialogBatal penjualan={p} onTutup={() => setDialog(false)} /> : null}
    </>
  );
}
