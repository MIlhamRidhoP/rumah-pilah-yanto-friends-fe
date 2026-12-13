'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { AreaIsian, DialogFormulir, Isian, KolomIsian, Lencana, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { Segmen } from '../hadiah/segmen';
import { DialogAlasanEvent } from './dialog-alasan-event';
import { alasanWajib, keInputLokal, labelDibuatOleh, labelSasaran, muatUlangEvent, pesanGalat, sekarangLokal, useDaftarKomunitas, type EventItem } from './data';

export interface IsianEvent {
  judul: string;
  deskripsi: string;
  lokasi: string;
  mulai: string;
  selesai: string;
  kapasitas: string;
  poin: string;
}

const kosong = (poinBawaan: number): IsianEvent => ({ judul: '', deskripsi: '', lokasi: '', mulai: '', selesai: '', kapasitas: '', poin: String(poinBawaan) });

const dariEvent = (e: EventItem): IsianEvent => ({
  judul: e.title,
  deskripsi: e.description,
  lokasi: e.location ?? '',
  mulai: keInputLokal(e.startsAt),
  selesai: e.endsAt ? keInputLokal(e.endsAt) : '',
  kapasitas: e.capacity === null ? '' : String(e.capacity),
  poin: String(e.pointsReward)
});

/** Pesan galat isian (mengikuti BE: mulai tidak di masa lampau untuk event baru, selesai tidak sebelum mulai). Event lama boleh tetap pada tanggalnya. */
function masalahWaktu(f: IsianEvent, baru: boolean): { mulai?: string; selesai?: string } {
  const hasil: { mulai?: string; selesai?: string } = {};
  if (baru && f.mulai && new Date(f.mulai).getTime() < Date.now()) hasil.mulai = 'Waktu mulai tidak boleh di masa lampau.';
  if (f.mulai && f.selesai && new Date(f.selesai).getTime() < new Date(f.mulai).getTime()) hasil.selesai = 'Waktu selesai tidak boleh sebelum mulai.';
  return hasil;
}

const lengkap = (f: IsianEvent) => f.judul.trim().length > 0 && f.deskripsi.trim().length > 0 && f.mulai !== '';

function badan(f: IsianEvent, baru: boolean) {
  return {
    title: f.judul.trim(),
    description: f.deskripsi.trim(),
    location: f.lokasi.trim(),
    startsAt: new Date(f.mulai).toISOString(),
    // PATCH boleh mengosongkan waktu selesai (null); POST cukup tidak mengirimnya.
    ...(f.selesai ? { endsAt: new Date(f.selesai).toISOString() } : baru ? {} : { endsAt: null }),
    // Kosong = BE mengisi poin dari aturan poin; kapasitas tidak bisa dikosongkan lewat API setelah terisi.
    ...(f.poin.trim() !== '' ? { pointsReward: Number(f.poin) } : {}),
    ...(f.kapasitas.trim() !== '' ? { capacity: Number(f.kapasitas) } : {})
  };
}

function SemuaIsian({ f, ubah, awalan, baru, galatWaktu, bantuanPoin }: {
  f: IsianEvent;
  ubah: (p: Partial<IsianEvent>) => void;
  awalan: string;
  baru: boolean;
  galatWaktu: { mulai?: string; selesai?: string };
  bantuanPoin?: string;
}) {
  const min = baru ? sekarangLokal() : undefined;
  return (
    <>
      <Isian id={`${awalan}-judul`} label="Judul (wajib, maksimal 200)">
        <KolomIsian id={`${awalan}-judul`} maxLength={200} value={f.judul} onChange={(e) => ubah({ judul: e.target.value })} placeholder="Judul event" />
      </Isian>
      <Isian id={`${awalan}-deskripsi`} label="Deskripsi (wajib)">
        <AreaIsian id={`${awalan}-deskripsi`} value={f.deskripsi} onChange={(e) => ubah({ deskripsi: e.target.value })} placeholder="Apa yang dilakukan di event ini" />
      </Isian>
      <Isian id={`${awalan}-lokasi`} label="Lokasi">
        <KolomIsian id={`${awalan}-lokasi`} value={f.lokasi} onChange={(e) => ubah({ lokasi: e.target.value })} placeholder="Tempat event" />
      </Isian>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <Isian id={`${awalan}-mulai`} label="Mulai (wajib)" bantuan={galatWaktu.mulai}>
            <KolomIsian id={`${awalan}-mulai`} type="datetime-local" min={min} value={f.mulai} aria-invalid={Boolean(galatWaktu.mulai)} onChange={(e) => ubah({ mulai: e.target.value })} />
          </Isian>
        </div>
        <div className="min-w-0 flex-1">
          <Isian id={`${awalan}-selesai`} label="Selesai" bantuan={galatWaktu.selesai}>
            <KolomIsian id={`${awalan}-selesai`} type="datetime-local" min={f.mulai || min} value={f.selesai} aria-invalid={Boolean(galatWaktu.selesai)} onChange={(e) => ubah({ selesai: e.target.value })} />
          </Isian>
        </div>
      </div>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <Isian id={`${awalan}-kapasitas`} label="Kapasitas (minimal 1)">
            <KolomIsian id={`${awalan}-kapasitas`} type="number" inputMode="numeric" min={1} value={f.kapasitas} onChange={(e) => ubah({ kapasitas: e.target.value })} />
          </Isian>
        </div>
        <div className="min-w-0 flex-1">
          <Isian id={`${awalan}-poin`} label="Poin event" bantuan={bantuanPoin}>
            <KolomIsian id={`${awalan}-poin`} type="number" inputMode="numeric" min={0} value={f.poin} onChange={(e) => ubah({ poin: e.target.value })} />
          </Isian>
        </div>
      </div>
    </>
  );
}

