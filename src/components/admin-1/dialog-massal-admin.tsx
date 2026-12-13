'use client';

import * as React from 'react';
import { ApiError } from '@/lib/api-client';
import { ALASAN_ADMIN_MAKS, ALASAN_ADMIN_MIN } from './dialog-alasan-admin';
import { AreaIsian, DialogFormulir, DialogInformasi, Isian, KotakDampak } from './dialog';
import { Tombol } from './tombol';

/** Hasil aksi massal BE (maks. 100): `{ total, berhasil, dilewati, hasil[] }`. */
export interface HasilMassal {
  total: number;
  berhasil: number;
  dilewati: number;
  hasil: { id: string; name: string | null; status: 'BERHASIL' | 'DILEWATI'; alasan: string | null }[];
}

export interface DialogMassalAdminProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  /** Mis. "12 komunitas dipilih". */
  objek: string;
  labelAksi: string;
  /** Penjelasan dampak di kotak kuning. */
  dampak?: React.ReactNode;
  /** Memanggil endpoint massal dengan alasan yang sudah dipangkas (5..300). */
  jalankan: (alasan: string) => Promise<HasilMassal>;
  /** Dipanggil setelah hasil tampil dan dialog ditutup (segarkan data, bersihkan pilihan). */
  onSelesai?: (hasil: HasilMassal) => void;
}

/**
 * Dialog aksi massal Admin (frame 263660 dan 269631): alasan wajib 5..300, lalu ringkasan hasil per baris (Berhasil / Dilewati beserta
 * alasannya). Maksimal 100 baris per aksi (batas BE).
 */
export function DialogMassalAdmin({ buka, onBukaBerubah, judul, objek, labelAksi, dampak, jalankan, onSelesai }: DialogMassalAdminProps) {
  const [alasan, setAlasan] = React.useState('');
  const [proses, setProses] = React.useState(false);
  const [galat, setGalat] = React.useState<string | undefined>();
  const [hasil, setHasil] = React.useState<HasilMassal | null>(null);
  const idAlasan = React.useId();

  React.useEffect(() => {
    if (buka) {
      setAlasan('');
      setGalat(undefined);
      setHasil(null);
      setProses(false);
    }
  }, [buka]);

  const tutup = (b: boolean) => {
    if (!b && hasil) onSelesai?.(hasil);
    onBukaBerubah(b);
  };

  if (hasil) {
    return (
      <DialogInformasi
        buka={buka}
        onBukaBerubah={tutup}
        judul={`${judul}: selesai`}
        objek={`${hasil.berhasil} berhasil, ${hasil.dilewati} dilewati dari ${hasil.total}`}
        aksi={<Tombol onClick={() => tutup(false)}>Selesai</Tombol>}
      >
        <ul aria-label="Hasil per baris" className="flex max-h-[320px] flex-col gap-2 overflow-y-auto">
          {hasil.hasil.map((h) => (
            <li key={h.id} className="flex items-start gap-3 rounded-r1-12 bg-krem-50 p-3">
              <span className={h.status === 'BERHASIL' ? 'shrink-0 text-sm font-bold text-hutan-700' : 'shrink-0 text-sm font-bold text-bahaya-600'}>
                {h.status === 'BERHASIL' ? 'Berhasil' : 'Dilewati'}
              </span>
              <span className="min-w-0 flex-1 text-sm text-tinta-900">
                {h.name ?? h.id}
                {h.alasan ? <span className="block text-xs text-tinta-700">{h.alasan}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </DialogInformasi>
    );
  }

  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul={judul}
      objek={objek}
      labelSimpan={proses ? 'Memproses…' : labelAksi}
      simpanNonaktif={alasan.trim().length < ALASAN_ADMIN_MIN}
      sedangMemproses={proses}
      galat={galat}
      onSimpan={() => {
        setProses(true);
        setGalat(undefined);
        jalankan(alasan.trim())
          .then((h) => setHasil(h))
          .catch((err) => setGalat(err instanceof ApiError && err.message ? err.message : 'Aksi massal gagal. Coba lagi.'))
          .finally(() => setProses(false));
      }}
    >
      {dampak ? (
        <KotakDampak nada="kuning" judul="Dampak">
          {dampak}
        </KotakDampak>
      ) : null}
      <Isian id={idAlasan} label={`Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`} bantuan={`${alasan.length}/${ALASAN_ADMIN_MAKS} karakter. Satu alasan untuk semua baris; tercatat di Jejak audit.`}>
        <AreaIsian id={idAlasan} value={alasan} maxLength={ALASAN_ADMIN_MAKS} placeholder="Tulis alasan" onChange={(e) => setAlasan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}
