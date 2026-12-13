'use client';

import * as React from 'react';
import { ApiError } from '@/lib/api-client';
import { DialogFormulir, DialogInformasi, KotakDampak, Tombol, type HasilMassal } from '@/components/admin-1';

export interface DialogMassalKontenProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  aksi: 'ARSIP' | 'TAYANG';
  /** Konten pusat yang dikirim ke BE. */
  jumlahPusat: number;
  /** Konten komunitas yang ikut terpilih: tidak dikirim (hanya baca). */
  jumlahKomunitasDilewati: number;
  jalankan: () => Promise<HasilMassal>;
  onSelesai: (hasil: HasilMassal) => void;
}

/**
 * Dialog aksi massal Pengetahuan (frame 288582): Arsipkan atau Publikasikan konten PUSAT (PATCH /knowledge-hub/articles/bulk-status,
 * maks. 100). BE tidak meminta alasan untuk konten pusat. Hasil per baris (Berhasil / Dilewati) tampil setelah selesai.
 */
export function DialogMassalKonten({ buka, onBukaBerubah, aksi, jumlahPusat, jumlahKomunitasDilewati, jalankan, onSelesai }: DialogMassalKontenProps) {
  const [proses, setProses] = React.useState(false);
  const [galat, setGalat] = React.useState<string | undefined>();
  const [hasil, setHasil] = React.useState<HasilMassal | null>(null);

  React.useEffect(() => {
    if (buka) {
      setProses(false);
      setGalat(undefined);
      setHasil(null);
    }
  }, [buka]);

  const arsip = aksi === 'ARSIP';
  const judul = arsip ? 'Arsipkan konten pusat' : 'Publikasikan konten pusat';
  const tutup = (b: boolean) => {
    if (!b && hasil) onSelesai(hasil);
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
      objek={`${jumlahPusat} konten pusat dipilih`}
      labelSimpan={proses ? 'Memproses…' : arsip ? `Arsipkan ${jumlahPusat}` : `Publikasikan ${jumlahPusat}`}
      simpanNonaktif={jumlahPusat === 0}
      sedangMemproses={proses}
      galat={galat}
      onSimpan={() => {
        setProses(true);
        setGalat(undefined);
        jalankan()
          .then((h) => setHasil(h))
          .catch((err) => setGalat(err instanceof ApiError && err.message ? err.message : 'Aksi massal gagal. Coba lagi.'))
          .finally(() => setProses(false));
      }}
    >
      <KotakDampak nada="kuning" judul="Dampak">
        {arsip
          ? 'Konten pusat yang diarsipkan hilang dari Anggota dan publik. Konten bisa dipulihkan ke draf lalu diterbitkan lagi.'
          : 'Konten pusat yang dipublikasikan langsung tampil ke Anggota dan publik sesuai aksesnya.'}
        {jumlahKomunitasDilewati > 0 ? ` ${jumlahKomunitasDilewati} konten komunitas yang ikut dipilih dilewati karena hanya dibaca.` : ''}
      </KotakDampak>
    </DialogFormulir>
  );
}
