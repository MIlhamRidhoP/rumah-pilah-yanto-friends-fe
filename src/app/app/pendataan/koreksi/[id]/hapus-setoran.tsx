'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AksiBawah1,
  AppBarDetail1,
  Banner1,
  BarisRincian1,
  DialogAlasan1,
  KartuHasil1,
  KartuPerubahan1,
  KartuSetoranKoreksi1,
  KartuTeks1,
  KeadaanGagal1,
  MemuatBaris1,
  Tombol1
} from '@/components/pwa-1';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { depositDate } from '@/lib/contribution';
import { formatDate } from '@/lib/format';
import { invalidateDomainsKecuali } from '@/lib/query-keys';
import { wasteTypeLabel } from '@/lib/labels';
import type { WasteTransactionSummary } from '@green-community/types';
import { barisDampakHapus, keteranganModeSetoran, kg2, poin, rp, tanggalHari, type PratinjauHapus } from './pratinjau';

const ALASAN_MAKS = 300;

/**
 * Hapus setoran terverifikasi (Pengurus 1.0 section 82303: Hapus konfirmasi 87161, Hapus berhasil 87607, Hapus ditolak saldo minus 86509,
 * Terkunci 86817). GET /waste-transactions/:id/delete/preview lalu DELETE /waste-transactions/:id dengan body { reason } (wajib di UI, maks 300).
 * 403 hapus tidak diizinkan (BE baru): pesan BE tampil di banner, tombol Hapus diganti "Kembali ke rincian".
 */
