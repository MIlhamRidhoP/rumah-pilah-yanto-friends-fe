'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { labelAksiRamah, labelObjek, LABEL_OBJEK } from '@/lib/label-aksi-audit';
import { AppBarDetail1, Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { cn } from '@/lib/utils';
import { tanggalLokal1 } from './umum';

/*
 * Jejak audit Pengurus 1.0 (section 20, frame 115730 dan varian): GET komunitas/:id/audit-logs (?action, entityType, search=nama pelaku, dateFrom, dateTo, page, pageSize<=50)
 * dan GET komunitas/:id/audit-logs/actions. Hanya baca, hanya PENGURUS (BE menolak peran lain). Label aksi/objek dari modul bersama src/lib/label-aksi-audit.ts (dipakai juga Admin). Pelaku Admin pusat tampil dengan lencana peran (actorRole).
 * Tidak dibuat: tombol "Lihat riwayat harga/setelan" di detail entri, jejak per setoran, pelaku lewat chip (diganti kolom cari nama pelaku).
 */

interface EntriAudit {
  id: string;
  createdAt: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string | null; name: string } | null;
  /** ADMIN = Admin pusat (global/wilayah, tanpa nama); null = sistem. */
  actorRole?: 'ADMIN' | 'PENGURUS' | 'PETUGAS' | 'ANGGOTA' | null;
  komunitas: { id: string; name: string } | null;
  diff: unknown;
}
interface HalamanAudit {
  items: EntriAudit[];
  total: number;
  page: number;
  pageSize: number;
}

const UKURAN_HALAMAN = 20;
const LABEL_PERAN: Record<string, string> = { ADMIN: 'Admin pusat', PENGURUS: 'Pengurus', PETUGAS: 'Petugas', ANGGOTA: 'Anggota' };
/** Pelaku untuk tampilan: nama dari BE (Admin pusat sudah bernama 'Admin pusat'), 'Sistem' bila tidak ada pelaku. */
const namaPelaku = (e: EntriAudit) => e.actor?.name ?? 'Sistem';
const peranPelaku = (e: EntriAudit) => (e.actorRole && e.actorRole !== 'ADMIN' ? LABEL_PERAN[e.actorRole] : null);
type RentangHari = 'semua' | '7' | '30' | 'bulan' | 'sendiri';

interface FilterAudit {
  cari: string;
  entityType: string;
  aksi: string[];
  hari: RentangHari;
  dari: string;
  sampai: string;
}
const FILTER_AWAL: FilterAudit = { cari: '', entityType: '', aksi: [], hari: 'semua', dari: '', sampai: '' };

const CHIP_CEPAT: { id: string; label: string }[] = [
  { id: '', label: 'Semua' },
  { id: 'WasteTransaction', label: 'Setoran' },
  { id: 'CashSettlement', label: 'Penyelesaian' },
  { id: 'Komunitas', label: 'Setelan' }
];
const PILIHAN_HARI: { id: RentangHari; label: string }[] = [
  { id: 'semua', label: 'Semua tanggal' },
  { id: '7', label: '7 hari' },
  { id: '30', label: '30 hari' },
  { id: 'bulan', label: 'Bulan ini' },
  { id: 'sendiri', label: 'Pilih tanggal' }
];

function rentangTanggal(f: FilterAudit): { dateFrom?: string; dateTo?: string } {
  const hariIni = tanggalLokal1();
  const geser = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return tanggalLokal1(d);
  };
  if (f.hari === '7') return { dateFrom: geser(6), dateTo: hariIni };
  if (f.hari === '30') return { dateFrom: geser(29), dateTo: hariIni };
  if (f.hari === 'bulan') return { dateFrom: `${hariIni.slice(0, 7)}-01`, dateTo: hariIni };
  if (f.hari === 'sendiri') return { ...(f.dari ? { dateFrom: f.dari } : {}), ...(f.sampai ? { dateTo: f.sampai } : {}) };
  return {};
}

