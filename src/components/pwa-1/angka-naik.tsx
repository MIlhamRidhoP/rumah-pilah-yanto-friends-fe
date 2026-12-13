'use client';

import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'framer-motion';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';

/*
 * Angka naik 1.0: hitung 0 ke nilai 800 ms ease-out saat pertama tampil di layar.
 * Nilai berubah (mis. ganti tab rentang): beranimasi dari nilai yang sedang tampil ke nilai baru, bukan dari 0.
 * `kunci` (opsional) mengingat nilai terakhir lintas pasang-ulang komponen, supaya saat layar memuat ulang data (kerangka lalu angka) animasinya
 * tetap dari nilai lama. Prefers-reduced-motion: langsung nilai akhir. Pembaca layar membaca nilai akhir saja.
 */

/** 'angka' = bilangan bulat berpemisah id-ID tanpa satuan (satuan dipasang pemanggil). */
export type FormatAngka1 = 'kg' | 'rupiah' | 'pts' | 'angka';

const NILAI_TERAKHIR = new Map<string, number>();

function teks(n: number, format: FormatAngka1): string {
  if (format === 'kg') return `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} kg`;
  if (format === 'rupiah') return `Rp ${formatRupiah(n)}`;
  if (format === 'angka') return formatNumber(Math.round(n));
  return `${formatNumber(Math.round(n))} pts`;
}

interface Props {
  nilai: number;
  format: FormatAngka1;
  kunci?: string;
  className?: string;
}

export function AngkaNaik1({ nilai, format, kunci, className }: Props) {
  const kurangiGerak = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const terlihat = useInView(ref, { once: true });
  const awal = kunci ? (NILAI_TERAKHIR.get(kunci) ?? 0) : 0;
  const [tampil, setTampil] = useState(kurangiGerak ? nilai : awal);
  const sekarang = useRef(tampil);

  useEffect(() => {
    if (kunci) NILAI_TERAKHIR.set(kunci, nilai);
    if (kurangiGerak) {
      sekarang.current = nilai;
      setTampil(nilai);
      return;
    }
    if (!terlihat) return;
    const kontrol = animate(sekarang.current, nilai, {
      duration: 0.8,
      ease: 'easeOut',
      onUpdate: (v) => {
        sekarang.current = v;
        setTampil(v);
      }
    });
    return () => kontrol.stop();
  }, [nilai, terlihat, kurangiGerak, kunci]);

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      <span aria-hidden="true">{teks(tampil, format)}</span>
      <span className="sr-only">{teks(nilai, format)}</span>
    </span>
  );
}
