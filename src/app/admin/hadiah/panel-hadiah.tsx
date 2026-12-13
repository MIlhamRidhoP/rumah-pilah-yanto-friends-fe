'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { formatDate, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  bisaKelolaHadiah,
  labelDibuatOleh,
  labelKategori,
  LABEL_METODE,
  labelLingkup,
  perluAlasan,
  PANEL_TABLET,
  poin,
  ringkasStok,
  statusHadiah,
  type HadiahAdmin
} from './data';

const LENCANA_STATUS = { AKTIF: 'sukses', HABIS: 'bahaya', KEDALUWARSA: 'bahaya', NONAKTIF: 'nonaktif' } as const;
const LABEL_STATUS = { AKTIF: 'Aktif', HABIS: 'Habis', KEDALUWARSA: 'Kedaluwarsa', NONAKTIF: 'Nonaktif' } as const;

/** Saklar Aktif (frame 278789): lintasan 44x24, kenop 18; teks penjelasan di kiri. `mati` = hanya baca (hadiah Global untuk Admin Wilayah). */
function SaklarAktif({ nama, nilai, mati, penjelasan, onUbah }: { nama: string; nilai: boolean; mati: boolean; penjelasan: string; onUbah: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={nilai}
      aria-label={`Aktif: ${nama}`}
      aria-disabled={mati || undefined}
      onClick={() => !mati && onUbah(!nilai)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-r1-12 bg-krem-50 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold text-hutan-900">{nilai ? 'Aktif · tampil ke Anggota' : 'Nonaktif · tidak tampil ke Anggota'}</span>
        <span className="text-xs text-tinta-700">{penjelasan}</span>
      </span>
      <span aria-hidden="true" className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', nilai ? 'bg-hutan-900' : 'bg-tinta-500', mati && 'opacity-60')}>
        <span className={cn('absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-all', nilai ? 'left-[23px]' : 'left-[3px]')} />
      </span>
    </button>
  );
}

export interface PanelHadiahProps {
  hadiah: HadiahAdmin | null;
  superAdmin: boolean;
  wilayah?: string | null;
  sedangMengubahStatus: boolean;
  posisi: string;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
  onTutup: () => void;
  onUbah: (h: HadiahAdmin) => void;
  onHapus: (h: HadiahAdmin) => void;
  onAktif: (h: HadiahAdmin, aktif: boolean) => void;
  onLihatPenukaran: (h: HadiahAdmin) => void;
}

/**
 * Panel samping Hadiah (frames 278152 dan 281026): kepala (nama, kategori, metode, poin), lencana (lingkup, pembuat, status, stok menipis),
 * rincian, saklar Aktif, kotak info (hadiah komunitas buatan Pengurus / Global baca saja), aksi Ubah, Lihat penukaran, Nonaktifkan, Hapus,
 * dan kaki dengan navigasi Sebelumnya/Berikutnya. "Dibuat oleh" menampilkan peran saja: BE belum mengirim nama pembuat.
 */
export function PanelHadiah({
  hadiah: h,
  superAdmin,
  wilayah,
  sedangMengubahStatus,
  posisi,
  onSebelumnya,
  onBerikutnya,
  onTutup,
  onUbah,
  onHapus,
  onAktif,
  onLihatPenukaran
}: PanelHadiahProps) {
  if (!h) return null;
  const status = statusHadiah(h);
  const kelola = bisaKelolaHadiah(h, superAdmin);
  const global = h.scope === 'GLOBAL';
  const menipis = h.stock !== null && h.stock > 0 && h.initialStock !== null && h.initialStock > 0 && h.stock <= Math.ceil(h.initialStock * 0.2);
  const pernahDitukar = h.redemptionCount > 0;

  return (
    <PanelSamping
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={h.name}
      keterangan={`${labelKategori(h.category)} · ${(LABEL_METODE[h.fulfillmentMethod] ?? h.fulfillmentMethod).toLowerCase()} · ${poin(h.costPoints)}`}
      className={PANEL_TABLET}
      lencana={
        <div className="flex flex-wrap gap-2">
          <Lencana varian={global ? 'hutan' : 'netral'}>{labelLingkup(h)}</Lencana>
          {h.dibuatOleh ? <Lencana varian="netral">Dibuat {labelDibuatOleh(h.dibuatOleh)}</Lencana> : null}
          <Lencana varian={LENCANA_STATUS[status]}>{LABEL_STATUS[status]}</Lencana>
          {menipis ? <Lencana varian="peringatan">Stok menipis</Lencana> : null}
          {h.isFeatured ? <Lencana varian="peringatan">Unggulan</Lencana> : null}
          {!kelola ? <Lencana varian="nonaktif">Baca saja</Lencana> : null}
        </div>
      }
      footer={
        <>
          <p className="mr-auto text-sm text-tinta-700" aria-live="polite">
            {posisi}
          </p>
          <Tombol varian="sekunder" disabled={!onSebelumnya} onClick={onSebelumnya} aria-label="Hadiah sebelumnya">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Sebelumnya
          </Tombol>
          <Tombol varian="sekunder" disabled={!onBerikutnya} onClick={onBerikutnya} aria-label="Hadiah berikutnya">
            Berikutnya
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Tombol>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <dl className="flex flex-col gap-3 rounded-r1-12 bg-krem-50 p-4">
          {[
            { label: 'Lingkup', nilai: global ? 'Global · semua komunitas' : `Komunitas · ${h.komunitasName ?? 'komunitas'}` },
            { label: 'Dibuat oleh', nilai: labelDibuatOleh(h.dibuatOleh) },
            { label: 'Harga', nilai: poin(h.costPoints) },
            { label: 'Stok', nilai: ringkasStok(h) },
            { label: 'Jumlah penukaran', nilai: formatNumber(h.redemptionCount) },
            ...(h.provider ? [{ label: 'Penyedia', nilai: h.provider }] : []),
            ...(h.fulfillmentInfo ? [{ label: 'Keterangan penyerahan', nilai: h.fulfillmentInfo }] : []),
            ...(h.expiresAt ? [{ label: 'Berlaku sampai', nilai: formatDate(h.expiresAt) }] : [])
          ].map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-4 text-sm">
              <dt className="shrink-0 text-tinta-700">{r.label}</dt>
              <dd className="break-words text-right font-semibold text-tinta-900">{r.nilai}</dd>
            </div>
          ))}
        </dl>

        <SaklarAktif
          nama={h.name}
          nilai={h.isActive}
          mati={!kelola || sedangMengubahStatus}
          penjelasan={kelola ? 'Hadiah dengan stok habis tidak tampil ke Anggota.' : 'Hanya Super Admin yang dapat mengubah saklar ini.'}
          onUbah={(v) => onAktif(h, v)}
        />

        {!kelola ? (
          <div className="flex flex-col gap-1 rounded-r1-12 bg-kuning-100 p-4">
            <p className="text-sm font-bold text-kuning-900">Hadiah Global: baca saja</p>
            <p className="text-sm text-tinta-900">
              Admin Wilayah {wilayah ?? ''} melihat hadiah dan penukaran Anggota wilayahnya, tetapi tidak mengubah, menonaktifkan, atau menghapus hadiah Global. Hubungi Super Admin.
            </p>
          </div>
        ) : perluAlasan(h) ? (
          <div className="flex flex-col gap-1 rounded-r1-12 bg-kuning-100 p-4">
            <p className="text-sm font-bold text-kuning-900">Hadiah komunitas buatan Pengurus</p>
            <p className="text-sm text-tinta-900">
              Admin dapat mengubah, menonaktifkan, atau menghapus dengan alasan wajib 5–300 karakter. Pengurus diberi tahu dan tercatat di jejak audit.
            </p>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-[10px]">
          {kelola ? (
            <Tombol onClick={() => onUbah(h)}>
              Ubah hadiah…
            </Tombol>
          ) : null}
          <Tombol varian="sekunder" className={kelola ? undefined : 'col-span-2'} onClick={() => onLihatPenukaran(h)}>
            Lihat penukaran
          </Tombol>
        </div>
        {kelola ? (
          <div className="grid grid-cols-2 gap-[10px]">
            {h.isActive ? (
              <Tombol varian="bahayaGaris" disabled={sedangMengubahStatus} onClick={() => onAktif(h, false)}>
                Nonaktifkan…
              </Tombol>
            ) : (
              <Tombol varian="sekunder" disabled={sedangMengubahStatus} onClick={() => onAktif(h, true)}>
                Aktifkan
              </Tombol>
            )}
            <Tombol varian="bahayaGaris" disabled={pernahDitukar} aria-describedby={pernahDitukar ? 'catatan-hapus-hadiah' : undefined} onClick={() => onHapus(h)}>
              Hapus…
            </Tombol>
          </div>
        ) : null}
        <p id="catatan-hapus-hadiah" className="text-xs text-tinta-700">
          {kelola
            ? 'Ubah, nonaktifkan, dan hapus hadiah buatan Pengurus wajib beralasan 5–300 karakter. Hadiah yang pernah ditukar tidak bisa dihapus, hanya dinonaktifkan.'
            : 'Ubah, nonaktifkan, dan hapus hadiah Global hanya oleh Super Admin. Hadiah komunitas di wilayah Anda tetap dapat diubah dengan alasan wajib.'}
        </p>
      </div>
    </PanelSamping>
  );
}
