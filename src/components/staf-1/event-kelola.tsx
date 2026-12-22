'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChevronRight, Clock, MapPin, Search } from 'lucide-react';
import { AppBarDetail1, Kartu1 } from '@/components/anggota-1/umum';
import { BULAN1, HARI_PENUH1, KartuEvent1, LencanaLingkup1, jamRentang1, type EventItem1, type StatusEvent1 } from '@/components/anggota-1/komunitas';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { AksiBawah1 } from '@/components/pwa-1/koreksi';
import { DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { formatNumber } from '@/lib/format';
import { cn, initialsOf } from '@/lib/utils';
import { tanggalLokal1 } from './umum';
import { BannerInfo1, BarisLingkupTetap1, Kolom1, Langkah1, TanpaHakKelola1, bolehKelola1, kelasAreaTeks1, kelasIsianGalat1, kelasIsianPutih1, pembuatKelola1, pesanGalat1, type DibuatOleh1 } from './kelola-konten-1';

/*
 * Kelola Event Pengurus 1.0 (section 23 Event, halaman 76994): Daftar Akan datang 134562 / Berlangsung 135371 / Selesai 134882 / Dibatalkan 135514 /
 * Memuat 135742 / Kosong 135614 / Gagal 120186 / Tanpa hak (Petugas) 120204, Buat langkah 1-3 121044 / 121079 / 121144, Periksa dan terbitkan 121221,
 * galat waktu 121771 / 121837, Menyimpan 121990, Ubah langkah 2 123503, Detail Akan datang 130266 / Berlangsung (buatan Admin) 130532 / Selesai 130627 /
 * Dibatalkan 130721 / Global 130375 / Tanpa hak ubah Global 123976, Batalkan alasan 131619 / galat 131712, Pendaftar dan kehadiran 122329 / buatan Admin 128823 /
 * Global peserta komunitas Anda 123914, Bagikan poin konfirmasi 122710 / galat belum dicentang 122849 / terkunci 122548, Pratinjau warga 130881 / 130977 /
 * 131089 / 131261 / 131356.
 *
 * Endpoint (events.controller.ts): GET /events, GET /events/:id/detail, GET /events/:id (peserta), POST /events, PATCH /events/:id, POST /events/:id/cancel {reason},
 * PATCH /events/:id/participants/:participantId/qualification {qualified}, POST /events/:id/award-points.
 * Keputusan pemilik 12 Des 2026: event komunitas buatan Admin dan Global hanya lihat + centang hadir; Pengurus menentukan poin (batas eventPointsMax, bawaan 100),
 * membagikan poin sekali per event; check-in centang manual (QR menyusul); foto sampul = ilustrasi bawaan.
 */

/** Bidang respons event dari BE (fabd859) yang belum ada di packages/types: `dibuatOleh` ('ADMIN' | 'PENGURUS' | null). `eventPointsMax` sudah ada di KomunitasDetail. */
interface EventKelola extends EventItem1 {
  dibuatOleh?: DibuatOleh1;
  cancelledAt?: string | null;
}

interface DetailKelola extends EventKelola {
  hasStarted: boolean;
  hasEnded: boolean | null;
  isFull: boolean;
  organizer?: { role: 'ADMIN' | 'PENGURUS'; name: string | null };
}

interface PesertaKelola {
  id: string;
  registeredAt: string;
  qualifiedAt: string | null;
  membership: { id: string; komunitasId: string; memberCode: string | null; komunitas?: { name: string }; user: { name: string } };
}

interface EventPeserta {
  id: string;
  pointsReward: number;
  pointsAwardedAt: string | null;
  cancelledAt: string | null;
  participants: PesertaKelola[];
}

const BATAS_POIN_BAWAAN = 100;
const LABEL_STATUS: Record<StatusEvent1, string> = { AKAN_DATANG: 'Akan datang', BERLANGSUNG: 'Berlangsung', SELESAI: 'Selesai', DIBATALKAN: 'Dibatalkan' };
const URUT_STATUS: StatusEvent1[] = ['AKAN_DATANG', 'BERLANGSUNG', 'SELESAI', 'DIBATALKAN'];

/** Pembuat: dari `dibuatOleh` (kontrak BE), lalu peran penyelenggara yang sudah ada, lalu lingkup. */
function dibuatOleh(e: Pick<DetailKelola, 'dibuatOleh' | 'organizer' | 'organizerRole'>): DibuatOleh1 {
  return e.dibuatOleh ?? e.organizer?.role ?? e.organizerRole ?? null;
}

function bisaKelolaEvent(e: DetailKelola | EventKelola, komunitasId: string | undefined): boolean {
  const d = e as DetailKelola;
  return bolehKelola1({ scope: e.scope ?? 'GLOBAL', komunitasId: e.komunitasId ?? null, dibuatOleh: dibuatOleh(d) }, komunitasId);
}

const jamLokal = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const tglPanjang = (iso: string) => {
  const d = new Date(iso);
  return `${HARI_PENUH1[d.getDay()]}, ${d.getDate()} ${BULAN1[d.getMonth()]} ${d.getFullYear()}`;
};
const tglPendek = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${BULAN1[d.getMonth()]} ${d.getFullYear()}`;
};

function KartuKosong() {
  return <div aria-hidden="true" className="h-[184px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />;
}

/** Kartu yang hanya tampilan (pratinjau): tidak bisa difokus atau diketuk. */
function KartuPratinjau({ e }: { e: EventKelola }) {
  return (
    <div ref={(el) => el?.setAttribute('inert', '')} aria-hidden="true" className="pointer-events-none">
      <KartuEvent1 e={e} unggulan href="#" />
    </div>
  );
}

function useDataEvent() {
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS' ? membership : null;
  return { membership, komunitasId, pengurus };
}

function useSegarkanEvent() {
  const queryClient = useQueryClient();
  return React.useCallback(
    (id?: string) => {
      void queryClient.invalidateQueries({ queryKey: ['events-kelola'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      if (id) {
        void queryClient.invalidateQueries({ queryKey: ['events-kelola-detail', id] });
        void queryClient.invalidateQueries({ queryKey: ['events-kelola-peserta', id] });
      }
    },
    [queryClient]
  );
}

/* ------------------------------------------------------------------ Daftar ------------------------------------------------------------------ */

export function DaftarEventKelola1() {
  const api = useApi();
  const router = useRouter();
  const { komunitasId, pengurus, membership } = useDataEvent();
  const [status, setStatus] = React.useState<StatusEvent1>('AKAN_DATANG');
  const [lingkup, setLingkup] = React.useState<'SEMUA' | 'KOMUNITAS' | 'GLOBAL'>('SEMUA');

  const q = useQuery({
    queryKey: ['events-kelola', komunitasId],
    queryFn: () => api<{ items: EventKelola[]; total: number }>('/events', { query: { pageSize: 100, komunitasId } }),
    enabled: !!pengurus && !!komunitasId,
    retry: 1
  });

  if (!membership) return null;
  if (!pengurus) {
    return <TanpaHakKelola1 judul="Event" keterangan="Hanya Pengurus yang bisa mengelola event. Petugas dan Anggota melihat event komunitas lewat menu Lainnya." onKembali={() => router.push('/app/event')} />;
  }

  const semua = q.data?.items ?? [];
  const status1 = (e: EventKelola): StatusEvent1 => e.status ?? 'AKAN_DATANG';
  const hitung = (s: StatusEvent1) => semua.filter((e) => status1(e) === s).length;
  const urut = status === 'SELESAI' || status === 'DIBATALKAN' ? -1 : 1;
  const tampil = semua
    .filter((e) => status1(e) === status && (lingkup === 'SEMUA' || (e.scope ?? 'GLOBAL') === lingkup))
    .sort((a, b) => urut * (new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()));
  const [utama, ...lain] = tampil;
  const buka = (e: EventKelola) => `/app/event/kelola/${e.id}`;

  return (
    <div>
      <AppBarDetail1
        judul="Event"
        onKembali={() => router.push('/app/lainnya')}
        aksi={
          <Link href="/app/event/kelola/baru" className="inline-flex h-11 shrink-0 items-center rounded-full bg-daun-600 px-5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
            Buat event
          </Link>
        }
      />
      <div className="flex flex-col gap-3 px-4">
        <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Status event">
          {URUT_STATUS.map((s) => (
            <Chip1 key={s} aktif={status === s} disabled={q.isLoading} onClick={() => setStatus(s)}>
              {LABEL_STATUS[s]}
              {q.data ? ` ${hitung(s)}` : ''}
            </Chip1>
          ))}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto" role="group" aria-label="Lingkup event">
          <span className="shrink-0 text-sm text-tinta-500">Lingkup</span>
          {(
            [
              ['SEMUA', 'Semua'],
              ['KOMUNITAS', 'Komunitas'],
              ['GLOBAL', 'Global']
            ] as const
          ).map(([id, label]) => (
            <Chip1 key={id} aktif={lingkup === id} disabled={q.isLoading} onClick={() => setLingkup(id)}>
              {label}
            </Chip1>
          ))}
        </div>
        {q.isLoading ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-3">
            <span className="sr-only">Memuat event</span>
            <KartuKosong />
            <div className="grid grid-cols-2 gap-2">
              <KartuKosong />
              <KartuKosong />
            </div>
          </div>
        ) : q.isError ? (
          <KeadaanGagal1 judul="Event belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
        ) : tampil.length === 0 ? (
          <KeadaanKosong1
            judul={semua.length === 0 ? 'Belum ada event' : `Tidak ada event ${LABEL_STATUS[status].toLowerCase()}`}
            keterangan={semua.length === 0 ? 'Buat event pertama untuk komunitas Anda, lalu catat siapa yang hadir.' : 'Coba status atau lingkup lain.'}
            aksi={semua.length === 0 ? <Tombol1 className="h-12" onClick={() => router.push('/app/event/kelola/baru')}>Buat event</Tombol1> : undefined}
          />
        ) : (
          <>
            <KartuEvent1 e={utama} unggulan href={buka(utama)} />
            {lain.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {lain.map((e) => (
                  <KartuEvent1 key={e.id} e={e} href={buka(e)} />
                ))}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Form Buat / Ubah ------------------------------------------------------------------ */

interface IsiEvent {
  title: string;
  description: string;
  location: string;
  tgl: string;
  jam: string;
  selesai: string;
  kuota: string;
  poin: string;
}

const EVENT_KOSONG: IsiEvent = { title: '', description: '', location: '', tgl: '', jam: '', selesai: '', kuota: '', poin: '' };

function dariDetail(e: DetailKelola): IsiEvent {
  const mulai = new Date(e.startsAt);
  const selesai = e.endsAt ? new Date(e.endsAt) : null;
  return {
    title: e.title,
    description: e.description,
    location: e.location ?? '',
    tgl: tanggalLokal1(mulai),
    jam: jamLokal(mulai),
    selesai: selesai ? `${tanggalLokal1(selesai)}T${jamLokal(selesai)}` : '',
    kuota: e.capacity === null ? '' : String(e.capacity),
    poin: String(e.pointsReward ?? 0)
  };
}

const bulat = (v: string) => /^\d+$/.test(v.trim());

export function FormEventKelola1({ id }: { id?: string }) {
  const api = useApi();
  const router = useRouter();
  const segarkan = useSegarkanEvent();
  const { komunitasId, pengurus, membership } = useDataEvent();
  const komunitas = useKomunitasDetail(komunitasId, { enabled: !!pengurus });
  // `eventPointsMax` pada GET /komunitas/:id (bawaan 100, diatur Admin).
  const batasPoin = komunitas.data?.eventPointsMax ?? BATAS_POIN_BAWAAN;

  const detail = useQuery({
    queryKey: ['events-kelola-detail', id],
    queryFn: () => api<DetailKelola>(`/events/${id}/detail`),
    enabled: !!pengurus && !!id,
    retry: 1
  });
  const [langkah, setLangkah] = React.useState<1 | 2 | 3 | 4>(1);
  const [f, setF] = React.useState<IsiEvent>(EVENT_KOSONG);
  const [terisi, setTerisi] = React.useState(!id);
  const [ditekan, setDitekan] = React.useState<Record<number, boolean>>({});
  const [galatServer, setGalatServer] = React.useState<string | null>(null);
  const [galatWaktu, setGalatWaktu] = React.useState<{ mulai?: string; selesai?: string }>({});
  const ubah = (k: Partial<IsiEvent>) => setF((s) => ({ ...s, ...k }));

  // Ubah event: isi awal sekali dari detail.
  React.useEffect(() => {
    if (id && detail.data && !terisi) {
      setF(dariDetail(detail.data));
      setTerisi(true);
    }
  }, [id, detail.data, terisi]);

  const mulaiAwal = detail.data ? new Date(detail.data.startsAt).getTime() : null;
  const mulaiMs = f.tgl && f.jam ? new Date(`${f.tgl}T${f.jam}`).getTime() : NaN;
  const selesaiMs = f.selesai ? new Date(f.selesai).getTime() : NaN;
  const geserMulai = mulaiAwal === null || Math.abs(mulaiMs - mulaiAwal) > 60_000;

  const g1 = {
    title: f.title.trim() ? null : 'Judul event wajib diisi',
    description: f.description.trim() ? null : 'Deskripsi wajib diisi'
  };
  const g2 = {
    mulai: !f.tgl || !f.jam ? 'Isi tanggal dan jam mulai' : geserMulai && mulaiMs < Date.now() ? 'Waktu mulai event tidak boleh di masa lampau' : null,
    selesai: f.selesai && !Number.isNaN(mulaiMs) && selesaiMs < mulaiMs ? 'Waktu selesai tidak boleh sebelum waktu mulai' : null
  };
  const g3 = {
    kuota: f.kuota.trim() && (!bulat(f.kuota) || Number(f.kuota) < 1) ? 'Kuota minimal 1' : null,
    poin: f.poin.trim() && (!bulat(f.poin) || Number(f.poin) > batasPoin) ? `Poin harus bilangan bulat 0 sampai ${batasPoin}` : null
  };
  const ok: Record<1 | 2 | 3, boolean> = { 1: !g1.title && !g1.description, 2: !g2.mulai && !g2.selesai, 3: !g3.kuota && !g3.poin };

  const simpan = useMutation({
    mutationFn: () => {
      const startsAt = new Date(`${f.tgl}T${f.jam}`).toISOString();
      const kuota = f.kuota.trim() ? Number(f.kuota) : undefined;
      const poin = f.poin.trim() ? Number(f.poin) : undefined;
      if (id) {
        return api<{ id: string }>(`/events/${id}`, {
          method: 'PATCH',
          body: {
            title: f.title.trim(),
            description: f.description.trim(),
            location: f.location.trim(),
            startsAt,
            endsAt: f.selesai ? new Date(f.selesai).toISOString() : null,
            ...(kuota !== undefined ? { capacity: kuota } : {}),
            ...(poin !== undefined ? { pointsReward: poin } : {})
          }
        });
      }
      return api<{ id: string }>('/events', {
        method: 'POST',
        body: {
          title: f.title.trim(),
          description: f.description.trim(),
          ...(f.location.trim() ? { location: f.location.trim() } : {}),
          startsAt,
          ...(f.selesai ? { endsAt: new Date(f.selesai).toISOString() } : {}),
          ...(kuota !== undefined ? { capacity: kuota } : {}),
          ...(poin !== undefined ? { pointsReward: poin } : {}),
          komunitasId
        }
      });
    },
    onSuccess: (e) => {
      segarkan(id);
      toast.success(id ? 'Event diperbarui' : 'Event diterbitkan');
      router.replace(`/app/event/kelola/${e?.id ?? id}`);
    },
    onError: (err) => {
      const pesan = pesanGalat1(err, 'Event belum bisa disimpan. Coba lagi.');
      // Galat waktu dari BE tampil di kolom waktu langkah 2 (frame 121771 dan 121837).
      if (/waktu mulai/i.test(pesan)) {
        setGalatWaktu({ mulai: pesan });
        setDitekan((d) => ({ ...d, 2: true }));
        setLangkah(2);
      } else if (/waktu selesai/i.test(pesan)) {
        setGalatWaktu({ selesai: pesan });
        setDitekan((d) => ({ ...d, 2: true }));
        setLangkah(2);
      } else setGalatServer(pesan);
    }
  });

  if (!membership) return null;
  if (!pengurus) return <TanpaHakKelola1 judul={id ? 'Ubah event' : 'Buat event'} keterangan="Hanya Pengurus yang bisa membuat dan mengubah event komunitas." onKembali={() => router.push('/app/event')} />;
  const kembaliKe = id ? `/app/event/kelola/${id}` : '/app/event/kelola';
  if (id) {
    if (detail.isLoading) {
      return (
        <div>
          <AppBarDetail1 judul="Ubah event" onKembali={() => router.push(kembaliKe)} />
          <div className="px-4">
            <MemuatBaris1 jumlah={3} tinggi={96} label="Memuat event" />
          </div>
        </div>
      );
    }
    if (detail.isError || !detail.data) {
      return (
        <div>
          <AppBarDetail1 judul="Ubah event" onKembali={() => router.push(kembaliKe)} />
          <div className="px-4">
            <KeadaanGagal1 judul="Event belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void detail.refetch()} />
          </div>
        </div>
      );
    }
    if (!bisaKelolaEvent(detail.data, komunitasId)) {
      // Tanpa hak ubah event Global (123976).
      return <TanpaHakKelola1 judul="Ubah event" keterangan={detail.data.scope === 'GLOBAL' ? 'Event ini dibuat Admin untuk semua komunitas dan hanya bisa diubah Admin.' : 'Event ini dibuat Admin dan hanya bisa diubah Admin.'} onKembali={() => router.push(kembaliKe)} />;
    }
    if (detail.data.status === 'DIBATALKAN') {
      return <TanpaHakKelola1 judul="Ubah event" keterangan="Event yang sudah dibatalkan tidak dapat diubah." onKembali={() => router.push(kembaliKe)} />;
    }
  }

  const bentukPratinjau: EventKelola = {
    id: id ?? 'pratinjau',
    title: f.title.trim() || 'Judul event',
    description: f.description,
    location: f.location.trim() || null,
    startsAt: Number.isNaN(mulaiMs) ? new Date().toISOString() : new Date(mulaiMs).toISOString(),
    endsAt: f.selesai && !Number.isNaN(selesaiMs) ? new Date(selesaiMs).toISOString() : null,
    pointsReward: f.poin.trim() ? Number(f.poin) : 0,
    capacity: f.kuota.trim() && bulat(f.kuota) ? Number(f.kuota) : null,
    participantCount: 0,
    isRegistered: false,
    scope: 'KOMUNITAS',
    komunitasId: pengurus.komunitasId,
    komunitasName: pengurus.komunitasName,
    status: 'AKAN_DATANG',
    organizerRole: 'PENGURUS',
    participantPreview: []
  };

  const judulLangkah = langkah === 1 ? 'Info dan lokasi' : langkah === 2 ? 'Waktu' : langkah === 3 ? 'Kuota dan poin' : '';
  const lanjut = () => {
    if (langkah === 4) {
      setGalatServer(null);
      simpan.mutate();
      return;
    }
    setDitekan((d) => ({ ...d, [langkah]: true }));
    if (!ok[langkah]) return;
    setGalatServer(null);
    // Ubah event tanpa langkah Periksa: langkah 3 langsung menyimpan.
    if (langkah === 3 && id) simpan.mutate();
    else setLangkah((langkah + 1) as 2 | 3 | 4);
  };
  const mundur = () => (langkah === 1 ? router.push(kembaliKe) : setLangkah((langkah - 1) as 1 | 2 | 3));

  return (
    <div className="pb-28">
      <AppBarDetail1 judul={langkah === 4 ? 'Periksa event' : id ? 'Ubah event' : 'Buat event'} onKembali={mundur} />
      <div className="flex flex-col gap-4 px-4">
        {langkah === 4 ? <p className="text-sm font-bold text-hutan-700">Periksa dan terbitkan</p> : <Langkah1 n={langkah} judul={judulLangkah} />}
        {galatServer ? <Banner1 varian="galat">{galatServer}</Banner1> : null}

        {langkah === 1 ? (
          <>
            <Kolom1 id="event-lingkup" label="Lingkup" petunjuk="Tetap. Hanya warga komunitas Anda yang melihat event ini.">
              <BarisLingkupTetap1 komunitas={pengurus.komunitasName} />
            </Kolom1>
            <Kolom1 id="event-judul" label="Judul event" petunjuk="Maksimal 200 karakter." galat={ditekan[1] ? g1.title : null}>
              <input id="event-judul" value={f.title} maxLength={200} aria-invalid={(ditekan[1] && !!g1.title) || undefined} onChange={(e) => ubah({ title: e.target.value })} className={cn(kelasIsianPutih1, ditekan[1] && g1.title && kelasIsianGalat1)} />
            </Kolom1>
            <Kolom1 id="event-deskripsi" label="Deskripsi" petunjuk="Wajib diisi. Warga membaca ini di kartu event." galat={ditekan[1] ? g1.description : null}>
              <textarea id="event-deskripsi" rows={5} value={f.description} aria-invalid={(ditekan[1] && !!g1.description) || undefined} onChange={(e) => ubah({ description: e.target.value })} className={cn(kelasAreaTeks1, ditekan[1] && g1.description && kelasIsianGalat1)} />
            </Kolom1>
            <Kolom1 id="event-lokasi" label="Lokasi" opsional>
              <input id="event-lokasi" value={f.location} onChange={(e) => ubah({ location: e.target.value })} className={kelasIsianPutih1} />
            </Kolom1>
          </>
        ) : null}

        {langkah === 2 ? (
          <>
            <Kolom1 id="event-tanggal" label="Tanggal mulai" petunjuk="Tidak boleh di masa lampau." galat={ditekan[2] ? (galatWaktu.mulai ?? g2.mulai) : null}>
              <input id="event-tanggal" type="date" value={f.tgl} min={id ? undefined : tanggalLokal1()} aria-invalid={(ditekan[2] && !!(galatWaktu.mulai ?? g2.mulai)) || undefined} onChange={(e) => (setGalatWaktu({}), ubah({ tgl: e.target.value }))} className={cn(kelasIsianPutih1, ditekan[2] && (galatWaktu.mulai ?? g2.mulai) && kelasIsianGalat1)} />
            </Kolom1>
            <Kolom1 id="event-jam" label="Jam mulai" petunjuk="Pendaftaran ditutup begitu event dimulai.">
              <input id="event-jam" type="time" value={f.jam} onChange={(e) => (setGalatWaktu({}), ubah({ jam: e.target.value }))} className={kelasIsianPutih1} />
            </Kolom1>
            <Kolom1 id="event-selesai" label="Selesai" opsional galat={ditekan[2] ? (galatWaktu.selesai ?? g2.selesai) : null}>
              <input id="event-selesai" type="datetime-local" value={f.selesai} min={f.tgl && f.jam ? `${f.tgl}T${f.jam}` : undefined} aria-invalid={(ditekan[2] && !!(galatWaktu.selesai ?? g2.selesai)) || undefined} onChange={(e) => (setGalatWaktu({}), ubah({ selesai: e.target.value }))} className={cn(kelasIsianPutih1, ditekan[2] && (galatWaktu.selesai ?? g2.selesai) && kelasIsianGalat1)} />
            </Kolom1>
          </>
        ) : null}

        {langkah === 3 ? (
          <>
            <Kolom1 id="event-kuota" label="Kuota peserta" opsional petunjuk="Kosongkan bila tanpa batas. Tidak boleh lebih kecil dari jumlah pendaftar." galat={ditekan[3] ? g3.kuota : null}>
              <input id="event-kuota" inputMode="numeric" value={f.kuota} aria-invalid={(ditekan[3] && !!g3.kuota) || undefined} onChange={(e) => ubah({ kuota: e.target.value.replace(/[^\d]/g, '') })} className={cn(kelasIsianPutih1, ditekan[3] && g3.kuota && kelasIsianGalat1)} />
            </Kolom1>
            <Kolom1 id="event-poin" label="Poin untuk setiap peserta yang hadir" petunjuk={`Maks ${formatNumber(batasPoin)} poin. Boleh dikosongkan. Poin diberikan ke peserta yang Anda centang hadir.`} galat={ditekan[3] ? g3.poin : null}>
              <input id="event-poin" inputMode="numeric" placeholder="Isi poin" value={f.poin} aria-invalid={(ditekan[3] && !!g3.poin) || undefined} onChange={(e) => ubah({ poin: e.target.value.replace(/[^\d]/g, '') })} className={cn(kelasIsianPutih1, ditekan[3] && g3.poin && kelasIsianGalat1)} />
            </Kolom1>
          </>
        ) : null}

        {langkah === 4 ? (
          <>
            <h2 className="text-[17px] font-bold text-tinta-900">Begini tampilan untuk warga</h2>
            <KartuPratinjau e={bentukPratinjau} />
            <p className="text-sm text-tinta-500">Setelah diterbitkan, event tampil untuk warga {pengurus.komunitasName.replace(/^Komunitas /, '')} dan pendaftaran terbuka. Tanggal dan kuota masih bisa diubah.</p>
          </>
        ) : null}
      </div>
      <AksiBawah1>
        <Tombol1 varian="garis" className="flex-1 px-4" disabled={simpan.isPending} onClick={mundur}>
          {langkah === 1 ? 'Batal' : 'Kembali'}
        </Tombol1>
        <Tombol1 className="flex-1 px-4" disabled={simpan.isPending} onClick={lanjut}>
          {simpan.isPending ? 'Menyimpan...' : langkah === 4 ? 'Terbitkan' : langkah === 3 ? (id ? 'Simpan' : 'Periksa') : 'Lanjut'}
        </Tombol1>
      </AksiBawah1>
    </div>
  );
}

/* ------------------------------------------------------------------ Detail ------------------------------------------------------------------ */

function textareaAlasanId() {
  return 'event-batal-alasan';
}

export function DetailEventKelola1({ id }: { id: string }) {
  const api = useApi();
  const router = useRouter();
  const segarkan = useSegarkanEvent();
  const { komunitasId, pengurus, membership } = useDataEvent();
  const [sheetBatal, setSheetBatal] = React.useState(false);
  const [pratinjau, setPratinjau] = React.useState(false);
  const [alasan, setAlasan] = React.useState('');
  const [ditekan, setDitekan] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);

  const q = useQuery({
    queryKey: ['events-kelola-detail', id],
    queryFn: () => api<DetailKelola>(`/events/${id}/detail`),
    enabled: !!pengurus,
    retry: (n, err) => !(err instanceof ApiError && err.status < 500) && n < 2
  });
  const batalkan = useMutation({
    mutationFn: (reason: string) => api(`/events/${id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      segarkan(id);
      toast.success('Event dibatalkan, pendaftar diberi tahu');
      setSheetBatal(false);
    },
    onError: (e) => {
      setSheetBatal(false);
      setGalat(pesanGalat1(e, 'Event belum bisa dibatalkan. Coba lagi.'));
      segarkan(id);
    }
  });

  if (!membership) return null;
  const kembali = () => router.push('/app/event/kelola');
  if (!pengurus) return <TanpaHakKelola1 judul="Detail event" keterangan="Hanya Pengurus yang bisa mengelola event." onKembali={() => router.push('/app/event')} />;
  const bungkus = (isi: React.ReactNode) => (
    <div>
      <AppBarDetail1 judul="Detail event" onKembali={kembali} />
      <div className="px-4">{isi}</div>
    </div>
  );
  if (q.isLoading) return bungkus(<MemuatBaris1 jumlah={3} tinggi={140} label="Memuat event" />);
  const e = q.data;
  if (!e) {
    if (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 403)) {
      return bungkus(<KeadaanKosong1 judul="Event tidak ditemukan" keterangan="Event ini sudah tidak tersedia atau bukan milik komunitas Anda." aksi={<Tombol1 onClick={kembali}>Kembali ke daftar</Tombol1>} />);
    }
    return bungkus(<KeadaanGagal1 judul="Event belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void q.refetch()} />);
  }

  const status = e.status ?? 'AKAN_DATANG';
  const boleh = bisaKelolaEvent(e, komunitasId);
  const mulai = new Date(e.startsAt);
  const dibuat = pembuatKelola1({ scope: e.scope ?? 'GLOBAL', dibuatOleh: dibuatOleh(e) });
  const alasanKosong = alasan.trim().length === 0;
  const petunjukArah = e.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}` : null;

  return (
    <div className="pb-32">
      <AppBarDetail1 judul="Detail event" onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4">
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        {status === 'DIBATALKAN' ? <Banner1 varian="galat" judul="Event dibatalkan">{e.cancelReason ? <p>Alasan: {e.cancelReason}</p> : null}</Banner1> : null}
        <section className="flex flex-col gap-3 rounded-r1-28 bg-gradient-to-br from-hutan-900 to-hutan-700 p-5 text-krem-50" aria-label="Ringkasan event">
          <div className="flex items-center justify-between gap-2">
            <span className="flex flex-col rounded-r1-16 bg-kartu px-3 py-1.5 text-hutan-900">
              <span className="text-xl font-bold leading-6">
                {mulai.getDate()} {BULAN1[mulai.getMonth()]}
              </span>
              <span className="text-sm text-tinta-500">
                {HARI_PENUH1[mulai.getDay()]} · {mulai.getFullYear()}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <LencanaLingkup1 scope={e.scope ?? 'GLOBAL'} unggulan />
              <span className="inline-flex h-7 items-center rounded-full border border-krem-50 px-2 text-sm font-semibold">{LABEL_STATUS[status]}</span>
            </span>
          </div>
          <h2 className="text-2xl font-bold leading-[29px]">{e.title}</h2>
          <p className="flex items-center gap-2 text-base font-semibold leading-6">
            <Clock className="h-6 w-6 shrink-0" aria-hidden="true" />
            {jamRentang1(e.startsAt, e.endsAt, status === 'AKAN_DATANG')}
          </p>
          {e.location ? (
            <p className="flex items-center gap-2 text-base leading-6">
              <MapPin className="h-6 w-6 shrink-0 p-[3px]" aria-hidden="true" />
              {e.location}
            </p>
          ) : null}
          {petunjukArah ? (
            <a href={petunjukArah} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 w-fit items-center rounded-full border border-krem-50 px-4 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400">
              Petunjuk arah
            </a>
          ) : null}
          <p className="rounded-r1-16 bg-kartu px-4 py-3 text-sm font-bold text-hutan-900">
            {e.capacity ? `${e.participantCount} dari ${e.capacity} peserta` : `${e.participantCount} peserta terdaftar`}
            <span className="block font-normal text-tinta-500">Dibuat oleh {dibuat}</span>
          </p>
          {(e.pointsReward ?? 0) > 0 ? <span className="w-fit rounded-full bg-kuning-100 px-3 py-1 text-sm font-bold text-kuning-900">{formatNumber(e.pointsReward)} poin untuk peserta yang hadir</span> : <span className="w-fit rounded-full bg-kuning-100 px-3 py-1 text-sm font-bold text-kuning-900">Poin untuk peserta yang hadir</span>}
        </section>

        <Kartu1 className="flex flex-col gap-2.5 rounded-r1-20 p-4">
          <h3 className="text-[17px] font-bold text-tinta-900">Tentang event</h3>
          <p className="whitespace-pre-line break-words text-sm text-tinta-700">{e.description}</p>
          {status !== 'DIBATALKAN' && (e.bringList?.length ?? 0) > 0 ? (
            <>
              <p className="pt-1 text-sm font-bold text-hutan-700">Yang perlu dibawa</p>
              <div className="flex flex-wrap gap-1.5">
                {e.bringList?.map((b) => (
                  <Lencana1 key={b}>{b}</Lencana1>
                ))}
              </div>
            </>
          ) : null}
        </Kartu1>

        <Link href={`/app/event/kelola/${id}/pendaftar`} className="flex min-h-[72px] items-center gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <div className="grid flex-1 grid-cols-3 text-center">
            <span>
              <span className="block text-xl font-bold text-tinta-900">{e.participantCount}</span>
              <span className="block text-sm text-tinta-500">Pendaftar</span>
            </span>
            <span>
              <span className="block text-xl font-bold text-tinta-900">{e.attendedCount ?? 0}</span>
              <span className="block text-sm text-tinta-500">Hadir</span>
            </span>
            <span>
              <span className="block text-xl font-bold text-tinta-900">{e.capacity ?? '∞'}</span>
              <span className="block text-sm text-tinta-500">Kuota</span>
            </span>
          </div>
          <span className="flex items-center gap-1 text-sm font-bold text-hutan-700">
            {status === 'SELESAI' ? 'Pendaftar dan kehadiran' : 'Lihat pendaftar'}
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </span>
        </Link>
        <Tombol1 varian="garis" onClick={() => setPratinjau(true)}>
          Lihat seperti dilihat warga
        </Tombol1>
        {!boleh ? <BannerInfo1>{e.scope === 'GLOBAL' ? 'Event global hanya bisa diubah Admin. Anda tetap bisa mencentang peserta komunitas Anda.' : 'Dibuat oleh Admin. Anda tetap bisa mencentang peserta yang hadir.'}</BannerInfo1> : null}
      </div>
      {boleh && (status === 'AKAN_DATANG' || status === 'BERLANGSUNG') ? (
        <AksiBawah1>
          <Tombol1 varian="bahaya" className="flex-1 px-3" onClick={() => (setAlasan(''), setDitekan(false), setGalat(null), setSheetBatal(true))}>
            Batalkan event
          </Tombol1>
          <Tombol1 className="h-12 flex-1 px-3" onClick={() => router.push(`/app/event/kelola/${id}/ubah`)}>
            Ubah event
          </Tombol1>
        </AksiBawah1>
      ) : (
        <AksiBawah1>
          <Tombol1 varian="garis" onClick={kembali}>
            Kembali
          </Tombol1>
        </AksiBawah1>
      )}

      <SheetBawah1 buka={sheetBatal} onTutup={() => setSheetBatal(false)} judul="Batalkan event ini?">
        <Banner1 varian="peringatan" judul={`${e.title}, ${tglPanjang(e.startsAt)}`}>
          <p>{e.participantCount} pendaftar akan diberi tahu bahwa event dibatalkan beserta alasannya. Event yang dibatalkan tidak bisa diaktifkan lagi.</p>
        </Banner1>
        <label htmlFor={textareaAlasanId()} className="text-sm font-bold text-tinta-900">
          Alasan pembatalan <span className="font-normal text-tinta-500">(wajib, maks 300)</span>
        </label>
        <textarea
          id={textareaAlasanId()}
          rows={3}
          value={alasan}
          maxLength={300}
          placeholder="Tulis alasan singkat untuk warga"
          aria-invalid={(ditekan && alasanKosong) || undefined}
          aria-describedby={ditekan && alasanKosong ? 'event-batal-galat' : undefined}
          onChange={(ev) => setAlasan(ev.target.value)}
          className={cn(kelasAreaTeks1, ditekan && alasanKosong && kelasIsianGalat1)}
        />
        {ditekan && alasanKosong ? (
          <p id="event-batal-galat" role="alert" className="text-sm font-bold text-bahaya-600">
            Alasan wajib diisi
          </p>
        ) : null}
        <div className="flex gap-3">
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={() => setSheetBatal(false)}>
            Kembali
          </Tombol1>
          <Tombol1
            varian="bahaya"
            className="flex-1 border-bahaya-600 bg-bahaya-600 px-4 text-white hover:bg-bahaya-600"
            disabled={batalkan.isPending}
            onClick={() => {
              setDitekan(true);
              if (alasanKosong) return;
              batalkan.mutate(alasan.trim());
            }}
          >
            {batalkan.isPending ? 'Membatalkan...' : 'Batalkan event'}
          </Tombol1>
        </div>
      </SheetBawah1>

      <PratinjauWargaEvent1 buka={pratinjau} onTutup={() => setPratinjau(false)} e={e} />
    </div>
  );
}

/** Pratinjau warga (Akan datang 130881, Berlangsung 130977, Selesai 131089, Dibatalkan 131261, Penuh 131356): kartu yang sama dan pesan status; Daftar tidak aktif. */
function PratinjauWargaEvent1({ buka, onTutup, e }: { buka: boolean; onTutup: () => void; e: DetailKelola }) {
  const status = e.status ?? 'AKAN_DATANG';
  const penuh = status === 'AKAN_DATANG' && !!e.capacity && e.participantCount >= e.capacity;
  const pesan =
    status === 'DIBATALKAN'
      ? `Event dibatalkan${e.cancelReason ? `: ${e.cancelReason}` : '.'}`
      : status === 'SELESAI'
        ? `Terima kasih sudah ikut. ${e.attendedCount ?? 0} warga hadir.`
        : status === 'BERLANGSUNG'
          ? 'Event sedang berlangsung. Pendaftaran sudah ditutup.'
          : penuh
            ? 'Kuota penuh. Warga belum bisa mendaftar.'
            : 'Warga bisa mendaftar sampai event dimulai.';
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Begini tampilan untuk warga" deskripsi="Perkiraan tampilan di layar warga. Tombol Daftar hanya tampil bagi warga.">
      <KartuPratinjau e={e} />
      <p className="text-center text-sm text-tinta-700">{pesan}</p>
      {status === 'AKAN_DATANG' ? <Tombol1 disabled>{penuh ? 'Kuota penuh' : 'Daftar Event'}</Tombol1> : null}
      <Tombol1 varian="garis" onClick={onTutup}>
        Tutup pratinjau
      </Tombol1>
    </SheetBawah1>
  );
}

/* ------------------------------------------------------------------ Pendaftar dan kehadiran ------------------------------------------------------------------ */

export function PendaftarEventKelola1({ id }: { id: string }) {
  const api = useApi();
  const router = useRouter();
  const segarkan = useSegarkanEvent();
  const { komunitasId, pengurus, membership } = useDataEvent();
  const [cari, setCari] = React.useState('');
  const [sibukIds, setSibukIds] = React.useState<Set<string>>(new Set());
  const [dialogBagi, setDialogBagi] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);

  const ringkas = useQuery({
    queryKey: ['events-kelola-detail', id],
    queryFn: () => api<DetailKelola>(`/events/${id}/detail`),
    enabled: !!pengurus,
    retry: 1
  });
  const peserta = useQuery({
    queryKey: ['events-kelola-peserta', id],
    queryFn: () => api<EventPeserta>(`/events/${id}`),
    enabled: !!pengurus,
    retry: 1
  });

  const centang = useMutation({
    mutationFn: ({ pid, qualified }: { pid: string; qualified: boolean }) => api(`/events/${id}/participants/${pid}/qualification`, { method: 'PATCH', body: { qualified } }),
    onSettled: () => segarkan(id)
  });

  const bagi = useMutation({
    // POST /events/:id/award-points boleh untuk Pengurus komunitas itu (event buatan Pengurus/lama): 400 belum ada peserta dicentang atau event dibatalkan, 409 sudah dibagikan, 403 event buatan Admin/global.
    mutationFn: () => api<{ awardedCount: number; pointsPerParticipant: number }>(`/events/${id}/award-points`, { method: 'POST', body: {} }),
    onSuccess: (r) => {
      segarkan(id);
      toast.success(`Poin dibagikan ke ${r?.awardedCount ?? 0} peserta`);
      setDialogBagi(false);
    },
    onError: (e) => {
      setDialogBagi(false);
      setGalat(e instanceof ApiError && e.status === 403 ? 'Event ini dibuat Admin atau berlingkup global, jadi poinnya dibagikan oleh Admin.' : e instanceof ApiError && e.status === 409 ? 'Poin event ini sudah dibagikan.' : pesanGalat1(e, 'Poin belum bisa dibagikan. Coba lagi.'));
      segarkan(id);
    }
  });

  if (!membership) return null;
  const kembali = () => router.push(`/app/event/kelola/${id}`);
  if (!pengurus) return <TanpaHakKelola1 judul="Pendaftar dan kehadiran" keterangan="Hanya Pengurus yang bisa mencentang kehadiran peserta." onKembali={() => router.push('/app/event')} />;

  const e = ringkas.data;
  const data = peserta.data;
  if (ringkas.isLoading || peserta.isLoading) {
    return (
      <div>
        <AppBarDetail1 judul="Pendaftar dan kehadiran" onKembali={kembali} />
        <div className="px-4">
          <MemuatBaris1 jumlah={5} tinggi={64} label="Memuat pendaftar" />
        </div>
      </div>
    );
  }
  if (!e || !data) {
    const tidakAda = (ringkas.error ?? peserta.error) instanceof ApiError && [403, 404].includes(((ringkas.error ?? peserta.error) as ApiError).status);
    return (
      <div>
        <AppBarDetail1 judul="Pendaftar dan kehadiran" onKembali={kembali} />
        <div className="px-4">
          {tidakAda ? <KeadaanKosong1 judul="Pendaftar tidak bisa dilihat" keterangan="Event ini tidak ditemukan atau bukan untuk komunitas Anda." aksi={<Tombol1 onClick={() => router.push('/app/event/kelola')}>Kembali ke daftar</Tombol1>} /> : <KeadaanGagal1 judul="Pendaftar belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => (void ringkas.refetch(), void peserta.refetch())} />}
        </div>
      </div>
    );
  }

  const terkunci = !!data.pointsAwardedAt;
  const batal = !!data.cancelledAt || e.status === 'DIBATALKAN';
  const semuaPeserta = data.participants;
  const lulus = semuaPeserta.filter((p) => p.qualifiedAt).length;
  const q = cari.trim().toLowerCase();
  const tampil = semuaPeserta.filter((p) => !q || p.membership.user.name.toLowerCase().includes(q));
  const belumTampil = tampil.filter((p) => !p.qualifiedAt);
  const bisaBagi = bisaKelolaEvent(e, komunitasId) && !batal;
  const poinPer = data.pointsReward ?? 0;
  // Keputusan 10a (audit L7): centang hadir dan bagikan poin hanya setelah event dimulai.
  const belumMulai = new Date(e.startsAt).getTime() > Date.now();
  const kunciAksi = terkunci || batal || belumMulai;

  const ubahSatu = async (p: PesertaKelola, qualified: boolean) => {
    setGalat(null);
    setSibukIds((s) => new Set(s).add(p.id));
    try {
      await centang.mutateAsync({ pid: p.id, qualified });
    } catch (err) {
      setGalat(pesanGalat1(err, 'Kehadiran belum bisa dicatat. Coba lagi.'));
    } finally {
      setSibukIds((s) => {
        const n = new Set(s);
        n.delete(p.id);
        return n;
      });
    }
  };
  const centangSemua = async () => {
    for (const p of belumTampil) await ubahSatu(p, true);
  };
  const tekanBagi = () => {
    setGalat(null);
    if (lulus === 0) {
      // Pesan BE persis (frame 122849); server juga menolak.
      setGalat('Belum ada peserta yang ditandai memenuhi syarat. Centang minimal satu peserta yang memenuhi syarat terlebih dahulu.');
      return;
    }
    setDialogBagi(true);
  };

  return (
    <div className="pb-32">
      <AppBarDetail1 judul="Pendaftar dan kehadiran" onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4">
        {/* Baris ringkas (136431): kartu event kecil dan kartu hitungan sama lebar. */}
        <div className="grid grid-cols-2 gap-2">
          <Kartu1 className="flex flex-col gap-1.5 rounded-r1-20 p-3">
            <div className="flex items-start justify-between gap-2">
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-r1-12 bg-daun-100">
                <span className="text-base font-bold leading-5 text-hutan-900">{new Date(e.startsAt).getDate()}</span>
                <span className="text-sm font-semibold leading-4 text-hutan-700">{BULAN1[new Date(e.startsAt).getMonth()].slice(0, 3)}</span>
              </span>
              <LencanaLingkup1 scope={e.scope ?? 'GLOBAL'} />
            </div>
            <p className="text-sm font-bold text-tinta-900">{e.title}</p>
            <p className="text-sm text-tinta-500">{tglPendek(e.startsAt)}</p>
            <p className="text-sm text-tinta-500">Oleh {pembuatKelola1({ scope: e.scope ?? 'GLOBAL', dibuatOleh: dibuatOleh(e) })}</p>
          </Kartu1>
          <Kartu1 className="flex flex-col justify-center gap-0.5 rounded-r1-20 p-3.5">
            <p className="text-[22px] font-bold leading-7 text-hutan-900">
              {lulus} dari {semuaPeserta.length}
            </p>
            <p className="text-sm text-tinta-500">memenuhi syarat</p>
            <p className="text-sm font-bold text-kuning-900">{terkunci ? 'Poin sudah dibagikan' : poinPer > 0 ? `${formatNumber(poinPer)} poin per peserta, belum dibagikan` : 'Poin belum diatur'}</p>
          </Kartu1>
        </div>
        {terkunci ? <Banner1 varian="info">Poin sudah dibagikan. Centang dan pembatalan pendaftaran terkunci.</Banner1> : null}
        {batal ? <Banner1 varian="galat">Event ini dibatalkan. Kehadiran tidak dapat ditandai.</Banner1> : null}
        {belumMulai && !batal ? (
          <Banner1 varian="info">
            Event belum dimulai ({new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(e.startsAt))}). Centang kehadiran dan pembagian poin dibuka setelah event dimulai.
          </Banner1>
        ) : null}
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        <h2 className="text-[17px] font-bold text-tinta-900">
          {lulus} dari {semuaPeserta.length} memenuhi syarat
        </h2>
        <label className="relative">
          <span className="sr-only">Cari nama peserta</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-500" aria-hidden="true" />
          <input value={cari} onChange={(ev) => setCari(ev.target.value)} placeholder="Cari nama peserta" className={cn(kelasIsianPutih1, 'pl-11')} />
        </label>
        {semuaPeserta.length === 0 ? (
          <KeadaanKosong1 judul="Belum ada pendaftar" keterangan="Peserta dari komunitas Anda yang mendaftar akan tampil di sini." />
        ) : (
          <>
            <button type="button" role="checkbox" aria-checked={belumTampil.length === 0 && tampil.length > 0} disabled={kunciAksi || belumTampil.length === 0 || centang.isPending} onClick={() => void centangSemua()} className="flex min-h-11 items-center gap-3 rounded-r1-16 px-1 text-left text-sm font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:text-tinta-500">
              <span aria-hidden="true" className={cn('flex h-6 w-6 items-center justify-center rounded-md border-2', belumTampil.length === 0 && tampil.length > 0 ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu')}>
                {belumTampil.length === 0 && tampil.length > 0 ? <Check className="h-4 w-4" /> : null}
              </span>
              Centang semua yang tampil
            </button>
            <ul className="flex flex-col gap-2">
              {tampil.map((p) => {
                const lulusP = !!p.qualifiedAt;
                const sibuk = sibukIds.has(p.id);
                return (
                  <li key={p.id}>
                    <button type="button" role="checkbox" aria-checked={lulusP} disabled={kunciAksi || sibuk} onClick={() => void ubahSatu(p, !lulusP)} className="flex min-h-[60px] w-full items-center gap-3 rounded-r1-16 border border-pasir-200 bg-kartu px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:opacity-70">
                      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-limau-400 text-sm font-bold text-hutan-900">
                        {initialsOf(p.membership.user.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-bold text-tinta-900">{p.membership.user.name}</span>
                        <span className="block truncate text-sm text-tinta-500">
                          {lulusP ? 'Memenuhi syarat' : 'Belum dicentang'}
                          {e.scope === 'GLOBAL' && p.membership.komunitas?.name ? ` · ${p.membership.komunitas.name}` : ''}
                        </span>
                      </span>
                      <span aria-hidden="true" className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2', lulusP ? 'border-daun-600 bg-daun-600 text-white' : 'border-tinta-500 bg-kartu')}>
                        {lulusP ? <Check className="h-5 w-5" /> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-tinta-500">
              Menampilkan {tampil.length} dari {semuaPeserta.length} peserta.{tampil.length < semuaPeserta.length ? ' Gulir untuk melihat lainnya.' : ''} Poin hanya diberikan ke peserta yang dicentang.
            </p>
          </>
        )}
      </div>
      <AksiBawah1>
        {bisaBagi ? (
          <Tombol1 disabled={terkunci || belumMulai || bagi.isPending} onClick={tekanBagi} aria-describedby={terkunci ? 'event-bagi-terkunci' : undefined}>
            {terkunci ? 'Poin sudah dibagikan' : belumMulai ? 'Dibuka setelah event dimulai' : `Bagikan poin ke ${lulus} peserta`}
          </Tombol1>
        ) : (
          <div className="w-full">
            <BannerInfo1>{e.scope === 'GLOBAL' ? 'Event global: Admin yang membagikan poin.' : 'Dibuat oleh Admin: Admin yang membagikan poin.'}</BannerInfo1>
          </div>
        )}
        {terkunci ? <span id="event-bagi-terkunci" className="sr-only">Poin event hanya bisa dibagikan sekali.</span> : null}
      </AksiBawah1>
      <DialogKonfirmasi1
        buka={dialogBagi}
        onTutup={() => setDialogBagi(false)}
        judul={`Bagikan poin ke ${lulus} peserta?`}
        isi={`Setiap peserta yang dicentang menerima ${formatNumber(poinPer)} poin dari event ini. Poin hanya bisa dibagikan sekali. Setelah dibagikan, centang dan pembatalan pendaftaran terkunci.`}
        labelYa="Bagikan poin"
        labelBatal="Batal"
        sejajar
        sibuk={bagi.isPending}
        onYa={() => bagi.mutate()}
      />
    </div>
  );
}
