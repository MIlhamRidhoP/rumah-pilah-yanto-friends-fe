'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lencana, Tombol, PanelDetail } from '@/components/admin-1';
import { LABEL_RISIKO, VARIAN_RISIKO, alasanDiff, olehAdmin, pasanganSebelumSesudah, risikoAksi } from './risiko';
import { judulAksi, labelObjek, waktuWib } from './label';
import { formatNumber } from '@/lib/format';
import { labelKunciData, labelNilaiData } from '@/lib/label-mentah';

export interface Peristiwa {
  id: string;
  createdAt: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string; name: string; email: string } | null;
  diff: unknown;
  /** Komunitas konteks entri (AuditLog.komunitasId), bila BE mengirim. */
  komunitasId?: string | null;
}

const SAMAR = '[DISEMBUNYIKAN]';
const WAKTU_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const TANGGAL_SAJA = /^\d{4}-\d{2}-\d{2}$/;
const ID_INTERNAL = /^c[a-z0-9]{24}$/;
/** Sudah tampil di tempat lain pada panel (judul dan baris "Alasan"), jadi tidak diulang di pohon perubahan. */
const KUNCI_TERPISAH = ['byAdmin', 'reason', 'alasan'];

function tanpaKunciTerpisah(diff: unknown): unknown {
  if (!diff || typeof diff !== 'object' || Array.isArray(diff)) return diff;
  return Object.fromEntries(Object.entries(diff as Record<string, unknown>).filter(([k]) => !KUNCI_TERPISAH.includes(k)));
}

function Nilai({ nilai, kunci }: { nilai: unknown; kunci?: string }) {
  if (nilai === null || nilai === undefined) return <span className="text-tinta-700">kosong</span>;
  if (typeof nilai === 'boolean') return <>{nilai ? 'ya' : 'tidak'}</>;
  if (nilai === SAMAR) return <span className="italic text-tinta-700">disembunyikan</span>;
  if (typeof nilai === 'number') return <>{formatNumber(nilai)}</>;
  // Waktu dari server berzona UTC; ditulis dalam WIB supaya tanggalnya tidak bergeser.
  if (typeof nilai === 'string' && WAKTU_ISO.test(nilai) && !Number.isNaN(Date.parse(nilai))) return <>{waktuWib(nilai).penuh}</>;
  if (typeof nilai === 'string' && TANGGAL_SAJA.test(nilai)) {
    const w = waktuWib(`${nilai}T12:00:00+07:00`);
    return <>{w.penuh.split(',')[0]}</>;
  }
  if (typeof nilai === 'string' && ID_INTERNAL.test(nilai)) return <span className="break-all text-tinta-700">ID {nilai}</span>;
  // R-3: enum mentah (PENDING, OLAHAN, ...) tampil sebagai label Indonesia.
  if (typeof nilai === 'string') return <>{labelNilaiData(kunci, nilai)}</>;
  return <>{String(nilai)}</>;
}

/** Perubahan data sebagai daftar kunci dan nilai; objek bersarang menjorok. Kunci dan enum dipetakan ke label Indonesia (R-3). */
function PohonDiff({ nilai, kunci }: { nilai: unknown; kunci?: string }) {
  if (Array.isArray(nilai)) {
    if (nilai.length === 0) return <span className="text-tinta-700">kosong</span>;
    return (
      <ul className="flex flex-col gap-1">
        {nilai.map((v, i) => (
          <li key={i} className="flex gap-1">
            <span className="text-tinta-700" aria-hidden="true">
              –
            </span>
            <div className="min-w-0">
              <PohonDiff nilai={v} kunci={kunci} />
            </div>
          </li>
        ))}
      </ul>
    );
  }
  if (nilai && typeof nilai === 'object') {
    const pasangan = Object.entries(nilai as Record<string, unknown>);
    if (pasangan.length === 0) return <span className="text-tinta-700">kosong</span>;
    return (
      <dl className="flex flex-col gap-1">
        {pasangan.map(([k, v]) => {
          const anak = v !== null && typeof v === 'object';
          return (
            <div key={k} className={anak ? 'flex flex-col' : 'flex flex-wrap gap-x-2'}>
              <dt className="break-all text-xs font-semibold text-tinta-700">{labelKunciData(k)}</dt>
              <dd className={anak ? 'ml-3 border-l border-krem-200 pl-2' : 'min-w-0 break-words text-xs text-tinta-900'}>
                {anak ? <PohonDiff nilai={v} kunci={k} /> : <Nilai nilai={v} kunci={k} />}
              </dd>
            </div>
          );
        })}
      </dl>
    );
  }
  return (
    <span className="break-words text-xs text-tinta-900">
      <Nilai nilai={nilai} kunci={kunci} />
    </span>
  );
}

