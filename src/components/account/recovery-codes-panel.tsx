'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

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
    <div className="rounded-[12px] border border-border bg-surface p-4">
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[13px] font-semibold text-ink">
        {codes.map((code) => (
          <span key={code}>{code}</span>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={copyAll} className="mt-3 w-full">
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5" /> Disalin
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" /> Salin semua
          </>
        )}
      </Button>
    </div>
  );
}
