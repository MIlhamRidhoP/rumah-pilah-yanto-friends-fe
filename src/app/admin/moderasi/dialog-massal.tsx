'use client';

import { useEffect, useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { DialogFormulir, DialogInformasi, Isian, KotakDampak, PilihanIsian, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { LABEL_JENIS, muatUlangModerasi, pesanGalat, type HasilMassalModerasi, type ItemAntrean } from './data';

/**
 * Aksi massal antrean laporan (frame 286485): Biarkan tayang (tanpa alasan) atau Sembunyikan (satu alasan baku untuk semua laporan,
 * A4-D4). PATCH /moderation/queue/bulk; hasil per laporan Berhasil atau Dilewati beserta alasannya. Penilaian tidak punya status sembunyi,
 * jadi dilewati di sisi FE untuk Sembunyikan.
 */
export function DialogMassalModerasi({
  aksi,
  terpilih,
  alasanBaku,
  onTutup,
  onSelesai
}: {
  aksi: 'APPROVE' | 'REMOVE' | null;
  terpilih: ItemAntrean[];
  alasanBaku: string[];
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const idAlasan = useId();
  const [alasan, setAlasan] = useState('');
  const [hasil, setHasil] = useState<HasilMassalModerasi | null>(null);
  const [galat, setGalat] = useState<string | undefined>();

  useEffect(() => {
    if (aksi) {
      setAlasan('');
      setHasil(null);
      setGalat(undefined);
    }
  }, [aksi]);

  const sembunyi = aksi === 'REMOVE';
  const layak = terpilih.filter((t) => t.status === 'PENDING' && (!sembunyi || t.targetType !== 'RATING'));
  const dilewatiFe = terpilih.length - layak.length;

  const jalankan = useMutation({
    mutationFn: () =>
      api<HasilMassalModerasi>('/moderation/queue/bulk', {
        method: 'PATCH',
        body: { ids: layak.map((t) => t.id), action: aksi, ...(sembunyi ? { reason: alasan } : {}) }
      }),
    onSuccess: (h) => {
      setHasil(h);
      muatUlangModerasi(queryClient);
      tampilkanToastBerhasil(sembunyi ? 'Konten disembunyikan' : 'Laporan ditutup', `${h.berhasil} berhasil, ${h.dilewati} dilewati.`);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Aksi massal gagal. Coba lagi.'))
  });

  const tutup = (b: boolean) => {
    if (b) return;
    const selesai = Boolean(hasil);
    onTutup();
    if (selesai) onSelesai();
  };
  const nama = (id: string) => {
    const t = terpilih.find((x) => x.id === id);
    return t ? `${LABEL_JENIS[t.targetType]}: ${t.preview.snippet ?? 'konten tidak ditemukan'}` : id;
  };

  if (hasil) {
    return (
      <DialogInformasi
        buka={Boolean(aksi)}
        onBukaBerubah={tutup}
        judul={`${sembunyi ? 'Sembunyikan' : 'Biarkan tayang'}: selesai`}
        objek={`${hasil.berhasil} berhasil, ${hasil.dilewati} dilewati dari ${hasil.total}`}
        aksi={<Tombol onClick={() => tutup(false)}>Selesai</Tombol>}
      >
        <ul aria-label="Hasil per laporan" className="flex max-h-[320px] flex-col gap-2 overflow-y-auto">
          {hasil.hasil.map((h) => (
            <li key={h.id} className="flex items-start gap-3 rounded-r1-12 bg-krem-50 p-3">
              <span className={h.status === 'BERHASIL' ? 'shrink-0 text-sm font-bold text-hutan-700' : 'shrink-0 text-sm font-bold text-bahaya-600'}>
                {h.status === 'BERHASIL' ? 'Berhasil' : 'Dilewati'}
              </span>
              <span className="min-w-0 flex-1 text-sm text-tinta-900">
                <span className="line-clamp-2">{nama(h.id)}</span>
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
      buka={Boolean(aksi)}
      onBukaBerubah={tutup}
      judul={sembunyi ? `Sembunyikan ${layak.length} laporan?` : `Biarkan ${layak.length} laporan tayang?`}
      objek={`${terpilih.length} laporan dipilih`}
      labelSimpan={jalankan.isPending ? 'Memproses…' : sembunyi ? `Sembunyikan ${layak.length}` : `Biarkan ${layak.length} tayang`}
      simpanNonaktif={layak.length === 0 || (sembunyi && !alasan)}
      sedangMemproses={jalankan.isPending}
      galat={galat}
      onSimpan={() => {
        setGalat(undefined);
        jalankan.mutate();
      }}
    >
      <KotakDampak nada="kuning" judul="Dampak">
        {sembunyi
          ? 'Konten tidak tampil lagi di feed dan penulis tiap konten diberi tahu beserta alasan baku yang sama. Tercatat di jejak audit.'
          : 'Laporan ditutup dan konten tetap tayang. Tercatat di jejak audit.'}
        {dilewatiFe > 0 ? ` ${dilewatiFe} laporan dilewati karena sudah diputuskan${sembunyi ? ' atau berupa penilaian' : ''}.` : ''}
      </KotakDampak>
      {sembunyi ? (
        <Isian id={idAlasan} label="Alasan baku (wajib, satu untuk semua laporan terpilih)" bantuan="Alasan ini terlihat oleh penulis.">
          <PilihanIsian id={idAlasan} value={alasan} onChange={(e) => setAlasan(e.target.value)}>
            <option value="">Pilih alasan</option>
            {alasanBaku.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </PilihanIsian>
        </Isian>
      ) : null}
    </DialogFormulir>
  );
}
