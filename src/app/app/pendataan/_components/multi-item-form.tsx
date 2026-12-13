'use client';

import { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Recycle } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { useGuideCodes } from '@/hooks/use-knowledge';
import { AppBar } from '@/components/app-shell/app-bar';
import { SortingGuideDialog } from '@/components/pengetahuan/sorting-guide-dialog';
import { Textarea } from '@/components/ui/textarea';
import type { PaginatedData, WasteCatalogItemSummary } from '@green-community/types';
import { catalogCategoriesFor, fetchCatalogItemsForCategories, type WasteTypeConfig } from '@/lib/waste-types';
import type { ScannedMember } from '@/lib/scan-handoff';
import { AnggotaSelect, CatalogItemsState, ChipOption, FormFooter, FormHero, FormSection } from './form-shared';
import { useCreateTransaction } from './use-create-transaction';
import { rewardPreview, showsRupiah } from '@/components/payout/cash-payout-row';
import { usePointRules } from '@/hooks/use-point-rules';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { formatKg, formatRupiah } from '@/lib/format';
import { useConfirm } from '@/components/ui/confirm-dialog';

const KUALITAS_OPTIONS = ['Sangat Baik', 'Baik', 'Cukup', 'Kurang'];
// Operational ceiling per line — a single deposit line above this is a mis-entry, not real data.
const MAX_ITEM_QTY = 100000;
const MAX_NOTES_LENGTH = 500;

