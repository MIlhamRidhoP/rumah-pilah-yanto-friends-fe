'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminAnomalyBulkInput, AdminAnomalyBulkResult, AdminQueueItem, AnomalyReason } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { DialogFormulir, Isian, KotakDampak, PilihanIsian, RingkasanDialog, tampilkanToastBerhasil } from '@/components/admin-1';
import { KUNCI_ANTREAN } from '@/components/admin-shell-1/antrean';
import { KUNCI_DAFTAR_ANTREAN, butirKeReview, pesanGalat } from './data';

export type ModeMassal = 'ANOMALI' | 'SETORAN';

/** Hasil POST /waste-transactions/bulk-status (BE: bulkVerify). */
interface HasilBulkSetoran {
  results: ({ id: string; ok: true } | { id: string; ok: false; status: number; message: string })[];
  verified: number;
  failed: number;
}

interface Ringkasan {
  berhasil: number;
  dilewati: { id: string; alasan: string }[];
  kata: string;
}

const ALASAN: { value: AnomalyReason; label: string }[] = [
  { value: 'DATA_BENAR', label: 'Data benar' },
  { value: 'SUDAH_DITANGANI', label: 'Sudah ditangani' },
  { value: 'SALAH_DETEKSI', label: 'Salah deteksi' }
];

/**
 * Dialog aksi massal (frame 245540, keputusan D1): hanya (a) tandai ditinjau/diabaikan anomali (POST /admin/anomalies/review-bulk, maks 200)
 * dan (b) verifikasi setoran SUBMITTED (POST /waste-transactions/bulk-status). Butir yang ditolak BE (mis. pemisahan tugas) tidak menghentikan
 * yang lain: dilewati dan dirinci di ringkasan, dengan alasan dari BE.
 */