const wib = (iso: string, opsi: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { ...opsi, timeZone: 'Asia/Jakarta' }).format(new Date(iso));
const kunciHari = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const jam = (iso: string) => wib(iso, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', '.');

function judulHari(iso: string): string {
  const k = kunciHari(iso);
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const kemarin = new Date(Date.now() - 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const tahunIni = hariIni.slice(0, 4) === k.slice(0, 4);
  const teks = wib(iso, { weekday: 'long', day: 'numeric', month: 'short', ...(tahunIni ? {} : { year: 'numeric' }) }).replace(',', '');
  return k === hariIni ? `Hari ini · ${wib(iso, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).replace(',', '')}` : k === kemarin ? `Kemarin · ${teks}` : teks;
}

function kunciManusia(k: string): string {
  const teks = k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}
function nilaiManusia(v: unknown): string {
  if (v === null || v === undefined || v === '') return '–';
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  if (typeof v === 'number') return new Intl.NumberFormat('id-ID').format(v);
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}
function adalahObjek(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Audit / Sebelum sesudah (node 116849): dua kolom bila diff berpola {before, after}, selain itu daftar kunci dan nilai. */
function IsiDiff1({ diff }: { diff: unknown }) {
  if (!adalahObjek(diff) || Object.keys(diff).length === 0) {
    return <p className="text-sm text-tinta-500">Entri ini tidak menyimpan rincian perubahan.</p>;
  }
  const sebelum = adalahObjek(diff.before) ? diff.before : null;
  const sesudah = adalahObjek(diff.after) ? diff.after : null;
  if (sebelum && sesudah) {
    const kunci = Array.from(new Set([...Object.keys(sebelum), ...Object.keys(sesudah)])).filter((k) => JSON.stringify(sebelum[k]) !== JSON.stringify(sesudah[k]));
    return (
      <div className="flex flex-col gap-3">
        {kunci.length === 0 ? <p className="text-sm text-tinta-500">Tidak ada nilai yang berubah.</p> : null}
        {kunci.map((k) => (
          <div key={k} className="flex flex-col gap-1.5">
            <p className="text-[13px] font-bold text-tinta-500">{kunciManusia(k)}</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-r1-12 bg-krem-50 p-3">
                <p className="text-[13px] text-tinta-500">Sebelum</p>
                <p className="break-words text-[15px] font-bold text-tinta-900">{nilaiManusia(sebelum[k])}</p>
              </div>
              <div className="rounded-r1-12 bg-daun-100 p-3">
                <p className="text-[13px] text-hutan-900">Sesudah</p>
                <p className="break-words text-[15px] font-bold text-hutan-900">{nilaiManusia(sesudah[k])}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }
  const pasangan = Object.entries(diff).filter(([, v]) => adalahObjek(v) && 'from' in v && 'to' in v) as [string, { from: unknown; to: unknown }][];
  if (pasangan.length > 0) {
    const lain = Object.entries(diff).filter(([, v]) => !(adalahObjek(v) && 'from' in v && 'to' in v));
    return (
      <div className="flex flex-col gap-3">
        {pasangan.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1.5">
            <p className="text-[13px] font-bold text-tinta-500">{kunciManusia(k)}</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-r1-12 bg-krem-50 p-3">
                <p className="text-[13px] text-tinta-500">Lama</p>
                <p className="break-words text-[15px] font-bold text-tinta-900 line-through">{nilaiManusia(v.from)}</p>
              </div>
              <div className="rounded-r1-12 bg-daun-100 p-3">
                <p className="text-[13px] text-hutan-900">Baru</p>
                <p className="break-words text-[15px] font-bold text-hutan-900">{nilaiManusia(v.to)}</p>
              </div>
            </div>
          </div>
        ))}
        {lain.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-3 text-sm">
            <span className="shrink-0 text-tinta-500">{kunciManusia(k)}</span>
            <span className="min-w-0 break-words text-right font-semibold text-hutan-900">{nilaiManusia(v)}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {Object.entries(diff).map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-3 text-sm">
          <span className="shrink-0 text-tinta-500">{kunciManusia(k)}</span>
          <span className="min-w-0 break-words text-right font-semibold text-hutan-900">{nilaiManusia(v)}</span>
        </div>
      ))}
    </div>
  );
}

function DetailEntri1({ e, onKembali }: { e: EntriAudit; onKembali: () => void }) {
  return (
    <div>
      <AppBarDetail1 judul="Detail entri" onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
        <section className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
          <h2 className="text-lg font-bold leading-6 text-hutan-900">{labelAksiRamah(e.action)}</h2>
          {[
            ['Pelaku', [namaPelaku(e), peranPelaku(e)].filter(Boolean).join(' · ')],
            ['Waktu', `${wib(e.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}, ${jam(e.createdAt)} WIB`],
            ['Objek', labelObjek(e.entityType)],
            ['Kode objek', e.entityId],
            ['Kode aksi', e.action]
          ].map(([l, n]) => (
            <div key={l} className="flex items-start justify-between gap-3 border-t border-pasir-200 pt-2 text-sm">
              <span className="shrink-0 text-tinta-500">{l}</span>
              <span className="min-w-0 break-all text-right font-semibold text-hutan-900">{n}</span>
            </div>
          ))}
        </section>
        <section className="flex flex-col gap-2 rounded-r1-20 border border-pasir-200 bg-kartu p-4">
          <h2 className="text-[17px] font-bold leading-[21px] text-tinta-900">Perubahan</h2>
          <IsiDiff1 diff={e.diff} />
        </section>
        <Banner1 varian="info">Entri audit hanya bisa dibaca. Tidak ada aksi untuk mengubah atau menghapusnya.</Banner1>
      </div>
    </div>
  );
}

function SheetFilter1({ buka, onTutup, awal, aksiTersedia, onTerapkan }: { buka: boolean; onTutup: () => void; awal: FilterAudit; aksiTersedia: string[]; onTerapkan: (f: FilterAudit) => void }) {
  const [f, setF] = useState(awal);
  useEffect(() => {
    if (buka) setF(awal);
  }, [buka, awal]);
  const objek = ['', ...Object.keys(LABEL_OBJEK).filter((k) => k !== 'AuditLog' && k !== 'User')];
  const galatTanggal = f.hari === 'sendiri' && f.dari && f.sampai && f.dari > f.sampai ? 'Tanggal awal tidak boleh setelah tanggal akhir.' : null;
  const alihAksi = (a: string) => setF((p) => ({ ...p, aksi: p.aksi.includes(a) ? p.aksi.filter((x) => x !== a) : [...p.aksi, a] }));
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Filter jejak audit">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-[13px] font-bold text-tinta-500">Objek</legend>
        <div className="flex flex-wrap gap-1.5">
          {objek.map((o) => (
            <Chip1 key={o || 'semua'} aktif={f.entityType === o} onClick={() => setF((p) => ({ ...p, entityType: o }))} className={f.entityType === o ? undefined : 'border border-pasir-200'}>
              {o ? labelObjek(o) : 'Semua'}
            </Chip1>
          ))}
        </div>
      </fieldset>
      {aksiTersedia.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[13px] font-bold text-tinta-500">Aksi</legend>
          <div className="flex flex-wrap gap-1.5">
            {aksiTersedia.map((a) => (
              <Chip1 key={a} aktif={f.aksi.includes(a)} onClick={() => alihAksi(a)} className={f.aksi.includes(a) ? undefined : 'border border-pasir-200'}>
                {labelAksiRamah(a)}
              </Chip1>
            ))}
          </div>
        </fieldset>
      ) : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-[13px] font-bold text-tinta-500">Tanggal</legend>
        <div className="flex flex-wrap gap-1.5">
          {PILIHAN_HARI.map((p) => (
            <Chip1 key={p.id} aktif={f.hari === p.id} onClick={() => setF((s) => ({ ...s, hari: p.id }))} className={f.hari === p.id ? undefined : 'border border-pasir-200'}>
              {p.label}
            </Chip1>
          ))}
        </div>
        {f.hari === 'sendiri' ? (
          <div className="flex gap-3">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-bold text-tinta-900">
              Dari
              <input type="date" value={f.dari} max={tanggalLokal1()} onChange={(e) => setF((s) => ({ ...s, dari: e.target.value }))} className="h-12 rounded-r1-14 border border-pasir-200 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-bold text-tinta-900">
              Sampai
              <input type="date" value={f.sampai} max={tanggalLokal1()} onChange={(e) => setF((s) => ({ ...s, sampai: e.target.value }))} className="h-12 rounded-r1-14 border border-pasir-200 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
            </label>
          </div>
        ) : null}
        {galatTanggal ? (
          <p role="alert" className="text-sm font-semibold text-bahaya-600">
            {galatTanggal}
          </p>
        ) : null}
      </fieldset>
      <div className="flex gap-3 pt-1">
        <Tombol1 varian="garis" className="flex-1 px-4" onClick={() => setF({ ...FILTER_AWAL, cari: awal.cari })}>
          Reset
        </Tombol1>
        <Tombol1 className="flex-1 px-4" disabled={!!galatTanggal} onClick={() => onTerapkan(f)}>
          Terapkan
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

/** Jejak audit Pengurus (rute /app/kelola/jejak-audit). */
export function JejakAuditStaf1() {
  const api = useApi();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const [filter, setFilter] = useState<FilterAudit>(FILTER_AWAL);
  const [teksCari, setTeksCari] = useState('');
  const [sheet, setSheet] = useState(false);
  const [dipilih, setDipilih] = useState<EntriAudit | null>(null);

  // Cari nama pelaku ditunda 350 ms agar tidak meminta server tiap ketukan.
  useEffect(() => {
    const t = setTimeout(() => setFilter((f) => (f.cari === teksCari.trim() ? f : { ...f, cari: teksCari.trim() })), 350);
    return () => clearTimeout(t);
  }, [teksCari]);

  const rentang = rentangTanggal(filter);
  const daftar = useInfiniteQuery({
    queryKey: ['audit-komunitas', komunitasId, filter],
    queryFn: ({ pageParam }) =>
      api<HalamanAudit>(`/komunitas/${komunitasId}/audit-logs`, {
        query: {
          page: pageParam,
          pageSize: UKURAN_HALAMAN,
          ...(filter.entityType ? { entityType: filter.entityType } : {}),
          ...(filter.aksi.length ? { action: filter.aksi.join(',') } : {}),
          ...(filter.cari ? { search: filter.cari } : {}),
          ...rentang
        }
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    enabled: !!komunitasId && pengurus
  });
  const aksiQuery = useQuery({
    queryKey: ['audit-komunitas-aksi', komunitasId],
    queryFn: () => api<{ items: string[] }>(`/komunitas/${komunitasId}/audit-logs/actions`),
    enabled: !!komunitasId && pengurus
  });

  const items = useMemo(() => daftar.data?.pages.flatMap((p) => p.items) ?? [], [daftar.data]);
  const total = daftar.data?.pages[0]?.total ?? 0;
  const grup = useMemo(() => {
    const m = new Map<string, EntriAudit[]>();
    for (const e of items) {
      const k = kunciHari(e.createdAt);
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return Array.from(m.values());
  }, [items]);
  const adaFilter = !!(filter.cari || filter.entityType || filter.aksi.length || filter.hari !== 'semua');

  if (membership && !pengurus) {
    return (
      <div>
        <AppBarDetail1 judul="Jejak audit" onKembali={() => router.push('/app/akun')} />
        <div className="px-4">
          <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan="Jejak audit komunitas hanya bisa dibuka oleh Pengurus." />
        </div>
      </div>
    );
  }
  if (dipilih) return <DetailEntri1 e={dipilih} onKembali={() => setDipilih(null)} />;

  return (
    <div>
      <AppBarDetail1 judul="Jejak audit" onKembali={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1">
        <div className="flex items-center gap-2">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-r1-16 border border-pasir-200 bg-kartu px-3 focus-within:ring-2 focus-within:ring-hutan-700">
            <Search className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
            <input
              type="search"
              value={teksCari}
              onChange={(e) => setTeksCari(e.target.value)}
              placeholder="Cari nama pelaku"
              aria-label="Cari nama pelaku"
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-sm text-tinta-900 placeholder:text-tinta-500 focus:outline-none"
            />
            {teksCari ? (
              <button type="button" onClick={() => setTeksCari('')} aria-label="Hapus isian" className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => setSheet(true)}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full border border-pasir-200 bg-kartu px-4 text-sm font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            Filter
          </button>
        </div>
        <div role="group" aria-label="Filter cepat" className="-mx-4 flex gap-1.5 overflow-x-auto px-4">
          {CHIP_CEPAT.map((c) => (
            <Chip1 key={c.id || 'semua'} aktif={filter.entityType === c.id} onClick={() => setFilter((f) => ({ ...f, entityType: c.id }))} className={filter.entityType === c.id ? undefined : 'border border-pasir-200'}>
              {c.label}
            </Chip1>
          ))}
        </div>

        {daftar.isLoading || (!membership && !daftar.data) ? (
          <MemuatBaris1 jumlah={5} tinggi={92} label="Memuat jejak audit" />
        ) : daftar.isError && !daftar.data ? (
          <KeadaanGagal1 judul="Jejak audit belum bisa dimuat" keterangan="Periksa sambungan internet Anda, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : items.length === 0 ? (
          adaFilter ? (
            <KeadaanKosong1
              judul="Tidak ada entri yang cocok"
              keterangan="Ubah kata cari atau filter untuk melihat entri lain."
              aksi={
                <Tombol1
                  varian="garis"
                  onClick={() => {
                    setFilter(FILTER_AWAL);
                    setTeksCari('');
                  }}
                >
                  Reset filter
                </Tombol1>
              }
            />
          ) : (
            <KeadaanKosong1 judul="Belum ada entri" keterangan="Perubahan penting di komunitas ini, seperti koreksi setoran dan setelan, akan tercatat di sini." />
          )
        ) : (
          <>
            <p className="text-sm text-tinta-500">{new Intl.NumberFormat('id-ID').format(total)} entri</p>
            {grup.map((hari) => (
              <section key={kunciHari(hari[0].createdAt)} aria-label={judulHari(hari[0].createdAt)} className="flex flex-col gap-2.5">
                <h2 className="text-[15px] font-bold leading-[18px] text-hutan-900">{judulHari(hari[0].createdAt)}</h2>
                <ol className="flex flex-col">
                  {hari.map((e, i) => (
                    <li key={e.id} className="flex gap-3">
                      <span aria-hidden="true" className="flex w-3 shrink-0 flex-col items-center">
                        <span className="mt-5 h-3 w-3 rounded-full bg-daun-600" />
                        <span className={cn('w-0.5 flex-1 bg-pasir-200', i === hari.length - 1 && 'opacity-0')} />
                      </span>
                      <button
                        type="button"
                        onClick={() => setDipilih(e)}
                        aria-label={`${labelAksiRamah(e.action)}, ${namaPelaku(e)}, ${jam(e.createdAt)}`}
                        className="mb-2.5 flex min-h-[68px] min-w-0 flex-1 flex-col gap-1 rounded-r1-16 bg-kartu p-3.5 text-left shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-base font-bold leading-5 text-tinta-900">{labelAksiRamah(e.action)}</span>
                          <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" />
                        </span>
                        <span className="flex items-center justify-between gap-2 text-sm text-tinta-500">
                          <span className="truncate">{[namaPelaku(e), peranPelaku(e)].filter(Boolean).join(" · ")}</span>
                          <span className="shrink-0">{jam(e.createdAt)}</span>
                        </span>
                        <span className="text-sm text-tinta-700">{labelObjek(e.entityType)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            {daftar.hasNextPage ? (
              <Tombol1 varian="garis" disabled={daftar.isFetchingNextPage} onClick={() => void daftar.fetchNextPage()}>
                {daftar.isFetchingNextPage ? 'Memuat…' : 'Muat lagi'}
              </Tombol1>
            ) : null}
            {daftar.isError && daftar.data ? (
              <Banner1 varian="galat">Entri berikutnya belum bisa dimuat. Coba lagi.</Banner1>
            ) : null}
            <p className="text-center text-sm text-tinta-500">Entri audit hanya bisa dibaca dan tidak dapat diubah.</p>
          </>
        )}
      </div>
      <SheetFilter1
        buka={sheet}
        onTutup={() => setSheet(false)}
        awal={filter}
        aksiTersedia={aksiQuery.data?.items ?? []}
        onTerapkan={(f) => {
          setFilter({ ...f, cari: filter.cari });
          setSheet(false);
        }}
      />
    </div>
  );
}
