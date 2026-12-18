'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { BarisBantuan } from '@/components/auth-1/auth-1';

const PANJANG = 6;

/**
 * OTP / Kotak 6 digit (papan Sistem 1.0; frame Verifikasi email 72142 dst.): enam kotak tinggi 56, radius 14, jarak 8, digit 24/700.
 * Kosong: krem/50 garis 1,5; fokus: garis daun/600 2,5; terisi: putih; galat: bahaya. Tinggi kotak 56 >= target 44.
 */
export function KotakOtp1({
  id,
  nilai,
  onUbah,
  galat,
  bantuan,
  nonaktif,
  autoFocus
}: {
  id: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  galat?: string | null;
  bantuan?: string;
  nonaktif?: boolean;
  autoFocus?: boolean;
}) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const focusedOnce = React.useRef(false);
  const digit = Array.from({ length: PANJANG }, (_, i) => nilai[i] ?? '');

  React.useEffect(() => {
    if (autoFocus && !nonaktif && !focusedOnce.current) {
      focusedOnce.current = true;
      refs.current[0]?.focus();
    }
  }, [autoFocus, nonaktif]);

  function isi(mulai: number, bersih: string) {
    const next = [...digit];
    let i = mulai;
    for (const d of bersih) {
      if (i >= PANJANG) break;
      next[i] = d;
      i += 1;
    }
    onUbah(next.join(''));
    refs.current[Math.min(i, PANJANG - 1)]?.focus();
  }

  function ubah(i: number, mentah: string) {
    const bersih = mentah.replace(/\D/g, '');
    if (bersih.length > 1) return isi(bersih.length >= PANJANG ? 0 : i, bersih);
    const next = [...digit];
    next[i] = bersih.slice(-1);
    onUbah(next.join(''));
    if (bersih && i < PANJANG - 1) refs.current[i + 1]?.focus();
  }

  function tombol(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digit[i] && i > 0) {
      e.preventDefault();
      const next = [...digit];
      next[i - 1] = '';
      onUbah(next.join(''));
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) {
      e.preventDefault();
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < PANJANG - 1) {
      e.preventDefault();
      refs.current[i + 1]?.focus();
    }
  }

  function tempel(i: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const bersih = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!bersih) return;
    e.preventDefault();
    isi(bersih.length >= PANJANG ? 0 : i, bersih);
  }

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Kode 6 angka" aria-describedby={galat || bantuan ? `${id}-bantuan` : undefined} className="flex gap-1.5 sm:gap-2">
        {digit.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={i === 0 ? id : undefined}
            aria-label={`Angka ${i + 1} dari ${PANJANG}`}
            aria-invalid={galat ? true : undefined}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={PANJANG}
            autoFocus={autoFocus && i === 0}
            disabled={nonaktif}
            value={d}
            onChange={(e) => ubah(i, e.target.value)}
            onKeyDown={(e) => tombol(i, e)}
            onPaste={(e) => tempel(i, e)}
            onFocus={(e) => e.target.select()}
            className={cn(
              'h-14 w-full min-w-0 flex-1 rounded-[14px] border-[1.5px] text-center text-2xl font-bold text-tinta-900 outline-none focus:border-[2.5px] focus:border-daun-600 disabled:bg-krem-200 disabled:text-tinta-700',
              galat ? 'border-bahaya-600 bg-bahaya-50' : d ? 'border-garis-kolom bg-kartu' : 'border-garis-kolom bg-krem-50'
            )}
          />
        ))}
      </div>
      <BarisBantuan id={id} bantuan={bantuan} galat={galat} />
    </div>
  );
}
