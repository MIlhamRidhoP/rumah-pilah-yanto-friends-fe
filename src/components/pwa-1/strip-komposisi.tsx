'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

/*
 * Strip komposisi jenis di hero Rekap dan Monitoring, bisa diketuk (permintaan pemilik 11 Des).
 * Ketuk segmen atau legenda: segmen itu tersorot (yang lain redup 40%), legenda jenis itu ditebalkan, halaman menggulir halus ke baris jenis
 * itu di "Rincian per jenis", dan baris itu berkedip bg-daun-100 yang memudar 1,2 detik. Ketuk lagi: sorotan dilepas (tanpa gulir).
 * Kurangi gerak: gulir langsung, kedip tanpa transisi memudar. Segmen dan legenda adalah `button` (aria-pressed).
 * Segmen sempit (persen kecil) tidak bisa mencapai 44 px lebar; legenda di bawahnya selalu bisa mencapai jenis yang sama.
 */

export interface JenisStrip1 {
  /** Indeks jenis di daftar rincian (dipakai untuk id baris). */
  indeks: number;
  /** Kelas warna latar token, mis. 'bg-limau-400'. */
  warna: string;
  /** Lebar segmen strip dalam persen. */
  lebar: number;
  /** Teks legenda (kode + nama + persen). */
  teks: string;
}

export const idBarisJenis1 = (indeks: number) => `baris-jenis-${indeks}`;

const DURASI_KEDIP_MS = 1200;

/** Status sorotan jenis + gulir ke baris rincian + kedip. Pakai `kelasKedip(indeks)` pada baris rincian (beri juga `id={idBarisJenis1(indeks)}`). */
export function useSorotJenis1() {
  const kurangiGerak = useReducedMotion();
  const [aktif, setAktif] = useState<number | null>(null);
  const [kedip, setKedip] = useState<{ indeks: number; menyala: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const t = timer.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const pilih = useCallback(
    (indeks: number) => {
      timer.current.forEach(clearTimeout);
      timer.current = [];
      if (aktif === indeks) {
        setAktif(null);
        setKedip(null);
        return;
      }
      setAktif(indeks);
      document.getElementById(idBarisJenis1(indeks))?.scrollIntoView({ behavior: kurangiGerak ? 'auto' : 'smooth', block: 'center' });
      setKedip({ indeks, menyala: true });
      // Menyala dulu tanpa transisi, lalu memudar 1,2 detik (kurangi gerak: mati mendadak setelah 1,2 detik).
      if (kurangiGerak) {
        timer.current.push(setTimeout(() => setKedip(null), DURASI_KEDIP_MS));
      } else {
        timer.current.push(setTimeout(() => setKedip({ indeks, menyala: false }), 60));
        timer.current.push(setTimeout(() => setKedip(null), DURASI_KEDIP_MS + 120));
      }
    },
    [aktif, kurangiGerak]
  );

  const kelasKedip = (indeks: number) =>
    cn('scroll-mt-24 -mx-2 rounded-r1-12 px-2 py-1', kedip?.indeks === indeks ? (kedip.menyala ? 'bg-daun-100' : 'bg-transparent transition-colors duration-[1200ms] ease-out') : 'bg-transparent');

  return { aktif, pilih, kelasKedip };
}

interface Props {
  jenis: JenisStrip1[];
  /** Berapa jenis pertama yang ditampilkan di legenda (bawaan semua). */
  jumlahLegenda?: number;
  aktif: number | null;
  onPilih: (indeks: number) => void;
  ariaLabel: string;
  /** Kelas tambahan pada daftar legenda (jarak). */
  kelasLegenda?: string;
}

export function StripKomposisi1({ jenis, jumlahLegenda, aktif, onPilih, ariaLabel, kelasLegenda }: Props) {
  const redup = (i: number) => aktif !== null && aktif !== i;
  return (
    <>
      {/* Area ketuk 44 px, garis kasat mata 10 px; margin negatif menjaga tinggi tata letak hero. */}
      <div role="group" aria-label={ariaLabel} className="-my-[17px] flex h-11 gap-0.5">
        {jenis.map((j) => (
          <button
            key={j.indeks}
            type="button"
            aria-pressed={aktif === j.indeks}
            aria-label={j.teks}
            onClick={() => onPilih(j.indeks)}
            className="flex h-11 min-w-[8px] items-center rounded-[5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-krem-50"
            style={{ width: `${j.lebar}%` }}
          >
            <span aria-hidden="true" className={cn('block h-2.5 w-full rounded-[5px] transition-opacity motion-reduce:transition-none', j.warna, redup(j.indeks) && 'opacity-40')} />
          </button>
        ))}
      </div>
      <ul className={cn('flex flex-wrap gap-x-4', kelasLegenda)}>
        {(jumlahLegenda === undefined ? jenis : jenis.slice(0, jumlahLegenda)).map((j) => (
          <li key={j.indeks}>
            <button
              type="button"
              aria-pressed={aktif === j.indeks}
              onClick={() => onPilih(j.indeks)}
              className={cn('flex min-h-11 items-center gap-1.5 text-left text-sm text-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-krem-50', aktif === j.indeks ? 'font-bold' : 'font-normal')}
            >
              <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', j.warna)} />
              {j.teks}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
