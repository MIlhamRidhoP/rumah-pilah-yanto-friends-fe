'use client';

import { DialogEkspor, KotakDampak, type DialogEksporProps } from '@/components/admin-1';

/** Batas baris ekspor di BE (AUDIT_EXPORT_MAX_ROWS). */
export const BATAS_BARIS_EKSPOR = 10000;

/**
 * Dialog Ekspor Jejak audit (frame 193146, node 193582): kini memakai `DialogEkspor` bersama (admin-1/dialog-ekspor.tsx).
 * Format CSV, Excel, dan PDF (C6: GET /audit-logs/export?format=csv|xlsx|pdf; header X-Export-Count dan X-Export-Truncated). Pilihan "Sertakan perubahan data" tidak ada: BE selalu menyertakan ringkasan
 * perubahan (kunci sensitif sudah diredaksi). Kolom CSV mengikuti BE.
 */
export function DialogEksporAudit(props: Pick<DialogEksporProps, 'buka' | 'onBukaBerubah' | 'params' | 'jumlah' | 'onSelesai'> & { baris: { label: string; nilai: string }[] }) {
  const { baris, ...sisa } = props;
  return (
    <DialogEkspor
      {...sisa}
      judul="Ekspor jejak audit"
      objek="Sesuai filter yang sedang aktif"
      url="/audit-logs/export"
      selaluKirimFormat
      ringkasan={baris}
      batas={BATAS_BARIS_EKSPOR}
      satuan="peristiwa"
      catatan={
        <>
          <KotakDampak nada="daun" judul="Isi berkas">
            ID peristiwa, waktu, kode tindakan, jenis dan ID objek, nama dan email pelaku, serta ringkasan perubahan data. Kata sandi, token, dan
            rahasia lain tidak pernah ikut.
          </KotakDampak>
          <KotakDampak nada="kuning" judul="Ekspor ikut tercatat">
            Pengunduhan ini dicatat di jejak audit. Berkas memuat nama pelaku dan objek; simpan di tempat yang aman.
          </KotakDampak>
        </>
      }
    />
  );
}
