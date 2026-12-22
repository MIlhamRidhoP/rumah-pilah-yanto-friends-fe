'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatNumber, formatRupiah } from '@/lib/format';
import { LABEL_KATEGORI_PRODUK } from '@/lib/label-mentah';
import { DialogAlasanAdmin, KotakDampak, Lencana, PanelSamping, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { pesanGalat, tanggalSingkat, waktuLengkap } from '../event/data';
import {
  LABEL_STATUS_PESANAN,
  LABEL_STATUS_PRODUK,
  VARIAN_STATUS_PESANAN,
  VARIAN_STATUS_PRODUK,
  labelUmurJam,
  terlambat,
  type PesananAdmin,
  type ProdukAdmin
} from './data';

export interface NavigasiPanel {
  posisi: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-krem-200 py-3 last:border-b-0">
      <dt className="shrink-0 text-xs font-semibold text-tinta-700">{label}</dt>
      <dd className="min-w-0 text-right text-sm text-tinta-900">{children}</dd>
    </div>
  );
}

function FooterNavigasi({ navigasi, onTutup, children }: { navigasi: NavigasiPanel; onTutup: () => void; children?: React.ReactNode }) {
  return (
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
      {children}
      <Tombol varian="sekunder" onClick={onTutup}>
        Tutup
      </Tombol>
    </>
  );
}

/**
 * Panel pesanan (frame 290973). Hanya baca: Admin tidak mengubah status pesanan, tindak lanjut lewat Pengurus. BE belum punya detail
 * pesanan untuk Admin (baris barang tidak ada), jadi panel menampilkan isi dari daftar: pembeli, nilai, jumlah baris, pemilik produk,
 * catatan, alasan status, dan jejak waktu.
 */
export function PanelPesanan({ pesanan, onTutup, navigasi }: { pesanan: PesananAdmin | null; onTutup: () => void; navigasi: NavigasiPanel }) {
  const p = pesanan;
  const waktu: [string, string | null][] = p
    ? [
        ['Dibuat', p.createdAt],
        ['Dikonfirmasi', p.confirmedAt],
        ['Selesai', p.completedAt],
        ['Ditolak', p.rejectedAt],
        ['Dibatalkan', p.cancelledAt]
      ]
    : [];
  return (
    <PanelSamping
      buka={Boolean(p)}
      onBukaBerubah={(b) => !b && onTutup()}
      judul={p ? `Pesanan ${p.orderNumber}` : 'Pesanan'}
      keterangan={p ? `${p.buyerName} · ${p.komunitasName}` : undefined}
      lencana={p ? <Lencana varian={VARIAN_STATUS_PESANAN[p.status]}>{LABEL_STATUS_PESANAN[p.status]}</Lencana> : undefined}
      footer={<FooterNavigasi navigasi={navigasi} onTutup={onTutup} />}
    >
      {p ? (
        <div className="flex flex-col gap-4">
          <dl className="flex flex-col">
            <Baris label="Nilai pesanan">Rp {formatRupiah(p.total)}</Baris>
            <Baris label="Jumlah baris barang">{formatNumber(p.jumlahBaris)}</Baris>
            <Baris label="Pemilik produk">{p.pemilikProduk.length > 0 ? p.pemilikProduk.join(', ') : '—'}</Baris>
            <Baris label="Komunitas">
              <Link href={`/admin/komunitas/${p.komunitasId}`} className="font-semibold text-hutan-700 underline-offset-2 hover:underline">
                {p.komunitasName}
              </Link>
            </Baris>
            {p.ageHours !== null ? (
              <Baris label="Umur pesanan">
                <Lencana varian={terlambat(p.ageHours) ? 'bahaya' : 'netral'}>{labelUmurJam(p.ageHours)}</Lencana>
              </Baris>
            ) : null}
            {p.note ? <Baris label="Catatan pembeli">{p.note}</Baris> : null}
            {p.statusReason ? <Baris label="Alasan status">{p.statusReason}</Baris> : null}
          </dl>
          <section aria-label="Jejak waktu" className="flex flex-col gap-1">
            <h3 className="text-sm font-bold text-hutan-900">Jejak waktu</h3>
            <dl className="flex flex-col">
              {waktu
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <Baris key={k} label={k}>
                    {waktuLengkap(v as string)}
                  </Baris>
                ))}
            </dl>
          </section>
          <KotakDampak nada="daun" judul="Admin tidak mengubah pesanan">
            Status pesanan diatur Pengurus komunitas. Admin hanya memantau; tindak lanjut pesanan yang menunggu lama lewat Pengurus.
          </KotakDampak>
        </div>
      ) : null}
    </PanelSamping>
  );
}

