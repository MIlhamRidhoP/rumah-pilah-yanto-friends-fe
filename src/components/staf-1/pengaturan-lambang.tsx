'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { KomunitasAchievements } from '@green-community/types';
import { AppBarDetail1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1 } from '@/components/pwa-1';
import { CommunityMedal, COMMUNITY_TIERS, communityTierForPoints } from '@/components/badges/community-badges';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * Lambang dan level komunitas, baca-saja untuk Pengurus dan Petugas (Pengurus 1.0 / Pengaturan / Lambang dan level komunitas, seksi 17).
 * Tingkat dihitung di klien dari poin kolektif (GET /komunitas/:id/achievements, totalPointsAllTime) dengan lima tingkat tetap
 * (COMMUNITY_TIERS); BE tidak menyimpan tingkat. Medali memakai CommunityMedal yang sama dengan Profil Komunitas Anggota. Tidak ada yang bisa diubah.
 */
export function LambangKomunitas1() {
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const staf = membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';

  const capaian = useQuery({
    queryKey: ['komunitas-achievements', komunitasId],
    queryFn: () => api<KomunitasAchievements>(`/komunitas/${komunitasId}/achievements`),
    enabled: !!komunitasId && staf
  });

  const kembali = () => router.push('/app/kelola/pengaturan');

  if (membership && !staf) {
    return (
      <div>
        <AppBarDetail1 judul="Lambang dan level" onKembali={kembali} />
        <div className="px-4">
          <KeadaanKosong1 judul="Tanpa hak ubah" keterangan="Lambang dan level hanya bisa dibuka oleh Pengurus dan Petugas." />
        </div>
      </div>
    );
  }

  const poin = capaian.data?.totalPointsAllTime ?? 0;
  const tingkat = communityTierForPoints(poin);
  const idx = COMMUNITY_TIERS.findIndex((t) => t.id === tingkat.id);
  const berikut = COMMUNITY_TIERS[idx + 1] ?? null;
  const kemajuan = berikut ? ((poin - tingkat.minPoints) / (berikut.minPoints - tingkat.minPoints)) * 100 : 100;

  return (
    <div>
      <AppBarDetail1 judul="Lambang dan level" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-4 pb-8 pt-1.5">
        {capaian.isLoading || !membership ? (
          <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat lambang komunitas" />
        ) : capaian.isError ? (
          <KeadaanGagal1 judul="Lambang belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void capaian.refetch()} />
        ) : (
          <>
            <section aria-label="Tingkat sekarang" className="flex flex-col items-center gap-2 rounded-r1-24 border border-daun-100 bg-kartu px-4 py-5 text-center">
              <CommunityMedal tier={tingkat} scale={0.5} />
              <h2 className="text-[22px] font-bold leading-[27px] text-tinta-900">{tingkat.name}</h2>
              <p className="text-sm font-bold text-hutan-700">Mulai {formatNumber(tingkat.minPoints)} poin kolektif</p>
              <p className="text-sm text-tinta-500">{tingkat.description}</p>
            </section>

            {berikut ? (
              <section aria-label="Menuju tingkat berikutnya" className="flex flex-col gap-2 rounded-r1-20 bg-kartu p-4">
                <div className="flex justify-between gap-3 text-sm font-bold">
                  <span className="text-tinta-900">Menuju {berikut.name}</span>
                  <span className="text-hutan-700">{formatNumber(berikut.minPoints - poin)} poin lagi</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-nonaktif-bg" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, Math.max(0, kemajuan)))} aria-label="Kemajuan ke tingkat berikutnya">
                  <div className="h-full rounded-full bg-daun-600" style={{ width: `${Math.min(100, Math.max(0, kemajuan))}%` }} />
                </div>
                <p className="text-sm text-tinta-500">
                  {formatNumber(poin)} dari {formatNumber(berikut.minPoints)} poin kolektif
                </p>
              </section>
            ) : null}

            <section aria-label="Semua tingkat" className="flex flex-col gap-2">
              <h2 className="text-sm font-bold text-tinta-500">Semua tingkat</h2>
              {COMMUNITY_TIERS.map((t) => {
                const sekarang = t.id === tingkat.id;
                return (
                  <div key={t.id} className={cn('flex min-h-14 items-center gap-3 rounded-r1-16 px-[14px]', sekarang ? 'border-2 border-daun-600 bg-daun-100' : 'border border-garis-kolom bg-kartu')}>
                    <span className={cn('min-w-0 flex-1 text-base text-tinta-900', sekarang ? 'font-bold' : 'font-semibold')}>{t.name}</span>
                    <span className={cn('text-sm', sekarang ? 'font-bold text-tinta-900' : 'text-tinta-500')}>
                      Mulai {formatNumber(t.minPoints)} poin{sekarang ? ' · Sekarang' : ''}
                    </span>
                  </div>
                );
              })}
            </section>

            <p className="text-sm text-tinta-500">Lambang dan level dihitung otomatis dari poin kolektif seluruh anggota. Pengurus dan Petugas hanya melihatnya; tidak ada yang bisa diubah di sini.</p>
          </>
        )}
      </div>
    </div>
  );
}
