'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tombol } from './tombol';

export interface KolomTabel<T> {
  id: string;
  judul: string;
  /** Kelas lebar kolom, mis. `w-[250px]`. Bawaan `flex-1`. */
  lebar?: string;
  render: (baris: T) => React.ReactNode;
  /** Bila ada, kepala kolom menjadi tombol pengurut: arah saat ini (aria-sort) dan aksi membaliknya. `none` = kolom bisa diurut tetapi belum dipakai. */
  urut?: { arah: 'asc' | 'desc' | 'none'; onUbah: () => void; label: string };
  /** Isi kepala kolom pengganti `judul` (mis. kotak centang "pilih semua"). `judul` tetap dipakai sebagai nama aksesibel. */
  kepala?: React.ReactNode;
}

export interface PaginasiTabel {
  ringkasan: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
}

export interface TabelProps<T> {
  kolom: KolomTabel<T>[];
  baris: T[];
  kunci: (baris: T) => string;
  /** Nama aksesibel baris (untuk pembaca layar) dipakai saat baris bisa dipilih. */
  labelBaris?: (baris: T) => string;
  kunciDipilih?: string | null;
  onPilih?: (baris: T) => void;
  paginasi?: PaginasiTabel;
  labelTabel: string;
  className?: string;
  /** Kunci baris yang dicentang (aksi massal): latar krem/50, tidak mengubah baris terpilih (detail). */
  kunciDicentang?: ReadonlySet<string>;
  /** Kunci baris aktif papan ketik (J/K): cincin fokus. Baris juga menjadi bisa difokus walau `onPilih` tidak ada. */
  kunciAktif?: string | null;
  /** Atribut `data-kunci` selalu dipasang di baris agar pemanggil bisa memfokuskannya. */
  barisBisaDifokus?: boolean;
}

/**
 * Tabel Admin 1.0 (node 248826): kartu putih radius 20, padding 16, gap 4.
 * Kepala 40 (krem/50, radius 10, huruf 12/600), baris 54 (padding 10/12, gap 12), pemisah 1 px krem/200.
 * Baris terpilih: limau/100 dengan garis 1 px hutan/900. Presentasi murni: data dan aksi dari props.
 */
export function Tabel<T>({ kolom, baris, kunci, labelBaris, kunciDipilih, onPilih, paginasi, labelTabel, className, kunciDicentang, kunciAktif, barisBisaDifokus }: TabelProps<T>) {
  const lebar = (k: KolomTabel<T>) => cn('min-w-0', k.lebar ?? 'flex-1');
  return (
    <div className={cn('flex flex-col gap-1 rounded-r1-20 bg-kartu p-4', className)}>
      <div role="grid" aria-label={labelTabel} className="flex flex-col gap-1">
        <div role="row" className="flex h-10 items-center gap-3 rounded-[10px] bg-krem-50 px-3">
          {kolom.map((k) => (
            <div
              key={k.id}
              role="columnheader"
              aria-sort={k.urut ? (k.urut.arah === 'asc' ? 'ascending' : k.urut.arah === 'desc' ? 'descending' : 'none') : undefined}
              className={cn(lebar(k), 'text-xs font-semibold uppercase text-tinta-700')}
            >
              {k.urut ? (
                <button
                  type="button"
                  onClick={k.urut.onUbah}
                  aria-label={k.urut.label}
                  className="relative -mx-1 flex h-10 min-w-11 items-center gap-1 rounded-[8px] px-1 uppercase before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  {k.kepala ?? k.judul}
                  {k.urut.arah === 'asc' ? (
                    <ArrowUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : k.urut.arah === 'desc' ? (
                    <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowUpDown className="h-4 w-4 shrink-0 text-tinta-500" aria-hidden="true" />
                  )}
                </button>
              ) : (
                (k.kepala ?? k.judul)
              )}
            </div>
          ))}
        </div>
        {baris.map((b, i) => {
          const id = kunci(b);
          const dipilih = kunciDipilih === id;
          const bisaPilih = Boolean(onPilih);
          const bisaFokus = bisaPilih || Boolean(barisBisaDifokus);
          const dicentang = kunciDicentang?.has(id) ?? false;
          const aktif = kunciAktif === id;
          return (
            <React.Fragment key={id}>
              {i > 0 ? <div className="h-px bg-krem-200" aria-hidden="true" /> : null}
              <div
                role="row"
                data-kunci={id}
                aria-selected={bisaPilih ? dipilih : undefined}
                aria-label={bisaFokus ? labelBaris?.(b) : undefined}
                tabIndex={bisaFokus ? (kunciAktif === undefined || aktif || (kunciAktif === null && i === 0) ? 0 : -1) : undefined}
                onClick={bisaPilih ? () => onPilih?.(b) : undefined}
                onKeyDown={
                  bisaPilih
                    ? (e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onPilih?.(b);
                        }
                      }
                    : undefined
                }
                className={cn(
                  'flex min-h-[54px] items-center gap-3 rounded-[10px] border px-3 py-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                  dipilih ? 'border-hutan-900 bg-limau-100' : 'border-transparent',
                  dicentang && !dipilih && 'bg-krem-50',
                  aktif && 'ring-2 ring-hutan-700',
                  bisaPilih && !dipilih && 'cursor-pointer hover:bg-krem-50'
                )}
              >
                {kolom.map((k) => (
                  <div key={k.id} role="gridcell" className={lebar(k)}>
                    {k.render(b)}
                  </div>
                ))}
              </div>
            </React.Fragment>
          );
        })}
      </div>
      {paginasi ? (
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <p className="text-xs text-tinta-700" aria-live="polite">
            {paginasi.ringkasan}
          </p>
          <div className="flex items-center gap-2">
            <Tombol varian="sekunder" onClick={paginasi.onSebelumnya} disabled={!paginasi.onSebelumnya}>
              Sebelumnya
            </Tombol>
            <Tombol varian="sekunder" onClick={paginasi.onBerikutnya} disabled={!paginasi.onBerikutnya}>
              Berikutnya
            </Tombol>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Sel dua baris: judul 14/600 dan keterangan 12 (node 248837). */
export function SelUtama({ judul, keterangan }: { judul: string; keterangan?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="truncate text-sm font-semibold text-tinta-900">{judul}</p>
      {keterangan ? <p className="truncate text-xs text-tinta-700">{keterangan}</p> : null}
    </div>
  );
}
