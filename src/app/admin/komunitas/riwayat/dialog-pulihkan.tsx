'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatNumber } from '@/lib/format';
import { ALASAN_ADMIN_MAKS, ALASAN_ADMIN_MIN, AreaIsian, DialogFormulir, Isian, KotakDampak, RingkasanDialog, tampilkanToastBerhasil } from '@/components/admin-1';
import { invalidateNavCount } from '@/lib/query-keys';
import { MASA_PULIH_HARI, pesanGalat, sisaHariPulih, type BarisTerhapus } from '../data';

/** Pulihkan komunitas terhapus (frame 233007): POST /komunitas/:id/restore {reason}. Hanya Super Admin, maksimal 30 hari sejak dihapus. */
export function DialogPulihkanKomunitas({ komunitas, onTutup }: { komunitas: BarisTerhapus | null; onTutup: () => void }) {
  if (!komunitas) return null;
  return <Isi key={komunitas.id} komunitas={komunitas} onTutup={onTutup} />;
}

function Isi({ komunitas, onTutup }: { komunitas: BarisTerhapus; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: () => api(`/komunitas/${komunitas.id}/restore`, { method: 'POST', body: { reason: alasan.trim() } }),
    onSuccess: () => {
      for (const k of ['komunitas-deleted', 'komunitas-list', 'komunitas-stats-admin', 'komunitas-all']) void queryClient.invalidateQueries({ queryKey: [k] });
      void invalidateNavCount(queryClient, 'komunitas');
      tampilkanToastBerhasil('Komunitas dipulihkan', 'Keanggotaan yang dinonaktifkan saat dihapus diaktifkan lagi. Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memulihkan komunitas.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Pulihkan komunitas ini?"
      objek={`${komunitas.name} · Kec. ${komunitas.kecamatan}`}
      labelSimpan="Pulihkan komunitas"
      simpanNonaktif={alasan.trim().length < ALASAN_ADMIN_MIN}
      onSimpan={() => {
        setGalat(undefined);
        simpan.mutate();
      }}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <RingkasanDialog
        baris={[
          { label: 'Dihapus', nilai: formatDate(komunitas.deletedAt) },
          { label: 'Batas pemulihan', nilai: `Tersisa ${formatNumber(sisaHariPulih(komunitas.deletedAt))} hari dari ${MASA_PULIH_HARI} hari` },
          { label: 'Wewenang', nilai: 'Hanya Super Admin' }
        ]}
      />
      <KotakDampak nada="daun" judul="Setelah dipulihkan">
        Komunitas tampil lagi di daftar, dasbor, dan peringkat. Keanggotaan yang dinonaktifkan saat penghapusan diaktifkan kembali.
      </KotakDampak>
      <Isian id="pulih-alasan" label={`Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`} bantuan={`${alasan.length}/${ALASAN_ADMIN_MAKS} karakter.`}>
        <AreaIsian id="pulih-alasan" value={alasan} maxLength={ALASAN_ADMIN_MAKS} placeholder="Tulis alasan pemulihan" onChange={(e) => setAlasan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}