/** Sebelum/Sesudah (frame 263071): baris merah dicoret untuk nilai lama, hijau untuk nilai baru. */
function BarisSebelumSesudah({ pasangan }: { pasangan: { kunci: string; dari: unknown; ke: unknown }[] }) {
  return (
    <ul className="flex flex-col gap-1" aria-label="Sebelum dan sesudah">
      {pasangan.map((x) => (
        <li key={x.kunci} className="flex flex-col gap-1">
          <p className="break-all text-xs font-semibold text-tinta-700">{labelKunciData(x.kunci)}</p>
          <p className="flex items-center gap-2 rounded-r1-12 bg-bahaya-100 px-2 py-1.5 text-xs">
            <span className="shrink-0 font-semibold text-bahaya-600">Sebelum</span>
            <span className="break-all text-bahaya-600 line-through">
              <Nilai nilai={x.dari} kunci={x.kunci} />
            </span>
          </p>
          <p className="flex items-center gap-2 rounded-r1-12 bg-daun-100 px-2 py-1.5 text-xs">
            <span className="shrink-0 font-semibold text-hutan-900">Sesudah</span>
            <span className="break-all font-semibold text-tinta-900">
              <Nilai nilai={x.ke} kunci={x.kunci} />
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

const kosong = (d: unknown) => d === null || d === undefined || (typeof d === 'object' && Object.keys(d as object).length === 0);

/** Panel detail peristiwa (frame 152897, node "Panel detail peristiwa" 312 lebar). Data dari item daftar GET /audit-logs. */
export function PanelPeristiwa({ p, tautan, dalamPanelSamping }: { p: Peristiwa; tautan?: { href: string; label: string }; /** Dipakai di PanelSamping: judul dan kartu tidak digambar ulang. */ dalamPanelSamping?: boolean }) {
  const [tersalin, setTersalin] = useState(false);
  const waktu = waktuWib(p.createdAt);
  const risiko = risikoAksi(p.action);
  const admin = olehAdmin(p.diff);
  const pasangan = pasanganSebelumSesudah(p.diff);
  const alasan = alasanDiff(p.diff);
  const perubahan = tanpaKunciTerpisah(p.diff);

  async function salin() {
    try {
      await navigator.clipboard.writeText(p.id);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 2500);
    } catch {
      setTersalin(false);
    }
  }

  return (
    <PanelDetail
      sembunyikanJudul={dalamPanelSamping}
      className={dalamPanelSamping ? '!w-full !bg-transparent !p-0' : undefined}
      judul={judulAksi(p.action, admin)}
      keterangan={waktu.penuh}
      lencana={<Lencana varian={VARIAN_RISIKO[risiko]}>{`Risiko ${LABEL_RISIKO[risiko].toLowerCase()}`}</Lencana>}
      rincian={[
        { label: 'Pelaku', nilai: p.actor ? `${p.actor.name} · ${p.actor.email}` : 'Sistem (tanpa pelaku orang)' },
        { label: 'Objek', nilai: <span className="break-all">{`${labelObjek(p.entityType)} · ${p.entityId}`}</span> },
        { label: 'Kode dan ID peristiwa', nilai: <span className="break-all">{`${p.action} · ${p.id}`}</span> },
        ...(admin ? [{ label: 'Dampak', nilai: 'Pengurus komunitas diberi tahu. Tercatat di jejak audit.' }] : [])
      ]}
      catatanAtas={
        <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-3">
          <p className="text-xs font-semibold text-tinta-700">Perubahan data</p>
          {kosong(perubahan) && !alasan ? (
            <p className="text-xs text-tinta-900">Tidak ada nilai yang dicatat. Kata sandi dan rahasia lain tidak pernah disimpan di jejak audit.</p>
          ) : kosong(perubahan) ? null : (
            <div className="max-h-[320px] overflow-auto">
              {pasangan ? <BarisSebelumSesudah pasangan={pasangan} /> : <PohonDiff nilai={perubahan} />}
            </div>
          )}
          {alasan ? <p className="text-xs text-tinta-900">Alasan: {labelNilaiData('reason', alasan)}</p> : null}
        </div>
      }
      aksi={
        <>
          {tautan ? (
            <Link
              href={tautan.href}
              className="inline-flex h-11 items-center justify-center rounded-r1-12 bg-hutan-900 px-4 text-sm font-semibold text-white hover:bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
            >
              {tautan.label}
            </Link>
          ) : null}
          <Tombol varian="sekunder" onClick={() => void salin()}>
            {tersalin ? 'ID tersalin' : 'Salin ID peristiwa'}
          </Tombol>
        </>
      }
    />
  );
}
