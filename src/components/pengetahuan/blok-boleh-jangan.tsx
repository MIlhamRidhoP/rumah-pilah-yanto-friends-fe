'use client';

import { Check, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KnowledgeBlock } from '@green-community/types';

/**
 * Blok "Boleh dan Jangan" (keputusan pemilik 12 Des 2026, butir 7; Pengurus 1.0 section 26): dua kolom, hijau "Boleh" dan merah "Jangan".
 * Tipe `dos_donts` sudah ada di KnowledgeBlock (packages/types); BE menerima maks 20 butir per kolom, 300 karakter per butir.
 */
export type BlokBolehJangan = Extract<KnowledgeBlock, { type: 'dos_donts' }>;
export type BlokPengetahuan = KnowledgeBlock;

export const MAKS_BUTIR_BOLEH_JANGAN = 20;
export const MAKS_PANJANG_BUTIR = 300;

function Kolom({ judul, butir, boleh }: { judul: string; butir: string[]; boleh: boolean }) {
  const Ikon = boleh ? Check : X;
  return (
    <section aria-label={judul} className={cn('flex min-w-0 flex-col gap-2 rounded-r1-16 p-3.5', boleh ? 'bg-daun-100 text-hutan-900' : 'bg-bahaya-100 text-bahaya-600')}>
      <h3 className="flex items-center gap-1.5 text-base font-bold">
        <Ikon className="h-5 w-5 shrink-0" aria-hidden="true" />
        {judul}
      </h3>
      <ul className="flex flex-col gap-2">
        {butir.map((b, i) => (
          <li key={i} className="flex items-start gap-1.5 break-words text-sm leading-[1.5] text-tinta-900">
            <Ikon className={cn('mt-0.5 h-4 w-4 shrink-0', boleh ? 'text-hutan-700' : 'text-bahaya-600')} aria-hidden="true" />
            <span className="min-w-0">{b}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Tampilan baca dan pratinjau: dua kolom sejajar; bila salah satu kosong, kolom yang ada memenuhi lebar. */
export function BolehJanganView({ boleh, jangan }: { boleh: string[]; jangan: string[] }) {
  const b = boleh.filter((x) => x.trim());
  const j = jangan.filter((x) => x.trim());
  if (b.length === 0 && j.length === 0) return null;
  return (
    <div className={cn('grid gap-3', b.length > 0 && j.length > 0 ? 'grid-cols-2' : 'grid-cols-1')}>
      {b.length > 0 ? <Kolom judul="Boleh" butir={b} boleh /> : null}
      {j.length > 0 ? <Kolom judul="Jangan" butir={j} boleh={false} /> : null}
    </div>
  );
}

function DaftarButir({ judul, nilai, onUbah, boleh, idDasar }: { judul: string; nilai: string[]; onUbah: (v: string[]) => void; boleh: boolean; idDasar: string }) {
  const Ikon = boleh ? Check : X;
  return (
    <fieldset className={cn('flex flex-col gap-2 rounded-r1-16 p-3', boleh ? 'bg-daun-100' : 'bg-bahaya-100')}>
      <legend className={cn('flex items-center gap-1.5 px-1 text-base font-bold', boleh ? 'text-hutan-900' : 'text-bahaya-600')}>
        <Ikon className="h-5 w-5" aria-hidden="true" />
        {judul}
      </legend>
      {nilai.map((b, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input
            aria-label={`${judul} butir ${i + 1}`}
            id={`${idDasar}-${i}`}
            maxLength={MAKS_PANJANG_BUTIR}
            value={b}
            onChange={(e) => onUbah(nilai.map((x, k) => (k === i ? e.target.value : x)))}
            className="h-12 min-w-0 flex-1 rounded-r1-12 border border-pasir-200 bg-kartu px-3 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            placeholder={boleh ? 'Mis. Bilas kemasan sebelum disetor' : 'Mis. Mencampur sampah basah dan kering'}
          />
          <button
            type="button"
            aria-label={`Hapus butir ${judul} ${i + 1}`}
            onClick={() => onUbah(nilai.filter((_, k) => k !== i))}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-kartu text-bahaya-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={nilai.length >= MAKS_BUTIR_BOLEH_JANGAN}
        onClick={() => onUbah([...nilai, ''])}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full bg-kartu px-4 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:text-tinta-500"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Tambah butir {judul}
      </button>
    </fieldset>
  );
}

/** Penyunting blok: dua daftar butir bertumpuk (lebar 358 terlalu sempit untuk dua kolom isian); pratinjau dan baca tetap dua kolom. */
export function BolehJanganEditor({ blockKey, boleh, jangan, onUbah }: { blockKey: string; boleh: string[]; jangan: string[]; onUbah: (patch: { boleh?: string[]; jangan?: string[] }) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <DaftarButir judul="Boleh" boleh nilai={boleh} onUbah={(v) => onUbah({ boleh: v })} idDasar={`boleh-${blockKey}`} />
      <DaftarButir judul="Jangan" boleh={false} nilai={jangan} onUbah={(v) => onUbah({ jangan: v })} idDasar={`jangan-${blockKey}`} />
    </div>
  );
}
