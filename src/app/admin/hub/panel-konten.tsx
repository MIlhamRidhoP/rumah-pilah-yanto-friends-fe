'use client';

import * as React from 'react';
import type { KnowledgeStatus } from '@green-community/types';
import { Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { BlockRenderer } from '@/components/pengetahuan/block-renderer';
import type { AdminArticle } from '@/components/pengetahuan/article-editor';
import { KNOWLEDGE_KIND_LABEL } from '@/components/pengetahuan/labels';
import { cn } from '@/lib/utils';
import { StatusLencana, useDetailKonten } from './dialog-konten';
import { LABEL_AKSES, tanggalPenuh } from './data';

export interface PanelKontenProps {
  artikel: AdminArticle | null;
  namaPemilik: string;
  onTutup: () => void;
  /** Mis. "3 dari 23 konten". */
  posisi: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
  sibuk: boolean;
  /** Konten pusat hanya dikelola Super Admin; Admin Wilayah membaca saja. */
  bolehKelolaPusat: boolean;
  /** Konten pusat: buka dialog Ubah / FAQ. */
  onUbah: (a: AdminArticle) => void;
  onStatus: (a: AdminArticle, berikut: KnowledgeStatus) => void;
  onHapus: (a: AdminArticle) => void;
  /** Konten komunitas: dialog alasan Arsipkan (A4-D6). */
  onArsipkanKomunitas: (a: AdminArticle) => void;
}

type Tab = 'konten' | 'pratinjau';

/**
 * Panel samping Konten (frame 288002 "Lihat konten", lebar 520): rincian, isi, dan aksi. Konten pusat: Ubah, Batalkan terbit / Publikasikan,
 * Arsipkan, Hapus. Konten komunitas hanya dibaca dan hanya bisa diarsipkan dengan alasan wajib (A4-D6), tanpa tombol Ubah.
 */
export function PanelKonten({ artikel, namaPemilik, onTutup, posisi, onSebelumnya, onBerikutnya, sibuk, bolehKelolaPusat, onUbah, onStatus, onHapus, onArsipkanKomunitas }: PanelKontenProps) {
  const [tab, setTab] = React.useState<Tab>('konten');
  const detail = useDetailKonten(artikel?.slug);
  React.useEffect(() => {
    setTab('konten');
  }, [artikel?.id]);

  if (!artikel) return null;
  const komunitas = Boolean(artikel.komunitasId);
  const rincian: [string, string][] = [
    ['Pemilik', komunitas ? namaPemilik : 'Pusat · semua komunitas'],
    ['Jenis', KNOWLEDGE_KIND_LABEL[artikel.kind]],
    ['Akses', LABEL_AKSES[artikel.visibility]],
    ['Diubah', tanggalPenuh(artikel.updatedAt)],
    ['Dibuat', tanggalPenuh(artikel.createdAt)]
  ];
  if (artikel.wasteTypes.length > 0) rincian.splice(2, 0, ['Kode katalog', artikel.wasteTypes.map((w) => `${w.code} ${w.name}`).join(', ')]);
  if (artikel.tags.length > 0) rincian.push(['Tag', artikel.tags.join(', ')]);

  const matikan = sibuk;
  const aksi = (
    <>
      {/* Konten komunitas: TANPA tombol Hapus (BE 403 "Konten komunitas hanya dapat diarsipkan Admin, bukan dihapus."); Hapus hanya untuk konten pusat berstatus Arsip. */}
      {komunitas ? (
        artikel.status === 'ARSIP' ? null : (
          <Tombol varian="bahayaGaris" disabled={matikan} onClick={() => onArsipkanKomunitas(artikel)}>
            Arsipkan…
          </Tombol>
        )
      ) : !bolehKelolaPusat ? null : (
        <>
          <Tombol varian="sekunder" disabled={matikan} onClick={() => onUbah(artikel)}>
            Ubah konten…
          </Tombol>
          {artikel.status === 'TAYANG' ? (
            <Tombol varian="sekunder" disabled={matikan} onClick={() => onStatus(artikel, 'DRAFT')}>
              Batalkan terbit…
            </Tombol>
          ) : artikel.status === 'DRAFT' ? (
            <Tombol disabled={matikan} onClick={() => onStatus(artikel, 'TAYANG')}>
              Publikasikan
            </Tombol>
          ) : (
            <Tombol varian="sekunder" disabled={matikan} onClick={() => onStatus(artikel, 'DRAFT')}>
              Pulihkan ke draf
            </Tombol>
          )}
          {artikel.status !== 'ARSIP' ? (
            <Tombol varian="bahayaGaris" disabled={matikan} onClick={() => onStatus(artikel, 'ARSIP')}>
              Arsipkan
            </Tombol>
          ) : (
            <Tombol varian="bahayaGaris" disabled={matikan} onClick={() => onHapus(artikel)}>
              Hapus…
            </Tombol>
          )}
        </>
      )}
    </>
  );

  return (
    <PanelSamping
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={artikel.title}
      keterangan={`${KNOWLEDGE_KIND_LABEL[artikel.kind]}${artikel.wasteTypes.length ? ` · ${artikel.wasteTypes.map((w) => w.code).join(', ')}` : ''} · diubah ${tanggalPenuh(artikel.updatedAt)}`}
      lencana={
        <div className="flex flex-wrap gap-2">
          <Lencana varian={komunitas ? 'netral' : 'hutan'}>{komunitas ? 'Komunitas' : 'Pusat'}</Lencana>
          <StatusLencana status={artikel.status} />
          <Lencana varian="netral">{LABEL_AKSES[artikel.visibility]}</Lencana>
        </div>
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tombol varian="sekunder" disabled={!onSebelumnya} onClick={onSebelumnya}>
              Sebelumnya
            </Tombol>
            <Tombol varian="sekunder" disabled={!onBerikutnya} onClick={onBerikutnya}>
              Berikutnya
            </Tombol>
          </div>
          <p className="text-xs text-tinta-700" aria-live="polite">
            {posisi}
          </p>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="Isi panel" className="flex w-fit gap-1 rounded-[14px] bg-krem-50 p-1">
          {(
            [
              ['konten', 'Konten'],
              ['pratinjau', 'Pratinjau Anggota']
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'flex h-11 items-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                tab === id ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-700 hover:bg-krem-200'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'konten' ? (
          <>
            <dl className="flex flex-col gap-3">
              {rincian.map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-28 shrink-0 text-xs text-tinta-700">{k}</dt>
                  <dd className="min-w-0 flex-1 text-sm font-semibold text-tinta-900">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-3">
              <p className="text-sm font-bold text-hutan-900">{komunitas ? 'Konten komunitas' : 'Konten pusat'}</p>
              <p className="text-xs text-tinta-900">
                {komunitas
                  ? 'Konten komunitas hanya dibaca. Admin hanya bisa mengarsipkannya dengan alasan wajib; Pengurus bisa menerbitkan ulang.'
                  : 'Hanya Admin yang mengubah, menerbitkan, dan mengarsipkan konten pusat. Pengurus komunitas hanya membaca.'}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold text-tinta-700">Isi konten</p>
              {detail.data ? (
                <p className="line-clamp-6 whitespace-pre-line text-sm text-tinta-900">{detail.data.body || artikel.excerpt}</p>
              ) : detail.isError ? (
                <div role="alert" className="flex items-center justify-between gap-3">
                  <p className="text-sm text-bahaya-600">Isi konten belum bisa dimuat.</p>
                  <Tombol varian="sekunder" onClick={() => void detail.refetch()}>
                    Coba lagi
                  </Tombol>
                </div>
              ) : (
                <p role="status" className="text-sm text-tinta-700">
                  Memuat isi konten…
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-4">
            <p className="text-base font-bold text-hutan-900">{artikel.title}</p>
            {detail.data ? (
              <BlockRenderer content={detail.data.content} />
            ) : detail.isError ? (
              <div role="alert" className="flex items-center justify-between gap-3">
                <p className="text-sm text-bahaya-600">Isi konten belum bisa dimuat.</p>
                <Tombol varian="sekunder" onClick={() => void detail.refetch()}>
                  Coba lagi
                </Tombol>
              </div>
            ) : (
              <p role="status" className="text-sm text-tinta-700">
                Memuat isi konten…
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 [&_button]:w-full">{aksi}</div>
        {komunitas ? null : <p className="text-xs text-tinta-700">{bolehKelolaPusat ? 'Arsip dan Batalkan terbit hanya untuk konten pusat. Semua perubahan tercatat di jejak audit.' : 'Konten pusat hanya dapat diubah Super Admin.'}</p>}
      </div>
    </PanelSamping>
  );
}
