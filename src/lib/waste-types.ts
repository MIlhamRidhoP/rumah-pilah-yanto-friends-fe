import { RETIRED_WASTE_FACILITIES, type WasteFacility } from '@green-community/types';

export type FormKind = 'balance' | 'multi-item' | 'bijih';

export interface WasteTypeConfig {
  slug: string;
  wasteType: WasteFacility;
  name: string;
  description: string;
  colorClass: string;
  formKind: FormKind;
  catalogCategory?: 'PLASTIK' | 'KERTAS' | 'BESI' | 'LOGAM' | 'KACA' | 'ELEKTRONIK' | 'ORGANIK' | 'LAIN';
  /** Retired from the product surface but kept here so historical data can still resolve a name/color. */
  hidden?: boolean;
}

export const WASTE_TYPES: WasteTypeConfig[] = [
  {
    slug: 'sampah-campur',
    wasteType: 'CAMPUR' as WasteFacility,
    name: 'Pengumpulan Sampah Campur',
    description: 'Input → dipilah ke 3 kategori output',
    colorClass: 'bg-primary-50 text-primary',
    formKind: 'balance',
    hidden: true
  },
  {
    slug: 'insenerator',
    wasteType: 'INSENERATOR' as WasteFacility,
    name: 'Mesin Insenerator',
    description: 'Pembakaran → karbon + abu/bahan mentah',
    colorClass: 'bg-danger-soft text-danger',
    formKind: 'balance',
    // Disembunyikan dulu dari seluruh product surface sampai alur pencatatannya siap.
    hidden: true
  },
  {
    slug: 'plastik',
    wasteType: 'PLASTIK' as WasteFacility,
    name: 'Pengumpulan Plastik',
    description: 'Setor langsung dari anggota',
    colorClass: 'bg-plastic-soft text-plastic',
    formKind: 'multi-item',
    catalogCategory: 'PLASTIK'
  },
  {
    slug: 'organik',
    wasteType: 'ORGANIK' as WasteFacility,
    name: 'Pengumpulan Organik',
    description: 'Setor langsung & pengangkutan pasar',
    colorClass: 'bg-organic-soft text-organic',
    formKind: 'multi-item',
    catalogCategory: 'ORGANIK'
  },
  {
    slug: 'besi',
    wasteType: 'BESI' as WasteFacility,
    name: 'Pengumpulan Besi',
    description: 'Besi & baja dari anggota & pengepul',
    colorClass: 'bg-metal-soft text-metal',
    formKind: 'multi-item',
    catalogCategory: 'BESI'
  },
  {
    slug: 'logam',
    wasteType: 'LOGAM' as WasteFacility,
    name: 'Pengumpulan Logam',
    description: 'Aluminium, tembaga, kuningan, kaleng',
    colorClass: 'bg-logam-soft text-logam',
    formKind: 'multi-item',
    catalogCategory: 'LOGAM'
  },
  {
    slug: 'kertas',
    wasteType: 'KERTAS' as WasteFacility,
    name: 'Pengumpulan Kertas',
    description: 'Arsip, kardus, koran',
    colorClass: 'bg-[#E8DCC4] text-[#8A5B00]',
    formKind: 'multi-item',
    catalogCategory: 'KERTAS'
  },
  {
    slug: 'kaca',
    wasteType: 'KACA' as WasteFacility,
    name: 'Pengumpulan Kaca',
    description: 'Beling, botol kaca',
    colorClass: 'bg-[#E0EBF0] text-[#4A8FAE]',
    formKind: 'multi-item',
    catalogCategory: 'KACA'
  },
  {
    slug: 'elektronik',
    wasteType: 'ELEKTRONIK' as WasteFacility,
    name: 'Pengumpulan Elektronik',
    description: 'Perangkat elektronik & e-waste',
    colorClass: 'bg-[#E9E4F5] text-[#6D4AAE]',
    formKind: 'multi-item',
    catalogCategory: 'ELEKTRONIK'
  },
  {
    slug: 'lain-lain',
    wasteType: 'LAIN_LAIN' as WasteFacility,
    name: 'Pengumpulan Lain-lain',
    description: 'Accu, jelantah, elektronik',
    colorClass: 'bg-[#F0E0DC] text-[#C53030]',
    formKind: 'multi-item',
    catalogCategory: 'LAIN',
    hidden: true
  },
  {
    slug: 'bijih-plastik',
    wasteType: 'BIJIH_PLASTIK' as WasteFacility,
    name: 'Produksi Bijih Plastik',
    description: 'Olah plastik → cacahan/pellet bahan baku',
    colorClass: 'bg-gold-soft text-gold-deep',
    formKind: 'bijih',
    hidden: true
  }
];

