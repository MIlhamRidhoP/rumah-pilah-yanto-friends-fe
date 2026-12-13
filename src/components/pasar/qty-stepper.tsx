'use client';

import { useEffect, useId, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/**
 * Pengatur jumlah bilangan bulat. Target sentuh 44 px; batas bawah 1 dan batas atas `max` (stok atau batas pesanan).
 * B04: nilai tidak diubah diam-diam. "1.5" atau "1,5" ditolak dengan pesan (jumlah bilangan bulat = keputusan SEMENTARA PR 4),
 * kolom boleh dikosongkan sementara saat mengetik ulang, dan saat kolom ditinggalkan dalam keadaan tidak sah nilai terakhir
 * yang sah dipakai lagi dengan pesan yang menyebutnya.
 */
/** `r1` = pengatur jumlah Anggota 1.0 (node 20150): tombol 48 bergaris garis-kolom, angka 20/700 tanpa kotak. */
export function QtyStepper({ value, onChange, max, label, r1 }: { value: number; onChange: (next: number) => void; max: number; label: string; r1?: boolean }) {
  const upper = Math.max(1, max);
  const clamp = (n: number) => Math.min(Math.max(1, Math.floor(n)), upper);
  const [draft, setDraft] = useState(String(value));
  const [message, setMessage] = useState<string | null>(null);
  const messageId = useId();

  // Nilai dari luar (tombol +/-, batas stok baru) menimpa ketikan hanya bila berbeda dari yang sedang diketik.
  useEffect(() => {
    setDraft((current) => (/^\d+$/.test(current) && Number(current) === value ? current : String(value)));
  }, [value]);

  function handleType(raw: string) {
    setDraft(raw);
    const text = raw.trim();
    if (text === '') {
      setMessage(null);
      return;
    }
    if (!/^\d+$/.test(text)) {
      setMessage('Jumlah harus bilangan bulat');
      return;
    }
    const n = Number(text);
    if (n < 1) {
      setMessage('Jumlah minimal 1');
      return;
    }
    if (n > upper) {
      setMessage(`Jumlah maksimal ${upper}`);
      setDraft(String(upper));
      onChange(upper);
      return;
    }
    setMessage(null);
    onChange(n);
  }

  function handleBlur() {
    const text = draft.trim();
    if (/^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= upper) return;
    setDraft(String(value));
    if (text !== '') setMessage(`Jumlah harus bilangan bulat 1 sampai ${upper}. Jumlah tetap ${value}.`);
  }

  function step(next: number) {
    setMessage(null);
    onChange(clamp(next));
  }

  const btn = r1 ? 'flex h-12 w-12 items-center justify-center rounded-full border border-garis-kolom bg-kartu text-tinta-900 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700' : 'flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-ink disabled:opacity-40';
  return (
    <div className="inline-flex flex-col gap-1">
      <div className="inline-flex items-center gap-2" role="group" aria-label={label}>
        <button type="button" className={btn} aria-label="Kurangi jumlah" disabled={value <= 1} onClick={() => step(value - 1)}>
          <Minus className={r1 ? 'h-6 w-6' : 'h-4 w-4'} />
        </button>
        <input
          inputMode="numeric"
          aria-label={`Jumlah ${label}`}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={r1 ? 'h-12 w-11 min-w-[44px] bg-transparent text-center text-xl font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 aria-[invalid=true]:text-bahaya-600' : 'h-11 w-14 rounded-sm border border-border bg-card text-center text-sm font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 aria-[invalid=true]:border-danger'}
          value={draft}
          onChange={(e) => handleType(e.target.value)}
          onBlur={handleBlur}
        />
        <button type="button" className={btn} aria-label="Tambah jumlah" disabled={value >= max} onClick={() => step(value + 1)}>
          <Plus className={r1 ? 'h-6 w-6' : 'h-4 w-4'} />
        </button>
      </div>
      {message ? (
        <p id={messageId} role="alert" className={r1 ? 'max-w-[12rem] text-xs font-bold text-bahaya-600' : 'max-w-[12rem] text-[11px] font-medium text-danger'}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
