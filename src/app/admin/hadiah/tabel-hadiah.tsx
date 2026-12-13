import { Lencana, type FilterAktif, type KolomInteraktif, type UrutTabel } from '@/components/admin-1';
import { formatNumber } from '@/lib/format';
import {
  labelDibuatOleh,
  labelKategori,
  labelLingkup,
  poin,
  ringkasStok,
  statusHadiah,
  type HadiahAdmin,
  type StatusHadiah
} from './data';

export const SEMUA = 'ALL';

export const OPSI_LINGKUP = [
  { value: SEMUA, label: 'Semua' },
  { value: 'GLOBAL', label: 'Global' },
  { value: 'KOMUNITAS', label: 'Komunitas' }
];
export const OPSI_STATUS = [
  { value: SEMUA, label: 'Semua' },
  { value: 'AKTIF', label: 'Aktif' },
  { value: 'NONAKTIF', label: 'Nonaktif' },
  { value: 'HABIS', label: 'Habis' },
  { value: 'KEDALUWARSA', label: 'Kedaluwarsa' }
];
export const OPSI_DIBUAT = [
  { value: SEMUA, label: 'Semua' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'PENGURUS', label: 'Pengurus' }
];

export interface FilterKatalog {
  cari: string;
  lingkup: string;
  komunitas: string;
  status: string;
  dibuat: string;
}

/** Cocokkan filter di klien: GET /rewards mengirim seluruh katalog tanpa paginasi, jadi saringan, urutan, dan halaman dihitung di sini. */
export function saringHadiah(daftar: HadiahAdmin[], f: FilterKatalog): HadiahAdmin[] {
  const q = f.cari.trim().toLowerCase();
  return daftar.filter((h) => {
    if (f.lingkup !== SEMUA && h.scope !== f.lingkup) return false;
    if (f.komunitas !== SEMUA && h.komunitasId !== f.komunitas) return false;
    if (f.status !== SEMUA && statusHadiah(h) !== (f.status as StatusHadiah)) return false;
    if (f.dibuat !== SEMUA && h.dibuatOleh !== f.dibuat) return false;
    if (q && !h.name.toLowerCase().includes(q) && !labelKategori(h.category).toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Urut bawaan: terbaru diubah dulu (sama dengan tulisan "terbaru dulu" di ringkasan paginasi). */
export function urutkanKatalog(daftar: HadiahAdmin[], urut: UrutTabel | null): HadiahAdmin[] {
  const salin = [...daftar];
  const arah = urut?.arah === 'desc' ? -1 : 1;
  switch (urut?.kolom) {
    case 'nama':
      return salin.sort((a, b) => arah * a.name.localeCompare(b.name, 'id'));
    case 'poin':
      return salin.sort((a, b) => arah * (a.costPoints - b.costPoints));
    case 'stok':
      return salin.sort((a, b) => arah * ((a.stock ?? Infinity) - (b.stock ?? Infinity)));
    default:
      return salin.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export const keteranganUrut = (urut: UrutTabel | null) =>
  urut ? `urut ${{ nama: 'nama', poin: 'poin', stok: 'stok' }[urut.kolom] ?? urut.kolom} ${urut.arah === 'asc' ? 'naik' : 'turun'}` : 'terbaru dulu';

const METODE_KECIL: Record<string, string> = { AMBIL_DI_KOMUNITAS: 'ambil di komunitas', DIGITAL: 'digital', PARTNER: 'diurus partner' };
const LENCANA_STATUS = { AKTIF: 'sukses', HABIS: 'bahaya', KEDALUWARSA: 'bahaya', NONAKTIF: 'nonaktif' } as const;
const LABEL_STATUS = { AKTIF: 'Aktif', HABIS: 'Habis', KEDALUWARSA: 'Kedaluwarsa', NONAKTIF: 'Nonaktif' } as const;

/** Kolom tabel Katalog hadiah (frame 277978): Hadiah, Dibuat oleh · Sasaran, Stok · Ditukar, Poin, Status. */
export const KOLOM_KATALOG: KolomInteraktif<HadiahAdmin>[] = [
  {
    id: 'nama',
    label: 'Hadiah',
    sortable: true,
    tetap: true,
    render: (h) => (
      <div className="flex min-w-0 flex-col gap-1">
        <p className="break-words text-sm font-semibold text-tinta-900">{h.name}</p>
        <p className="text-xs text-tinta-700">
          {labelKategori(h.category)} · {METODE_KECIL[h.fulfillmentMethod] ?? h.fulfillmentMethod}
          {h.isFeatured ? ' · unggulan' : ''}
        </p>
        <div>
          <Lencana varian={h.scope === 'GLOBAL' ? 'hutan' : 'netral'}>{labelLingkup(h)}</Lencana>
        </div>
      </div>
    )
  },
  {
    id: 'dibuat',
    label: 'Dibuat oleh · Sasaran',
    lebar: 'w-[200px] shrink-0',
    render: (h) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-xs font-semibold text-tinta-900">{labelDibuatOleh(h.dibuatOleh)}</p>
        <p className="break-words text-xs text-tinta-700">{h.scope === 'GLOBAL' ? 'Semua komunitas' : (h.komunitasName ?? 'Komunitas')}</p>
      </div>
    )
  },
  {
    id: 'stok',
    label: 'Stok · Ditukar',
    sortable: true,
    lebar: 'w-[112px] shrink-0',
    render: (h) => (
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold text-tinta-900">{ringkasStok(h)}</p>
        <p className="text-xs text-tinta-700">{formatNumber(h.redemptionCount)} ditukar</p>
      </div>
    )
  },
  {
    id: 'poin',
    label: 'Poin',
    sortable: true,
    lebar: 'w-[76px] shrink-0',
    render: (h) => <p className="text-xs text-tinta-900">{poin(h.costPoints)}</p>
  },
  {
    id: 'status',
    label: 'Status',
    lebar: 'w-[96px] shrink-0',
    render: (h) => {
      const s = statusHadiah(h);
      return <Lencana varian={LENCANA_STATUS[s]}>{LABEL_STATUS[s]}</Lencana>;
    }
  }
];

export function chipFilterKatalog(f: FilterKatalog, namaKomunitas: (id: string) => string): FilterAktif[] {
  const chip: FilterAktif[] = [];
  if (f.lingkup !== SEMUA) chip.push({ kunci: 'lingkup', label: `Lingkup: ${OPSI_LINGKUP.find((o) => o.value === f.lingkup)?.label ?? f.lingkup}` });
  if (f.komunitas !== SEMUA) chip.push({ kunci: 'komunitas', label: `Komunitas: ${namaKomunitas(f.komunitas)}` });
  if (f.status !== SEMUA) chip.push({ kunci: 'status', label: `Status: ${OPSI_STATUS.find((o) => o.value === f.status)?.label ?? f.status}` });
  if (f.dibuat !== SEMUA) chip.push({ kunci: 'dibuat', label: `Dibuat oleh: ${OPSI_DIBUAT.find((o) => o.value === f.dibuat)?.label ?? f.dibuat}` });
  return chip;
}
