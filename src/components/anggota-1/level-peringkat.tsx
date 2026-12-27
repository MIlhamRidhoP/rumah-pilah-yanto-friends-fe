'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { KeadaanGagal1, KeadaanKosong1, MemuatBaris1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { LeaderboardKomunitasEntry, LeaderboardResult, PointsBalance } from '@green-community/types';
import { CincinLevel1, LEVEL_1, LencanaLevel1, levelUntukPoin } from './lencana-level';
import { AppBarDetail1, Kartu1 } from './umum';

/** Level Saya / Semua level (frame 23292): kartu level saat ini, progres, lima level. */
export function LevelSaya1() {
  const api = useApi();
  const { membership } = useActiveMembership();
  const { data: saldo } = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: !!membership?.membershipId
  });
  if (!membership) return <NoKomunitasNotice title="Level Saya" />;

  // Level berdasarkan poin seumur hidup: menukar poin tidak menurunkan level.
  const poin = saldo?.lifetimePoints ?? saldo?.balance ?? 0;
  const { level: sekarang, indeks } = levelUntukPoin(poin);
  const berikut = LEVEL_1[indeks + 1] ?? null;
  const sisa = berikut ? berikut.minPoin - poin : 0;
  const progres = berikut ? Math.min(100, Math.max(0, ((poin - sekarang.minPoin) / (berikut.minPoin - sekarang.minPoin)) * 100)) : 100;

  return (
    <div>
      <AppBarDetail1 judul="Level Saya" />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        <p className="text-sm leading-[17px] text-tinta-500">Kumpulkan poin, naikkan level Anda</p>
        <div className="relative flex flex-col items-center gap-3 overflow-hidden rounded-r1-32 bg-hutan-900 p-6 text-center">
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-[82px] h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.2px] border-white/[0.07]" />
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-[82px] h-[240px] w-[240px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.2px] border-white/10" />
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-[82px] h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.2px] border-limau-400/20" />
          <CincinLevel1 poin={poin} siap={!!saldo} ukuran={110} tebal={4} className="relative" />
          <span aria-hidden className="relative flex gap-2">
            {LEVEL_1.map((l, i) => (
              <span key={l.id} className="flex h-[14.14px] w-[14.14px] items-center justify-center">
                <span className={cn('h-2.5 w-2.5 rotate-45', i <= indeks ? 'bg-limau-400' : 'bg-white/20')} />
              </span>
            ))}
          </span>
          <h2 className="relative text-[28px] font-bold leading-[34px] tracking-[-0.01em] text-kuning-300">{sekarang.nama}</h2>
          <span className="relative inline-flex h-[27px] items-center rounded-full bg-limau-400 px-3.5 text-xs font-bold leading-[15px] tracking-[0.06em] text-hutan-900">{sekarang.minTeks}</span>
          <p className="relative max-w-[290px] text-sm text-hutan-100">{sekarang.deskripsi}</p>
        </div>
        <Kartu1 className="flex flex-col gap-2 rounded-r1-22 !p-4">
          <div className="flex items-center justify-between text-[13px] leading-4">
            <span className="text-tinta-500">{berikut ? `Menuju ${berikut.nama} · ${formatNumber(sisa)} pts lagi` : 'Level tertinggi tercapai'}</span>
            <span className="shrink-0 font-bold text-hutan-700">{formatNumber(poin)} pts</span>
          </div>
          <div role="progressbar" aria-valuenow={Math.round(progres)} aria-valuemin={0} aria-valuemax={100} aria-label="Kemajuan level" className="h-2 overflow-hidden rounded bg-krem-200">
            <div className="h-full rounded bg-limau-400" style={{ width: `${progres}%` }} />
          </div>
        </Kartu1>
        <h2 className="text-base font-bold leading-[19px] text-tinta-900">Semua Level</h2>
        {LEVEL_1.map((l, i) => (
          <div key={l.id} className={cn('flex items-start gap-3.5 rounded-r1-24 border bg-kartu p-4', i === indeks ? 'border-2 border-kuning-500' : 'border-krem-200')}>
            <LencanaLevel1 indeks={i} />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
              <p className="flex items-center gap-2 text-base font-bold leading-[19px] text-tinta-900">
                {l.nama}
                {i === LEVEL_1.length - 1 ? <span className="rounded-full bg-kuning-500 px-2 py-[3px] text-xs font-bold leading-[15px] tracking-[0.04em] text-tinta-900">TERTINGGI!</span> : null}
              </p>
              <span className="rounded-full bg-daun-100 px-2.5 py-1 text-xs font-bold leading-[15px] tracking-[0.06em] text-hutan-700">{l.minTeks}</span>
              <p className="text-[13px] text-tinta-500">{l.deskripsi}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const WARNA_PODIUM = {
  1: { lencana: 'bg-kuning-500', alas: 'bg-limau-400', ukuranLencana: 48, teksLencana: 'text-[22px]', tinggiAlas: 110 },
  2: { lencana: 'bg-langit-100', alas: 'bg-daun-100', ukuranLencana: 40, teksLencana: 'text-lg', tinggiAlas: 80 },
  3: { lencana: 'bg-pasir-200', alas: 'bg-pasir-200', ukuranLencana: 40, teksLencana: 'text-lg', tinggiAlas: 56 }
} as const;

function KolomPodium1({ entri, posisi }: { entri: LeaderboardKomunitasEntry; posisi: 1 | 2 | 3 }) {
  const w = WARNA_PODIUM[posisi];
  return (
    <Link href={`/app/komunitas/${entri.komunitasId}`} className="flex w-[110px] flex-col items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <span className={cn('flex items-center justify-center rounded-full font-bold leading-none text-hutan-900', w.lencana, w.teksLencana)} style={{ width: w.ukuranLencana, height: w.ukuranLencana }}>
        {posisi}
      </span>
      <span className="line-clamp-3 w-[104px] break-words text-center text-xs font-bold leading-[15px] text-tinta-900">{entri.name}</span>
      <span className="text-xs leading-[15px] text-tinta-500">{formatNumber(entri.totalPoints)} pts</span>
      <span aria-hidden className={cn('w-[110px] rounded-t-[18px]', w.alas)} style={{ height: w.tinggiAlas }} />
    </Link>
  );
}

/** Peringkat / Normal, Kosong, Gagal (frame 20934, 20935, 20936). Podium 3 komunitas teratas menurut poin sepanjang waktu. */
export function PeringkatAnggota1() {
  const api = useApi();
  const { data: session } = useSession();
  const { membership, bacaSaja } = useActiveMembership();
  const kom = useQuery({
    queryKey: ['leaderboard', 'komunitas', 'poin'],
    queryFn: () => api<LeaderboardResult<LeaderboardKomunitasEntry>>('/leaderboard/komunitas', { query: { urut: 'poin', limit: 10 } }),
    enabled: !!session,
    retry: 1
  });
  const items = kom.data?.items ?? [];
  const saya = kom.data?.me ?? null;
  const posisi = (n: number) => items.find((e) => e.rank === n) ?? items[n - 1];
  const [p1, p2, p3] = [posisi(1), posisi(2), posisi(3)];
  // Peringkat 4 sampai 10 di bawah podium; komunitas sendiri tetap punya kartu tersendiri.
  const lainnya = items.filter((e) => e !== p1 && e !== p2 && e !== p3 && e.komunitasId !== saya?.komunitasId);

  return (
    <div>
      <AppBarDetail1 judul="Papan Peringkat" />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        <p className="text-sm leading-[17px] text-tinta-500">Poin sepanjang waktu</p>
        {kom.isLoading || !session ? (
          <MemuatBaris1 jumlah={4} tinggi={64} label="Memuat peringkat" />
        ) : kom.isError && !kom.data ? (
          <KeadaanGagal1 judul="Peringkat gagal dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void kom.refetch()} />
        ) : items.length === 0 ? (
          // B-7: tanpa keanggotaan aktif, peringkat anggota dari BE kosong. Akun tanpa komunitas diajak bergabung; akun nonaktif (baca-saja)
          // tidak ditawari QR Setor karena penulisan ditolak BE (403 MEMBERSHIP_INACTIVE).
          !membership && !bacaSaja ? (
            <div className="flex flex-col gap-3.5">
              <KeadaanKosong1 judul="Belum bergabung ke komunitas" keterangan="Peringkat muncul setelah Anda bergabung ke komunitas." />
              <Link href="/app/gabung-komunitas" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
                Cari komunitas
              </Link>
            </div>
          ) : bacaSaja ? (
            <KeadaanKosong1 judul="Peringkat belum tersedia" keterangan="Akun Anda sedang nonaktif di komunitas ini, jadi peringkat tidak ditampilkan." />
          ) : (
          <div className="flex flex-col gap-3.5">
            <KeadaanKosong1 judul="Peringkat belum terbentuk" keterangan="Peringkat muncul setelah ada setoran yang terverifikasi oleh petugas." />
            <Link href="/app/qr-saya" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
              Buka QR Setor
            </Link>
          </div>
          )
        ) : (
          <>
            <div className="flex min-h-[250px] items-end justify-center gap-2.5">
              {p2 ? <KolomPodium1 entri={p2} posisi={2} /> : null}
              {p1 ? <KolomPodium1 entri={p1} posisi={1} /> : null}
              {p3 ? <KolomPodium1 entri={p3} posisi={3} /> : null}
            </div>
            {lainnya.length > 0 ? (
              <ol aria-label="Peringkat berikutnya" className="flex flex-col gap-2">
                {lainnya.map((e) => (
                  <li key={e.komunitasId}>
                    <Link href={`/app/komunitas/${e.komunitasId}`} className="flex min-h-14 items-center gap-3.5 rounded-r1-20 border border-krem-200 bg-kartu px-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-krem-200 text-sm font-bold text-hutan-900">{e.rank}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-bold text-tinta-900">{e.name}</span>
                      <span className="shrink-0 text-xs text-tinta-500">{formatNumber(e.totalPoints)} pts</span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : null}
            {saya ? (
              <Link href={`/app/komunitas/${saya.komunitasId}`} className="relative flex h-20 items-center gap-3.5 overflow-hidden rounded-r1-24 bg-hutan-900 p-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400 focus-visible:ring-offset-2">
                <span aria-hidden className="pointer-events-none absolute -top-[40px] right-[-30px] h-[150px] w-[150px] rounded-full border-[1.2px] border-white/[0.08]" />
                <span aria-hidden className="pointer-events-none absolute -top-[18px] right-[-8px] h-[106px] w-[106px] rounded-full border-[1.2px] border-limau-400/20" />
                <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-limau-400 text-xl font-bold leading-none text-hutan-900">{saya.rank}</span>
                <span className="relative flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-xs font-bold uppercase leading-[15px] tracking-[0.08em] text-limau-400">Komunitas Anda</span>
                  <span className="truncate text-[13px] font-bold leading-4 text-white">{saya.name}</span>
                </span>
                <span className="relative shrink-0 text-xs font-bold leading-[15px] text-kuning-300">{formatNumber(saya.totalPoints)} pts</span>
              </Link>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
