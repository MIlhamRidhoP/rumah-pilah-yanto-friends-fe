import type { CSSProperties } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/server/auth';
import { getPostLoginPath } from '@/lib/post-login-path';
import { Tema1 } from '@/components/tema-1/tema-1';
import anim from './splash.module.css';

/** Daun garis dekoratif (node 70594-70597): jalur dari ekspor desain, kotak 100 x 91,53, diskalakan per daun. */
const JALUR_DAUN = 'M0 90L74 26M0 90C0 40 40 0 100 0C100 60 60 100 0 90Z';
const DAUN = [
  { x: -11.14, y: 413.49, lebar: 100, putar: -8, tunda: 0.3, durasi: 4.6 },
  { x: 292.81, y: 389.38, lebar: 100, putar: 10, tunda: 0.42, durasi: 5.2 },
  { x: 328.41, y: 479.96, lebar: 56, putar: -20, tunda: 0.54, durasi: 4.1 },
  { x: 14.66, y: 527.53, lebar: 56, putar: 14, tunda: 0.66, durasi: 4.9 }
];

/** Jeda masuk bergantian (detik) untuk teks dan tombol. */
const tunda = (d: number) => ({ '--d': `${d}s` }) as CSSProperties;

/**
 * Splash 1.0 (Auth 1.0 / Splash / Belum masuk, node 70591; Peluncuran PWA 70678). Layar peluncuran PWA (krem + ikon + nama) dibentuk
 * sistem dari manifest (background_color #F6F2E7); setelah terbuka, Splash hijau tampil memudar 200 ms (catatan 70689).
 * Sesi aktif tetap dialihkan ke /app atau /admin/dashboard.
 */
export default async function RootPage() {
  const session = await auth();
  if (session?.user && !session.error) {
    redirect(getPostLoginPath(session.user));
  }

  return (
    <Tema1 className="relative min-h-screen overflow-hidden bg-gradient-to-b from-hutan-900 to-hutan-700 text-white animate-fade-in motion-reduce:animate-none">
      {/* Dekor: ditambatkan ke lebar desain 390 dan dipusatkan, sehingga di layar lebih lebar tetap sama. */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-[844px] w-[390px] -translate-x-1/2">
        <span className={`absolute -left-[5px] -top-[14px] h-[400px] w-[400px] rounded-full border-[1.5px] border-hutan-700 ${anim.lingkaran} ${anim.lingkaranLuar}`} />
        <span className={`absolute left-[65px] top-[56px] h-[260px] w-[260px] rounded-full border-[1.5px] border-hutan-700 ${anim.lingkaran}`} />
        <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
          {DAUN.map((d) => (
            <g key={`${d.x}-${d.y}`} transform={`translate(${d.x} ${d.y}) rotate(${d.putar} ${d.lebar / 2} ${(d.lebar * 0.9153) / 2})`}>
              {/* Animasi di <g> dalam supaya tidak menimpa atribut transform posisi daun. */}
              <g className={anim.daun} style={{ '--d': `${d.tunda}s`, '--t': `${d.durasi}s` } as CSSProperties}>
                <path d={JALUR_DAUN} transform={`scale(${d.lebar / 100})`} className="stroke-hutan-700" strokeWidth={2 / (d.lebar / 100)} />
              </g>
            </g>
          ))}
        </svg>
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col items-center px-8 pb-8 pt-[134px] text-center">
        {/* Ubin logo krem 104, radius 23 (node 76304). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/rumahpilah-ubin-krem-anim.svg" alt="" width={104} height={104} className={`h-[104px] w-[104px] ${anim.logo}`} />

        <div className={`mt-6 flex h-[52px] items-center gap-2.5 ${anim.naik}`} style={tunda(0.4)}>
          <h1 className="text-[40px] font-bold leading-[48px]">RumahPilah</h1>
          <span className="rounded-full bg-kuning-500 px-2.5 py-1 text-sm font-bold text-hutan-900">Beta</span>
        </div>

        <p className={`mt-3.5 max-w-[300px] text-lg leading-[27px] text-hutan-100 ${anim.naik}`} style={tunda(0.48)}>
          Pilah sampah, catat setoran, dan tumbuh bersama komunitas Anda.
        </p>

        <div className="mt-[134px] flex w-full flex-col gap-3">
          <Link
            href="/login"
            style={tunda(0.56)}
            className={`${anim.naik} ${anim.kilau} flex h-14 items-center justify-center rounded-full bg-limau-400 px-7 text-lg font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-hutan-900`}
          >
            Masuk
          </Link>
          <Link
            href="/register"
            style={tunda(0.64)}
            className={`${anim.naik} flex h-14 items-center justify-center rounded-full border-2 border-white px-5 text-lg font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-hutan-900`}
          >
            Daftar akun baru
          </Link>
          <Link
            href="/pengetahuan"
            style={tunda(0.72)}
            className={`${anim.naik} flex h-12 items-center justify-center rounded-lg text-base font-medium text-limau-100 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
          >
            Lihat Pengetahuan tanpa masuk
          </Link>
        </div>

        <div className={`mt-auto flex flex-col items-center gap-2 pt-9 ${anim.naik}`} style={tunda(0.85)}>
          <p className="text-sm text-limau-100">Didukung oleh</p>
          {/* Logo AIIS putih transparan, 300 x 102 (tampil 150 x 51). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-aiis-putih.png" alt="AIIS" width={150} height={51} className="h-[51px] w-[150px]" />
        </div>
      </div>
    </Tema1>
  );
}
