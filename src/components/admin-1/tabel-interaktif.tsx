'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Columns3, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { KeadaanGagal, KeadaanKosong, MemuatTabel } from './keadaan';
import { KolomCariTabel } from './halaman';
import { Tombol } from './tombol';
import { Tabel, type KolomTabel } from './tabel';

/*
 * Tabel interaktif Admin 1.0: membungkus `Tabel` (tabel.tsx) dengan kolom yang bisa diatur, urut, cari, chip filter, centang baris,
 * bar aksi massal, paginasi server, dan pintasan papan ketik. State (cari, urut, halaman, filter) disimpan di query URL lewat
 * `useStateTabelUrl`; data diambil pemanggil dari server berdasarkan state itu. Halaman pemakai WAJIB dibungkus <Suspense>
 * karena `useSearchParams`.
 */

export interface KolomInteraktif<T> {
  id: string;
  label: string;
  render: (baris: T) => React.ReactNode;
  /** Kepala kolom menjadi tombol urut; nilai urut dikirim ke server lewat state URL (`urut=<id>:<asc|desc>`). */
  sortable?: boolean;
  /** Bawaan true. Kolom yang `false` disembunyikan sampai dicentang di menu "Atur kolom". */
  defaultVisible?: boolean;
  /** Kelas lebar, mis. `w-[150px] shrink-0`. Bawaan `flex-1`. */
  lebar?: string;
  /** Kolom yang tidak boleh disembunyikan (bawaan: hanya kolom pertama). */
  tetap?: boolean;
}

export interface FilterAktif {
  /** Kunci unik; dikembalikan ke `onHapusFilter`. */
  kunci: string;
  /** Mis. "Tindakan: Setoran diverifikasi". */
  label: string;
}

export type ArahUrut = 'asc' | 'desc';
export interface UrutTabel {
  kolom: string;
  arah: ArahUrut;
}

/* ------------------------------------------------------------------ state URL */

export interface StateTabelUrl {
  cari: string;
  urut: UrutTabel | null;
  halaman: number;
  ukuranHalaman: number;
  aturCari: (nilai: string) => void;
  /** Klik kepala kolom: tidak diurut -> asc -> desc -> tidak diurut (kembali ke bawaan). */
  alihkanUrut: (kolom: string) => void;
  aturHalaman: (halaman: number) => void;
  /** Baca satu parameter filter dari URL. */
  param: (kunci: string) => string | undefined;
  /** Ubah satu atau beberapa parameter filter (undefined/'' = hapus); halaman kembali ke 1. */
  aturParam: (perubahan: Record<string, string | undefined>) => void;
  /** Hapus cari dan parameter filter yang disebut; halaman kembali ke 1. */
  aturUlang: (kunciFilter?: string[]) => void;
}

const urai = (mentah: string | null): UrutTabel | null => {
  if (!mentah) return null;
  const [kolom, arah] = mentah.split(':');
  if (!kolom || (arah !== 'asc' && arah !== 'desc')) return null;
  return { kolom, arah };
};

/**
 * State tabel yang disinkronkan ke query URL (`q`, `urut`, `hal`, ditambah parameter filter pemanggil). Parameter lain di URL
 * (mis. periode) dibiarkan. `awalan` membedakan dua tabel di satu halaman. Wajib di dalam <Suspense>.
 */
export function useStateTabelUrl({ awalan = '', ukuranHalaman = 10, urutBawaan = null }: { awalan?: string; ukuranHalaman?: number; urutBawaan?: UrutTabel | null } = {}): StateTabelUrl {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const kQ = `${awalan}q`;
  const kUrut = `${awalan}urut`;
  const kHal = `${awalan}hal`;

  const tulis = React.useCallback(
    (ubah: (p: URLSearchParams) => void) => {
      // Baca dari window agar dua perubahan beruntun dalam satu tik tidak saling menimpa.
      const p = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : sp.toString());
      ubah(p);
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, sp]
  );

  const urut = urai(sp.get(kUrut)) ?? urutBawaan;
  const halamanMentah = Number(sp.get(kHal));
  const halaman = Number.isInteger(halamanMentah) && halamanMentah >= 1 ? halamanMentah : 1;

  return {
    cari: sp.get(kQ) ?? '',
    urut,
    halaman,
    ukuranHalaman,
    aturCari: (nilai) =>
      tulis((p) => {
        if (nilai.trim()) p.set(kQ, nilai);
        else p.delete(kQ);
        p.delete(kHal);
      }),
    alihkanUrut: (kolom) =>
      tulis((p) => {
        const sekarang = urai(p.get(kUrut));
        if (!sekarang || sekarang.kolom !== kolom) p.set(kUrut, `${kolom}:asc`);
        else if (sekarang.arah === 'asc') p.set(kUrut, `${kolom}:desc`);
        else p.delete(kUrut);
        p.delete(kHal);
      }),
    aturHalaman: (h) =>
      tulis((p) => {
        if (h <= 1) p.delete(kHal);
        else p.set(kHal, String(h));
      }),
    param: (kunci) => sp.get(kunci) ?? undefined,
    aturParam: (perubahan) =>
      tulis((p) => {
        for (const [k, v] of Object.entries(perubahan)) {
          if (v === undefined || v === '') p.delete(k);
          else p.set(k, v);
        }
        p.delete(kHal);
      }),
    aturUlang: (kunciFilter = []) =>
      tulis((p) => {
        p.delete(kQ);
        p.delete(kHal);
        for (const k of kunciFilter) p.delete(k);
      })
  };
}

