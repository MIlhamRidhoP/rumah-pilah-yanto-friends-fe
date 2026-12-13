'use client';

import { ChevronDown } from 'lucide-react';
import { usePointRules } from '@/hooks/use-point-rules';
import { cn } from '@/lib/utils';

const EXAMPLE_KG = 2;

function PointRulesBody() {
  const { pointsPerKg, keaktifanPoints, eventPoints } = usePointRules();
  return (
    <div className="rounded-sm bg-surface p-2.5 text-[11px] text-muted">
      <p>
        Poin mengikuti aturan platform yang sama untuk semua komunitas dan <b>tidak bergantung pada harga</b> sampah. Aturan diatur oleh admin.
      </p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
        <li>
          <b>{pointsPerKg} poin per kg</b> sampah yang diverifikasi, apa pun jenisnya. Item bersatuan pcs (mis. galon) tidak dihitung per
          kg, jadi hanya mendapat poin keaktifan.
        </li>
        <li>
          <b>+{keaktifanPoints} poin keaktifan</b> setiap kali anggota melakukan setoran.
        </li>
        <li>
          <b>{eventPoints} poin</b> untuk event baru, kecuali admin menentukan jumlah lain.
        </li>
      </ul>
      <p className="mt-1.5">
        Contoh: setoran {EXAMPLE_KG} kg = {EXAMPLE_KG} × {pointsPerKg} + {keaktifanPoints} = <b>{EXAMPLE_KG * pointsPerKg + keaktifanPoints} poin</b>.
      </p>
      <p className="mt-1">
        Poin dan rupiah dihitung terpisah: poin dari berat, rupiah dari harga item. Mengubah aturan atau harga tidak mengubah setoran yang sudah
        tercatat, dan penyelesaian bank sampah hanya mengubah rupiah, bukan poin.
      </p>
    </div>
  );
}

/** How points are earned (platform point rules). `collapsible` renders it as a tap-to-open row for pages where it is secondary. */
export function PointRulesInfo({ collapsible = false, className }: { collapsible?: boolean; className?: string }) {
  if (!collapsible) {
    return (
      <div className={className}>
        <h2 className="text-sm font-bold text-ink">Mekanisme Poin</h2>
        <div className="mt-2">
          <PointRulesBody />
        </div>
      </div>
    );
  }
  return (
    <details className={cn('group rounded-lg border border-border bg-card p-3', className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-bold text-ink">
        Bagaimana poin dihitung?
        <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2">
        <PointRulesBody />
      </div>
    </details>
  );
}
