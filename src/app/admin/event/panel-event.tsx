'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDateTime, formatNumber } from '@/lib/format';
import { DialogEkspor, KolomIsian, Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { BarisCentang, useCentang } from './dialog-peserta';
import {
  bisaDiubah,
  labelDibuatOleh,
  labelSasaran,
  LABEL_STATUS,
  namaPeserta,
  pesanGalat,
  statusEvent,
  tanggalPanjang,
  useDetailEvent,
  usePratinjauPoin,
  VARIAN_STATUS,
  type EventItem,
  type PesertaEvent
} from './data';

export type TabPanel = 'detail' | 'peserta';

const kotakInfo = 'flex flex-col gap-1 rounded-r1-12 p-3';
const BATAS_BARIS_EKSPOR = 10000;
const UKURAN_MUAT = 10;

const jam = (iso: string) => new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(':', '.');

/** Subjudul panel: tanggal, rentang jam, lokasi (frame 281803). */
function keteranganEvent(e: EventItem) {
  return [tanggalPanjang(e.startsAt), e.endsAt ? `${jam(e.startsAt)}–${jam(e.endsAt)}` : jam(e.startsAt), e.location ?? 'Lokasi belum ditentukan'].join(' · ');
}

export interface PanelEventProps {
  event: EventItem | null;
  tab: TabPanel;
  onTab: (t: TabPanel) => void;
  onTutup: () => void;
  superAdmin: boolean;
  /** Id komunitas yang boleh dilihat Admin Wilayah (dari GET /komunitas); dipakai menyaring peserta event Global. */
  komunitasWilayah: ReadonlySet<string> | null;
  navigasi: { posisi: string; onSebelumnya?: () => void; onBerikutnya?: () => void };
  onBagikan: () => void;
  onUbah: () => void;
  onBatalkan: () => void;
  onHapus: () => void;
}

/**
 * Panel samping Event (frame 281803 Detail, 282366 Peserta, 284489 Admin Wilayah baca saja, tablet 284892): lebar 520, kepala judul
 * dan subjudul, tab Detail / Peserta (n), lencana, rincian, info lingkup, jejak pembagian poin (GET /events/:id/award-preview),
 * aksi Bagikan poin / Ubah event, lalu Batalkan / Hapus. Kaki lekat: Sebelumnya, Berikutnya, posisi. Event Global baca saja bagi Admin
 * Wilayah: tanpa aksi ubah dan tanpa kotak centang. Pemanggilan endpoint ubah ada di dialog.
 */
export function PanelEvent({ event, tab, onTab, onTutup, superAdmin, komunitasWilayah, navigasi, onBagikan, onUbah, onBatalkan, onHapus }: PanelEventProps) {
  const [cari, setCari] = React.useState('');
  const [tampil, setTampil] = React.useState(UKURAN_MUAT);
  const [eksporBuka, setEksporBuka] = React.useState(false);
  const id = event?.id;
  const detail = useDetailEvent(id);
  const { ubah: centang, galat: galatCentang } = useCentang(id ?? '');
  const bisaUbah = event ? bisaDiubah(event, superAdmin) : false;
  const pratinjau = usePratinjauPoin(id, bisaUbah);

  // Pindah event atau tab: pencarian dan muat tambahan direset.
  React.useEffect(() => {
    setCari('');
    setTampil(UKURAN_MUAT);
  }, [id, tab]);

  const kaki = (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Tombol varian="sekunder" aria-label="Event sebelumnya" disabled={!navigasi.onSebelumnya} onClick={navigasi.onSebelumnya}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Sebelumnya
        </Tombol>
        <Tombol varian="sekunder" aria-label="Event berikutnya" disabled={!navigasi.onBerikutnya} onClick={navigasi.onBerikutnya}>
          Berikutnya
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Tombol>
      </div>
      <p className="text-xs text-tinta-700" aria-live="polite">
        {navigasi.posisi}
      </p>
    </div>
  );

  if (!event) return null;

  const status = statusEvent(event);
  const globalBacaSaja = event.scope === 'GLOBAL' && !superAdmin;
  const semuaPeserta: PesertaEvent[] = detail.data?.participants ?? [];
  // Admin Wilayah: peserta event Global hanya yang berasal dari komunitas di wilayahnya (frame 284489).
  const peserta = globalBacaSaja && komunitasWilayah ? semuaPeserta.filter((p) => p.membership.komunitasId && komunitasWilayah.has(p.membership.komunitasId)) : semuaPeserta;
  const memenuhi = peserta.filter((p) => !!p.qualifiedAt).length;
  const dibagikanPada = detail.data?.pointsAwardedAt ?? event.pointsAwardedAt ?? null;
  const terkunci = Boolean(dibagikanPada) || status === 'DIBATALKAN' || centang.isPending;
  const q = cari.trim().toLowerCase();
  const tersaring = q ? peserta.filter((p) => namaPeserta(p).toLowerCase().includes(q)) : peserta;
  const bisaBatal = bisaUbah && (status === 'AKAN_DATANG' || status === 'BERLANGSUNG') && !dibagikanPada;
  const bisaBagikan = bisaUbah && status === 'SELESAI' && !dibagikanPada;
  const kursi = event.capacity !== null ? `${formatNumber(event.participantCount)} dari ${formatNumber(event.capacity)}` : `${formatNumber(event.participantCount)} (tanpa batas kursi)`;

  const rincian = [
    { label: 'Lingkup', nilai: event.scope === 'KOMUNITAS' ? `Komunitas · ${labelSasaran(event)}` : 'Global · semua komunitas' },
    { label: 'Dibuat oleh', nilai: labelDibuatOleh(event) },
    { label: globalBacaSaja ? 'Peserta wilayah' : 'Peserta', nilai: globalBacaSaja ? `${formatNumber(peserta.length)} peserta` : kursi },
    ...(globalBacaSaja ? [{ label: 'Peserta', nilai: `${formatNumber(event.participantCount)}${event.capacity !== null ? ` dari ${formatNumber(event.capacity)}` : ''}` }] : []),
    ...(!globalBacaSaja ? [{ label: 'Memenuhi syarat', nilai: detail.isSuccess ? `${formatNumber(memenuhi)} peserta` : '—' }] : []),
    { label: 'Poin', nilai: `${formatNumber(event.pointsReward)} poin per peserta` },
    ...(event.cancelReason ? [{ label: 'Alasan batal', nilai: event.cancelReason }] : [])
  ];

  const lencana = (
    <>
      <Lencana varian={VARIAN_STATUS[status]}>{LABEL_STATUS[status]}</Lencana>
      <Lencana varian={event.scope === 'KOMUNITAS' ? 'daun' : 'hutan'}>{event.scope === 'KOMUNITAS' ? 'Komunitas' : 'Global'}</Lencana>
      {status === 'SELESAI' ? <Lencana varian={dibagikanPada ? 'sukses' : 'peringatan'}>{dibagikanPada ? 'Poin sudah dibagikan' : 'Poin belum dibagi'}</Lencana> : null}
      {globalBacaSaja ? <Lencana varian="nonaktif">Baca saja</Lencana> : null}
    </>
  );

  return (
    <>
      <PanelSamping buka onBukaBerubah={(b) => !b && onTutup()} judul={event.title} keterangan={keteranganEvent(event)} footer={kaki}>
        <div className="flex flex-col gap-5">
          <div role="tablist" aria-label="Bagian panel event" className="flex w-fit gap-1 rounded-[14px] bg-krem-50 p-1">
            {(
              [
                { id: 'detail', label: 'Detail' },
                { id: 'peserta', label: `Peserta (${formatNumber(globalBacaSaja ? peserta.length : event.participantCount)})` }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => onTab(t.id)}
                className={cn(
                  'flex h-11 items-center justify-center rounded-[10px] px-[14px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                  tab === t.id ? 'bg-hutan-900 font-semibold text-white' : 'font-normal text-tinta-700 hover:bg-krem-200'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'detail' ? (
            <>
              <div className="flex flex-wrap gap-2">{lencana}</div>
              <dl className="flex flex-col gap-3 rounded-r1-12 bg-krem-50 p-4">
                {rincian.map((r) => (
                  <div key={r.label} className="flex items-start justify-between gap-4 text-sm">
                    <dt className="shrink-0 text-tinta-700">{r.label}</dt>
                    <dd className="text-right font-semibold text-tinta-900">{r.nilai}</dd>
                  </div>
                ))}
              </dl>

              {event.scope === 'GLOBAL' ? (
                <div className={`${kotakInfo} bg-kuning-100`}>
                  <p className="text-sm font-bold text-kuning-900">{globalBacaSaja ? 'Event Global: baca saja' : 'Event Global'}</p>
                  <p className="text-sm text-tinta-900">
                    {globalBacaSaja
                      ? 'Admin Wilayah melihat event dan peserta Global, tetapi tidak mengubah, membatalkan, menghapus, atau membagikan poinnya. Peserta event Global tampil tanpa kotak centang.'
                      : 'Hanya Admin yang mengubah event Global. Membagikan poin event Global hanya oleh Super Admin, hanya sekali, dan minimal satu peserta memenuhi syarat.'}
                  </p>
                </div>
              ) : null}

              {globalBacaSaja ? (
                <div className={`${kotakInfo} bg-krem-50`}>
                  <p className="text-xs font-semibold text-tinta-700">Peserta di wilayah Anda</p>
                  <p className="text-xs text-tinta-900">
                    {peserta.length === 0 ? 'Belum ada peserta dari komunitas di wilayah Anda.' : `${peserta.slice(0, 3).map(namaPeserta).join(', ')}${peserta.length > 3 ? `, dan ${peserta.length - 3} lainnya` : ''}. Kotak centang syarat tidak tersedia untuk event Global.`}
                  </p>
                </div>
              ) : (
                <div className={`${kotakInfo} bg-krem-50`}>
                  <p className="text-xs font-semibold text-tinta-700">Pembagian poin</p>
                  <p className="text-xs text-tinta-900">
                    {dibagikanPada
                      ? `Dibagikan ${formatDateTime(dibagikanPada)}${pratinjau.data ? `: ${formatNumber(pratinjau.data.penerima)} penerima, total ${formatNumber(pratinjau.data.totalPoin)} poin` : ''}. Centang syarat peserta tidak bisa diubah lagi.`
                      : status === 'DIBATALKAN'
                        ? 'Event dibatalkan, poin tidak dibagikan.'
                        : pratinjau.data
                          ? `Belum dibagikan. Bila dibagikan sekarang: ${formatNumber(pratinjau.data.penerima)} penerima, total ${formatNumber(pratinjau.data.totalPoin)} poin. Setelah dibagikan, centang syarat peserta tidak bisa diubah dan event tidak bisa dibatalkan.`
                          : 'Belum dibagikan. Setelah dibagikan, centang syarat peserta tidak bisa diubah dan event tidak bisa dibatalkan.'}
                  </p>
                </div>
              )}

              {bisaUbah ? (
                <>
                  <div className="grid grid-cols-2 gap-[10px]">
                    <Tombol disabled={!bisaBagikan || (pratinjau.data ? pratinjau.data.penerima === 0 : false)} onClick={onBagikan}>
                      Bagikan poin…
                    </Tombol>
                    <Tombol varian="sekunder" onClick={onUbah}>
                      Ubah event…
                    </Tombol>
                  </div>
                  <div className="grid grid-cols-2 gap-[10px]">
                    <Tombol varian="bahayaGaris" disabled={!bisaBatal} onClick={onBatalkan}>
                      Batalkan event…
                    </Tombol>
                    <Tombol varian="bahayaGaris" onClick={onHapus}>
                      Hapus event…
                    </Tombol>
                  </div>
                  <p className="text-xs text-tinta-700">
                    Batalkan event wajib beralasan {5}–{300} karakter dan peserta diberi tahu. Hapus bersifat permanen: peserta ikut terhapus. Bagikan poin tersedia setelah event selesai. Untuk event komunitas, Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.
                  </p>
                </>
              ) : (
                <>
                  <Tombol varian="sekunder" onClick={() => onTab('peserta')}>
                    Lihat peserta
                  </Tombol>
                  <p className="text-xs text-tinta-700">
                    Mengubah, membatalkan, menghapus, dan membagikan poin event Global hanya oleh Super Admin. Event komunitas di wilayah Anda dapat diubah dengan alasan wajib.
                  </p>
                </>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">{lencana}</div>
              <div className="flex items-center gap-3">
                <KolomIsian
                  type="search"
                  aria-label="Cari nama peserta"
                  placeholder="Cari nama peserta"
                  value={cari}
                  onChange={(e) => {
                    setCari(e.target.value);
                    setTampil(UKURAN_MUAT);
                  }}
                  className="min-w-0 flex-1"
                />
                {globalBacaSaja ? null : (
                  <Tombol varian="sekunder" onClick={() => setEksporBuka(true)}>
                    Ekspor peserta
                  </Tombol>
                )}
              </div>
              {detail.isPending ? (
                <p role="status" className="py-6 text-center text-sm text-tinta-700">
                  Memuat peserta…
                </p>
              ) : detail.isError ? (
                <div role="alert" className="flex flex-col items-center gap-3 py-4 text-center">
                  <p className="text-sm text-tinta-700">{pesanGalat(detail.error, 'Peserta belum bisa dimuat.')}</p>
                  <Tombol varian="sekunder" onClick={() => void detail.refetch()}>
                    Coba lagi
                  </Tombol>
                </div>
              ) : peserta.length === 0 ? (
                <p className="py-6 text-center text-sm text-tinta-700">{globalBacaSaja ? 'Belum ada peserta dari komunitas di wilayah Anda.' : 'Belum ada peserta terdaftar.'}</p>
              ) : (
                <>
                  <p className="text-sm font-bold text-hutan-900">
                    {formatNumber(memenuhi)} dari {formatNumber(peserta.length)} peserta memenuhi syarat
                  </p>
                  <ul aria-label="Daftar peserta" className="flex flex-col gap-0.5">
                    {tersaring.slice(0, tampil).map((p) => (
                      <BarisCentang
                        key={p.id}
                        p={p}
                        tercentang={!!p.qualifiedAt}
                        terkunci={terkunci}
                        hanyaBaca={globalBacaSaja}
                        onUbah={(v) => centang.mutate({ pesertaId: p.id, memenuhi: v })}
                      />
                    ))}
                    {tersaring.length === 0 ? <li className="px-3 py-3 text-sm text-tinta-700">Tidak ada peserta dengan nama itu.</li> : null}
                  </ul>
                  <p className="text-xs text-tinta-700" aria-live="polite">
                    Menampilkan {formatNumber(Math.min(tampil, tersaring.length))} dari {formatNumber(tersaring.length)} peserta.
                  </p>
                  {tampil < tersaring.length ? (
                    <Tombol varian="sekunder" className="bg-krem-50" onClick={() => setTampil((n) => n + UKURAN_MUAT)}>
                      Muat {Math.min(UKURAN_MUAT, tersaring.length - tampil)} peserta lagi
                    </Tombol>
                  ) : null}
                  <p className="text-xs text-tinta-700">
                    {dibagikanPada
                      ? `Poin dibagikan pada ${formatDateTime(dibagikanPada)}; centang tidak bisa diubah.`
                      : 'Pengurus komunitas peserta atau Admin mencentang syarat; setelah poin dibagikan centang tidak bisa diubah. Admin Wilayah hanya mencentang peserta wilayahnya.'}
                  </p>
                  {galatCentang ? (
                    <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
                      {galatCentang}
                    </p>
                  ) : null}
                </>
              )}
            </>
          )}
        </div>
      </PanelSamping>
      <DialogEkspor
        buka={eksporBuka}
        onBukaBerubah={setEksporBuka}
        judul="Ekspor peserta event"
        objek={event.title}
        url={`/events/${event.id}/participants/export`}
        selaluKirimFormat
        ringkasan={[
          { label: 'Event', nilai: event.title },
          { label: 'Peserta', nilai: `${formatNumber(event.participantCount)} terdaftar` }
        ]}
        jumlah={event.participantCount}
        batas={BATAS_BARIS_EKSPOR}
        satuan="peserta"
        catatan={<p className="rounded-r1-12 bg-krem-50 p-3 text-xs text-tinta-900">Isi berkas: nama, kode anggota, komunitas, tanggal daftar, dan status hadir (memenuhi syarat).</p>}
      />
    </>
  );
}
