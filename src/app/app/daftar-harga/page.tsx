'use client';

import { DaftarHargaAnggota1 } from '@/components/anggota-1/daftar-harga';
import { DaftarHargaStaf1 } from '@/components/staf-1/katalog';
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Link from 'next/link';
import { Building2, Info, LineChart, Package, Pencil, Plus, Recycle, Search, X } from 'lucide-react';
import { PriceHistoryPanel, type TimelinePoint } from '@/components/charts/price-history-panel';
import { AppBar } from '@/components/app-shell/app-bar';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Combobox } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { EditCatalogItemDialog } from '@/components/katalog/edit-catalog-item-dialog';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useGuideCodes } from '@/hooks/use-knowledge';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { usePointRules } from '@/hooks/use-point-rules';
import { PointRulesInfo } from '@/components/komunitas/point-rules-info';
import { ApiError } from '@/lib/api-client';
import { MONTH_NAMES, periodAsOf } from '@/lib/catalog-period';
import { formatRupiah } from '@/lib/format';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { BesiIcon, ElektronikIcon, KacaIcon, KertasIcon, LogamIcon, OrganikIcon, PlastikIcon } from '@/components/icons/waste-facility-icons';
import { catalogCategoriesForFacilities, type PaginatedData, type WasteCatalogItemSummary } from '@green-community/types';

const CATEGORIES: { value: string; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'BESI', label: CATALOG_CATEGORY_LABEL.BESI },
  { value: 'ELEKTRONIK', label: CATALOG_CATEGORY_LABEL.ELEKTRONIK },
  { value: 'KACA', label: CATALOG_CATEGORY_LABEL.KACA },
  { value: 'KERTAS', label: CATALOG_CATEGORY_LABEL.KERTAS },
  { value: 'LOGAM', label: CATALOG_CATEGORY_LABEL.LOGAM },
  { value: 'ORGANIK', label: CATALOG_CATEGORY_LABEL.ORGANIK },
  { value: 'PLASTIK', label: CATALOG_CATEGORY_LABEL.PLASTIK },
  { value: 'SENG_KAWAT', label: CATALOG_CATEGORY_LABEL.SENG_KAWAT },
  { value: 'LAIN', label: CATALOG_CATEGORY_LABEL.LAIN }
];

/** C11-FE: kategori non-fasilitas yang tetap tampil sebagai chip filter agar item SENG_KAWAT dan LAIN dapat ditemukan. */
const EXTRA_FILTER_CATEGORIES = new Set(['SENG_KAWAT', 'LAIN']);

const CATEGORY_ICON: Record<string, ComponentType<{ className?: string }>> = {
  PLASTIK: PlastikIcon,
  KERTAS: KertasIcon,
  BESI: BesiIcon,
  LOGAM: LogamIcon,
  SENG_KAWAT: BesiIcon,
  KACA: KacaIcon,
  ELEKTRONIK: ElektronikIcon,
  ORGANIK: OrganikIcon,
  LAIN: Package
};

const CATEGORY_COLOR_CLASS: Record<string, string> = {
  PLASTIK: 'bg-plastic-soft text-plastic',
  KERTAS: 'bg-[#E8DCC4] text-[#784E00]',
  BESI: 'bg-metal-soft text-metal',
  LOGAM: 'bg-logam-soft text-logam',
  SENG_KAWAT: 'bg-metal-soft text-metal',
  KACA: 'bg-[#E0EBF0] text-[#276E8E]',
  ELEKTRONIK: 'bg-[#E9E4F5] text-[#6D4AAE]',
  ORGANIK: 'bg-organic-soft text-organic',
  LAIN: 'bg-surface text-muted'
};

// Excludes "Semua" — only real categories are valid when creating an item.
const CATEGORY_OPTIONS = CATEGORIES.slice(1).map((c) => c.value);
const UOM_OPTIONS = ['KG', 'PCS'];

const EMPTY_NEW_ITEM = { sku: '', name: '', category: 'PLASTIK', uom: 'KG', exampleHints: '', currentPrice: '' };

