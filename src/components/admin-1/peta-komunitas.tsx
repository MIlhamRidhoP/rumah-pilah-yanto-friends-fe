'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { AdminKomunitasMap } from '@green-community/types';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { Lencana, type VarianLencana } from './lencana';
import { Tombol } from './tombol';

/** Warna penanda: hutan = baik, kuning = perlu perhatian, merah = bermasalah, abu = nonaktif/belum aktif. */
export type NadaPenanda = 'baik' | 'perhatian' | 'bahaya' | 'nonaktif';

/** Satu komunitas di peta = butir GET /admin/komunitas/map (C7). `lat`/`lng` null = belum punya koordinat (BE juga mengirimnya di `tanpaKoordinat`). */
export type TitikKomunitas = AdminKomunitasMap['items'][number];

/** Nada penanda dari data C7: ditangguhkan = bermasalah, perlu perhatian = kuning, disetujui = baik, selain itu (belum diverifikasi, ditolak) nonaktif. */
export function nadaTitik(t: Pick<TitikKomunitas, 'status' | 'perluPerhatian'>): NadaPenanda {
  if (t.status === 'SUSPENDED') return 'bahaya';
  if (t.perluPerhatian) return 'perhatian';
  if (t.status === 'APPROVED') return 'baik';
  return 'nonaktif';
}

const LABEL_STATUS: Record<string, string> = { APPROVED: 'Aktif', SUSPENDED: 'Ditangguhkan', PENDING: 'Menunggu verifikasi', REVIEW: 'Dalam peninjauan', REJECTED: 'Ditolak' };
export const labelStatusPeta = (status: string) => LABEL_STATUS[status] ?? status;
const LENCANA_STATUS: Record<string, VarianLencana> = { APPROVED: 'sukses', SUSPENDED: 'bahaya', PENDING: 'peringatan', REVIEW: 'peringatan', REJECTED: 'bahaya' };
/** Baris "Komunitas tanpa koordinat" yang tampil sebelum tombol Tampilkan semua ditekan. */
const BATAS_TANPA_KOORDINAT = 10;
const LABEL_TIER: Record<TitikKomunitas['tier'], string> = { NOL: 'Tanpa setoran', RENDAH: 'Rendah', SEDANG: 'Sedang', TINGGI: 'Tinggi' };
export const labelTierPeta = (tier: TitikKomunitas['tier']) => LABEL_TIER[tier];

const Isi = dynamic(() => import('./peta-komunitas-isi'), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex h-full min-h-[200px] items-center justify-center rounded-r1-20 bg-krem-50 text-sm text-tinta-700 motion-safe:animate-pulse">
      Memuat peta…
    </div>
  )
});

const legenda: { nada: NadaPenanda; label: string; kelas: string }[] = [
  { nada: 'baik', label: 'Aktif', kelas: 'bg-hutan-700' },
  { nada: 'perhatian', label: 'Perlu perhatian', kelas: 'bg-kuning-500' },
  { nada: 'bahaya', label: 'Ditangguhkan', kelas: 'bg-bahaya-600' },
  { nada: 'nonaktif', label: 'Belum aktif', kelas: 'bg-tinta-500' }
];
const titikNada: Record<NadaPenanda, string> = { baik: 'bg-hutan-700', perhatian: 'bg-kuning-500', bahaya: 'bg-bahaya-600', nonaktif: 'bg-tinta-500' };

export interface PetaKomunitasProps {
  data: AdminKomunitasMap;
  /** Tinggi peta dan daftar (px). Bawaan 420. */
  tinggi?: number;
  /** Tautan detail per komunitas (bawaan `/admin/komunitas/<id>`). */
  href?: (id: string) => string;
  /** Teks periode untuk kolom kg, mis. "1–18 Nov". */
  labelPeriode?: string;
  className?: string;
}

/**
 * Peta komunitas (frame 260706): kiri daftar komunitas 320 px (urut berat periode), kanan peta Leaflet + OpenStreetMap (atribusi di sudut),
 * di bawah legenda warna dan daftar "Komunitas tanpa koordinat" dari `tanpaKoordinat`. Memilih komunitas di daftar menggeser peta ke penandanya
 * (hanya bila punya koordinat). Kluster penanda belum ada: leaflet.markercluster tidak terpasang. Di tablet (< 1280) daftar menumpuk di atas peta.
 */