export function DialogMassal({ buka, onBukaBerubah, mode, butir, onSelesai }: { buka: boolean; onBukaBerubah: (b: boolean) => void; mode: ModeMassal; butir: AdminQueueItem[]; onSelesai: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const [keputusan, setKeputusan] = React.useState<'DITINJAU' | 'DIABAIKAN'>('DITINJAU');
  const [alasan, setAlasan] = React.useState<AnomalyReason>('DATA_BENAR');
  const [ringkasan, setRingkasan] = React.useState<Ringkasan | null>(null);
  const [galat, setGalat] = React.useState<string | undefined>();

  React.useEffect(() => {
    if (buka) {
      setKeputusan('DITINJAU');
      setAlasan('DATA_BENAR');
      setRingkasan(null);
      setGalat(undefined);
    }
  }, [buka]);

  const dipakai = butir.filter((b) => (mode === 'ANOMALI' ? b.jenis === 'ANOMALI' : b.jenis === 'SETORAN_MENUNGGU'));
  const tidakBerlaku = butir.length - dipakai.length;
  const batas = 200;

  const jalan = useMutation({
    mutationFn: async (): Promise<Ringkasan> => {
      if (mode === 'ANOMALI') {
        const body: AdminAnomalyBulkInput = { items: dipakai.slice(0, batas).map(butirKeReview), action: keputusan, ...(keputusan === 'DIABAIKAN' ? { reason: alasan } : {}) };
        const h = await api<AdminAnomalyBulkResult>('/admin/anomalies/review-bulk', { method: 'POST', body });
        return { berhasil: h.berhasil, dilewati: h.hasil.filter((x) => !x.ok).map((x) => ({ id: x.refId, alasan: x.error ?? 'Tidak bisa diproses' })), kata: keputusan === 'DITINJAU' ? 'ditandai ditinjau' : 'diabaikan' };
      }
      const h = await api<HasilBulkSetoran>('/waste-transactions/bulk-status', { method: 'POST', body: { ids: dipakai.map((b) => b.refId) } });
      return { berhasil: h.verified, dilewati: h.results.filter((x): x is Extract<typeof x, { ok: false }> => !x.ok).map((x) => ({ id: x.id, alasan: x.message })), kata: 'diverifikasi' };
    },
    onSuccess: (r) => {
      setRingkasan(r);
      void qc.invalidateQueries({ queryKey: KUNCI_DAFTAR_ANTREAN });
      void qc.invalidateQueries({ queryKey: KUNCI_ANTREAN });
      if (r.berhasil > 0) tampilkanToastBerhasil(`${formatNumber(r.berhasil)} butir ${r.kata}`, r.dilewati.length ? `${formatNumber(r.dilewati.length)} dilewati.` : 'Tercatat di jejak audit.');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Aksi massal gagal. Coba lagi.'))
  });

  const nama = (id: string) => {
    const b = dipakai.find((x) => x.refId === id);
    return b ? `${b.ringkasan} · ${b.komunitasName ?? ''}` : id;
  };

  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={(b) => {
        onBukaBerubah(b);
        if (!b && ringkasan) onSelesai();
      }}
      judul={mode === 'ANOMALI' ? 'Tandai anomali' : 'Verifikasi setoran'}
      objek={`${formatNumber(dipakai.length)} butir dipilih`}
      labelBatal={ringkasan ? 'Selesai' : 'Batal'}
      labelSimpan={jalan.isPending ? 'Memproses…' : mode === 'ANOMALI' ? (keputusan === 'DITINJAU' ? 'Tandai ditinjau' : 'Abaikan') : 'Verifikasi'}
      onSimpan={() => (ringkasan ? onBukaBerubah(false) : jalan.mutate())}
      simpanNonaktif={dipakai.length === 0}
      sedangMemproses={jalan.isPending}
      galat={galat}
    >
      {ringkasan ? (
        <>
          <KotakDampak nada="daun" judul={`${formatNumber(ringkasan.berhasil)} butir ${ringkasan.kata}`}>
            {ringkasan.dilewati.length > 0 ? `${formatNumber(ringkasan.dilewati.length)} butir dilewati.` : 'Semua butir berhasil.'}
          </KotakDampak>
          {ringkasan.dilewati.length > 0 ? (
            <section aria-label="Butir dilewati" className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-r1-12 bg-krem-50 p-3">
              <h3 className="text-xs font-semibold text-tinta-700">Dilewati</h3>
              <ul className="flex flex-col gap-1">
                {ringkasan.dilewati.map((d) => (
                  <li key={d.id} className="text-xs text-tinta-900">
                    <span className="font-semibold">{nama(d.id)}</span>: {d.alasan}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <>
          <RingkasanDialog
            baris={[
              { label: 'Dipilih', nilai: `${formatNumber(dipakai.length)} butir` },
              ...(tidakBerlaku > 0 ? [{ label: 'Tidak berlaku', nilai: `${formatNumber(tidakBerlaku)} butir (jenis lain, dilewati)` }] : [])
            ]}
          />
          {mode === 'ANOMALI' ? (
            <>
              <Isian id="massal-keputusan" label="Keputusan">
                <PilihanIsian id="massal-keputusan" value={keputusan} onChange={(e) => setKeputusan(e.target.value as 'DITINJAU' | 'DIABAIKAN')}>
                  <option value="DITINJAU">Tandai ditinjau</option>
                  <option value="DIABAIKAN">Abaikan</option>
                </PilihanIsian>
              </Isian>
              {keputusan === 'DIABAIKAN' ? (
                <Isian id="massal-alasan" label="Alasan">
                  <PilihanIsian id="massal-alasan" value={alasan} onChange={(e) => setAlasan(e.target.value as AnomalyReason)}>
                    {ALASAN.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </PilihanIsian>
                </Isian>
              ) : null}
              {dipakai.length > batas ? <KotakDampak nada="kuning" judul={`Maksimal ${batas} butir`}>Hanya {batas} butir pertama yang diproses; ulangi untuk sisanya.</KotakDampak> : null}
            </>
          ) : (
            <KotakDampak nada="kuning" judul="Pemisahan tugas">
              Setoran yang tidak boleh diverifikasi akun ini (mis. dicatat oleh akun yang sama) atau yang statusnya sudah berubah dilewati, lalu dirinci setelahnya.
            </KotakDampak>
          )}
        </>
      )}
    </DialogFormulir>
  );
}
