'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Tombol1 } from '@/components/pwa-1/elemen';

/** Shared read-only display of a freshly generated set of MFA recovery codes. */
export function RecoveryCodesPanel({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the codes are still visible to copy manually */
    }
  }

  return (
    <div className="rounded-r1-16 border border-pasir-200 bg-krem-50 p-4">
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[13px] font-semibold text-tinta-900">
        {codes.map((code) => (
          <span key={code}>{code}</span>
        ))}
      </div>
      <Tombol1 varian="garis" onClick={copyAll} className="mt-3">
        {copied ? (
          <>
            <Check className="h-4 w-4" /> Disalin
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" /> Salin semua
          </>
        )}
      </Tombol1>
    </div>
  );
}