function DaftarHargaLama() {
  const { status } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  // Kode katalog yang punya Panduan: tautan "Cara memilah" hanya muncul untuk kode itu.
  const guideCodes = new Set(useGuideCodes().data?.codes ?? []);
  const isPengurus = membership?.role === 'PENGURUS';

  // The catalog only exposes categories a currently-enabled waste facility "produces"
  // (mapping in @green-community/types). Facilities are resolved from the komunitas.
  const { data: komunitasDetail } = useKomunitasDetail(membership?.komunitasId);
  const { pointsPerKg } = usePointRules();
  const allowedCategories = useMemo(
    () => new Set<string>(catalogCategoriesForFacilities(komunitasDetail?.facilities ?? [])),
    [komunitasDetail?.facilities]
  );
  const facilitiesLoaded = komunitasDetail !== undefined;
  const hasFacilities = allowedCategories.size > 0;
  // Until the komunitas detail resolves, don't narrow anything — avoids a flash of the
  // "no facilities" empty state on first paint.
  const visibleCategories = facilitiesLoaded
    ? CATEGORIES.filter((c) => c.value === '' || allowedCategories.has(c.value) || EXTRA_FILTER_CATEGORIES.has(c.value))
    : CATEGORIES;
  const creatableCategories = useMemo(
    () => (facilitiesLoaded ? CATEGORY_OPTIONS.filter((c) => allowedCategories.has(c)) : []),
    [allowedCategories, facilitiesLoaded]
  );

  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [newItem, setNewItem] = useState(EMPTY_NEW_ITEM);
  const [editingPrice, setEditingPrice] = useState<WasteCatalogItemSummary | null>(null);
  const [newPrice, setNewPrice] = useState('');
  const [editingItem, setEditingItem] = useState<WasteCatalogItemSummary | null>(null);
  const [historyItem, setHistoryItem] = useState<WasteCatalogItemSummary | null>(null);
  const [periodYear, setPeriodYear] = useState('all');
  const [periodMonth, setPeriodMonth] = useState('all');

  const currentYear = new Date().getFullYear();
  const periodYearOptions = [
    { value: 'all', label: 'Semua Tahun' },
    ...Array.from({ length: 10 }, (_, i) => currentYear - i).map((y) => ({ value: String(y), label: String(y) }))
  ];
  const periodMonthOptions = [
    { value: 'all', label: 'Semua Bulan' },
    ...MONTH_NAMES.map((name, i) => ({ value: String(i), label: name }))
  ];

  // The period's end, clamped to "now" — null means "Semua" (show current prices, no extra lookups).
  const asOf = periodAsOf(periodYear, periodMonth);

  const { data, isLoading } = useQuery({
    queryKey: ['waste-catalog', membership?.komunitasId, category, search],
    queryFn: () =>
      api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', {
        query: { komunitasId: membership?.komunitasId, category: category || undefined, search, pageSize: 100 }
      }),
    enabled: status === 'authenticated' && !!membership?.komunitasId
  });

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api('/waste-catalog', { method: 'POST', body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waste-catalog'] });
      toast.success('Item ditambahkan');
      setCreating(false);
      setNewItem(EMPTY_NEW_ITEM);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menambahkan item')
  });

  const priceMutation = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) => api(`/waste-catalog/${id}/price`, { method: 'PATCH', body: { price } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waste-catalog'] });
      queryClient.invalidateQueries({ queryKey: ['waste-catalog-timeline'] });
      toast.success('Harga diperbarui');
      setEditingPrice(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui harga')
  });

  // UG18: Pengurus bisa menonaktifkan item (status ARCHIVED lewat PATCH yang sudah ada), misalnya item salah ketik,
  // sehingga tidak lagi tampil ke anggota. Riwayat setoran tetap utuh; admin bisa mengaktifkannya kembali di Katalog.
  const confirm = useConfirm();
  const archiveMutation = useMutation({
    mutationFn: (id: string) => api(`/waste-catalog/${id}`, { method: 'PATCH', body: { status: 'ARCHIVED' } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waste-catalog'] });
      toast.success('Item dinonaktifkan');
      setEditingPrice(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menonaktifkan item')
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, name, category: nextCategory }: { id: string; name: string; category: string }) =>
      api(`/waste-catalog/${id}`, { method: 'PATCH', body: { name, category: nextCategory } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waste-catalog'] });
      toast.success('Item katalog diperbarui');
      setEditingItem(null);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui item')
  });

  async function handleArchive(item: WasteCatalogItemSummary) {
    const { confirmed } = await confirm({
      title: `Nonaktifkan "${item.name}"?`,
      description:
        'Item tidak lagi tampil di Daftar Harga dan tidak bisa dipilih untuk setoran baru. Riwayat setoran tetap utuh. Untuk mengaktifkannya kembali, hubungi admin platform.',
      destructive: true,
      confirmLabel: 'Nonaktifkan'
    });
    if (confirmed) archiveMutation.mutate(item.id);
  }

  // If a facility (and its category) gets switched off while this filter is active, fall back to "Semua".
  useEffect(() => {
    if (category && hasFacilities && !allowedCategories.has(category) && !EXTRA_FILTER_CATEGORIES.has(category)) setCategory('');
  }, [allowedCategories, category, hasFacilities]);

  const visibleItems = useMemo(
    () => (data?.items ?? []).filter((item) => item.status !== 'ARCHIVED'),
    [data]
  );
  const showCatalog = !facilitiesLoaded || hasFacilities;

  // Viewing a past period needs each item's price history to resolve what was active back then —
  // only fetched while a period other than "Semua" is selected.
  const periodTimelineQueries = useQueries({
    queries:
      asOf !== null
        ? visibleItems.map((item) => ({
            queryKey: ['waste-catalog-timeline', item.id],
            queryFn: () => api<{ items: TimelinePoint[] }>(`/waste-catalog/${item.id}/price-timeline`)
          }))
        : []
  });
  // Price per item id as of the selected period: undefined = still loading, null = no price existed yet then.
  const periodPriceById = useMemo(() => {
    if (asOf === null) return null;
    const map = new Map<string, number | null | undefined>();
    visibleItems.forEach((item, i) => {
      const q = periodTimelineQueries[i];
      if (!q?.data) {
        map.set(item.id, undefined);
        return;
      }
      const sorted = [...q.data.items].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      let resolved: number | null = null;
      for (const p of sorted) {
        if (new Date(p.date).getTime() <= asOf) resolved = p.price;
      }
      map.set(item.id, resolved);
    });
    return map;
  }, [asOf, visibleItems, periodTimelineQueries]);

  function openEditPrice(item: WasteCatalogItemSummary) {
    setEditingPrice(item);
    setNewPrice(item.currentPrice !== null ? String(item.currentPrice) : '');
  }

  return (
    <div>
      <AppBar title="Daftar Harga & Poin" subtitle="Acuan harga bahan baku komunitas Anda" />
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center gap-3 rounded-lg border border-primary/10 bg-brand-gradient-soft p-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-primary shadow-sm">
            <Building2 className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-ink">{membership?.komunitasName ?? 'Komunitas Anda'}</p>
            <p className="text-xs text-muted">
              {isPengurus ? 'Kelola harga & poin katalog sampah komunitas Anda' : 'Harga & poin sampah di komunitas Anda'}
            </p>
          </div>
        </div>

        <PointRulesInfo className="rounded-lg border border-border bg-card p-3.5" />

        {/* UR10: baris boleh membungkus dan Combobox boleh menyempit (dulu halaman menggulir ke samping di 360/390). */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-full text-xs font-semibold text-muted sm:w-auto sm:shrink-0">Lihat harga pada</span>
          <Combobox
            options={periodYearOptions}
            value={periodYear}
            onChange={(v) => {
              setPeriodYear(v);
              if (v === 'all') setPeriodMonth('all');
            }}
            searchPlaceholder="Cari tahun..."
            ariaLabel="Tahun"
            className="min-w-0 flex-1"
          />
          <Combobox
            options={periodMonthOptions}
            value={periodMonth}
            onChange={setPeriodMonth}
            disabled={periodYear === 'all'}
            searchPlaceholder="Cari bulan..."
            ariaLabel="Bulan"
            className="min-w-0 flex-1"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              placeholder="Cari kode atau nama item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-9"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          {isPengurus ? (
            <Button
              size="icon"
              onClick={() => {
                setNewItem({ ...EMPTY_NEW_ITEM, category: creatableCategories[0] ?? EMPTY_NEW_ITEM.category });
                setCreating(true);
              }}
              disabled={creatableCategories.length === 0}
              aria-label="Tambah Item"
            >
              <Plus className="h-4 w-4" />
            </Button>
          ) : null}
        </div>

        {facilitiesLoaded && !hasFacilities ? (
          <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-card text-muted shadow-sm">
              <Recycle className="h-5 w-5" />
            </div>
            <p className="text-sm text-muted">
              Belum ada fasilitas sampah aktif di komunitas ini.{' '}
              {isPengurus
                ? 'Aktifkan fasilitas di Profil Komunitas agar kategori & harganya bisa diatur di sini.'
                : 'Hubungi Pengurus untuk mengaktifkan fasilitas.'}
            </p>
          </div>
        ) : null}

        {showCatalog ? (
          <>
            {/* Category filter — grid of square cards, so every category is visible without sideways scrolling. */}
            <div className="grid grid-cols-4 gap-2.5">
              {visibleCategories.map((c) => {
                const CategoryIcon = CATEGORY_ICON[c.value];
                const active = category === c.value;
                return (
                  <button
                    key={c.value}
                    onClick={() => setCategory(c.value)}
                    aria-pressed={active}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-center text-[11px] font-semibold leading-tight transition-all',
                      active
                        ? 'border-primary bg-primary text-white shadow-sm'
                        : cn('border-transparent hover:brightness-95', CATEGORY_COLOR_CLASS[c.value] ?? 'bg-surface text-muted')
                    )}
                  >
                    {CategoryIcon ? <CategoryIcon className="h-5 w-5" /> : <Recycle className="h-5 w-5" />}
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">
                  {category ? (CATEGORIES.find((c) => c.value === category)?.label ?? 'Item') : 'Semua Item'}
                </p>
                {!isLoading && data ? (
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted">{visibleItems.length} item</span>
                ) : null}
              </div>

              {isLoading ? (
                <div className="flex flex-col divide-y divide-border">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3">
                      <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-surface" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-2/3 animate-pulse rounded bg-surface" />
                        <div className="h-2.5 w-1/3 animate-pulse rounded bg-surface" />
                      </div>
                      <div className="h-7 w-16 shrink-0 animate-pulse rounded bg-surface" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-border">
                  {visibleItems.map((item) => {
                    const CategoryIcon = CATEGORY_ICON[item.category];
                    const price = Number(item.currentPrice);
                    const hasPrice = !(item.status === 'PENDING' || item.currentPrice === null) && Number.isFinite(price);

                    let priceBlock: ReactNode;
                    if (asOf === null) {
                      priceBlock = hasPrice ? (
                        <div className="text-right">
                          <p className="text-sm font-bold text-primary">
                            Rp {formatRupiah(price)}
                            <span className="text-[10px] font-normal text-muted"> /{item.uom.toLowerCase()}</span>
                          </p>
                          {/* UA12: poin dihitung dari berat baris KG; item satuan pcs tidak menambah poin per kg (hanya poin keaktifan per setoran). */}
                          {item.uom === 'KG' ? (
                            <p className="text-[10px] font-medium text-gold-deep">≈ {pointsPerKg} poin</p>
                          ) : (
                            <p className="text-[10px] font-medium text-muted">Tanpa poin per kg</p>
                          )}
                        </div>
                      ) : (
                        <Badge variant="muted">Menunggu Harga</Badge>
                      );
                    } else {
                      const periodPrice = periodPriceById?.get(item.id);
                      if (periodPrice === undefined) {
                        priceBlock = <div className="h-7 w-16 animate-pulse rounded bg-surface" />;
                      } else if (periodPrice === null) {
                        priceBlock = <Badge variant="muted">Belum ada</Badge>;
                      } else {
                        priceBlock = (
                          <div className="text-right">
                            <p className="text-sm font-bold text-primary">
                              Rp {formatRupiah(periodPrice)}
                              <span className="text-[10px] font-normal text-muted"> /{item.uom.toLowerCase()}</span>
                            </p>
                            {/* UA12: poin dihitung dari berat baris KG; item satuan pcs tidak menambah poin per kg (hanya poin keaktifan per setoran). */}
                          {item.uom === 'KG' ? (
                            <p className="text-[10px] font-medium text-gold-deep">≈ {pointsPerKg} poin</p>
                          ) : (
                            <p className="text-[10px] font-medium text-muted">Tanpa poin per kg</p>
                          )}
                          </div>
                        );
                      }
                    }
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                              CATEGORY_COLOR_CLASS[item.category] ?? 'bg-primary-50 text-primary'
                            )}
                          >
                            {CategoryIcon ? <CategoryIcon className="h-[18px] w-[18px]" /> : <Recycle className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                            <p
                              className="truncate text-[11px] text-muted"
                              title={item.exampleHints ? `${item.sku} · ${item.exampleHints}` : item.sku}
                            >
                              {item.sku}
                              {item.exampleHints ? ` · ${item.exampleHints}` : ''}
                            </p>
                            {guideCodes.has(item.sku) || (isPengurus && asOf === null) ? (
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
                                {guideCodes.has(item.sku) ? (
                                  <Link
                                    href={`/app/pengetahuan?jenis=PANDUAN&kode=${encodeURIComponent(item.sku)}`}
                                    className="-my-2 inline-flex min-h-11 min-w-11 items-center text-xs font-semibold text-primary underline underline-offset-2"
                                  >
                                    Cara memilah
                                  </Link>
                                ) : null}
                                {isPengurus && asOf === null ? (
                                  <button
                                    type="button"
                                    onClick={() => setEditingItem(item)}
                                    aria-label={`Ubah item ${item.name}`}
                                    className="-my-2 inline-flex min-h-11 min-w-11 items-center text-xs font-semibold text-primary underline underline-offset-2"
                                  >
                                    Ubah
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {hasPrice ? (
                            <button
                              type="button"
                              onClick={() => setHistoryItem(item)}
                              aria-label={`Riwayat harga ${item.name}`}
                              className="flex h-11 w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-primary"
                            >
                              <LineChart className="h-4 w-4" />
                            </button>
                          ) : null}
                          {isPengurus && asOf === null ? (
                            <button
                              type="button"
                              onClick={() => openEditPrice(item)}
                              aria-label={`Ubah harga ${item.name}`}
                              className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 transition-colors hover:bg-surface active:bg-surface"
                            >
                              {priceBlock}
                              <Pencil className="h-3.5 w-3.5 shrink-0 text-muted" />
                            </button>
                          ) : (
                            priceBlock
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {data && visibleItems.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-sm text-muted">
                        {search
                          ? `Tidak ada item yang cocok dengan "${search}".`
                          : category === ''
                            ? isPengurus
                              ? 'Belum ada item katalog. Tambahkan item pertama Anda.'
                              : 'Belum ada item katalog di komunitas ini.'
                            : `Belum ada item harga untuk kategori ${CATEGORIES.find((c) => c.value === category)?.label ?? category}.`}
                      </p>
                      {search ? (
                        <button
                          onClick={() => setSearch('')}
                          className="mt-2 text-xs font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          Hapus pencarian
                        </button>
                      ) : category !== '' ? (
                        <button
                          onClick={() => setCategory('')}
                          className="mt-2 text-xs font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          Tampilkan semua kategori
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
              <Info className="mt-px h-3.5 w-3.5 shrink-0" />
              Harga sewaktu-waktu bisa berubah mengikuti harga pengepul. Sampah harus terpilah sebelum disetor.
            </p>
          </>
        ) : null}
      </div>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Item Katalog</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div>
              <Label>Nama Item</Label>
              <Input
                value={newItem.name}
                onChange={(e) => setNewItem((s) => ({ ...s, name: e.target.value }))}
                placeholder="cth. Botol Minum PET"
              />
            </div>
            <div>
              <Label>Kode SKU</Label>
              <Input value={newItem.sku} onChange={(e) => setNewItem((s) => ({ ...s, sku: e.target.value }))} placeholder="cth. P-40" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Kategori</Label>
                <Select value={newItem.category} onValueChange={(v) => setNewItem((s) => ({ ...s, category: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {creatableCategories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {CATEGORIES.find((x) => x.value === c)?.label ?? c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Satuan</Label>
                <Select value={newItem.uom} onValueChange={(v) => setNewItem((s) => ({ ...s, uom: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UOM_OPTIONS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Contoh brand / ciri (opsional)</Label>
              <Input
                value={newItem.exampleHints}
                onChange={(e) => setNewItem((s) => ({ ...s, exampleHints: e.target.value }))}
                placeholder="cth. Aqua, Le Mineral · bening, lepas tutup"
              />
            </div>
            <div>
              <Label>Harga awal (Rp, opsional — kosongkan untuk status Pending)</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={newItem.currentPrice ? formatRupiah(Number(newItem.currentPrice)) : ''}
                  onChange={(e) => setNewItem((s) => ({ ...s, currentPrice: e.target.value.replace(/\D/g, '') }))}
                  className="pl-9"
                />
              </div>
              {newItem.currentPrice && newItem.uom === 'KG' ? (
                <p className="mt-1 text-xs text-muted">≈ {pointsPerKg} poin/kg</p>
              ) : null}
            </div>
            <Button
              disabled={createMutation.isPending || !newItem.sku || !newItem.name || !membership?.komunitasId}
              onClick={() =>
                createMutation.mutate({
                  komunitasId: membership?.komunitasId,
                  sku: newItem.sku,
                  name: newItem.name,
                  category: newItem.category,
                  uom: newItem.uom,
                  exampleHints: newItem.exampleHints || undefined,
                  currentPrice: newItem.currentPrice ? Number(newItem.currentPrice) : undefined
                })
              }
            >
              {createMutation.isPending ? 'Menyimpan...' : 'Simpan Item'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!historyItem} onOpenChange={(open) => !open && setHistoryItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Riwayat Harga · {historyItem?.name}</DialogTitle>
          </DialogHeader>
          {historyItem ? <PriceHistoryPanel itemId={historyItem.id} uom={historyItem.uom} /> : null}
        </DialogContent>
      </Dialog>

      <EditCatalogItemDialog
        item={editingItem}
        categories={creatableCategories}
        isPending={updateItemMutation.isPending}
        onClose={() => setEditingItem(null)}
        onSubmit={(payload) => updateItemMutation.mutate(payload)}
        fallbackLabel={(c) => CATEGORIES.find((x) => x.value === c)?.label ?? c}
      />

      <Dialog open={!!editingPrice} onOpenChange={(open) => !open && setEditingPrice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Harga · {editingPrice?.name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div>
              <Label>Harga (Rp)</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={newPrice ? formatRupiah(Number(newPrice)) : ''}
                  onChange={(e) => setNewPrice(e.target.value.replace(/\D/g, ''))}
                  placeholder="Harga baru"
                  className="pl-9"
                />
              </div>
              {editingPrice?.uom === 'KG' ? <p className="mt-1 text-xs text-muted">≈ {pointsPerKg} poin/kg</p> : null}
            </div>
            <Button
              disabled={priceMutation.isPending}
              onClick={() => editingPrice && priceMutation.mutate({ id: editingPrice.id, price: Number(newPrice) })}
            >
              {priceMutation.isPending ? 'Menyimpan...' : 'Simpan Harga'}
            </Button>
            <Button
              variant="outline"
              className="text-danger"
              disabled={archiveMutation.isPending}
              onClick={() => editingPrice && handleArchive(editingPrice)}
            >
              {archiveMutation.isPending ? 'Menonaktifkan...' : 'Nonaktifkan Item'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Daftar Harga 1.0 (frame 21959); PETUGAS (hanya lihat) dan PENGURUS (kelola) memakai Katalog dan harga staf 1.0. DaftarHargaLama dipertahankan untuk peran lain/tanpa peran. */
export default function DaftarHargaPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <DaftarHargaAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <DaftarHargaStaf1 />;
  return <DaftarHargaLama />;
}
