'use client';

import { formatDate, formatKg, formatNumber } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import { REWARD_DISPLAY_LABEL, TRANSACTION_STATUS_LABEL, WASTE_FACILITY_LABEL, wasteTypeLabel } from '@/lib/labels';
import { KartuRingkasan, Lencana } from '@/components/admin-1';
import { useDataKomunitas, useSetoranTerbaru, pesanGalat, samarkanNomor } from '../data';
import type { DetailAdmin } from './data';

const STATUS_SETORAN: Record<string, 'peringatan' | 'sukses' | 'bahaya' | 'nonaktif'> = { SUBMITTED: 'peringatan', VERIFIED: 'sukses', REJECTED: 'bahaya', DRAFT: 'nonaktif' };

function Baris({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-tinta-700">{label}</dt>
      <dd className="text-sm font-semibold text-tinta-900">{nilai || '—'}</dd>
    </div>
  );
}

/** Tab Ringkasan (frame 265738): kartu agregat Bulan ini, perhatian, profil, staf, ambang anomali efektif, setoran terbaru. */
export function TabRingkasan({ d }: { d: DetailAdmin }) {
  const r = d.ringkasan;
  const { anggota, pengurus, petugas } = useDataKomunitas(d.id);
  // Jumlah Pengurus/Petugas: dari BE bila ada; kalau tidak, dari daftar anggota hanya bila berhasil dimuat (gagal/403 jangan tampil 0 yang salah).
  const jumlahPengurus = d.pengurusCount ?? (anggota.isSuccess ? pengurus.length : undefined);
  const jumlahPetugas = d.petugasCount ?? (anggota.isSuccess ? petugas.length : undefined);
  const setoran = useSetoranTerbaru(d.id, 5);
  const a = d.anomalyEffective;
  const fasilitas = d.facilities ?? [];
  const perhatian: string[] = [];
  if (r?.noActiveStaff) perhatian.push('Tidak ada Pengurus atau Petugas aktif.');
  if (r && r.pendingOlderThan48h > 0) perhatian.push(`${formatNumber(r.pendingOlderThan48h)} setoran menunggu verifikasi lebih dari 48 jam.`);
  if (d.suspendedAt) perhatian.push(`Ditangguhkan sejak ${formatDate(d.suspendedAt)}.`);

  return (
    <>
      <div className="flex flex-wrap items-start gap-6">
        <KartuRingkasan nada="gelap" judul="Berat · Bulan ini" nilai={r ? `${formatKg(r.weightKg)} kg` : '—'} keterangan={r ? labelPeriode(r.period.dateFrom.slice(0, 10), r.period.dateTo.slice(0, 10)) : undefined} />
        <KartuRingkasan judul="Setoran · Bulan ini" nilai={r ? formatNumber(r.depositCount) : '—'} keterangan="menunggu dan terverifikasi" />
        <KartuRingkasan judul="Menunggu verifikasi" nilai={r ? formatNumber(r.pendingCount) : '—'} keterangan={r ? `${formatNumber(r.pendingOlderThan48h)} lebih dari 48 jam` : undefined} />
        <KartuRingkasan judul="Anggota" nilai={formatNumber(d.memberCount)} keterangan={jumlahPengurus !== undefined && jumlahPetugas !== undefined ? `${formatNumber(jumlahPengurus)} Pengurus, ${formatNumber(jumlahPetugas)} Petugas` : undefined} />
      </div>

      {perhatian.length > 0 ? (
        <section aria-label="Perlu perhatian" className="flex flex-col gap-2 rounded-r1-20 bg-kuning-100 p-5">
          <h2 className="text-base font-bold text-hutan-900">Perlu perhatian</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-tinta-900">
            {perhatian.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {d.suspensionReason ? <p className="text-sm text-tinta-900">Alasan penangguhan: {d.suspensionReason}</p> : null}
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-label="Profil komunitas" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-5">
          <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Profil</h2>
          <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Baris label="Narahubung" nilai={[d.contactName, samarkanNomor(d.contactPhone)].filter(Boolean).join(' · ')} />
            <Baris label="Alamat" nilai={[d.address, d.kelurahan, d.kecamatan && `Kec. ${d.kecamatan}`].filter(Boolean).join(', ')} />
            <Baris label="Mode imbalan" nilai={REWARD_DISPLAY_LABEL[d.rewardDisplay] ?? d.rewardDisplay} />
            <Baris label="Terdaftar" nilai={formatDate(d.createdAt)} />
            <Baris label="Fasilitas pengolahan" nilai={fasilitas.length ? fasilitas.map((f) => WASTE_FACILITY_LABEL[f] ?? f).join(', ') : 'Belum dipilih'} />
            <Baris label="Koordinat" nilai={d.lat != null && d.lng != null ? `${d.lat}, ${d.lng}` : 'Belum ada'} />
          </dl>
          {d.description ? <p className="text-sm text-tinta-900">{d.description}</p> : null}
        </section>

        <section aria-label="Staf dan ambang anomali" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-5">
          <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Staf dan ambang anomali</h2>
          <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Baris label="Pengurus" nilai={!anggota.isSuccess ? (anggota.isError ? 'Tidak tersedia' : 'Memuat…') : pengurus.length ? pengurus.map((m) => m.user.name).join(', ') : 'Belum ada Pengurus aktif'} />
            <Baris label="Petugas" nilai={!anggota.isSuccess ? (anggota.isError ? 'Tidak tersedia' : 'Memuat…') : petugas.length ? petugas.map((m) => m.user.name).join(', ') : 'Belum ada Petugas aktif'} />
            {a ? (
              <>
                <Baris label="Berat tidak lazim" nilai={`${formatNumber(a.unusualWeightKg)} kg`} />
                <Baris label="Setoran menunggu lama" nilai={`${formatNumber(a.pendingDays)} hari`} />
                <Baris label="Koreksi per setoran" nilai={`${formatNumber(a.correctionsPerDeposit)} kali`} />
                <Baris label="Koreksi per pencatat" nilai={`${formatNumber(a.correctionsPerRecorder)} kali per 30 hari`} />
                <Baris label="Selisih kertas" nilai={`Rp ${formatNumber(a.paperDiffTolerance)}`} />
              </>
            ) : null}
          </dl>
        </section>
      </div>

      <section aria-label="Setoran terbaru" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
        <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Setoran terbaru</h2>
        {setoran.isPending ? (
          <p role="status" className="text-sm text-tinta-700">
            Memuat setoran…
          </p>
        ) : setoran.isError ? (
          <p role="alert" className="text-sm text-bahaya-600">
            {pesanGalat(setoran.error, 'Setoran gagal dimuat.')}
          </p>
        ) : (setoran.data?.items ?? []).length === 0 ? (
          <p className="text-sm text-tinta-700">Belum ada setoran.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {setoran.data!.items.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3">
                <p className="w-[220px] shrink-0 truncate text-sm font-semibold text-tinta-900">{t.anggotaName ?? (t.selfReported ? 'Lapor mandiri' : 'Tanpa anggota')}</p>
                <p className="min-w-0 flex-1 text-sm text-tinta-900">
                  {formatDate(t.weighedAt ?? t.createdAt)} · {wasteTypeLabel(t)} {formatKg(t.totalWeightKg)} kg
                </p>
                <Lencana varian={STATUS_SETORAN[t.status] ?? 'netral'}>{TRANSACTION_STATUS_LABEL[t.status] ?? t.status}</Lencana>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