export function MultiItemForm({
  config,
  komunitasId,
  initialAnggota
}: {
  config: WasteTypeConfig;
  komunitasId: string;
  initialAnggota?: ScannedMember | null;
}) {
  const { status } = useSession();
  const api = useApi();
  const [qtyByItem, setQtyByItem] = useState<Record<string, number>>({});
  const [anggotaId, setAnggotaId] = useState<string | null>(initialAnggota?.membershipId ?? null);
  const [kualitas, setKualitas] = useState(KUALITAS_OPTIONS[1]);
  const [notes, setNotes] = useState('');
  const [guideTarget, setGuideTarget] = useState<{ code: string; name: string } | null>(null);
  const { data: guideCodesData } = useGuideCodes();
  const guideCodeSet = useMemo(() => new Set(guideCodesData?.codes ?? []), [guideCodesData]);
  const komunitasDetail = useKomunitasDetail(komunitasId);
  const createTransaction = useCreateTransaction();

  // UP02: Besi memuat kategori BESI + LOGAM bila fasilitas Logam tidak aktif (lihat catalogCategoriesFor).
  const catalogCategories = catalogCategoriesFor(config, komunitasDetail.data?.facilities);
  const { data, isLoading: catalogLoading, isError: catalogError, isSuccess: catalogLoaded, refetch: refetchCatalog } = useQuery({
    queryKey: ['waste-catalog', komunitasId, catalogCategories.join(',')],
    queryFn: () =>
      fetchCatalogItemsForCategories(
        (category) =>
          api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', {
            query: { komunitasId, category, pageSize: 50 }
          }),
        catalogCategories
      ),
    enabled: status === 'authenticated' && !!komunitasId && catalogCategories.length > 0
  });

  const items = data?.items ?? [];

  const rows = useMemo(
    () =>
      items
        .map((item) => ({ item, qty: qtyByItem[item.id] ?? 0 }))
        .filter((r) => r.qty > 0),
    [items, qtyByItem]
  );

  // Only KG lines contribute to the kilogram total — a PCS item (e.g. galon) must not be
  // added into "Total N kg" or into the transaction's totalWeightKg.
  const totalWeight = rows.reduce((sum, r) => sum + (r.item.uom === 'KG' ? r.qty : 0), 0);
  const totalPcs = rows.reduce((sum, r) => sum + (r.item.uom === 'KG' ? 0 : r.qty), 0);
  const totalValue = rows.reduce((sum, r) => sum + r.qty * (Number(r.item.currentPrice) || 0), 0);
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const preview = rewardPreview(komunitasDetail.data?.rewardDisplay, totalWeight, totalValue, pointsPerKg, keaktifanPoints);
  const overLimit = rows.some((r) => r.qty > MAX_ITEM_QTY);
  const hasInvalidPrice = rows.some((r) => r.item.status === 'PENDING' || (Number(r.item.currentPrice) || 0) <= 0);

  // UX13: konfirmasi sebelum menyimpan, pola sama dengan Catat Setoran Petugas ("Simpan setoran ini?").
  const confirm = useConfirm();
  async function handleSubmit() {
    if (rows.length === 0 || overLimit || hasInvalidPrice) return;
    const { confirmed } = await confirm({
      title: 'Simpan setoran ini?',
      description: `${formatKg(totalWeight)} kg${totalPcs > 0 ? ` + ${totalPcs} pcs` : ''} · ${preview.value}`,
      confirmLabel: 'Ya, Simpan'
    });
    if (!confirmed) return;
    createTransaction.mutate({
      komunitasId,
      anggotaMembershipId: anggotaId ?? undefined,
      wasteType: config.wasteType,
      notes: notes || undefined,
      totalWeightKg: totalWeight,
      metadata: { kualitas },
      lines: rows.map((r) => ({
        catalogItemId: r.item.id,
        material: r.item.name,
        qty: r.qty,
        uom: r.item.uom,
        unitPrice: Number(r.item.currentPrice) || 0
      }))
    });
  }

  return (
    <div>
      <AppBar title={config.name} subtitle={config.description} />
      <div className="p-4">
        <FormHero label={`Setoran ${config.name.replace(/^Pengumpulan\s+/, '').toLowerCase()} baru`} icon={<Recycle className="h-5 w-5" />} colorClass={config.colorClass} />
        <FormSection step={1} title="Anggota">
          <AnggotaSelect
            komunitasId={komunitasId}
            value={anggotaId}
            onChange={(id) => setAnggotaId(id)}
            initialGuest={initialAnggota?.isGuest ? initialAnggota : undefined}
          />
        </FormSection>

        <FormSection step={2} title="Pilih Item">
          <div className="flex flex-col divide-y divide-border">
            {items.map((item) => {
              const priceUnavailable = item.status === 'PENDING' || (Number(item.currentPrice) || 0) <= 0;
              return (
                <div key={item.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-ink">{item.name}</div>
                    <div className="truncate text-xs text-muted">
                      {item.sku} ·{' '}
                      {priceUnavailable ? 'Harga belum tersedia' : `Rp ${formatRupiah(Number(item.currentPrice))}/${item.uom}`}
                    </div>
                    {item.sku && guideCodeSet.has(item.sku) ? (
                      <button
                        type="button"
                        onClick={() => setGuideTarget({ code: item.sku, name: item.name })}
                        className="mt-0.5 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Cara memilah
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="number"
                    aria-label={`Jumlah ${item.name}`}
                    step="0.1"
                    min={0}
                    max={MAX_ITEM_QTY}
                    disabled={priceUnavailable}
                    value={qtyByItem[item.id] ?? ''}
                    placeholder="0"
                    onChange={(e) =>
                      setQtyByItem((prev) => ({ ...prev, [item.id]: Math.min(Math.max(Number(e.target.value) || 0, 0), MAX_ITEM_QTY) }))
                    }
                    className="w-20 rounded-sm border border-border bg-surface px-2 py-1.5 text-right text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-40"
                  />
                  <span className="w-8 text-xs text-muted">{item.uom}</span>
                </div>
              );
            })}
            {items.length === 0 ? (
              <CatalogItemsState
                isLoading={catalogLoading}
                isError={catalogError}
                isEmpty={catalogLoaded}
                onRetry={refetchCatalog}
              />
            ) : null}
          </div>
        </FormSection>

        <FormSection step={3} title="Kualitas">
          <div className="flex flex-wrap gap-2">
            {KUALITAS_OPTIONS.map((k) => (
              <ChipOption key={k} active={kualitas === k} onClick={() => setKualitas(k)}>
                {k}
              </ChipOption>
            ))}
          </div>
        </FormSection>

        <div className="mb-4 flex items-center justify-between rounded-lg bg-primary-50 p-4">
          <div>
            <div className="text-xs font-semibold text-primary">
              Total {formatKg(totalWeight)} kg{totalPcs > 0 ? ` · ${totalPcs} pcs` : ''}
            </div>
            {/* RGS08: mode "Poin saja" tidak menampilkan rupiah (aturan showsRupiah yang sama dengan Catat Setoran). */}
            {showsRupiah(komunitasDetail.data?.rewardDisplay) ? (
              <div className="text-lg font-extrabold text-primary">Rp {formatRupiah(totalValue)}</div>
            ) : null}
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">{preview.label}</div>
            <div className="text-lg font-extrabold text-gold-deep">{preview.value}</div>
          </div>
        </div>

        {overLimit ? (
          <p className="mb-3 text-xs font-semibold text-danger">Jumlah salah satu item melebihi batas wajar ({MAX_ITEM_QTY.toLocaleString('id-ID')}).</p>
        ) : null}

        <FormSection step={4} title="Catatan">
          <Textarea
            value={notes}
            maxLength={MAX_NOTES_LENGTH}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan tambahan (opsional)"
          />
          <p className="mt-1 text-right text-[11px] text-muted">
            {notes.length}/{MAX_NOTES_LENGTH}
          </p>
        </FormSection>

        <FormFooter
          onSubmit={handleSubmit}
          disabled={createTransaction.isLocked || rows.length === 0 || overLimit || hasInvalidPrice}
          label={createTransaction.isPending ? 'Menyimpan...' : createTransaction.isSuccess ? 'Tersimpan' : 'Simpan'}
        />
      </div>
      <SortingGuideDialog
        code={guideTarget?.code ?? null}
        itemName={guideTarget?.name}
        onClose={() => setGuideTarget(null)}
      />
    </div>
  );
}
