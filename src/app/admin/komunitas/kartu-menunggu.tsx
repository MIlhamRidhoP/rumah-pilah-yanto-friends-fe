'use client';

import { useState } from 'react';
import { formatDate, formatNumber } from '@/lib/format';
import { VERIFICATION_STATUS_LABEL } from '@/lib/labels';
import { Lencana, Tombol } from '@/components/admin-1';
import { VerificationStatus } from '@green-community/types';
import { labelUmur, umurHari, type BarisKomunitas } from './data';
import type { AksiKomunitas } from './dialog-aksi';

/**
 * Kartu Menunggu verifikasi (node 154376): kartu putih radius 20, padding 20, gap 16; pendaftaran dua kolom gap 16,
 * tiap pendaftaran radius 16, garis krem/200, padding 16, gap 12. Setujui baru aktif setelah data diperiksa di dialog Periksa.
 */
const PER_HALAMAN = 4;

/**
 * `total` = jumlah dari server (PENDING + REVIEW, sama dengan lencana sidebar); `baris` = yang sudah dimuat (terbaru dulu).
 * Daftar dipaginasi per 4 kartu; bila yang dimuat kurang dari total, "Lihat semua" membuka tabel tersaring status Menunggu.
 */
export function KartuMenungguVerifikasi({
  baris,
  total,
  onAksi,
  onLihatSemua
}: {
  baris: BarisKomunitas[];
  total: number;
  onAksi: (a: AksiKomunitas) => void;
  onLihatSemua: () => void;
}) {
  const [halaman, setHalaman] = useState(1);
  if (baris.length === 0) return null;
  // Terbaru dulu (audit L10/M9): pendaftaran baru tidak tersembunyi di halaman belakang.
  const urutSemua = [...baris].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const jumlahHalaman = Math.max(1, Math.ceil(urutSemua.length / PER_HALAMAN));
  const hal = Math.min(halaman, jumlahHalaman);
  const mulai = (hal - 1) * PER_HALAMAN;
  const urut = urutSemua.slice(mulai, mulai + PER_HALAMAN);
  return (
    <section aria-label="Pendaftaran menunggu verifikasi" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-center gap-[10px]">
        <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Menunggu verifikasi</h2>
        <Lencana varian="peringatan">{formatNumber(Math.max(total, baris.length))} pendaftaran</Lencana>
      </div>
      {total > baris.length ? (
        <p role="status" className="rounded-r1-12 bg-kuning-100 px-3 py-2 text-sm font-semibold text-kuning-900">
          Menampilkan {formatNumber(baris.length)} dari {formatNumber(total)} pendaftaran (batas muat 200 per status); saring di tabel.
        </p>
      ) : null}
      <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {urut.map((k) => {
          const umur = umurHari(k.createdAt);
          const lama = umur >= 2;
          const ditinjau = k.verificationStatus === VerificationStatus.REVIEW;
          return (
            <li key={k.id} className="flex flex-col gap-3 rounded-[16px] border border-krem-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="min-w-0 truncate text-base font-bold text-hutan-900">{k.name}</h3>
                <Lencana varian={lama ? 'bahaya' : 'netral'} className={lama ? undefined : 'text-tinta-700'}>
                  {ditinjau ? VERIFICATION_STATUS_LABEL.REVIEW : 'Menunggu'} · {labelUmur(umur)}
                </Lencana>
              </div>
              <p className="text-xs text-tinta-700">
                {k.contactName ? `Pendaftar: ${k.contactName} · ` : ''}Diajukan {formatDate(k.createdAt)}
              </p>
              <p className="text-sm text-tinta-900">Kec. {k.kecamatan}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Tombol onClick={() => onAksi({ jenis: 'periksa', row: k })}>Periksa pendaftaran</Tombol>
                <Tombol varian="nonaktif" aria-describedby={`ket-setujui-${k.id}`}>
                  Setujui…
                </Tombol>
                <div className="flex-1" />
                <Tombol varian="bahayaGaris" onClick={() => onAksi({ jenis: 'tolak', row: k })} aria-label={`Tolak pendaftaran ${k.name}`}>
                  Tolak
                </Tombol>
              </div>
              <p id={`ket-setujui-${k.id}`} className="text-xs text-tinta-700">
                Setujui aktif setelah data diperiksa, lalu minta konfirmasi.
              </p>
            </li>
          );
        })}
      </ul>
      {jumlahHalaman > 1 || total > baris.length ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-tinta-700" aria-live="polite">
            Menampilkan {mulai + 1}-{mulai + urut.length} dari {formatNumber(Math.max(total, baris.length))} pendaftaran
          </p>
          <div className="flex items-center gap-2">
            {jumlahHalaman > 1 ? (
              <>
                <Tombol varian="sekunder" disabled={hal <= 1} onClick={() => setHalaman(hal - 1)}>
                  Sebelumnya
                </Tombol>
                <Tombol varian="sekunder" disabled={hal >= jumlahHalaman} onClick={() => setHalaman(hal + 1)}>
                  Berikutnya
                </Tombol>
              </>
            ) : null}
            {total > baris.length ? <Tombol varian="sekunder" onClick={onLihatSemua}>Lihat semua ({formatNumber(total)})</Tombol> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
