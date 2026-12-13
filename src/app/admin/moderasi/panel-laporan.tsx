'use client';

import { useEffect, useState } from 'react';
import { Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { formatDateTime } from '@/lib/format';
import { Segmen } from '../hadiah/segmen';
import { LABEL_JENIS, labelUmur, type DetailPostingan, type ItemAntrean } from './data';

export const labelPemutus = (i: ItemAntrean) => (i.reviewedByRole ? 'Admin' : 'Pengurus');

/** Teks status di lencana tabel dan panel: Menunggu, Dibiarkan, atau Disembunyikan · Pengurus|Admin. */
export function LencanaStatusLaporan({ item }: { item: ItemAntrean }) {
  if (item.status === 'PENDING') return <Lencana varian="peringatan">Menunggu</Lencana>;
  if (item.status === 'APPROVED') return <Lencana varian="sukses">Dibiarkan</Lencana>;
  return <Lencana varian="bahaya">{`Disembunyikan · ${labelPemutus(item)}`}</Lencana>;
}

function Baris({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <dt className="w-[110px] shrink-0 text-[13px] text-tinta-700">{label}</dt>
      <dd className="min-w-0 flex-1 break-words font-semibold text-tinta-900">{nilai}</dd>
    </div>
  );
}

/**
 * Panel samping laporan (frame 285312 Laporan dan 285901 Disembunyikan): tab Laporan dan Riwayat keputusan, aksi Biarkan tayang atau
 * Sembunyikan (menunggu), Pulihkan komentar (komentar yang disembunyikan), dan navigasi antar laporan di halaman.
 */
export function PanelLaporan({
  item,
  detailPost,
  navigasi,
  sibuk,
  galat,
  onTutup,
  onBiarkan,
  onSembunyikan,
  onPulihkan,
  onLihatPostingan
}: {
  item: ItemAntrean | null;
  detailPost?: DetailPostingan;
  navigasi: { posisi: string; onSebelumnya?: () => void; onBerikutnya?: () => void };
  sibuk: boolean;
  galat?: string;
  onTutup: () => void;
  onBiarkan: (i: ItemAntrean) => void;
  onSembunyikan: (i: ItemAntrean) => void;
  onPulihkan: (i: ItemAntrean) => void;
  onLihatPostingan: (id: string) => void;
}) {
  const [tab, setTab] = useState('laporan');
  const id = item?.id;
  useEffect(() => {
    setTab('laporan');
  }, [id]);

  const diputus = item ? item.status !== 'PENDING' : false;
  const jumlahRiwayat = diputus ? 1 : 0;
  const konten = detailPost?.content ?? item?.preview.snippet ?? null;
  const judul = item ? (item.preview.snippet ?? `${LABEL_JENIS[item.targetType]} tidak ditemukan`) : '';

  return (
    <PanelSamping
      buka={Boolean(item)}
      onBukaBerubah={(b) => {
        if (!b) onTutup();
      }}
      judul={judul.length > 60 ? `${judul.slice(0, 60)}…` : judul}
      keterangan={item ? `${LABEL_JENIS[item.targetType]} · ${item.komunitasName ?? 'Tanpa komunitas'}` : undefined}
      lencana={
        item ? (
          <div className="flex flex-wrap gap-2">
            <Lencana varian="netral">{LABEL_JENIS[item.targetType]}</Lencana>
            {item.status === 'PENDING' ? <Lencana varian="peringatan">{`Menunggu · ${labelUmur(item.createdAt).toLowerCase()}`}</Lencana> : <LencanaStatusLaporan item={item} />}
          </div>
        ) : undefined
      }
      footer={
        item ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Tombol varian="sekunder" className="px-3" disabled={!navigasi.onSebelumnya} onClick={navigasi.onSebelumnya}>
                Sebelumnya
              </Tombol>
              <Tombol varian="sekunder" className="px-3" disabled={!navigasi.onBerikutnya} onClick={navigasi.onBerikutnya}>
                Berikutnya
              </Tombol>
            </div>
            <p className="text-[13px] text-tinta-700" aria-live="polite">
              {navigasi.posisi}
            </p>
          </div>
        ) : undefined
      }
    >
      {item ? (
        <div className="flex flex-col gap-4">
          <Segmen
            label="Bagian panel"
            opsi={[
              { id: 'laporan', label: 'Laporan' },
              { id: 'riwayat', label: `Riwayat keputusan (${jumlahRiwayat})` }
            ]}
            nilai={tab}
            onUbah={setTab}
          />

          {tab === 'laporan' ? (
            <>
              <dl className="flex flex-col gap-3">
                <Baris label="Komunitas" nilai={item.komunitasName ?? 'Tanpa komunitas'} />
                <Baris label="Pelapor" nilai={`${item.reporterName ?? 'Tidak diketahui'} · ${formatDateTime(item.createdAt)}`} />
                <Baris label="Alasan pelapor" nilai={item.reportReason?.trim() || 'Tanpa alasan'} />
                {item.targetType === 'COMMENT' ? (
                  <Baris label="Postingan induk" nilai={item.parentPostSnippet ? `${item.parentPostSnippet}` : 'Tidak ditemukan'} />
                ) : null}
                <Baris label="Penulis" nilai={item.preview.authorName ?? 'Tidak diketahui'} />
              </dl>
              <section aria-label="Konten yang dilaporkan" className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-4">
                <h3 className="text-sm font-bold text-hutan-900">Konten yang dilaporkan</h3>
                <p className="whitespace-pre-wrap break-words text-[13px] text-tinta-900">
                  {konten ?? 'Konten tidak ditemukan (mungkin sudah dihapus permanen).'}
                  {item.status === 'PENDING' ? ' Konten ini tayang sampai diputuskan.' : ''}
                </p>
              </section>
            </>
          ) : (
            <section aria-label="Riwayat keputusan" className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-4">
              <h3 className="text-sm font-bold text-hutan-900">Riwayat keputusan</h3>
              {diputus ? (
                <p className="text-[13px] text-tinta-900">
                  {item.reviewedAt ? formatDateTime(item.reviewedAt) : 'Waktu tidak tercatat'} ·{' '}
                  {item.reviewedByName ? `${item.reviewedByName} (${labelPemutus(item)})` : labelPemutus(item)}{' '}
                  {item.status === 'REMOVED' ? 'menyembunyikan' : 'membiarkan tayang'}.
                  {item.targetType === 'POST' && item.status === 'REMOVED' && detailPost?.moderationReason ? ` Alasan baku: ${detailPost.moderationReason}.` : ''}
                </p>
              ) : (
                <p className="text-[13px] text-tinta-900">
                  Belum ada keputusan. Setelah diputuskan, nama pemutus, tanggal, dan alasan tampil di sini. Alasan baku wajib saat menyembunyikan; penulis diberi tahu.
                </p>
              )}
            </section>
          )}

          {galat ? (
            <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
              {galat}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3 [&>button]:min-w-0 [&>button]:flex-1">
            {item.status === 'PENDING' ? (
              <>
                <Tombol disabled={sibuk} onClick={() => onBiarkan(item)}>
                  Biarkan tayang
                </Tombol>
                {item.targetType === 'RATING' ? null : (
                  <Tombol varian="bahayaGaris" disabled={sibuk} onClick={() => onSembunyikan(item)}>
                    Sembunyikan…
                  </Tombol>
                )}
              </>
            ) : null}
            {item.status === 'REMOVED' && item.targetType === 'COMMENT' ? (
              <Tombol disabled={sibuk} onClick={() => onPulihkan(item)}>
                Pulihkan komentar…
              </Tombol>
            ) : null}
            {item.targetType === 'POST' ? (
              <Tombol varian="sekunder" onClick={() => onLihatPostingan(item.targetId)}>
                Lihat postingan
              </Tombol>
            ) : null}
          </div>
          <p className="text-xs text-tinta-700">
            {item.status === 'PENDING'
              ? item.targetType === 'RATING'
                ? 'Penilaian tidak punya status sembunyi di server; laporan hanya bisa ditutup dengan membiarkannya tayang.'
                : 'Sembunyikan wajib memilih alasan baku dan penulis diberi tahu. Keputusan dicatat dengan nama pemutus.'
              : item.status === 'REMOVED' && item.targetType === 'COMMENT'
                ? 'Pulihkan dicatat di jejak audit. Komentar tayang kembali di postingan induk.'
                : 'Keputusan sudah diambil dan tercatat di jejak audit.'}
          </p>
        </div>
      ) : null}
    </PanelSamping>
  );
}
