'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, ChevronRight } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatNumber } from '@/lib/format';
import { initialsOf } from '@/lib/utils';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { ApiError } from '@/lib/api-client';
import { JudulHalaman, KartuRingkasan, KeadaanGagal, KeadaanKosong, MemuatRingkasan } from '@/components/admin-1';
import { Medal, TIERS, tierForPoints } from '@/components/badges/rank-badges';
import type { AnggotaPublicProfile } from '@green-community/types';

/**
 * Profil anggota (tampilan Admin). Rute ini dipakai tautan dari Peringkat dan tab Anggota Detail komunitas, jadi dimigrasi ke shell 1.0
 * ('/admin/anggota' ada di RUTE_ADMIN_1) dengan komponen admin-1 dan token Warna 1.0 saja (tanpa hex mentah). Belum ada frame khusus.
 * Data: GET /leaderboard/anggota/:id/profile.
 */
const tautanKembali =
  'inline-flex h-11 items-center gap-2 rounded-r1-12 border border-hutan-700 bg-kartu px-4 text-sm font-semibold text-hutan-700 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';

export default function AdminAnggotaProfilePage() {
  const params = useParams<{ id: string }>();
  const api = useApi();
  const { status } = useSession();
  const enabled = !!params.id && status === 'authenticated';

  const { data, isLoading, isError, refetch, error } = useQuery({
    queryKey: ['admin-anggota-profile', params.id],
    queryFn: () => api<AnggotaPublicProfile>(`/leaderboard/anggota/${params.id}/profile`),
    enabled
  });

  const kembali = (
    <Link href="/admin/peringkat" className={tautanKembali}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Papan peringkat
    </Link>
  );
  const remah = (
    <nav aria-label="Remah roti">
      Admin <span aria-hidden="true">/</span> Profil anggota
    </nav>
  );

  // Admin Wilayah membuka anggota di luar wilayah (403) atau id yang tidak ada (404) lewat URL langsung: keadaan jelas, bukan galat umum.
  const statusGalat = error instanceof ApiError ? error.status : undefined;
  if (isError && (statusGalat === 403 || statusGalat === 404)) {
    return (
      <>
        <JudulHalaman remahRoti={remah} judul="Profil anggota" aksi={kembali} />
        <KeadaanKosong
          judul={statusGalat === 403 ? 'Anggota ini di luar wilayah tugas Anda' : 'Anggota tidak ditemukan'}
          keterangan={statusGalat === 403 ? 'Anda hanya bisa melihat anggota dari komunitas di wilayah tugas Anda.' : 'Anggota ini mungkin sudah dihapus, atau tautannya keliru.'}
        />
      </>
    );
  }
  if (isError) {
    return (
      <>
        <JudulHalaman remahRoti={remah} judul="Profil anggota" aksi={kembali} />
        <KeadaanGagal keterangan={error instanceof Error && error.message ? error.message : 'Gagal memuat profil anggota.'} onCobaLagi={() => void refetch()} />
      </>
    );
  }

  if (isLoading || !data) {
    return (
      <>
        <JudulHalaman remahRoti={remah} judul="Profil anggota" aksi={kembali} />
        <MemuatRingkasan jumlah={4} label="Memuat profil anggota" />
      </>
    );
  }

  const tier = tierForPoints(data.lifetimePoints);
  const nextTier = TIERS[TIERS.findIndex((t) => t.id === tier.id) + 1] ?? null;
  const remainingToNext = nextTier ? nextTier.minPoints - data.lifetimePoints : 0;
  const progress = nextTier ? ((data.lifetimePoints - tier.minPoints) / (nextTier.minPoints - tier.minPoints)) * 100 : 100;

  return (
    <>
      <JudulHalaman remahRoti={remah} judul={data.name} subjudul={data.komunitasName} aksi={kembali} />

      <div className="flex flex-wrap gap-6">
        <KartuRingkasan nada="gelap" judul="Poin sepanjang waktu" nilai={formatNumber(data.lifetimePoints)} />
        <KartuRingkasan judul="Total setoran" nilai={`${formatNumber(data.totalWeightKg)} kg`} />
        <KartuRingkasan judul="Jumlah transaksi" nilai={formatNumber(data.transactionCount)} />
        <KartuRingkasan
          judul="Peringkat global"
          nilai={data.globalRank !== null ? `#${formatNumber(data.globalRank)}` : '—'}
          keterangan={data.komunitasRank !== null ? `#${formatNumber(data.komunitasRank)} di komunitas` : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section aria-label="Identitas anggota" className="flex flex-col items-center gap-3 rounded-r1-20 bg-kartu p-5 text-center">
          <div aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-r1-20 bg-hutan-900 text-xl font-bold text-white">
            {initialsOf(data.name)}
          </div>
          <div>
            <p className="text-base font-bold text-hutan-900">{data.name}</p>
            <p className="mt-0.5 text-xs text-tinta-700">{tier.name}</p>
          </div>
          <Link
            href={`/admin/komunitas/${data.komunitasId}?dari=anggota`}
            className="inline-flex min-h-11 items-center gap-1 rounded-r1-12 border border-krem-200 px-3 text-xs font-semibold text-hutan-900 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            {data.komunitasName}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>

        <section aria-label="Tingkat anggota" className="flex items-center gap-4 rounded-r1-20 bg-kartu p-5 lg:col-span-2">
          <Medal tier={tier} scale={0.28} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-hutan-900">{tier.name}</p>
            {nextTier ? (
              <>
                <div className="mb-1.5 mt-2 flex justify-between text-xs">
                  <span className="text-tinta-700">Menuju {nextTier.name}</span>
                  <span className="font-semibold text-hutan-700">{formatNumber(Math.max(0, remainingToNext))} poin lagi</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Kemajuan menuju ${nextTier.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(100, Math.max(0, progress)))}
                  className="h-1.5 overflow-hidden rounded-full bg-krem-200"
                >
                  <div className="h-full rounded-full bg-hutan-700" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-tinta-700">Sudah di tingkat tertinggi.</p>
            )}
            <p className="mt-2 text-xs text-tinta-700">Bergabung sejak {formatDate(data.joinedAt)}</p>
          </div>
        </section>
      </div>

      <section aria-label="Setoran terbaru" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
        <h2 className="text-lg font-bold text-hutan-900">Setoran terbaru</h2>
        <ul className="flex flex-col gap-2">
          {data.recentActivity.map((entry) => {
            const Icon = FACILITY_ICONS[entry.wasteType as keyof typeof FACILITY_ICONS];
            return (
              <li key={entry.id} className="flex items-center gap-3 rounded-r1-12 bg-krem-50 px-3.5 py-3">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-r1-12 bg-daun-100 text-hutan-900">
                  {Icon ? <Icon className="h-4 w-4" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-tinta-900">{WASTE_FACILITY_LABEL[entry.wasteType] ?? entry.wasteType}</p>
                  <p className="text-xs text-tinta-700">{formatDate(entry.createdAt)}</p>
                </div>
                <p className="shrink-0 text-sm font-bold text-tinta-900">{formatNumber(entry.totalWeightKg)} kg</p>
              </li>
            );
          })}
        </ul>
        {data.recentActivity.length === 0 ? <p className="py-6 text-center text-sm text-tinta-700">Belum ada setoran terverifikasi.</p> : null}
      </section>
    </>
  );
}
