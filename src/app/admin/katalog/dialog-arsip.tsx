'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { DialogAlasanAdmin, DialogInformasi, DialogKonfirmasiBerisiko, KotakDampak, RingkasanDialog, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import type { WasteCatalogItemSummary } from '@green-community/types';
import { hargaPerSatuan, labelKategori, LABEL_STATUS, pesanGalat } from './data';
import { muatUlangKatalog } from './dialog-item';

/** Dialog Arsipkan item (frame 175884): PATCH /waste-catalog/:id {status: ARCHIVED}. Setoran lama dan riwayat harga tetap tersimpan. */
export function DialogArsipkanItem({ item, acuan, perluAlasan, onTutup }: { item: WasteCatalogItemSummary | null; acuan: boolean; perluAlasan: boolean; onTutup: () => void }) {
  if (!item) return null;
  return <IsiArsip key={item.id} item={item} acuan={acuan} perluAlasan={perluAlasan} onTutup={onTutup} />;
}

function IsiArsip({ item, acuan, perluAlasan, onTutup }: { item: WasteCatalogItemSummary; acuan: boolean; perluAlasan: boolean; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState<string | undefined>();
  const arsip = useMutation({
    mutationFn: (alasan?: string) => api(`/waste-catalog/${item.id}`, { method: 'PATCH', body: { status: 'ARCHIVED', ...(alasan ? { reason: alasan } : {}) } }),
    onSuccess: () => {
      muatUlangKatalog(queryClient);
      tampilkanToastBerhasil('Item diarsipkan', `${item.name} · ${item.sku}`);
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mengarsipkan item.'))
  });
  if (perluAlasan) {
    return (
      <DialogAlasanAdmin
        buka
        onBukaBerubah={(b) => !arsip.isPending && !b && onTutup()}
        judul="Arsipkan item?"
        objek={`${item.name} · ${item.sku} · ${labelKategori(item.category)}`}
        ringkasan={[
          { label: 'Harga komunitas', nilai: hargaPerSatuan(item.currentPrice, item.uom) },
          { label: 'Status', nilai: `${LABEL_STATUS[item.status]}, akan menjadi ${LABEL_STATUS.ARCHIVED}` }
        ]}
        labelAksi="Arsipkan item"
        onKonfirmasi={(alasan) => {
          setGalat(undefined);
          arsip.mutate(alasan);
        }}
        sedangMemproses={arsip.isPending}
        galat={galat}
      />
    );
  }
  return (
    <DialogInformasi
      buka
      onBukaBerubah={(b) => !arsip.isPending && !b && onTutup()}
      judul="Arsipkan item?"
      objek={`${item.name} · ${item.sku} · ${labelKategori(item.category)}`}
      labelTutup="Batal"
      aksi={
        <Tombol varian="bahayaGaris" disabled={arsip.isPending} onClick={() => arsip.mutate(undefined)}>
          {arsip.isPending ? 'Mengarsipkan…' : 'Arsipkan item'}
        </Tombol>
      }
    >
      <RingkasanDialog
        baris={[
          { label: acuan ? 'Harga acuan' : 'Harga komunitas', nilai: hargaPerSatuan(item.currentPrice, item.uom) },
          { label: 'Status', nilai: `${LABEL_STATUS[item.status]}, akan menjadi ${LABEL_STATUS.ARCHIVED}` }
        ]}
      />
      <KotakDampak nada="kuning" judul="Dampak pengarsipan">
        Item tidak lagi berstatus Aktif. Setoran lama dan riwayat harga tetap tersimpan. Item bisa diaktifkan kembali dari daftar Diarsipkan.
      </KotakDampak>
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
    </DialogInformasi>
  );
}

/** Hapus permanen: DELETE /waste-catalog/:id. BE menolak (409) bila item sudah dipakai pada setoran; pesannya ditampilkan apa adanya. */
export function DialogHapusItem({ item, perluAlasan, onTutup }: { item: WasteCatalogItemSummary | null; perluAlasan: boolean; onTutup: () => void }) {
  if (!item) return null;
  return <IsiHapus key={item.id} item={item} perluAlasan={perluAlasan} onTutup={onTutup} />;
}

function IsiHapus({ item, perluAlasan, onTutup }: { item: WasteCatalogItemSummary; perluAlasan: boolean; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState<string | undefined>();
  const hapus = useMutation({
    mutationFn: (alasan?: string) => api(`/waste-catalog/${item.id}`, { method: 'DELETE', body: alasan ? { reason: alasan } : undefined }),
    onSuccess: () => {
      muatUlangKatalog(queryClient);
      tampilkanToastBerhasil('Item dihapus', `${item.name} · ${item.sku}`);
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus item.'))
  });
  if (perluAlasan) {
    return (
      <DialogAlasanAdmin
        buka
        onBukaBerubah={(b) => !hapus.isPending && !b && onTutup()}
        judul="Hapus item?"
        objek={`${item.name} · ${item.sku}`}
        ringkasan={[{ label: 'Dampak', nilai: 'Item yang sudah dipakai pada setoran tidak bisa dihapus; arsipkan saja. Riwayat harga item ikut terhapus.' }]}
        labelAksi="Hapus item"
        onKonfirmasi={(alasan) => {
          setGalat(undefined);
          hapus.mutate(alasan);
        }}
        sedangMemproses={hapus.isPending}
        galat={galat}
      />
    );
  }
  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={(b) => !hapus.isPending && !b && onTutup()}
      judul="Hapus item?"
      objek={`${item.name} · ${item.sku}`}
      peringatan={{
        judul: 'Tidak bisa dibatalkan',
        isi: 'Item yang sudah dipakai pada setoran tidak bisa dihapus; arsipkan saja. Riwayat harga item ikut terhapus.'
      }}
      labelBahaya="Hapus item"
      onKonfirmasi={() => {
        setGalat(undefined);
        hapus.mutate(undefined);
      }}
      sedangMemproses={hapus.isPending}
      galat={galat}
    />
  );
}
