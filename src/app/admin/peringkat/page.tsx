'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import type { LeaderboardAnggotaEntry, LeaderboardPeriod } from '@green-community/types';
import { formatNumber } from '@/lib/format';
import { JudulHalaman, PilihanBercari, SelUtama, TabelInteraktif, useStateTabelUrl, type FilterAktif, type KolomInteraktif } from '@/components/admin-1';
import { LencanaPeringkat } from '../aturan-poin/kartu-peringkat';
import { labelPeriodePeringkat, OPSI_PERIODE, pesanGalat, teksPengecualian, usePeringkatAnggota, usePeringkatKomunitas, type UrutPeringkat } from '../aturan-poin/data';

const JUMLAH = 10;
const KUNCI_FILTER = ['komunitas', 'periode', 'urutan'];

/**
 * Peringkat anggota Admin 1.0 (frame 227638, tablet 276194, anak dari Poin dan peringkat). Data: GET /leaderboard/anggota (scope global, atau
 * scope=komunitas dengan komunitasId dari filter) dengan `period` (bulan, tahun, sepanjang waktu), `search` (nama anggota atau komunitas) dan
 * `urut` (berat atau poin). Urutan bawaan: berat setoran terverifikasi, lalu poin, lalu nama. Urut poin mengecualikan komunitas bermode Rupiah
 * saja (BE melaporkan jumlahnya di `dikecualikan`). State di URL (`q`, `hal`, `komunitas`, `periode`, `urutan`); bungkus Suspense.
 */
export default function PeringkatAnggotaPage() {
  return (
    <Suspense fallback={null}>
      <PeringkatAnggota />
    </Suspense>
  );
}

