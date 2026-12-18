'use client';

import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import gaya from './auth-1.module.css';

/*
 * Perkenalan peran di bawah formulir Masuk (frame "Auth 1.0 / Masuk / Normal · perkenalan peran", permintaan pemilik 10 Des).
 * Ilustrasi buatan sendiri (public/images/peran/*.svg), tanpa aset berlisensi pihak ketiga.
 * Geser otomatis tiap 5 detik; berhenti saat disentuh, disorot, difokus, tab tersembunyi, atau "kurangi gerakan".
 */
const PERAN = [
  { kunci: 'anggota', nama: 'Anggota', isi: 'Pilah sampah dari rumah, setor ke bank sampah komunitas, lalu kumpulkan poin dan tabungan.' },
  { kunci: 'petugas', nama: 'Petugas', isi: 'Menimbang setoran dan mencatatnya langsung ke akun anggota.' },
  { kunci: 'pengurus', nama: 'Pengurus', isi: 'Mengelola komunitas: harga sampah, anggota, Pasar, dan laporan.' },
  { kunci: 'admin', nama: 'Admin', isi: 'Memantau semua komunitas dan memeriksa pendaftaran komunitas baru.' }
] as const;

const JEDA_MS = 5000;

export function PerkenalanPeran1() {
  const [aktif, setAktif] = React.useState(0);
  const [jeda, setJeda] = React.useState(false);
  const jalurRef = React.useRef<HTMLDivElement>(null);
  const kunciGulirSampaiRef = React.useRef(0);

  // Slide aktif mengikuti posisi gulir (geser jari atau tombol titik).
  const ikutiGulir = React.useCallback(() => {
    if (Date.now() < kunciGulirSampaiRef.current) return;
    const el = jalurRef.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setAktif((lama) => (lama === i ? lama : i));
  }, []);

  const keSlide = React.useCallback((i: number) => {
    setAktif(i);
    const el = jalurRef.current;
    if (!el) return;
    const halus = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    kunciGulirSampaiRef.current = halus ? Date.now() + 450 : 0;
    el.scrollTo({ left: i * el.clientWidth, behavior: halus ? 'smooth' : 'auto' });
  }, []);

  React.useEffect(() => {
    if (jeda || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      keSlide((aktif + 1) % PERAN.length);
    }, JEDA_MS);
    return () => window.clearInterval(id);
  }, [aktif, jeda, keSlide]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Peran di RumahPilah"
      className="flex flex-col gap-3 rounded-r1-20 border border-krem-200 bg-krem-50 px-4 pb-4 pt-5"
      onMouseEnter={() => setJeda(true)}
      onMouseLeave={() => setJeda(false)}
      onFocus={() => setJeda(true)}
      onBlur={() => setJeda(false)}
      onTouchStart={() => setJeda(true)}
    >
      <div className="px-1">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-hutan-700">Kenali RumahPilah</p>
        <h2 className="mt-1 text-lg font-bold text-tinta-900">Satu aplikasi, empat peran</h2>
      </div>
      <div
        ref={jalurRef}
        onScroll={ikutiGulir}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {PERAN.map((p, i) => (
          <div
            key={p.kunci}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} dari ${PERAN.length}: ${p.nama}`}
            aria-hidden={i !== aktif}
            className="flex w-full shrink-0 snap-center flex-col items-center gap-2 rounded-r1-18 bg-kartu px-4 pb-5 pt-4 text-center"
          >
            <Image
              key={i === aktif ? `${p.kunci}-aktif` : p.kunci}
              src={`/images/peran/${p.kunci}.svg`}
              alt=""
              width={280}
              height={140}
              className={cn('h-[120px] w-[240px]', i === aktif && gaya.ilustrasi)}
            />
            <h3 className="text-base font-bold text-tinta-900">{p.nama}</h3>
            <p className="text-sm text-tinta-700">{p.isi}</p>
          </div>
        ))}
      </div>
      <div className="flex justify-center gap-1">
        {PERAN.map((p, i) => (
          <button
            key={p.kunci}
            type="button"
            aria-label={`Tampilkan peran ${p.nama}`}
            aria-current={i === aktif}
            onClick={() => keSlide(i)}
            className="flex h-11 w-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <span className={cn('h-2 rounded-full transition-all', i === aktif ? 'w-5 bg-hutan-700' : 'w-2 bg-pasir-200')} />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Didukung oleh: logo AIIS berwarna asli (backup-desain/aset/aiis-logo-warna.png, WebP 288 x 98) langsung di atas kartu putih. */
export function DidukungOleh1() {
  return (
    <div className="flex flex-col items-center gap-2 pt-2">
      <p className="text-xs font-bold uppercase tracking-[0.08em] text-tinta-500">Didukung oleh</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-aiis-warna.webp" alt="AIIS (Advance ICT Infrastructure and Service)" width={144} height={49} className="h-[49px] w-[144px]" />
    </div>
  );
}
