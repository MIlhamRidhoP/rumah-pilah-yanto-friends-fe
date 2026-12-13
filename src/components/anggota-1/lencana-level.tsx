/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Lima level Anggota 1.0 (frame 23292). Ilustrasi pohon diekspor dari "Lencana Level / I..V" di desain. */
export const LEVEL_1 = [
  { id: 'pemula', nama: 'Hijau Pemula', minPoin: 0, minTeks: 'MIN. 0 PTS', deskripsi: 'Level awal setiap anggota baru bergabung. Mulai setor sampah untuk mengumpulkan poin pertama Anda.' },
  { id: 'muda', nama: 'Hijau Muda', minPoin: 500, minTeks: 'MIN. 500 PTS', deskripsi: 'Tercapai setelah mengumpulkan 500 pts. Tandanya Anda sudah rutin berkontribusi memilah sampah.' },
  { id: 'madya', nama: 'Hijau Madya', minPoin: 1500, minTeks: 'MIN. 1.500 PTS', deskripsi: 'Tercapai setelah mengumpulkan 1.500 pts. Kontribusi Anda terhadap komunitas sudah cukup signifikan.' },
  { id: 'senior', nama: 'Hijau Senior', minPoin: 3000, minTeks: 'MIN. 3.000 PTS', deskripsi: 'Tercapai setelah mengumpulkan 3.000 pts. Anda termasuk anggota paling aktif di komunitas Anda.' },
  { id: 'utama', nama: 'Hijau Utama', minPoin: 5000, minTeks: 'MIN. 5.000 PTS', deskripsi: 'Level tertinggi, tercapai setelah mengumpulkan 5.000 pts. Kontribusi luar biasa untuk lingkungan!' }
] as const;

export type Level1 = (typeof LEVEL_1)[number];

export function levelUntukPoin(poin: number): { level: Level1; indeks: number } {
  let indeks = 0;
  LEVEL_1.forEach((l, i) => {
    if (poin >= l.minPoin) indeks = i;
  });
  return { level: LEVEL_1[indeks], indeks };
}

/**
 * Lencana level berbentuk pohon (64 px di desain; `ukuran` menskalakan).
 * `goyang`: aset berupa <img> (cincin dan latar ada di dalam gambar), jadi seluruh gambar di dalam cincin luar yang diam
 * digoyangkan pelan dari bawah, 3 siklus. Keadaan akhir sama dengan tampilan diam.
 */
export function LencanaLevel1({ indeks, ukuran = 64, className, goyang = false }: { indeks: number; ukuran?: number; className?: string; goyang?: boolean }) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: ukuran, height: ukuran }}>
      <span className={cn('inline-flex h-full w-full origin-[50%_80%]', goyang && 'animate-r1-goyang motion-reduce:animate-none')}>
        <img src={`/images/level/level-${indeks + 1}.svg`} alt="" width={ukuran} height={ukuran} className="h-full w-full" />
      </span>
      {indeks === LEVEL_1.length - 1 ? <span aria-hidden className="absolute inset-0 rounded-full border-[3px] border-kuning-500" /> : null}
    </span>
  );
}

const KUNCI_LEVEL_TERLIHAT = 'rp1-level-terlihat:';

/** Arah terbang daun kecil saat naik level (px pada ukuran 72, diskalakan). */
const DAUN_NAIK = [
  { dx: -34, dy: -40, rot: -140, tunda: 0, warna: 'fill-limau-400' },
  { dx: 30, dy: -46, rot: 120, tunda: 60, warna: 'fill-daun-600' },
  { dx: -48, dy: -6, rot: -90, tunda: 120, warna: 'fill-kuning-300' },
  { dx: 46, dy: -12, rot: 160, tunda: 40, warna: 'fill-limau-400' },
  { dx: -20, dy: -54, rot: -60, tunda: 160, warna: 'fill-daun-600' },
  { dx: 18, dy: -38, rot: 90, tunda: 100, warna: 'fill-kuning-300' }
] as const;

/**
 * Cincin level bergerak (hero Beranda 72 px/3 px, Level Saya 110 px/4 px): masuk, goyang, cincin kemajuan ke level berikutnya,
 * dan efek naik level sekali. `siap` = poin sudah dimuat dari API (agar poin 0 sementara tidak tersimpan sebagai level).
 */
