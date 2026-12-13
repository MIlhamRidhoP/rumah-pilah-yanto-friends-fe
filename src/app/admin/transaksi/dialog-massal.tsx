'use client';

import { useEffect, useState } from 'react';
import { DialogFormulir, KotakDampak, RingkasanDialog } from '@/components/admin-1';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatNumber } from '@/lib/format';
import type { WasteTransactionSummary } from '@green-community/types';
import { labelVerifikasiOleh, type HasilVerifikasiMassal } from './helpers';

/**
 * Dialog verifikasi massal Admin (frame 274342). POST /waste-transactions/bulk-status { ids, status: 'VERIFIED' } (maks 100).
 * Keputusan A3-D1: setoran yang terkena pemisahan tugas (verifikasiOleh terisi) DILEWATI BE dan harus diverifikasi satu per satu
 * dengan alasan; ringkasan menampilkan yang berhasil, dilewati (beserta alasan), dan gagal. Pengurus diberi satu notifikasi ringkas.
 */
export function DialogVerifikasiMassal({
  buka,
  onBukaBerubah,
  terpilih,
  onSelesai
}: {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  terpilih: WasteTransactionSummary[];
  onSelesai: (hasil: HasilVerifikasiMassal) => void;
}) {
  const api = useApi();
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | undefined>();
  const [hasil, setHasil] = useState<HasilVerifikasiMassal | null>(null);

  useEffect(() => {
    if (buka) {
      setProses(false);
      setGalat(undefined);
      setHasil(null);
    }
  }, [buka]);

  // Hanya yang menunggu verifikasi yang dikirim; sisanya tidak berlaku (dihitung supaya jelas bagi Admin).
  const menunggu = terpilih.filter((t) => t.status === 'SUBMITTED');
  const tidakBerlaku = terpilih.length - menunggu.length;
  const kena = menunggu.filter((t) => t.verifikasiOleh);
  const nama = (id: string) => {
    const t = terpilih.find((x) => x.id === id);
    return t ? `${t.anggotaName ?? 'Lapor mandiri'} · ${t.komunitasName}` : id;
  };

  const tutup = (b: boolean) => {
    if (!b && hasil) onSelesai(hasil);
    onBukaBerubah(b);
  };

  const jalankan = async () => {
    setProses(true);
    setGalat(undefined);
    try {
      const h = await api<HasilVerifikasiMassal>('/waste-transactions/bulk-status', { method: 'POST', body: { ids: menunggu.map((t) => t.id), status: 'VERIFIED' } });
      setHasil(h);
    } catch (err) {
      setGalat(err instanceof ApiError && err.message ? err.message : 'Verifikasi massal gagal. Coba lagi.');
    } finally {
      setProses(false);
    }
  };

  return (
    <DialogFormulir
      buka={buka}
      onBukaBerubah={tutup}
      judul={hasil ? 'Verifikasi massal selesai' : `Verifikasi ${formatNumber(menunggu.length)} setoran?`}
      objek={`${formatNumber(terpilih.length)} setoran dipilih`}
      labelBatal={hasil ? 'Selesai' : 'Batal'}
      labelSimpan={proses ? 'Memproses…' : hasil ? 'Tutup' : `Verifikasi ${formatNumber(menunggu.length)}`}
      onSimpan={() => (hasil ? tutup(false) : void jalankan())}
      simpanNonaktif={menunggu.length === 0}
      sedangMemproses={proses}
      galat={galat}
    >
      {hasil ? (
        <>
          <KotakDampak nada="daun" judul={`${formatNumber(hasil.ringkasan.berhasil)} setoran diverifikasi`}>
            {hasil.ringkasan.dilewati.length + hasil.ringkasan.gagal.length > 0
              ? `${formatNumber(hasil.ringkasan.dilewati.length)} dilewati, ${formatNumber(hasil.ringkasan.gagal.length)} gagal. Pengurus komunitas diberi satu pemberitahuan ringkas; tercatat di jejak audit.`
              : 'Semua setoran berhasil. Pengurus komunitas diberi satu pemberitahuan ringkas; tercatat di jejak audit.'}
          </KotakDampak>
          {hasil.ringkasan.dilewati.length > 0 ? (
            <section aria-label="Setoran dilewati" className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-r1-12 bg-krem-50 p-3">
              <h3 className="text-xs font-semibold text-tinta-700">Dilewati (verifikasi satu per satu dengan alasan)</h3>
              <ul className="flex flex-col gap-1">
                {hasil.ringkasan.dilewati.map((d) => (
                  <li key={d.id} className="text-xs text-tinta-900">
                    <span className="font-semibold">{nama(d.id)}</span>: {d.alasan}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {hasil.ringkasan.gagal.length > 0 ? (
            <section aria-label="Setoran gagal" className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-r1-12 bg-bahaya-100 p-3">
              <h3 className="text-xs font-semibold text-bahaya-600">Gagal</h3>
              <ul className="flex flex-col gap-1">
                {hasil.ringkasan.gagal.map((d) => (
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
              { label: 'Akan diverifikasi', nilai: `${formatNumber(menunggu.length - kena.length)} setoran` },
              ...(kena.length > 0
                ? [{ label: 'Akan dilewati', nilai: `${formatNumber(kena.length)} setoran (pemisahan tugas: ${[...new Set(kena.map((t) => labelVerifikasiOleh(t.verifikasiOleh)))].join(', ')})` }]
                : []),
              ...(tidakBerlaku > 0 ? [{ label: 'Tidak berlaku', nilai: `${formatNumber(tidakBerlaku)} setoran bukan berstatus menunggu` }] : [])
            ]}
          />
          <KotakDampak nada="kuning" judul="Dampak">
            Poin dan tabungan anggota bertambah sesuai aturan, dan tidak bisa ditolak lagi setelahnya. Setoran yang terkena pemisahan tugas dilewati; verifikasi satu per satu dengan alasan. Pengurus komunitas diberi satu pemberitahuan ringkas. Maksimal 100 setoran.
          </KotakDampak>
        </>
      )}
    </DialogFormulir>
  );
}