/* ------------------------------------------------------------------ kolom tersimpan */

const kunciPenyimpanan = (idTabel: string) => `rp-admin-kolom:${idTabel}`;

function bacaKolomTersimpan(idTabel: string): string[] | null {
  try {
    const mentah = window.localStorage.getItem(kunciPenyimpanan(idTabel));
    if (!mentah) return null;
    const nilai: unknown = JSON.parse(mentah);
    return Array.isArray(nilai) && nilai.every((x) => typeof x === 'string') ? (nilai as string[]) : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ komponen */

export interface PintasanTabel<T> {
  /** Enter pada baris aktif. */
  buka?: (baris: T) => void;
  /** X mencentang baris aktif (perlu `aksiMassal`). Bawaan true. */
  centang?: boolean;
  /** Tombol huruf tunggal tambahan (huruf kecil) yang bertindak pada baris aktif, mis. `{ r: tandaiDitinjau }`. */
  tindakan?: Record<string, (baris: T) => void>;
}

export interface TabelInteraktifProps<T> {
  /** Identitas tabel: kunci localStorage untuk kolom yang diatur. */
  idTabel: string;
  labelTabel: string;
  kolom: KolomInteraktif<T>[];
  baris: T[];
  kunci: (baris: T) => string;
  labelBaris?: (baris: T) => string;
  state: StateTabelUrl;
  /** Jumlah seluruh baris di server (untuk paginasi). */
  total: number;
  memuat?: boolean;
  /** Pesan galat; tampil KeadaanGagal. */
  galat?: string;
  onCobaLagi?: () => void;
  kosong?: { judul: string; keterangan: string };
  /** Teks kotak cari. Bila tidak ada, kotak cari tidak tampil. */
  cari?: { label: string; placeholder?: string };
  /** Slot filter tambahan di samping kotak cari (mis. PilihanBercari). */
  filter?: React.ReactNode;
  filterAktif?: FilterAktif[];
  onHapusFilter?: (kunci: string) => void;
  onHapusSemuaFilter?: () => void;
  /** Aksi di sisi kanan bar atas (mis. tombol Ekspor). */
  aksiBar?: React.ReactNode;
  /** Bila ada, kolom centang muncul dan bar aksi massal sticky tampil saat ada yang dicentang. */
  aksiMassal?: (ctx: { terpilih: T[]; bersihkan: () => void }) => React.ReactNode;
  /** Baris terpilih untuk detail (mis. PanelSamping). */
  kunciDipilih?: string | null;
  onPilih?: (baris: T) => void;
  /** Aktifkan pintasan papan ketik: J/K pindah baris aktif, X centang, Enter buka. */
  pintasan?: PintasanTabel<T>;
  /** Nama satuan di ringkasan paginasi, mis. "peristiwa". */
  satuan?: string;
  className?: string;
}

const adaTargetKetik = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

export function TabelInteraktif<T>({
  idTabel,
  labelTabel,
  kolom,
  baris,
  kunci,
  labelBaris,
  state,
  total,
  memuat,
  galat,
  onCobaLagi,
  kosong,
  cari,
  filter,
  filterAktif = [],
  onHapusFilter,
  onHapusSemuaFilter,
  aksiBar,
  aksiMassal,
  kunciDipilih,
  onPilih,
  pintasan,
  satuan = 'baris',
  className
}: TabelInteraktifProps<T>) {
  const akar = React.useRef<HTMLDivElement>(null);
  const idMenu = React.useId();
  const bawaanTampil = React.useMemo(() => kolom.filter((k) => k.defaultVisible !== false).map((k) => k.id), [kolom]);
  const [tampil, setTampil] = React.useState<string[]>(bawaanTampil);
  const [menuBuka, setMenuBuka] = React.useState(false);
  const [dicentang, setDicentang] = React.useState<ReadonlySet<string>>(new Set());
  const [aktif, setAktif] = React.useState<string | null>(null);
  const [cariLokal, setCariLokal] = React.useState(state.cari);
  const jangkar = React.useRef<number | null>(null);

  // Kolom tersimpan dibaca setelah mount (hindari beda render server dan klien). Tabel lain di posisi yang sama (mis. ganti tab) memakai
  // komponen yang sama, jadi tanpa pengaturan tersimpan kolom harus kembali ke bawaan tabel itu.
  React.useEffect(() => {
    const tersimpan = bacaKolomTersimpan(idTabel);
    setTampil(tersimpan ? tersimpan.filter((id) => kolom.some((k) => k.id === id)) : bawaanTampil);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idTabel]);

  const simpanKolom = (berikut: string[]) => {
    setTampil(berikut);
    try {
      window.localStorage.setItem(kunciPenyimpanan(idTabel), JSON.stringify(berikut));
    } catch {
      /* penyimpanan penuh atau diblokir: pengaturan berlaku sesi ini saja */
    }
  };

  // Kotak cari: tunda 300 ms sebelum menulis ke URL; ikuti URL bila berubah dari luar (hapus filter, tombol kembali).
  React.useEffect(() => {
    setCariLokal(state.cari);
  }, [state.cari]);
  React.useEffect(() => {
    if (cariLokal === state.cari) return;
    const t = window.setTimeout(() => state.aturCari(cariLokal), 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariLokal]);

  // Halaman atau data berganti: centangan dan baris aktif tidak berlaku lagi.
  const kunciHalaman = baris.map(kunci).join('|');
  React.useEffect(() => {
    setDicentang(new Set());
    setAktif(null);
    jangkar.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunciHalaman]);

  // Menu "Atur kolom": tutup bila klik di luar atau Esc.
  React.useEffect(() => {
    if (!menuBuka) return;
    const luar = (e: MouseEvent) => {
      const el = document.getElementById(idMenu);
      if (el && !el.contains(e.target as Node)) setMenuBuka(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuBuka(false);
    };
    document.addEventListener('mousedown', luar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', luar);
      document.removeEventListener('keydown', esc);
    };
  }, [menuBuka, idMenu]);

  const kolomTampil = kolom.filter((k, i) => (k.tetap ?? i === 0) || tampil.includes(k.id));
  const kunciBaris = React.useMemo(() => baris.map(kunci), [baris, kunci]);
  const bisaCentang = Boolean(aksiMassal);
  const semuaDicentang = baris.length > 0 && kunciBaris.every((k) => dicentang.has(k));
  const sebagian = !semuaDicentang && kunciBaris.some((k) => dicentang.has(k));

  const alih = (k: string, nilai?: boolean) =>
    setDicentang((lama) => {
      const baru = new Set(lama);
      const mau = nilai ?? !baru.has(k);
      if (mau) baru.add(k);
      else baru.delete(k);
      return baru;
    });

  const klikCentang = (indeks: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const k = kunciBaris[indeks];
    if (e.shiftKey && jangkar.current !== null) {
      const [a, b] = [Math.min(jangkar.current, indeks), Math.max(jangkar.current, indeks)];
      const mau = !dicentang.has(k);
      setDicentang((lama) => {
        const baru = new Set(lama);
        for (let i = a; i <= b; i++) {
          if (mau) baru.add(kunciBaris[i]);
          else baru.delete(kunciBaris[i]);
        }
        return baru;
      });
    } else {
      alih(k);
    }
    jangkar.current = indeks;
  };

  const kolomTabel: KolomTabel<T>[] = [];
  if (bisaCentang) {
    kolomTabel.push({
      id: '__centang',
      judul: 'Pilih',
      lebar: 'w-6 shrink-0',
      kepala: (
        <input
          type="checkbox"
          aria-label="Pilih semua di halaman ini"
          checked={semuaDicentang}
          ref={(el) => {
            if (el) el.indeterminate = sebagian;
          }}
          onChange={(e) => setDicentang(e.target.checked ? new Set(kunciBaris) : new Set())}
          className="h-5 w-5 cursor-pointer accent-hutan-900"
        />
      ),
      render: (b) => {
        const k = kunci(b);
        const indeks = kunciBaris.indexOf(k);
        return (
          <input
            type="checkbox"
            aria-label={`Pilih ${labelBaris?.(b) ?? k}`}
            checked={dicentang.has(k)}
            onClick={(e) => klikCentang(indeks, e)}
            onChange={() => undefined}
            className="h-5 w-5 cursor-pointer accent-hutan-900"
          />
        );
      }
    });
  }
  for (const k of kolomTampil) {
    const u = state.urut;
    kolomTabel.push({
      id: k.id,
      judul: k.label,
      lebar: k.lebar,
      render: k.render,
      urut: k.sortable
        ? { arah: u && u.kolom === k.id ? u.arah : 'none', onUbah: () => state.alihkanUrut(k.id), label: `Urutkan menurut ${k.label}` }
        : undefined
    });
  }

  const terpilih = baris.filter((b) => dicentang.has(kunci(b)));
  const fokuskan = (k: string) => {
    const el = akar.current?.querySelector<HTMLElement>(`[data-kunci="${CSS.escape(k)}"]`);
    el?.focus();
    el?.scrollIntoView({ block: 'nearest' });
  };

  // Pintasan papan ketik. Tidak aktif saat mengetik, saat dialog terbuka, atau dengan tombol pengubah.
  React.useEffect(() => {
    if (!pintasan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || adaTargetKetik(e.target) || document.querySelector('[role="dialog"]')) return;
      const key = e.key.toLowerCase();
      const adaTindakan = key.length === 1 && Boolean(pintasan.tindakan?.[key]);
      if (key !== 'j' && key !== 'k' && key !== 'x' && e.key !== 'Enter' && !adaTindakan) return;
      if (baris.length === 0) return;
      const sekarang = aktif ? kunciBaris.indexOf(aktif) : -1;
      if (adaTindakan) {
        if (sekarang < 0) return;
        e.preventDefault();
        pintasan.tindakan?.[key]?.(baris[sekarang]);
      } else if (key === 'j' || key === 'k') {
        e.preventDefault();
        const berikut = key === 'j' ? Math.min(baris.length - 1, sekarang + 1) : Math.max(0, sekarang < 0 ? 0 : sekarang - 1);
        setAktif(kunciBaris[berikut]);
        fokuskan(kunciBaris[berikut]);
      } else if (key === 'x' && (pintasan.centang ?? true) && bisaCentang && sekarang >= 0) {
        e.preventDefault();
        alih(kunciBaris[sekarang]);
        jangkar.current = sekarang;
      } else if (e.key === 'Enter' && sekarang >= 0 && pintasan.buka && (document.activeElement === document.body || akar.current?.contains(document.activeElement))) {
        // Tombol dan tautan di dalam baris menangani Enter sendiri.
        if ((e.target as HTMLElement).closest('button, a')) return;
        e.preventDefault();
        pintasan.buka(baris[sekarang]);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pintasan, baris, aktif, kunciBaris, bisaCentang]);

  const totalHalaman = Math.max(1, Math.ceil(total / state.ukuranHalaman));
  const dari = total === 0 ? 0 : (state.halaman - 1) * state.ukuranHalaman + 1;
  const sampai = Math.min(state.halaman * state.ukuranHalaman, total);
  const fmt = (n: number) => new Intl.NumberFormat('id-ID').format(n);
  const filterBerlaku = filterAktif.length > 0 || state.cari.trim().length > 0;

  const badan = (() => {
    if (memuat) return <MemuatTabel />;
    if (galat) return <KeadaanGagal keterangan={galat} onCobaLagi={onCobaLagi ?? (() => undefined)} />;
    if (baris.length === 0) {
      return (
        <KeadaanKosong
          judul={kosong?.judul ?? 'Tidak ada data'}
          keterangan={filterBerlaku ? 'Tidak ada data yang cocok dengan filter ini.' : (kosong?.keterangan ?? 'Belum ada data.')}
          aksi={filterBerlaku ? { label: 'Hapus filter', onKlik: () => (onHapusSemuaFilter ? onHapusSemuaFilter() : state.aturUlang()) } : undefined}
        />
      );
    }
    return (
      <Tabel
        labelTabel={labelTabel}
        kolom={kolomTabel}
        baris={baris}
        kunci={kunci}
        labelBaris={labelBaris}
        kunciDipilih={kunciDipilih}
        onPilih={onPilih}
        kunciDicentang={dicentang}
        kunciAktif={pintasan ? aktif : undefined}
        barisBisaDifokus={Boolean(pintasan)}
        paginasi={{
          ringkasan: `${fmt(dari)}–${fmt(sampai)} dari ${fmt(total)} ${satuan}`,
          onSebelumnya: state.halaman > 1 ? () => state.aturHalaman(state.halaman - 1) : undefined,
          onBerikutnya: state.halaman < totalHalaman ? () => state.aturHalaman(state.halaman + 1) : undefined
        }}
      />
    );
  })();

  return (
    <div ref={akar} className={cn('flex min-w-0 flex-col gap-3', className)}>
      {cari || filter || aksiBar || kolom.length > 1 ? (
        <div className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4">
          <div className="flex flex-wrap items-center gap-3">
            {cari ? (
              <KolomCariTabel
                aria-label={cari.label}
                placeholder={cari.placeholder ?? cari.label}
                value={cariLokal}
                onChange={(e) => setCariLokal(e.target.value)}
              />
            ) : null}
            {filter}
            <div className="ml-auto flex flex-wrap items-center gap-3">
              {aksiBar}
              <div id={idMenu} className="relative">
                <Tombol varian="sekunder" aria-haspopup="true" aria-expanded={menuBuka} onClick={() => setMenuBuka((b) => !b)}>
                  <Columns3 className="h-4 w-4" aria-hidden="true" />
                  Atur kolom
                </Tombol>
                {menuBuka ? (
                  <div role="group" aria-label="Kolom yang ditampilkan" className="absolute right-0 top-full z-20 mt-1 flex w-60 flex-col gap-1 rounded-r1-12 border border-krem-200 bg-kartu p-2 shadow-r1-dialog">
                    {kolom.map((k, i) => {
                      const terkunci = k.tetap ?? i === 0;
                      const nyala = kolomTampil.some((x) => x.id === k.id);
                      return (
                        <label key={k.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-r1-12 px-2 text-sm text-tinta-900 hover:bg-krem-50">
                          <input
                            type="checkbox"
                            checked={nyala}
                            disabled={terkunci}
                            onChange={(e) => simpanKolom(e.target.checked ? [...kolomTampil.map((x) => x.id), k.id] : kolomTampil.map((x) => x.id).filter((id) => id !== k.id))}
                            className="h-5 w-5 accent-hutan-900"
                          />
                          {k.label}
                        </label>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          {filterAktif.length > 0 ? (
            /* Chip h-8 punya area sentuh 44 lewat pseudo-elemen (before:-inset-y-1.5); gap-y-3 agar area antarbaris tidak tumpang tindih. */
            <ul aria-label="Filter aktif" className="flex flex-wrap items-center gap-x-2 gap-y-3">
              {filterAktif.map((f) => (
                <li key={f.kunci}>
                  <button
                    type="button"
                    onClick={() => onHapusFilter?.(f.kunci)}
                    aria-label={`Hapus filter ${f.label}`}
                    className="relative inline-flex h-8 items-center gap-1 rounded-r1-12 bg-krem-50 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] pl-3 pr-2 text-xs font-semibold text-hutan-900 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    {f.label}
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => (onHapusSemuaFilter ? onHapusSemuaFilter() : state.aturUlang())}
                  className="relative h-8 rounded-r1-12 px-2 text-xs font-semibold text-tinta-700 underline before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] hover:text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  Hapus semua
                </button>
              </li>
            </ul>
          ) : null}
        </div>
      ) : null}

      {badan}

      {pintasan ? (
        <p className="px-1 text-xs text-tinta-700">
          Pintasan: J turun, K naik{bisaCentang && (pintasan.centang ?? true) ? ', X centang' : ''}
          {pintasan.buka ? ', Enter buka' : ''}.
        </p>
      ) : null}

      {aksiMassal && terpilih.length > 0 ? (
        <div
          role="region"
          aria-label="Aksi massal"
          className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-r1-20 bg-hutan-900 p-3 pl-5 text-white shadow-r1-dialog"
        >
          <p className="text-sm font-semibold" aria-live="polite">
            {fmt(terpilih.length)} dipilih
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            {aksiMassal({ terpilih, bersihkan: () => setDicentang(new Set()) })}
            <button
              type="button"
              onClick={() => setDicentang(new Set())}
              className="h-11 rounded-r1-12 px-3 text-sm font-semibold text-white underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Batal pilih
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