export function CincinLevel1({ poin, siap, ukuran = 72, tebal = 3, className }: { poin: number; siap: boolean; ukuran?: number; tebal?: number; className?: string }) {
  const { membership } = useActiveMembership();
  const membershipId = membership?.membershipId;
  const { level, indeks } = levelUntukPoin(poin);
  const berikut = LEVEL_1[indeks + 1] ?? null;
  const rentang = berikut ? berikut.minPoin - level.minPoin : 0;
  const capai = berikut ? Math.min(rentang, Math.max(0, poin - level.minPoin)) : 0;
  const bagian = berikut ? capai / rentang : 1;

  const r = (ukuran - tebal) / 2;
  const k = 2 * Math.PI * r;
  const sisa = k * (1 - bagian);

  const [efek, setEfek] = useState(false);
  const [toast, setToast] = useState(false);
  const [bisaPortal, setBisaPortal] = useState(false);
  useEffect(() => setBisaPortal(true), []);

  // Level terakhir yang dilihat per keanggotaan (localStorage). Kunjungan pertama: simpan saja tanpa efek.
  useEffect(() => {
    if (!siap || !membershipId) return;
    const kunci = KUNCI_LEVEL_TERLIHAT + membershipId;
    const sekarang = indeks + 1;
    try {
      const tersimpan = Number.parseInt(window.localStorage.getItem(kunci) ?? '', 10);
      if (Number.isNaN(tersimpan)) {
        window.localStorage.setItem(kunci, String(sekarang));
      } else if (sekarang > tersimpan) {
        window.localStorage.setItem(kunci, String(sekarang));
        setEfek(true);
        setToast(true);
      }
    } catch {
      // localStorage tidak tersedia (mode privat): lewati efek.
    }
  }, [siap, membershipId, indeks]);

  useEffect(() => {
    if (!efek) return;
    const t = window.setTimeout(() => setEfek(false), 1700);
    return () => window.clearTimeout(t);
  }, [efek]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(false), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const label = berikut
    ? `Level ${indeks + 1} ${level.nama}, ${formatNumber(capai)} dari ${formatNumber(rentang)} poin menuju level berikutnya`
    : `Level ${indeks + 1} ${level.nama}, level tertinggi tercapai`;
  const skala = ukuran / 72;

  return (
    <>
      <span role="img" aria-label={label} className={cn('relative flex shrink-0 animate-r1-masuk items-center justify-center rounded-full bg-white/[0.08] motion-reduce:animate-none', className)} style={{ width: ukuran, height: ukuran }}>
        <LencanaLevel1 indeks={indeks} goyang />
        <svg aria-hidden="true" viewBox={`0 0 ${ukuran} ${ukuran}`} className="pointer-events-none absolute inset-0 h-full w-full -rotate-90">
          <circle cx={ukuran / 2} cy={ukuran / 2} r={r} fill="none" strokeWidth={tebal} className="stroke-kuning-500/25" />
          <circle
            cx={ukuran / 2}
            cy={ukuran / 2}
            r={r}
            fill="none"
            strokeWidth={tebal}
            strokeDasharray={k}
            strokeDashoffset={sisa}
            className="animate-r1-cincin stroke-kuning-500 motion-reduce:animate-none"
            style={{ ['--r1-k' as string]: k, ['--r1-sisa' as string]: sisa }}
          />
        </svg>
        {efek ? (
          <span aria-hidden="true" className="motion-reduce:hidden">
            <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
              <span className="absolute inset-y-0 left-0 w-1/2 -skew-x-12 animate-r1-kilau bg-gradient-to-r from-transparent via-white/60 to-transparent" />
            </span>
            {DAUN_NAIK.map((d, i) => (
              <svg
                key={i}
                viewBox="0 0 10 10"
                className="pointer-events-none absolute left-1/2 top-1/2 -ml-[5px] -mt-[5px] h-[10px] w-[10px] animate-r1-daun"
                style={{ ['--r1-dx' as string]: `${d.dx * skala}px`, ['--r1-dy' as string]: `${d.dy * skala}px`, ['--r1-rot' as string]: `${d.rot}deg`, animationDelay: `${d.tunda}ms` }}
              >
                <path d="M0 10C0 4 4 0 10 0C10 6 6 10 0 10Z" className={d.warna} />
              </svg>
            ))}
          </span>
        ) : null}
      </span>
      {toast && bisaPortal
        ? createPortal(
            <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-5">
              <p role="status" className="animate-r1-toast rounded-full border border-kuning-500 bg-kuning-100 px-4 py-2.5 text-sm font-bold leading-4 text-kuning-900 shadow-lg motion-reduce:animate-none">
                Naik ke Level {indeks + 1}: {level.nama}
              </p>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
