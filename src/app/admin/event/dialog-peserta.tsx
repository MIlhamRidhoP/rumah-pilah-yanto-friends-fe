'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { cn } from '@/lib/utils';
import { formatDateTime, formatNumber } from '@/lib/format';
import { AreaIsian, DialogFormulir, Isian, KotakDampak, RingkasanDialog, tampilkanToastBerhasil } from '@/components/admin-1';
import { DialogAlasanEvent } from './dialog-alasan-event';
import {
  ALASAN_MAKS,
  ALASAN_MIN,
  alasanWajib,
  keteranganPeserta,
  muatUlangEvent,
  namaPeserta,
  pesanGalat,
  tanggalSingkat,
  usePratinjauPoin,
  type EventItem,
  type PesertaEvent
} from './data';

/** PATCH /events/:id/participants/:pid/qualification. Centang tersimpan langsung; BE menolak setelah poin dibagikan. */
export function useCentang(eventId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = React.useState<string | undefined>();
  const ubah = useMutation({
    mutationFn: ({ pesertaId, memenuhi }: { pesertaId: string; memenuhi: boolean }) =>
      api(`/events/${eventId}/participants/${pesertaId}/qualification`, { method: 'PATCH', body: { qualified: memenuhi } }),
    onMutate: () => setGalat(undefined),
    onSuccess: () => muatUlangEvent(queryClient, eventId),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memperbarui status memenuhi syarat.'))
  });
  return { ubah, galat };
}

/**
 * Baris peserta (frame 282366, node 186856): tinggi 44, terpilih limau/100, kotak 18 hutan/900. `hanyaBaca` = tanpa kotak centang
 * (event Global bagi Admin Wilayah, atau setelah poin dibagikan tetap kotak tetapi terkunci).
 */
