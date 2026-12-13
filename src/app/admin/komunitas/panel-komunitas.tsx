'use client';

import Link from 'next/link';
import { formatDate, formatKg, formatNumber } from '@/lib/format';
import { REWARD_DISPLAY_LABEL, WASTE_FACILITY_LABEL } from '@/lib/labels';
import { KeadaanGagal, Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { VerificationStatus } from '@green-community/types';
import { kondisiKomunitas, pesanGalat, samarkanNomor, sedangMenunggu, useDataKomunitas, type BarisKomunitas } from './data';
import type { AksiKomunitas } from './dialog-aksi';

function Rincian({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-tinta-700">{label}</dt>
      <dd className="text-sm font-semibold text-tinta-900">{nilai || '—'}</dd>
    </div>
  );
}

/**
 * Panel samping komunitas (frame 264352): lencana kondisi, rincian profil, agregat periode (Bulan ini), Pengurus dan Petugas aktif,
 * lalu aksi (Lihat detail, Tangguhkan atau Pulihkan, Hapus untuk Super Admin). Semua aksi memakai dialog alasan wajib (DialogAksiKomunitas).
 */
export function PanelKomunitas({
  row,
  labelPeriode,
  superAdmin,
  onTutup,
  onAksi
}: {
  row: BarisKomunitas | null;
  labelPeriode: string;
  superAdmin: boolean;
  onTutup: () => void;
  onAksi: (a: AksiKomunitas) => void;
}) {
  if (!row) return null;
  return <Isi key={row.id} row={row} labelPeriode={labelPeriode} superAdmin={superAdmin} onTutup={onTutup} onAksi={onAksi} />;
}

function Isi({ row, labelPeriode, superAdmin, onTutup, onAksi }: { row: BarisKomunitas; labelPeriode: string; superAdmin: boolean; onTutup: () => void; onAksi: (a: AksiKomunitas) => void }) {
  const { detail, pengurus, petugas } = useDataKomunitas(row.id);
  const d = detail.data;
  const kondisi = kondisiKomunitas(row);
  const disetujui = row.verificationStatus === VerificationStatus.APPROVED;
  const aksi = (a: AksiKomunitas) => {
    onAksi(a);
  };
  const fasilitas = d?.facilities ?? [];
  const nomor = samarkanNomor(d?.contactPhone);

  return (
    <PanelSamping
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={row.name}
      keterangan={[row.kecamatan && `Kec. ${row.kecamatan}`, row.rewardDisplay ? REWARD_DISPLAY_LABEL[row.rewardDisplay] : null].filter(Boolean).join(' · ')}
      lencana={
        <div className="flex flex-wrap items-center gap-2">
          <Lencana varian={kondisi.varian}>{kondisi.label}</Lencana>
          {row.attention ? <Lencana varian="peringatan">Perlu perhatian</Lencana> : null}
        </div>
      }
      footer={
        <>
          {sedangMenunggu(row) ? (
            <Tombol onClick={() => aksi({ jenis: 'periksa', row })}>Periksa pendaftaran</Tombol>
          ) : disetujui ? (
            row.suspendedAt ? (
              <Tombol varian="sekunder" onClick={() => aksi({ jenis: 'pulihkan', row })}>
                Pulihkan…
              </Tombol>
            ) : (
              <Tombol varian="sekunder" onClick={() => aksi({ jenis: 'tangguhkan', row })}>
                Tangguhkan
              </Tombol>
            )
          ) : null}
          {superAdmin ? (
            <Tombol varian="bahayaGaris" onClick={() => aksi({ jenis: 'hapus', row })}>
              Hapus komunitas…
            </Tombol>
          ) : null}
          <Link
            href={`/admin/komunitas/${row.id}?dari=komunitas`}
            className="inline-flex h-11 items-center justify-center rounded-r1-12 bg-hutan-900 px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
          >
            Lihat detail
          </Link>
        </>
      }
    >
      {detail.isError ? (
        <KeadaanGagal judul="Profil komunitas gagal dimuat" keterangan={pesanGalat(detail.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void detail.refetch()} />
      ) : (
        <div className="flex flex-col gap-5">
          {d?.suspendedAt ? (
            <div className="flex flex-col gap-1 rounded-r1-12 bg-bahaya-100 p-3">
              <p className="text-sm font-bold text-bahaya-600">Ditangguhkan sejak {formatDate(d.suspendedAt)}</p>
              <p className="text-sm text-tinta-900">
                {d.suspendedByName ? `Oleh ${d.suspendedByName}. ` : ''}
                {d.suspensionReason ? `Alasan: ${d.suspensionReason}` : 'Tanpa alasan tercatat.'}
              </p>
            </div>
          ) : null}

          <section aria-label={`Ringkasan ${labelPeriode}`} className="grid grid-cols-3 gap-3 rounded-r1-12 bg-krem-50 p-4">
            <Rincian label={`Berat · ${labelPeriode}`} nilai={row.weightKg !== undefined ? `${formatKg(row.weightKg)} kg` : '—'} />
            <Rincian label={`Setoran · ${labelPeriode}`} nilai={row.depositCount !== undefined ? formatNumber(row.depositCount) : '—'} />
            <Rincian label="Anggota" nilai={formatNumber(row.memberCount)} />
            <Rincian label="Menunggu verifikasi" nilai={row.pendingCount !== undefined ? formatNumber(row.pendingCount) : '—'} />
            <Rincian label="Menunggu lebih dari 48 jam" nilai={row.pendingOlderThan48h !== undefined ? formatNumber(row.pendingOlderThan48h) : '—'} />
            <Rincian label="Staf aktif" nilai={row.noActiveStaff ? 'Tidak ada' : 'Ada'} />
          </section>

          {!d ? (
            <p role="status" className="text-sm text-tinta-700">
              Memuat profil…
            </p>
          ) : (
            <dl className="flex flex-col gap-4">
              <Rincian label="Narahubung" nilai={[d.contactName, nomor ? `${nomor} (disamarkan)` : null].filter(Boolean).join(' · ')} />
              <Rincian label="Alamat" nilai={[d.address, [d.kelurahan, d.kecamatan && `Kec. ${d.kecamatan}`].filter(Boolean).join(', ')].filter(Boolean).join(', ')} />
              <Rincian label="Fasilitas pengolahan" nilai={fasilitas.length ? fasilitas.map((f) => WASTE_FACILITY_LABEL[f] ?? f).join(', ') : 'Belum dipilih'} />
              <Rincian label="Pengurus" nilai={pengurus.length ? pengurus.map((m) => m.user.name).join(', ') : 'Belum ada Pengurus aktif'} />
              <Rincian label="Petugas" nilai={petugas.length ? petugas.map((m) => m.user.name).join(', ') : 'Belum ada Petugas aktif'} />
              <Rincian label="Terdaftar" nilai={formatDate(row.createdAt)} />
            </dl>
          )}
        </div>
      )}
    </PanelSamping>
  );
}