/** Dialog Nonaktifkan/Aktifkan kembali produk (frame 292682): alasan 5-300, Pengurus dan pemilik produk diberi tahu, tercatat di jejak audit. */
function DialogStatusProduk({ produk, onTutup, onSelesai }: { produk: ProdukAdmin; onTutup: () => void; onSelesai: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const [galat, setGalat] = React.useState<string | undefined>();
  const target = produk.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  const ubah = useMutation({
    mutationFn: (reason: string) => api(`/admin/market/products/${produk.id}/status`, { method: 'PATCH', body: { status: target, reason } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-pasar-produk'] });
      void qc.invalidateQueries({ queryKey: ['admin-pasar-ringkasan'] });
      tampilkanToastBerhasil(target === 'INACTIVE' ? 'Produk dinonaktifkan' : 'Produk diaktifkan kembali', 'Pengurus diberi tahu. Tercatat di jejak audit.');
      onSelesai();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengubah status produk.'))
  });
  return (
    <DialogAlasanAdmin
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={target === 'INACTIVE' ? `Nonaktifkan ${produk.name}?` : `Aktifkan kembali ${produk.name}?`}
      objek={`${produk.komunitasName} · ${produk.ownerName ?? 'Pemilik tidak diketahui'}`}
      ringkasan={[
        { label: 'Status sekarang', nilai: LABEL_STATUS_PRODUK[produk.status] },
        { label: 'Status baru', nilai: LABEL_STATUS_PRODUK[target] },
        { label: 'Pesanan berjalan', nilai: 'Tidak diubah' }
      ]}
      labelAksi={target === 'INACTIVE' ? 'Nonaktifkan produk' : 'Aktifkan kembali'}
      onKonfirmasi={(reason) => {
        setGalat(undefined);
        ubah.mutate(reason);
      }}
      sedangMemproses={ubah.isPending}
      galat={galat}
    />
  );
}

/** Panel produk (frame 292368). Admin hanya menonaktifkan atau mengaktifkan kembali; produk draf milik Pengurus tidak dapat diubah (BE 409). */
export function PanelProduk({ produk, onTutup, navigasi }: { produk: ProdukAdmin | null; onTutup: () => void; navigasi: NavigasiPanel }) {
  const [dialog, setDialog] = React.useState(false);
  React.useEffect(() => setDialog(false), [produk?.id]);
  const p = produk;
  const draf = p?.status === 'DRAFT';
  return (
    <>
      <PanelSamping
        buka={Boolean(p)}
        onBukaBerubah={(b) => !b && onTutup()}
        judul={p?.name ?? 'Produk'}
        keterangan={p ? `${p.komunitasName} · ${p.ownerName ?? 'Pemilik tidak diketahui'}` : undefined}
        lencana={p ? <Lencana varian={VARIAN_STATUS_PRODUK[p.status]}>{LABEL_STATUS_PRODUK[p.status]}</Lencana> : undefined}
        footer={
          <FooterNavigasi navigasi={navigasi} onTutup={onTutup}>
            {p ? (
              <Tombol
                varian={p.status === 'ACTIVE' ? 'bahayaGaris' : 'primer'}
                disabled={draf}
                title={draf ? 'Produk draf milik Pengurus tidak dapat diubah Admin.' : undefined}
                onClick={() => setDialog(true)}
              >
                {p.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan kembali'}
              </Tombol>
            ) : null}
          </FooterNavigasi>
        }
      >
        {p ? (
          <div className="flex flex-col gap-4">
            {p.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photoUrl} alt={`Foto ${p.name}`} className="h-44 w-full rounded-r1-16 object-cover" />
            ) : null}
            <dl className="flex flex-col">
              <Baris label="Harga">
                Rp {formatRupiah(p.price)} / {p.unit}
              </Baris>
              <Baris label="Stok">
                {formatNumber(p.stock)} {p.unit}
              </Baris>
              <Baris label="Kategori">{LABEL_KATEGORI_PRODUK[p.category] ?? p.category}</Baris>
              <Baris label="Pemilik">{p.ownerType === 'ANGGOTA' ? `Anggota: ${p.ownerName ?? '—'}` : `Komunitas: ${p.komunitasName}`}</Baris>
              <Baris label="Sumber">{p.fromProcessing ? 'Hasil olahan' : 'Bukan hasil olahan'}</Baris>
              <Baris label="Diperbarui">{tanggalSingkat(p.updatedAt)}</Baris>
              <Baris label="Komunitas">
                <Link href={`/admin/komunitas/${p.komunitasId}`} className="font-semibold text-hutan-700 underline-offset-2 hover:underline">
                  {p.komunitasName}
                </Link>
              </Baris>
            </dl>
            {draf ? (
              <KotakDampak nada="kuning" judul="Produk masih draf">
                Draf dikelola Pengurus komunitas dan belum tayang, jadi Admin tidak dapat mengubahnya.
              </KotakDampak>
            ) : (
              <KotakDampak nada="daun" judul="Moderasi produk">
                Menonaktifkan menyembunyikan produk dari Pasar. Pengurus dan pemilik produk diberi tahu, alasan wajib, dan tercatat di jejak audit.
              </KotakDampak>
            )}
          </div>
        ) : null}
      </PanelSamping>
      {p && dialog ? <DialogStatusProduk produk={p} onTutup={() => setDialog(false)} onSelesai={() => setDialog(false)} /> : null}
    </>
  );
}