export function HapusSetoran({ tx, peranLabel, onTerhapus }: { tx: WasteTransactionSummary & { lines: { material: string }[] }; peranLabel: string; onTerhapus?: () => void }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [dialog, setDialog] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [galatDilarang, setGalatDilarang] = useState(false);
  const [hasil, setHasil] = useState<{ alasan: string; pratinjau: PratinjauHapus } | null>(null);

  const nama = tx.anggotaName ?? 'Tanpa nama anggota';
  const namaKode = tx.memberCode ? `${nama} · ${tx.memberCode}` : nama;
  const kode = tx.lineCodes?.length === 1 ? tx.lineCodes[0] : undefined;
  const jenis = tx.lines.length === 1 ? tx.lines[0].material : wasteTypeLabel(tx);
  const ringkas = `${kg2(tx.totalWeightKg)} kg · ${tanggalHari(depositDate(tx))}`;
  const kembali = () => router.push('/app/verifikasi');

  const pratinjau = useQuery({
    queryKey: ['hapus-pratinjau', tx.id],
    queryFn: () => api<PratinjauHapus>(`/waste-transactions/${tx.id}/delete/preview`),
    retry: false,
    staleTime: 0
  });
  const p = pratinjau.data;
  // Mode imbalan SETORAN saat dicatat (BE menghitung dampak dengan mode ini): dipakai konsisten di pratinjau dan dialog konfirmasi.
  // Bila beda dari mode komunitas kini, ada keterangan kecil.
  const komunitasDetail = useKomunitasDetail(tx.komunitasId);
  const mode = tx.rewardDisplay ?? p?.rewardDisplay ?? komunitasDetail.data?.rewardDisplay;
  const ketModeSetoran = keteranganModeSetoran(mode, komunitasDetail.data?.rewardDisplay);

  const hapus = useMutation({
    mutationFn: (alasan: string) => api(`/waste-transactions/${tx.id}`, { method: 'DELETE', body: { reason: alasan } }),
    onSuccess: (_d, alasan) => {
      // Layar sukses dibangun dari pratinjau yang disimpan SEBELUM hapus; detail setoran ini tidak diambil ulang (sudah 404, audit L2).
      if (p) setHasil({ alasan, pratinjau: p });
      onTerhapus?.();
      void invalidateDomainsKecuali(queryClient, 'setoran', ['waste-transaction-detail', tx.id]);
      setDialog(false);
    },
    onError: (err) => {
      setDialog(false);
      setGalat(err instanceof ApiError ? err.message : 'Gagal menghapus setoran');
      setGalatDilarang(err instanceof ApiError && err.status === 403);
      void pratinjau.refetch();
    }
  });

  if (hasil) {
    const baris = barisDampakHapus(hasil.pratinjau, nama, mode);
    return (
      <>
        <AppBarDetail1 judul="Hapus setoran" tanpaKembali />
        <div className="px-4 pt-2">
          <KartuHasil1
            varian="sukses"
            judul="Setoran sudah dihapus"
            keterangan={`Dihapus oleh ${session?.user?.name ?? 'Anda'} · ${peranLabel} · ${formatDate(new Date())}. Alasan: ${hasil.alasan}`}
            aksi={<Tombol1 onClick={kembali}>Selesai</Tombol1>}
          >
            <div className="flex flex-col gap-2">
              <BarisRincian1 label="Anggota">{nama}</BarisRincian1>
              {tx.memberCode ? <BarisRincian1 label="Kode">{tx.memberCode}</BarisRincian1> : null}
              <BarisRincian1 label="Setoran">
                <span className="inline-flex items-center gap-2">
                  {kode ? (
                    <span className="shrink-0 rounded-lg bg-krem-200 px-2.5 py-1 text-sm font-bold leading-[17px] text-tinta-900">{kode}</span>
                  ) : null}
                  {`${jenis} · ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(depositDate(tx))}`}
                </span>
              </BarisRincian1>
              <BarisRincian1 label="Berat">{kg2(tx.totalWeightKg)} kg &rarr; dihapus</BarisRincian1>
              {baris.map((b) => (
                <BarisRincian1
                  key={b.label}
                  // 87607: pada hasil, baris disebut "Nilai setoran" dan "Poin anggota" (bukan "ditarik").
                  label={b.label === 'Nilai ditarik' ? 'Nilai setoran' : b.label === 'Poin ditarik' ? 'Poin anggota' : b.label}
                >
                  {b.sesudah !== undefined ? `${b.sebelum} → ${b.sesudah}` : b.nilai}
                </BarisRincian1>
              ))}
            </div>
          </KartuHasil1>
        </div>
      </>
    );
  }

  if (pratinjau.isLoading) {
    return (
      <>
        <AppBarDetail1 judul="Hapus setoran" onKembali={kembali} />
        <div className="px-4">
          <MemuatBaris1 label="Memuat dampak hapus" jumlah={3} tinggi={96} />
        </div>
      </>
    );
  }
  if (pratinjau.isError || !p) {
    return (
      <>
        <AppBarDetail1 judul="Hapus setoran" onKembali={kembali} />
        <div className="px-4">
          <KeadaanGagal1
            judul="Dampak hapus belum bisa dimuat"
            keterangan={
              pratinjau.error instanceof ApiError ? pratinjau.error.message : 'Data setoran tidak hilang. Coba lagi sebentar lagi.'
            }
            onCobaLagi={() => void pratinjau.refetch()}
          />
        </div>
      </>
    );
  }

  const terkunci = p.blockers.length > 0;
  const ditolak = !terkunci && p.wouldBeRejected !== null;
  const baris = barisDampakHapus(p, nama, mode);

  return (
    <>
      <AppBarDetail1 judul="Hapus setoran" onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4 pb-4 pt-4">
        <KartuSetoranKoreksi1 keterangan="" nama={namaKode} jenis={jenis} kode={kode} ringkas={ringkas} />

        {terkunci ? (
          <>
            {/* Terkunci (node 86817): pesan BE apa adanya. */}
            <Banner1 varian="galat">
              Setoran ini tidak bisa dihapus.
              {p.blockers.map((b) => (
                <span key={b.code} className="mt-1 block font-semibold">
                  {b.message}
                </span>
              ))}
            </Banner1>
            <KartuTeks1 judul="Setoran terkunci bila">
              <ol className="list-decimal pl-5">
                <li>Uang setoran sudah ditandai dibayar. Batalkan penanda dibayar dulu.</li>
                <li>Setoran sudah masuk setoran ke bank sampah. Batalkan setoran itu dulu.</li>
              </ol>
            </KartuTeks1>
          </>
        ) : (
          <>
            {/* Hapus ditolak saldo minus (node 86509): wouldBeRejected dari BE. */}
            {ditolak ? <Banner1 varian="galat">{p.wouldBeRejected?.message}</Banner1> : null}
            {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
            {baris.length > 0 ? <KartuPerubahan1 judul="Yang akan berubah bila dihapus" baris={baris} /> : null}
            {baris.length > 0 && ketModeSetoran ? <p className="px-1 text-xs text-tinta-500">{ketModeSetoran}</p> : null}
            {ditolak ? (
              <KartuTeks1 judul="Cara memperbaiki">
                Koreksi sebagian: kurangi berat setoran lewat Koreksi supaya saldo anggota tidak minus, atau tunggu saldo anggota cukup.
              </KartuTeks1>
            ) : (
              <Banner1 varian="info">
                Setoran dihapus dan hilang dari daftar, laporan, dan peringkat. Anggota menerima pemberitahuan.
              </Banner1>
            )}
          </>
        )}
      </div>

      <AksiBawah1>
        {terkunci || galatDilarang ? (
          <Tombol1 onClick={kembali}>Kembali ke rincian</Tombol1>
        ) : ditolak ? (
          <>
            <Tombol1 varian="garis" onClick={kembali} className="flex-1 px-2">
              Batal
            </Tombol1>
            <Tombol1 onClick={() => router.replace(`/app/pendataan/koreksi/${tx.id}`)} className="flex-1 px-2">
              Koreksi sebagian
            </Tombol1>
          </>
        ) : (
          <>
            <Tombol1 varian="garis" onClick={kembali} className="flex-1 px-2">
              Batal
            </Tombol1>
            <Tombol1 varian="bahaya" onClick={() => setDialog(true)} className="flex-1 px-2">
              Hapus setoran
            </Tombol1>
          </>
        )}
      </AksiBawah1>

      <DialogAlasan1
        buka={dialog}
        onTutup={() => setDialog(false)}
        judul="Hapus setoran ini?"
        isi={[
          'Setoran dihapus dan hilang dari daftar, laporan, dan peringkat.',
          baris.length > 0
            ? `${showsRupiah(mode) && showsPoints(mode) ? 'Poin dan saldo' : showsPoints(mode) ? 'Poin' : 'Saldo'} ${nama} ditarik: ${[showsPoints(mode) && p.points > 0 ? poin(-p.points) : null, showsRupiah(mode) && p.savings.balanceBefore !== null && p.savings.balanceAfter !== null ? rp(p.savings.balanceAfter - p.savings.balanceBefore) : null].filter(Boolean).join(' dan ') || 'tidak ada perubahan saldo'}.`
            : null
        ]
          .filter(Boolean)
          .join(' ')}
        labelField="Alasan hapus"
        placeholder="Mis. setoran ganda, sudah tercatat di sesi yang sama"
        maksimum={ALASAN_MAKS}
        labelAksi="Ya, hapus"
        aksiPadat
        sibuk={hapus.isPending}
        onKirim={(alasan) => hapus.mutate(alasan)}
      />
    </>
  );
}
