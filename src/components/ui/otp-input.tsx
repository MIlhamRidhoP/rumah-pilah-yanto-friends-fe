'use client';

import { useRef } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  className?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  autoFocus = false,
  disabled = false,
  className
}: OtpInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  function distributeDigits(index: number, cleaned: string) {
    const next = [...digits];
    let i = index;
    let d = 0;
    while (i < length && d < cleaned.length) {
      next[i] = cleaned[d];
      i += 1;
      d += 1;
    }
    onChange(next.join(''));
    inputRefs.current[Math.min(i, length - 1)]?.focus();
  }

  function handleDigitChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, '');

    if (cleaned.length > 1) {
      distributeDigits(index, cleaned);
      return;
    }

    const digit = cleaned.slice(-1);
    const next = [...digits];
    next[index] = digit;
    onChange(next.join(''));
    if (digit && index < length - 1) inputRefs.current[index + 1]?.focus();
  }

  function handlePaste(index: number, e: ClipboardEvent<HTMLInputElement>) {
    const cleaned = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!cleaned) return;
    e.preventDefault();
    distributeDigits(index, cleaned);
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Backspace' || digits[index] || index === 0) return;
    e.preventDefault();
    const next = [...digits];
    next[index - 1] = '';
    onChange(next.join(''));
    inputRefs.current[index - 1]?.focus();
  }

  return (
    <div className={cn('flex justify-between gap-2', className)} role="group" aria-label={`Kode ${digits.length} digit`}>
      {digits.map((digit, index) => (
        <input
          key={index}
          aria-label={`Digit ${index + 1} dari ${digits.length}`}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          disabled={disabled}
          autoFocus={autoFocus && index === 0}
          value={digit}
          onChange={(e) => handleDigitChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          className="h-14 w-12 rounded-sm border border-border bg-card text-center text-lg font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50"
        />
      ))}
    </div>
  );
}