function PeringkatAnggota() {
  const tabel = useStateTabelUrl({ ukuranHalaman: JUMLAH });
  const komunitasId = tabel.param('komunitas') ?? '';
  const periodeMentah = tabel.param('periode');
  const periode: LeaderboardPeriod = periodeMentah === 'bulan' || periodeMentah === 'tahun' ? periodeMentah : 'all_time';
  const urut: UrutPeringkat = tabel.param('urutan') === 'poin' ? 'poin' : 'berat';

  const daftarKomunitas = usePeringkatKomunitas(1, 100);
  const q = usePeringkatAnggota(tabel.halaman, JUMLAH, { komunitasId: komunitasId || undefined, period: periode, urut, search: tabel.cari });
  const items = q.data?.items ?? [];
  const opsi = [{ value: '', label: 'Semua' }, ...(daftarKomunitas.data?.items ?? []).map((k) => ({ value: k.komunitasId, label: k.name }))];
  const namaKomunitas = opsi.find((o) => o.value === komunitasId)?.label ?? komunitasId;
  const pengecualian = urut === 'poin' ? teksPengecualian(q.data?.dikecualikan) : null;

  const filterAktif: FilterAktif[] = [
    ...(komunitasId ? [{ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas}` }] : []),
    ...(periode !== 'all_time' ? [{ kunci: 'periode', label: `Periode: ${labelPeriodePeringkat(periode)}` }] : []),
    ...(urut === 'poin' ? [{ kunci: 'urutan', label: 'Urut: Poin' }] : [])
  ];

  const kolom: KolomInteraktif<LeaderboardAnggotaEntry>[] = [
    { id: 'rank', label: 'Peringkat', lebar: 'w-[104px] shrink-0', render: (e) => <LencanaPeringkat rank={e.rank} /> },
    {
      id: 'name',
      label: 'Anggota',
      lebar: 'flex-[2]',
      tetap: true,
      render: (e) => (
        <Link
          href={`/admin/anggota/${e.membershipId}`}
          onClick={(ev) => ev.stopPropagation()}
          className="inline-flex min-h-11 items-center rounded-r1-12 text-sm font-semibold text-tinta-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          {e.name}
        </Link>
      )
    },
    { id: 'komunitas', label: 'Komunitas', lebar: 'flex-[1.5]', render: (e) => <SelUtama judul={e.komunitasName} /> },
    { id: 'berat', label: `Berat · ${labelPeriodePeringkat(periode)}`, lebar: 'w-[140px] shrink-0', render: (e) => <p className="text-sm font-bold text-tinta-900">{formatNumber(Math.round(e.totalWeightKg * 10) / 10)} kg</p> },
    { id: 'poin', label: `Poin · ${labelPeriodePeringkat(periode)}`, lebar: 'w-[140px] shrink-0', render: (e) => <p className="text-sm text-tinta-900">{formatNumber(e.lifetimePoints)} poin</p> }
  ];

  return (
    <>
      <JudulHalaman
        remahRoti={
          <nav aria-label="Remah roti">
            Admin <span aria-hidden="true">/</span>{' '}
            <Link href="/admin/aturan-poin" className="hover:underline">
              Poin dan peringkat
            </Link>{' '}
            <span aria-hidden="true">/</span> Peringkat anggota
          </nav>
        }
        judul="Peringkat anggota"
        subjudul={`${labelPeriodePeringkat(periode)}. Urutan: ${urut === 'poin' ? 'poin, lalu berat, lalu nama' : 'berat setoran terverifikasi, lalu poin, lalu nama'}.`}
      />

      <TabelInteraktif
        idTabel="admin-peringkat-anggota"
        labelTabel="Daftar peringkat anggota"
        kolom={kolom}
        baris={items}
        kunci={(e) => e.membershipId}
        labelBaris={(e) => `Peringkat ${e.rank}, ${e.name}`}
        state={tabel}
        total={q.data?.total ?? 0}
        memuat={q.isPending}
        galat={q.isError && !q.data ? pesanGalat(q.error, 'Peringkat anggota tidak bisa dimuat. Periksa koneksi lalu coba lagi.') : undefined}
        onCobaLagi={() => void q.refetch()}
        kosong={{ judul: 'Belum ada peringkat', keterangan: komunitasId ? 'Belum ada anggota yang masuk peringkat di komunitas ini.' : 'Belum ada anggota yang masuk peringkat.' }}
        cari={{ label: 'Cari nama anggota atau komunitas', placeholder: 'Cari nama anggota atau komunitas' }}
        filter={
          <>
            <PilihanBercari
              label="Komunitas"
              opsi={opsi}
              nilai={komunitasId}
              onUbah={(v) => tabel.aturParam({ komunitas: v || undefined })}
              placeholderCari="Cari komunitas"
              teksKosong="Komunitas tidak ditemukan"
            />
            <PilihanBercari
              label="Periode"
              opsi={OPSI_PERIODE.map((o) => ({ value: o.value, label: o.label }))}
              nilai={periode}
              onUbah={(v) => tabel.aturParam({ periode: v === 'all_time' ? undefined : v })}
            />
            <PilihanBercari
              label="Urut"
              opsi={[
                { value: 'berat', label: 'Berat' },
                { value: 'poin', label: 'Poin' }
              ]}
              nilai={urut}
              onUbah={(v) => tabel.aturParam({ urutan: v === 'poin' ? 'poin' : undefined })}
            />
          </>
        }
        filterAktif={filterAktif}
        onHapusFilter={(k) => tabel.aturParam({ [k]: undefined })}
        onHapusSemuaFilter={() => tabel.aturUlang(KUNCI_FILTER)}
        satuan="anggota aktif"
      />

      {pengecualian ? (
        <p role="note" className="rounded-r1-16 bg-kuning-100 p-4 text-sm font-semibold text-kuning-900">
          {pengecualian}
        </p>
      ) : null}
      <p className="text-xs text-tinta-700">Hanya anggota aktif dari komunitas yang sudah disetujui dan tidak ditangguhkan.</p>
    </>
  );
}
