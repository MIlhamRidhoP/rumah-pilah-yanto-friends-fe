'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { DialogKonfirmasiBerisiko, tampilkanToastBerhasil } from '@/components/admin-1';
import { formatDate } from '@/lib/format';
import { LABEL_METODE, muatUlangHadiah, namaHadiah, pesanGalat, poin, type PenukaranAdmin } from './data';

/** POST /rewards/redemptions/:id/fulfill. Kode wajib untuk digital (dicek di panel); BE menegakkan hak proses. */
export function useSelesaikanPenukaran(onSukses?: () => void) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState<string | undefined>();
  const mutasi = useMutation({
    mutationFn: ({ id, catatan }: { id: string; catatan?: string }) =>
      api(`/rewards/redemptions/${id}/fulfill`, { method: 'POST', body: catatan ? { deliveryNote: catatan } : {} }),
    onSuccess: () => {
      muatUlangHadiah(queryClient);
      tampilkanToastBerhasil('Penukaran ditandai selesai');
      onSukses?.();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memproses penukaran hadiah.'))
  });
  return {
    selesaikan: (id: string, catatan?: string) => {
      setGalat(undefined);
      mutasi.mutate({ id, catatan });
    },
    sedang: mutasi.isPending,
    galat,
    hapusGalat: () => setGalat(undefined)
  };
}

/** Dialog Batalkan penukaran (frame 164821): POST /rewards/redemptions/:id/cancel, alasan wajib (maks 300). Poin dan stok terbatas dikembalikan BE. */
export function DialogBatalkanPenukaran({
  penukaran,
  onTutup,
  onSelesai
}: {
  penukaran: PenukaranAdmin | null;
  onTutup: () => void;
  onSelesai?: () => void;
}) {
  if (!penukaran) return null;
  return <IsiBatalkan key={penukaran.id} p={penukaran} onTutup={onTutup} onSelesai={onSelesai} />;
}

function IsiBatalkan({ p, onTutup, onSelesai }: { p: PenukaranAdmin; onTutup: () => void; onSelesai?: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const batal = useMutation({
    mutationFn: () => api(`/rewards/redemptions/${p.id}/cancel`, { method: 'POST', body: { reason: alasan.trim() } }),
    onSuccess: () => {
      muatUlangHadiah(queryClient);
      tampilkanToastBerhasil('Penukaran dibatalkan', `${poin(p.pointsSpent)} dikembalikan ke ${p.anggotaName}`);
      onSelesai?.();
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal membatalkan penukaran hadiah.'))
  });
  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={(b) => !batal.isPending && !b && onTutup()}
      judul="Batalkan penukaran?"
      objek={`${p.anggotaName} · ${p.komunitasName}`}
      ringkasan={[
        { label: 'Hadiah', nilai: `${namaHadiah(p)} (${(LABEL_METODE[p.fulfillmentMethod] ?? p.fulfillmentMethod).toLowerCase()})` },
        { label: 'Poin dipakai', nilai: `${poin(p.pointsSpent)}, ditukar ${formatDate(p.redeemedAt)}` }
      ]}
      peringatan={{
        judul: 'Penukaran yang dibatalkan tidak bisa diproses lagi',
        isi: `${poin(p.pointsSpent)} kembali ke saldo ${p.anggotaName} dan stok hadiah terbatas bertambah 1. ${p.anggotaName} menerima notifikasi berisi alasan Anda.`
      }}
      alasan={{
        label: 'Alasan pembatalan (wajib)',
        placeholder: 'Tulis alasan pembatalan',
        nilai: alasan,
        onUbah: setAlasan,
        maksimum: 300,
        minimum: 5,
        bantuan: 'Wajib 5–300 karakter (C8). Terbaca oleh Anggota; Pengurus diberi tahu dan tercatat di jejak audit.'
      }}
      labelBatal="Kembali"
      labelBahaya="Batalkan penukaran"
      onKonfirmasi={() => {
        setGalat(undefined);
        batal.mutate();
      }}
      sedangMemproses={batal.isPending}
      galat={galat}
    />
  );
}