const BANTUAN_POIN = 'Dikosongkan = nilai dari Aturan Poin.';

const tanggalLokal = (nilai: string) => (nilai ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(nilai)) : 'kosong');

/** Perubahan (lama menjadi baru) antara isian awal dan isian sekarang; dipakai ringkasan dialog alasan. */
function selisihIsian(awal: IsianEvent, kini: IsianEvent): { label: string; nilai: string }[] {
  const hasil: { label: string; nilai: string }[] = [];
  const tambah = (label: string, a: string, b: string) => {
    if (a !== b) hasil.push({ label: `${label} (lama menjadi baru)`, nilai: `${a || 'kosong'} menjadi ${b || 'kosong'}` });
  };
  tambah('Judul', awal.judul.trim(), kini.judul.trim());
  tambah('Deskripsi', awal.deskripsi.trim(), kini.deskripsi.trim());
  tambah('Lokasi', awal.lokasi.trim(), kini.lokasi.trim());
  tambah('Mulai', tanggalLokal(awal.mulai), tanggalLokal(kini.mulai));
  tambah('Selesai', tanggalLokal(awal.selesai), tanggalLokal(kini.selesai));
  tambah('Kapasitas', awal.kapasitas, kini.kapasitas);
  tambah('Poin event', awal.poin, kini.poin);
  return hasil;
}

/**
 * Panel "Buat event" (frame Normal 160753/282240): kartu 400 di kanan. Lingkup Global (Super Admin saja) atau Komunitas dengan
 * pemilih komunitas sasaran; satu event dibuat per komunitas terpilih (BE menyimpan satu komunitasId per event). Admin Wilayah hanya
 * dapat memilih komunitas di wilayahnya (daftar dari BE sudah dipagari). Poin bawaan dari Aturan Poin (UD23).
 */