export function BarisCentang({
  p,
  tercentang,
  terkunci,
  hanyaBaca,
  onUbah
}: {
  p: PesertaEvent;
  tercentang: boolean;
  terkunci: boolean;
  hanyaBaca?: boolean;
  onUbah: (v: boolean) => void;
}) {
  if (hanyaBaca) {
    return (
      <li className={cn('flex min-h-11 items-center gap-[10px] rounded-[10px] px-3 py-1', tercentang && 'bg-limau-100')}>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm text-tinta-900', tercentang && 'font-semibold')}>{namaPeserta(p)}</span>
          <span className="block truncate text-xs text-tinta-700">
            {keteranganPeserta(p)} · {tercentang ? 'Memenuhi syarat' : 'Belum dicentang'}
          </span>
        </span>
      </li>
    );
  }
  return (
    <li>
      <label
        className={cn(
          'flex min-h-11 items-center gap-[10px] rounded-[10px] px-3 py-1',
          tercentang && 'bg-limau-100',
          terkunci ? 'cursor-default' : 'cursor-pointer hover:bg-krem-50',
          tercentang && !terkunci && 'hover:bg-limau-100'
        )}
      >
        <input type="checkbox" className="peer sr-only" checked={tercentang} disabled={terkunci} onChange={(e) => onUbah(e.target.checked)} />
        <span
          aria-hidden="true"
          className={cn(
            'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border border-tinta-500 bg-kartu peer-focus-visible:ring-2 peer-focus-visible:ring-hutan-700 peer-focus-visible:ring-offset-2',
            tercentang && 'border-hutan-900 bg-hutan-900'
          )}
        >
          {tercentang ? <Check className="h-3 w-3 text-white" strokeWidth={3} /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm text-tinta-900', tercentang && 'font-semibold')}>{namaPeserta(p)}</span>
          <span className="block truncate text-xs text-tinta-700">
            {keteranganPeserta(p)} · Daftar {formatDateTime(p.registeredAt)}
          </span>
        </span>
        {tercentang ? <span className="shrink-0 text-xs font-semibold text-hutan-900">Memenuhi syarat</span> : null}
      </label>
    </li>
  );
}

/**
 * Dialog Bagikan poin (frame 283963, node 166603): ringkasan dari GET /events/:id/award-preview (penerima, total poin, terdaftar,
 * dibagikan oleh), lalu POST /events/:id/award-points. Hanya sekali. Catatan: wajib 5..300 untuk event komunitas buatan Pengurus,
 * opsional lainnya; tercatat di jejak audit (BE tidak meneruskannya ke notifikasi penerima).
 */
export function DialogBagikanPoin({ event, namaAdmin, peranAdmin, onTutup }: { event: EventItem; namaAdmin?: string; peranAdmin: string; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const pratinjau = usePratinjauPoin(event.id);
  const [galat, setGalat] = React.useState<string | undefined>();
  const [catatan, setCatatan] = React.useState('');
  const wajib = alasanWajib(event);
  const p = pratinjau.data;
  const panjang = catatan.trim().length;
  const catatanTidakSah = (wajib && panjang < ALASAN_MIN) || (panjang > 0 && panjang < ALASAN_MIN);
  const idCatatan = React.useId();

  const bagikan = useMutation({
    mutationFn: () => api(`/events/${event.id}/award-points`, { method: 'POST', body: panjang > 0 ? { reason: catatan.trim() } : {} }),
    onSuccess: () => {
      muatUlangEvent(queryClient, event.id);
      tampilkanToastBerhasil('Poin dibagikan', p ? `${formatNumber(p.totalPoin)} poin ke ${formatNumber(p.penerima)} peserta.` : undefined);
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal membagikan poin.'))
  });

  const sudah = p?.sudahDibagikan ?? false;
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Bagikan poin event"
      objek={`${event.title} · ${event.scope === 'KOMUNITAS' ? event.komunitasName ?? 'Komunitas' : 'Global'} · ${formatNumber(event.pointsReward)} poin per peserta`}
      labelSimpan={p ? `Bagikan ${formatNumber(p.totalPoin)} poin` : 'Bagikan poin'}
      onSimpan={() => bagikan.mutate()}
      simpanNonaktif={!p || p.penerima === 0 || sudah || p.dibatalkan || catatanTidakSah}
      sedangMemproses={bagikan.isPending}
      galat={galat ?? (pratinjau.isError ? pesanGalat(pratinjau.error, 'Ringkasan poin belum bisa dimuat.') : undefined)}
    >
      <RingkasanDialog
        baris={[
          { label: 'Ringkasan', nilai: p ? `${formatNumber(p.penerima)} penerima · total ${formatNumber(p.totalPoin)} poin` : 'Memuat…' },
          { label: 'Peserta terdaftar', nilai: p ? `${formatNumber(p.pesertaTerdaftar)} (${formatNumber(p.pesertaTerdaftar - p.penerima)} belum dicentang)` : 'Memuat…' },
          { label: 'Dibagikan oleh', nilai: [peranAdmin, namaAdmin].filter(Boolean).join(' · ') }
        ]}
      />
      {p?.sudahDibagikan ? (
        <p role="status" className="rounded-r1-12 bg-kuning-100 p-3 text-sm font-semibold text-kuning-900">
          Poin event ini sudah dibagikan{p.pointsAwardedAt ? ` pada ${formatDateTime(p.pointsAwardedAt)}` : ''}.
        </p>
      ) : p?.dibatalkan ? (
        <p role="status" className="rounded-r1-12 bg-kuning-100 p-3 text-sm font-semibold text-kuning-900">
          Event ini dibatalkan, poin tidak dapat dibagikan.
        </p>
      ) : p && p.penerima === 0 ? (
        <p role="status" className="rounded-r1-12 bg-kuning-100 p-3 text-sm font-semibold text-kuning-900">
          Belum ada peserta yang dicentang memenuhi syarat.
        </p>
      ) : null}
      <KotakDampak nada="kuning" judul="Poin hanya dibagikan sekali">
        Setelah dibagikan, centang syarat tidak bisa diubah. Penerima mendapat notifikasi dan poin masuk ke saldo.
        {event.scope === 'GLOBAL' ? ' Event Global hanya dibagikan Super Admin.' : ''}
      </KotakDampak>
      <Isian
        id={idCatatan}
        label={wajib ? `Alasan (wajib, ${ALASAN_MIN}–${ALASAN_MAKS} karakter)` : `Catatan (opsional, ${ALASAN_MIN}–${ALASAN_MAKS} karakter)`}
        bantuan={
          panjang > 0 && panjang < ALASAN_MIN
            ? `Minimal ${ALASAN_MIN} karakter.`
            : `${catatan.length}/${ALASAN_MAKS}. ${wajib ? 'Pengurus komunitas akan diberi tahu. ' : ''}Tercatat di jejak audit.`
        }
      >
        <AreaIsian id={idCatatan} value={catatan} maxLength={ALASAN_MAKS} placeholder={wajib ? 'Tulis alasan membagikan poin' : 'Tulis catatan'} onChange={(e) => setCatatan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}

/** Dialog Batalkan event (frame 282911): POST /events/:id/cancel, alasan selalu wajib (BE); peserta diberi tahu. */
export function DialogBatalkanEvent({ event, onTutup }: { event: EventItem; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = React.useState<string | undefined>();
  const batal = useMutation({
    mutationFn: (alasan: string) => api(`/events/${event.id}/cancel`, { method: 'POST', body: { reason: alasan } }),
    onSuccess: () => {
      muatUlangEvent(queryClient, event.id);
      tampilkanToastBerhasil('Event dibatalkan', 'Peserta diberi tahu. Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal membatalkan event.'))
  });
  return (
    <DialogAlasanEvent
      judul="Batalkan event"
      objek={`${event.title} · ${event.scope === 'KOMUNITAS' ? event.komunitasName ?? 'Komunitas' : 'Global'} · ${formatNumber(event.participantCount)} peserta`}
      ringkasan={[
        { label: 'Status (lama menjadi baru)', nilai: 'Akan datang menjadi Dibatalkan' },
        { label: 'Peserta', nilai: `${formatNumber(event.participantCount)} peserta diberi tahu` },
        { label: 'Poin', nilai: event.pointsAwardedAt ? 'Sudah dibagikan' : 'Belum ada yang dibagikan' },
        ...(event.scope === 'KOMUNITAS' && event.dibuatOleh !== 'ADMIN' ? [{ label: 'Pemberitahuan', nilai: 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.' }] : [])
      ]}
      peringatan={{
        judul: 'Pembatalan tidak dapat dibalik',
        isi: 'Event dibatalkan hilang dari Anggota. Alasan tampil di notifikasi peserta dan jejak audit. Event yang poinnya sudah dibagikan tidak bisa dibatalkan.',
        nada: 'bahaya'
      }}
      labelAlasan="Alasan pembatalan"
      placeholder="Tulis alasan membatalkan event"
      wajib
      labelAksi="Batalkan event"
      bantuanTambahan={event.scope === 'KOMUNITAS' && event.dibuatOleh !== 'ADMIN' ? 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.' : 'Tercatat di jejak audit.'}
      sedangMemproses={batal.isPending}
      galat={galat}
      onTutup={onTutup}
      onKonfirmasi={(a) => batal.mutate(a)}
    />
  );
}

/** Dialog hapus event: DELETE /events/:id {reason}; pendaftaran ikut terhapus. Alasan wajib untuk event komunitas buatan Pengurus. */
export function DialogHapusEvent({ event, onTutup }: { event: EventItem; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [galat, setGalat] = React.useState<string | undefined>();
  const wajib = alasanWajib(event);
  const hapus = useMutation({
    mutationFn: (alasan: string) => api(`/events/${event.id}`, { method: 'DELETE', body: alasan ? { reason: alasan } : {} }),
    onSuccess: () => {
      muatUlangEvent(queryClient, event.id);
      tampilkanToastBerhasil('Event dihapus', 'Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus event.'))
  });
  return (
    <DialogAlasanEvent
      judul="Hapus event?"
      objek={`${event.title} · ${tanggalSingkat(event.startsAt)}`}
      ringkasan={[
        { label: 'Waktu', nilai: tanggalSingkat(event.startsAt) },
        { label: 'Pendaftar', nilai: event.capacity !== null ? `${event.participantCount} dari ${event.capacity} kursi` : `${event.participantCount} peserta` }
      ]}
      peringatan={{ judul: 'Penghapusan permanen', isi: `Event dan ${event.participantCount} pendaftarannya ikut terhapus dan tidak bisa dikembalikan.` }}
      wajib={wajib}
      labelAksi="Hapus event"
      bantuanTambahan={wajib ? 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.' : undefined}
      sedangMemproses={hapus.isPending}
      galat={galat}
      onTutup={onTutup}
      onKonfirmasi={(a) => hapus.mutate(a)}
    />
  );
}