export function PetaKomunitas({ data, tinggi = 420, href = (id) => `/admin/komunitas/${id}`, labelPeriode, className }: PetaKomunitasProps) {
  const [terpilih, setTerpilih] = React.useState<string | null>(null);
  const berkoordinat = React.useMemo(() => data.items.filter((k): k is TitikKomunitas & { lat: number; lng: number } => k.lat !== null && k.lng !== null), [data.items]);
  const daftar = React.useMemo(() => [...data.items].sort((a, b) => b.kgPeriode - a.kgPeriode || a.name.localeCompare(b.name, 'id')), [data.items]);
  const tanpa = data.tanpaKoordinat;
  const [semuaTanpa, setSemuaTanpa] = React.useState(false);
  const tanpaTampil = semuaTanpa ? tanpa : tanpa.slice(0, BATAS_TANPA_KOORDINAT);
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-col gap-4 xl:flex-row">
        <ul aria-label="Daftar komunitas" className="flex w-full shrink-0 flex-col overflow-y-auto rounded-r1-20 bg-krem-50 p-2 xl:w-[320px]" style={{ maxHeight: tinggi }}>
          {daftar.map((k) => {
            const ada = k.lat !== null && k.lng !== null;
            return (
              <li key={k.id}>
                <button
                  type="button"
                  onClick={() => ada && setTerpilih(k.id)}
                  aria-pressed={terpilih === k.id}
                  aria-disabled={!ada || undefined}
                  title={ada ? undefined : 'Belum punya koordinat'}
                  className={cn(
                    'flex min-h-[52px] w-full items-center gap-3 rounded-r1-12 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                    terpilih === k.id ? 'bg-limau-100' : 'hover:bg-krem-200'
                  )}
                >
                  <span className={cn('h-3 w-3 shrink-0 rounded-full', titikNada[nadaTitik(k)])} aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold text-tinta-900">{k.name}</span>
                    <span className="truncate text-xs text-tinta-700">
                      {k.kecamatan} · {labelStatusPeta(k.status)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs font-semibold text-tinta-900">
                    {formatNumber(Math.round(k.kgPeriode * 10) / 10)} kg
                    <span className="block font-normal text-tinta-700">{labelTierPeta(k.tier)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div role="region" aria-label={`Peta ${berkoordinat.length} komunitas${labelPeriode ? `, ${labelPeriode}` : ''}`} className="relative z-0 isolate min-w-0 flex-1 overflow-hidden rounded-r1-20 bg-kartu" style={{ height: tinggi }}>
          <Isi titik={berkoordinat} tinggi={tinggi} terpilihId={terpilih} href={href} />
        </div>
      </div>
      <ul aria-label="Arti warna penanda" className="flex flex-wrap items-center gap-4 px-1 text-xs text-tinta-700">
        {legenda.map((l) => (
          <li key={l.nada} className="flex items-center gap-2">
            <span className={cn('h-3 w-3 rounded-full', l.kelas)} aria-hidden="true" />
            {l.label}
          </li>
        ))}
      </ul>
      {tanpa.length > 0 ? (
        <section aria-labelledby="judul-tanpa-koordinat" className="flex flex-col gap-2 rounded-r1-20 bg-krem-50 p-4">
          <h3 id="judul-tanpa-koordinat" className="text-sm font-bold text-hutan-900">
            Komunitas tanpa koordinat ({tanpa.length})
          </h3>
          <ul id="daftar-tanpa-koordinat" className="flex flex-col">
            {tanpaTampil.map((k) => (
              <li key={k.id} className="grid min-h-11 grid-cols-[minmax(0,1fr)_160px_88px] items-center gap-3 border-b border-krem-200 py-1 last:border-b-0">
                <span className="min-w-0 truncate text-sm font-semibold text-tinta-900">{k.name}</span>
                <span>
                  <Lencana varian={LENCANA_STATUS[k.status] ?? 'nonaktif'}>{labelStatusPeta(k.status)}</Lencana>
                </span>
                <Link href={href(k.id)} className="justify-self-end whitespace-nowrap rounded-r1-12 px-2 py-2 text-xs font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                  Lihat detail
                </Link>
              </li>
            ))}
          </ul>
          {tanpa.length > BATAS_TANPA_KOORDINAT ? (
            <Tombol varian="sekunder" className="self-start" aria-expanded={semuaTanpa} aria-controls="daftar-tanpa-koordinat" onClick={() => setSemuaTanpa((v) => !v)}>
              {semuaTanpa ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${formatNumber(tanpa.length)})`}
            </Tombol>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