/** WASTE_TYPES minus retired categories — use this everywhere a facility list is shown or browsed. */
export const VISIBLE_WASTE_TYPES: WasteTypeConfig[] = WASTE_TYPES.filter((w) => !w.hidden);

/**
 * The WasteFacility values a komunitas can switch on — in Profil Komunitas, the registration
 * form and the admin "buat komunitas" form. Derived from the non-hidden WASTE_TYPES, i.e. the
 * exact set every recording/achievement surface can actually render, so the "fasilitas aktif"
 * count in Profil can never exceed what those screens show. This is a subset of the backend's
 * ACTIVE_WASTE_FACILITIES (the API still accepts e.g. INSENERATOR); we simply don't offer a
 * toggle for a facility no screen can record yet — it reappears here the moment its `hidden`
 * flag is cleared.
 */
export const SELECTABLE_WASTE_FACILITY_TYPES: WasteFacility[] = VISIBLE_WASTE_TYPES.map((w) => w.wasteType);

/**
 * The facility configs a komunitas actually runs: `base` (VISIBLE_WASTE_TYPES by default)
 * narrowed to the komunitas's saved `facilities`. Every screen that lists a komunitas's
 * facilities — the petugas home grid, /app/pendataan, and the petugas/anggota deposit
 * forms — must derive its list from here so the counts stay in lockstep. Pass a nullish
 * `facilities` while the komunitas detail is still loading to get the full `base` set back
 * (avoids an empty-state flash).
 */
export function activeWasteTypesForKomunitas(
  facilities: readonly string[] | null | undefined,
  base: WasteTypeConfig[] = VISIBLE_WASTE_TYPES
): WasteTypeConfig[] {
  if (!facilities) return base;
  const enabled = new Set(facilities);
  return base.filter((wt) => enabled.has(wt.wasteType));
}

/** Waste types an individual can realistically deposit directly — one catalog SKU at a time
 * (Organik included, priced from its own komunitas catalog items same as any other category).
 * Shared by the anggota self-report form and the petugas per-anggota recording form; excludes
 * processing-side types (Campur, Insenerator, Bijih Plastik) and retired categories. */
export const COLLECTION_WASTE_TYPES: WasteTypeConfig[] = WASTE_TYPES.filter((wt) => wt.formKind === 'multi-item' && !wt.hidden);

/** Visible processing-side facilities (e.g. Insenerator) that the deposit forms surface as
 * "Jenis Sampah" chips for parity with the home facility grid, but whose per-deposit
 * recording flow isn't built yet — tapping the chip only opens a "segera hadir" dialog. */
export const SOON_COLLECTION_WASTE_TYPES: WasteTypeConfig[] = WASTE_TYPES.filter((wt) => !wt.hidden && wt.formKind === 'balance');

// Sourced from RETIRED_WASTE_FACILITIES (the canonical retired-types list shared with the
// backend's komunitas DTO validators) rather than each WASTE_TYPES entry's own `hidden` flag,
// so the facility-toggle UI can never drift out of sync with what the API actually accepts.
export const HIDDEN_WASTE_FACILITY_TYPES = new Set<WasteFacility>(RETIRED_WASTE_FACILITIES);

type CatalogCategory = NonNullable<WasteTypeConfig['catalogCategory']>;

/**
 * Keputusan tim No. 60 & 67: Besi dan Logam dipisah (penggabungan sementara di No. 60/UP02 dibatalkan).
 * Setiap fasilitas memetakan langsung ke kategori katalognya sendiri (BESI -> ['BESI'], LOGAM -> ['LOGAM']).
 */
export function catalogCategoriesFor(wt: WasteTypeConfig | undefined, _facilities?: readonly string[] | null): CatalogCategory[] {
  if (!wt?.catalogCategory) return [];
  return [wt.catalogCategory];
}

/** Jenis fasilitas (wasteType baris) untuk item katalog berkategori `category`, kebalikan dari catalogCategoriesFor. */
export function wasteTypeForCatalogCategory(
  category: string,
  facilities: readonly string[] | null | undefined,
  base: WasteTypeConfig[] = COLLECTION_WASTE_TYPES
): WasteFacility | undefined {
  return base.find((wt) => (catalogCategoriesFor(wt, facilities) as string[]).includes(category))?.wasteType;
}

/** Memuat item katalog komunitas untuk beberapa kategori sekaligus (endpoint hanya menerima satu kategori per panggilan). */
export async function fetchCatalogItemsForCategories<T>(
  fetchPage: (category: CatalogCategory) => Promise<{ items: T[] }>,
  categories: CatalogCategory[]
): Promise<{ items: T[] }> {
  const pages = await Promise.all(categories.map((category) => fetchPage(category)));
  return { items: pages.flatMap((p) => p.items) };
}

export function getWasteTypeConfig(slug: string): WasteTypeConfig | undefined {
  return WASTE_TYPES.find((w) => w.slug === slug);
}