export function PanelBuatEvent({ superAdmin }: { superAdmin: boolean }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const aturan = usePointRules();
  const daftarKomunitas = useDaftarKomunitas();
  const [f, setF] = React.useState<IsianEvent>(() => kosong(aturan.eventPoints));
  const [lingkup, setLingkup] = React.useState<'GLOBAL' | 'KOMUNITAS'>(superAdmin ? 'GLOBAL' : 'KOMUNITAS');
  const [sasaran, setSasaran] = React.useState<string[]>([]);
  const [disentuhPoin, setDisentuhPoin] = React.useState(false);
  const [galat, setGalat] = React.useState<string | undefined>();
  const komunitas = React.useMemo(() => daftarKomunitas.data?.items ?? [], [daftarKomunitas.data]);

  // Bawaan poin mengikuti aturan yang baru termuat selama pengguna belum mengubahnya.
  React.useEffect(() => {
    if (!disentuhPoin && aturan.isLoaded) setF((s) => ({ ...s, poin: String(aturan.eventPoints) }));
  }, [aturan.isLoaded, aturan.eventPoints, disentuhPoin]);

  const simpan = useMutation({
    mutationFn: async () => {
      const isi = badan(f, true);
      if (lingkup === 'GLOBAL') {
        await api('/events', { method: 'POST', body: isi });
        return { dibuat: 1, gagal: [] as string[], gagalId: [] as string[] };
      }
      const gagal: string[] = [];
      const gagalId: string[] = [];
      let dibuat = 0;
      for (const id of sasaran) {
        try {
          await api('/events', { method: 'POST', body: { ...isi, komunitasId: id } });
          dibuat += 1;
        } catch (err) {
          gagal.push(`${komunitas.find((k) => k.id === id)?.name ?? id}: ${pesanGalat(err, 'gagal')}`);
          gagalId.push(id);
        }
      }
      return { dibuat, gagal, gagalId };
    },
    onSuccess: ({ dibuat, gagal, gagalId }) => {
      muatUlangEvent(queryClient);
      if (dibuat > 0) tampilkanToastBerhasil(dibuat > 1 ? `${dibuat} event disimpan` : 'Event disimpan', 'Tercatat di jejak audit.');
      if (gagal.length === 0) {
        setF(kosong(aturan.eventPoints));
        setDisentuhPoin(false);
        setSasaran([]);
        setGalat(undefined);
      } else {
        // Komunitas yang sudah berhasil dilepas dari pilihan supaya klik ulang tidak menggandakan event.
        setGalat(`Sebagian event gagal disimpan. ${gagal.join('; ')}`);
        setSasaran(gagalId);
      }
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan event.'))
  });
  const galatWaktu = masalahWaktu(f, true);
  const sasaranLengkap = lingkup === 'GLOBAL' || sasaran.length > 0;
  const bisa = lengkap(f) && sasaranLengkap && !galatWaktu.mulai && !galatWaktu.selesai && !simpan.isPending;
  const idSasaran = React.useId();

  return (
    <form
      aria-label="Buat event"
      className="flex w-full flex-col gap-3 rounded-r1-20 bg-kartu p-5 min-[1200px]:w-[400px] min-[1200px]:shrink-0"
      onSubmit={(e) => {
        e.preventDefault();
        if (bisa) simpan.mutate();
      }}
    >
      <h2 className="text-lg font-bold leading-[22px] text-hutan-900">Buat event</h2>
      {superAdmin ? (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold text-tinta-700">Lingkup</p>
          <Segmen
            label="Lingkup event"
            peran="radio"
            opsi={[
              { id: 'GLOBAL', label: 'Global' },
              { id: 'KOMUNITAS', label: 'Komunitas' }
            ]}
            nilai={lingkup}
            onUbah={(id) => setLingkup(id as 'GLOBAL' | 'KOMUNITAS')}
          />
        </div>
      ) : (
        <p className="text-xs text-tinta-700">Admin Wilayah membuat event komunitas di wilayahnya. Event Global hanya oleh Super Admin.</p>
      )}
      {lingkup === 'KOMUNITAS' ? (
        <fieldset className="flex flex-col gap-1" aria-describedby={idSasaran}>
          <legend className="text-xs font-semibold text-tinta-700">Komunitas sasaran (boleh lebih dari satu)</legend>
          <p id={idSasaran} className="sr-only">
            Satu event dibuat untuk setiap komunitas yang dicentang.
          </p>
          {daftarKomunitas.isPending ? (
            <p role="status" className="py-2 text-sm text-tinta-700">
              Memuat komunitas…
            </p>
          ) : komunitas.length === 0 ? (
            <p className="py-2 text-sm text-tinta-700">Belum ada komunitas yang bisa dipilih.</p>
          ) : (
            <div className="flex max-h-[180px] flex-col overflow-y-auto rounded-r1-12 border border-krem-200 p-1">
              {komunitas.map((k) => (
                <label key={k.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 hover:bg-krem-50">
                  <input
                    type="checkbox"
                    checked={sasaran.includes(k.id)}
                    onChange={(e) => setSasaran((s) => (e.target.checked ? [...s, k.id] : s.filter((x) => x !== k.id)))}
                    className="h-5 w-5 shrink-0 accent-hutan-900"
                  />
                  <span className="min-w-0 truncate text-sm text-tinta-900">{k.name}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ) : null}
      <SemuaIsian
        f={f}
        ubah={(p) => {
          if (p.poin !== undefined) setDisentuhPoin(true);
          setF((s) => ({ ...s, ...p }));
        }}
        awalan="buat-event"
        baru
        galatWaktu={galatWaktu}
        bantuanPoin={BANTUAN_POIN}
      />
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      <Tombol type="submit" disabled={!bisa} className="w-full">
        {simpan.isPending ? 'Menyimpan…' : lingkup === 'KOMUNITAS' && sasaran.length > 1 ? `Simpan ${sasaran.length} event` : 'Simpan event'}
      </Tombol>
    </form>
  );
}

/**
 * Dialog Kelola event (frame 182826, node 183184): lencana lingkup, pembuat, isian, Hapus event. Untuk event komunitas buatan Pengurus,
 * Simpan perubahan membuka dialog alasan Admin dengan ringkasan lama menjadi baru (frame 283437); event Global dan buatan Admin
 * langsung tersimpan (alasan opsional hanya di dialog hapus/batal/bagikan).
 */
export function DialogKelolaEvent({ event, onTutup, onHapus }: { event: EventItem; onTutup: () => void; onHapus: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const awal = React.useMemo(() => dariEvent(event), [event]);
  const [f, setF] = React.useState<IsianEvent>(awal);
  const [tahap, setTahap] = React.useState<'form' | 'alasan'>('form');
  const [galat, setGalat] = React.useState<string | undefined>();
  const wajib = alasanWajib(event);
  const simpan = useMutation({
    mutationFn: (alasan?: string) => api(`/events/${event.id}`, { method: 'PATCH', body: { ...badan(f, false), ...(alasan ? { reason: alasan } : {}) } }),
    onSuccess: () => {
      muatUlangEvent(queryClient, event.id);
      tampilkanToastBerhasil('Event disimpan', 'Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan event.'))
  });
  // Event lama boleh tetap pada tanggalnya; BE hanya menolak memindahkannya lebih jauh ke masa lampau.
  const galatWaktu = masalahWaktu(f, false);
  const terisi = event.capacity !== null ? `${event.participantCount} dari ${event.capacity} kursi terisi. ` : `${event.participantCount} peserta terdaftar. `;
  const selisih = selisihIsian(awal, f);

  if (tahap === 'alasan') {
    return (
      <DialogAlasanEvent
        judul="Ubah event komunitas"
        objek={`${event.title} · ${labelSasaran(event)} · dibuat ${labelDibuatOleh(event).toLowerCase()}`}
        ringkasan={[...selisih, { label: 'Pemberitahuan', nilai: 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.' }]}
        peringatan={{
          judul: 'Mengubah event komunitas',
          isi: 'Dialog yang sama dipakai untuk ubah, batalkan, dan hapus event komunitas buatan Pengurus. Alasan dicatat di jejak audit dan dikirim ke Pengurus.',
          nada: 'kuning'
        }}
        labelAlasan="Alasan"
        placeholder="Tulis alasan mengubah event"
        wajib
        labelAksi="Simpan perubahan"
        bantuanTambahan="Pengurus komunitas akan diberi tahu. Tercatat di jejak audit."
        sedangMemproses={simpan.isPending}
        galat={galat}
        onTutup={() => setTahap('form')}
        onKonfirmasi={(a) => simpan.mutate(a)}
      />
    );
  }

  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Kelola event"
      objek={`${event.title} · ${labelSasaran(event)}`}
      labelSimpan={wajib ? 'Lanjut ke alasan' : 'Simpan perubahan'}
      onSimpan={() => (wajib ? setTahap('alasan') : simpan.mutate(undefined))}
      simpanNonaktif={!lengkap(f) || Boolean(galatWaktu.mulai) || Boolean(galatWaktu.selesai) || selisih.length === 0}
      sedangMemproses={simpan.isPending}
      galat={galat}
      aksiKiri={
        <Tombol varian="bahayaGaris" onClick={onHapus}>
          Hapus event
        </Tombol>
      }
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Lencana varian={event.scope === 'KOMUNITAS' ? 'daun' : 'hutan'}>{event.scope === 'KOMUNITAS' ? 'Komunitas' : 'Global'}</Lencana>
        </div>
        <p className="text-xs text-tinta-700">
          Dibuat oleh {labelDibuatOleh(event)}
          {event.scope === 'KOMUNITAS' ? ` · ${labelSasaran(event)}` : ''}
        </p>
      </div>
      <SemuaIsian f={f} ubah={(p) => setF((s) => ({ ...s, ...p }))} awalan="kelola-event" baru={false} galatWaktu={galatWaktu} bantuanPoin={BANTUAN_POIN} />
      <p className="text-xs text-tinta-700">
        {terisi}Judul maksimal 200 karakter, kapasitas minimal 1. Waktu selesai tidak boleh sebelum mulai.
      </p>
    </DialogFormulir>
  );
}
