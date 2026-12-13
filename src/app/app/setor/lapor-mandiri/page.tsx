'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Info } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { LaporMandiriNonaktif1 } from '@/components/anggota-1/setor';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { formatKg, formatRupiah } from '@/lib/format';
import { COLLECTION_WASTE_TYPES, SOON_COLLECTION_WASTE_TYPES, WASTE_TYPES, type WasteTypeConfig } from '@/lib/waste-types';
import { CatalogItemsState, FormFooter, FormSection, WasteTypeGrid } from '@/app/app/pendataan/_components/form-shared';
import { rewardPreview } from '@/components/payout/cash-payout-row';
import type { PaginatedData, WasteCatalogItemSummary, WasteTransactionSummary } from '@green-community/types';

// Only offer waste types an individual anggota can realistically self-report — see
// COLLECTION_WASTE_TYPES for the shared definition (also used by the petugas per-anggota form).
const SELF_REPORT_TYPES = COLLECTION_WASTE_TYPES;

// A line predating per-item catalog pricing for every collection type (e.g. an old Organik
// deposit recorded as one flat-rate line) carries no catalogItemId. Prefilling it under this
// key prefix keeps it visible/editable like any other row without inventing a fake catalog id
// that would be sent back to the API — combinedLines strips the prefix back to `undefined`.
const LEGACY_LINE_PREFIX = 'legacy-';

interface EditableTransaction extends WasteTransactionSummary {
  notes: string | null;
  lines: { catalogItemId: string | null; material: string; qty: number | string; uom: string; unitPrice: number | string }[];
}

export default function LaporMandiriPage() {
  return (
    <Suspense fallback={null}>
      <LaporMandiriForm />
    </Suspense>
  );
}

function LaporMandiriForm() {
  const { data: session, status: sessionStatus } = useSession();
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const anggotaMembership = session?.user?.memberships.find((m) => m.role === 'ANGGOTA');
  const homeKomunitasId = anggotaMembership?.komunitasId;

  const [selectedSlug, setSelectedSlug] = useState(SELF_REPORT_TYPES[0]?.slug);
  const [qtyByItem, setQtyByItem] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [soonFacility, setSoonFacility] = useState<WasteTypeConfig | null>(null);

  // A self-report is always recorded against the reporter's own komunitas.
  const komunitasId = homeKomunitasId;
  // Accumulates catalog items across every category tab visited this session, so the
  // running total can include quantities entered under other tabs — not just the one
  // currently displayed (waste-catalog is fetched per category, one tab at a time).
  const [itemsById, setItemsById] = useState<Record<string, WasteCatalogItemSummary>>({});
  const [prefilled, setPrefilled] = useState(false);
  const editQuery = useQuery({
    queryKey: ['waste-transaction-detail', editId],
    queryFn: () => api<EditableTransaction>(`/waste-transactions/${editId}`),
    enabled: !!editId && sessionStatus === 'authenticated'
  });

  // Self-report chips only offer jenis sampah the reporter's komunitas currently has switched
  // on (Profil Komunitas -> Fasilitas Aktif). Until the detail resolves we show every type to
  // avoid a flash of the empty state; an in-progress edit keeps its original type even if the
  // komunitas has since turned it off.
  const komunitasDetailQuery = useKomunitasDetail(komunitasId);
  const facilitiesLoaded = komunitasDetailQuery.data !== undefined;
  const activeFacilities = useMemo(() => new Set(komunitasDetailQuery.data?.facilities ?? []), [komunitasDetailQuery.data]);
  const editingWasteType = editQuery.data?.wasteType;
  const availableTypes = useMemo(
    () =>
      SELF_REPORT_TYPES.filter(
        (wt) => !facilitiesLoaded || activeFacilities.has(wt.wasteType) || wt.wasteType === editingWasteType
      ),
    [facilitiesLoaded, activeFacilities, editingWasteType]
  );
  const availableSoonTypes = useMemo(
    () => SOON_COLLECTION_WASTE_TYPES.filter((wt) => !facilitiesLoaded || activeFacilities.has(wt.wasteType)),
    [facilitiesLoaded, activeFacilities]
  );

  // Ownership is enforced server-side (PATCH/DELETE 403 if this isn't the requester's own report);
  // this is only a UX gate to avoid showing an edit form for something that can no longer change.
  const isEditableSelfReport = !editQuery.data || (editQuery.data.selfReported && editQuery.data.status === 'SUBMITTED');

  useEffect(() => {
    if (!editQuery.data || prefilled) return;
    const wt = WASTE_TYPES.find((w) => w.wasteType === editQuery.data!.wasteType);
    if (wt) setSelectedSlug(wt.slug);
    setNotes(editQuery.data.notes ?? '');

    const nextItemsById: Record<string, WasteCatalogItemSummary> = {};
    const nextQtyByItem: Record<string, number> = {};
    editQuery.data.lines.forEach((line, index) => {
      // A line with no catalogItemId predates per-item Organik pricing — key it with a stable
      // synthetic id so it still displays/edits like any other row (see LEGACY_LINE_PREFIX).
      const key = line.catalogItemId ?? `${LEGACY_LINE_PREFIX}${index}`;
      nextItemsById[key] = {
        id: key,
        komunitasId: null,
        sku: '',
        name: line.material,
        category: (wt?.catalogCategory ?? 'LAIN') as WasteCatalogItemSummary['category'],
        uom: line.uom as WasteCatalogItemSummary['uom'],
        exampleHints: null,
        currentPrice: Number(line.unitPrice),
        status: 'ACTIVE' as WasteCatalogItemSummary['status'],
        priceTiers: null,
        updatedAt: new Date().toISOString()
      };
      nextQtyByItem[key] = Number(line.qty);
    });
    setItemsById((prev) => ({ ...prev, ...nextItemsById }));
    setQtyByItem(nextQtyByItem);
    setPrefilled(true);
  }, [editQuery.data, prefilled]);

  const config = SELF_REPORT_TYPES.find((wt) => wt.slug === selectedSlug);

  // If the selected type isn't one of the komunitas's active facilities (and we're not editing
  // an existing report), fall back to the first available one.
  useEffect(() => {
    if (editId || !facilitiesLoaded || availableTypes.length === 0) return;
    if (!availableTypes.some((wt) => wt.slug === selectedSlug)) setSelectedSlug(availableTypes[0].slug);
  }, [editId, facilitiesLoaded, availableTypes, selectedSlug]);

  const { data, isLoading: catalogLoading, isError: catalogError, isSuccess: catalogLoaded, refetch: refetchCatalog } = useQuery({
    queryKey: ['waste-catalog', komunitasId, config?.catalogCategory],
    queryFn: () =>
      api<PaginatedData<WasteCatalogItemSummary>>('/waste-catalog', {
        query: { komunitasId, category: config?.catalogCategory, pageSize: 50 }
      }),
    enabled: !!config?.catalogCategory && !!komunitasId && sessionStatus === 'authenticated' && availableTypes.length > 0
  });

  const items = data?.items ?? [];

  useEffect(() => {
    if (items.length === 0) return;
    setItemsById((prev) => ({ ...prev, ...Object.fromEntries(items.map((item) => [item.id, item])) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Quantities accumulate across every "Jenis Sampah" tab visited this session, so switching
  // tabs doesn't lose what was already entered — the running total/lines below always
  // include everything, not just the active tab.
  const rows = useMemo(
    () =>
      Object.entries(qtyByItem)
        .map(([itemId, qty]) => ({ item: itemsById[itemId], qty }))
        .filter((r): r is { item: WasteCatalogItemSummary; qty: number } => !!r.item && r.qty > 0),
    [itemsById, qtyByItem]
  );
  // UP01: hanya item bersatuan KG yang dihitung sebagai berat; item PCS ditampilkan terpisah (server juga menghitung ulang).
  const totalWeight = rows.reduce((sum, r) => sum + (r.item.uom === 'KG' ? r.qty : 0), 0);
  const totalPcs = rows.reduce((sum, r) => sum + (r.item.uom === 'KG' ? 0 : r.qty), 0);
  const totalValue = rows.reduce((sum, r) => sum + r.qty * (Number(r.item.currentPrice) || 0), 0);
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const preview = rewardPreview(komunitasDetailQuery.data?.rewardDisplay, totalWeight, totalValue, pointsPerKg, keaktifanPoints);
  const hasDeposit = rows.length > 0;

  // One combined submission per session, even when several tabs were used (e.g. Plastik + Kaca
  // + Organik) — each line carries its own wasteType so the backend can still distribute
  // weight/value per type once a petugas verifies the single resulting transaction.
  const combinedLines = useMemo(
    () =>
      rows
        .map((r) => {
          const wasteType = WASTE_TYPES.find((w) => w.catalogCategory === r.item.category)?.wasteType;
          if (!wasteType) return null;
          return {
            catalogItemId: r.item.id.startsWith(LEGACY_LINE_PREFIX) ? undefined : r.item.id,
            material: r.item.name,
            wasteType,
            qty: r.qty,
            uom: r.item.uom,
            unitPrice: Number(r.item.currentPrice) || 0
          };
        })
        .filter((l): l is NonNullable<typeof l> => !!l),
    [rows]
  );

  const submitMutation = useMutation({
    mutationFn: (): Promise<unknown> => {
      if (editId) {
        return api<WasteTransactionSummary>(`/waste-transactions/${editId}`, {
          method: 'PATCH',
          body: { notes: notes || undefined, totalWeightKg: totalWeight, lines: combinedLines }
        });
      }
      return api<WasteTransactionSummary>('/waste-transactions/self-report', {
        method: 'POST',
        body: { komunitasId, notes: notes || undefined, totalWeightKg: totalWeight, lines: combinedLines }
      });
    },
    onSuccess: () => {
      toast.success(editId ? 'Perubahan laporan disimpan' : 'Laporan setoran dikirim — menunggu verifikasi pencatat komunitas');
      router.push('/app/riwayat');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal mengirim laporan')
  });

  // Keputusan tim No. 33 & 58: Lapor Mandiri diatur per komunitas oleh pengurus (komunitasDetailQuery.data.selfReportEnabled).
  if (facilitiesLoaded && komunitasDetailQuery.data?.selfReportEnabled === false) {
    return <LaporMandiriNonaktif1 />;
  }

  if (!homeKomunitasId) {
    return (
      <div>
        <AppBar title="Lapor Mandiri" />
        <p className="p-4 text-sm text-muted">Kamu perlu menjadi anggota terdaftar di sebuah komunitas untuk melapor setoran mandiri.</p>
      </div>
    );
  }

  if (editId && editQuery.isLoading) {
    return (
      <div>
        <AppBar title="Edit Laporan" />
        <p className="p-4 text-center text-sm text-muted">Memuat laporan...</p>
      </div>
    );
  }

  if (editId && !isEditableSelfReport) {
    return (
      <div>
        <AppBar title="Edit Laporan" />
        <p className="p-4 text-sm text-muted">Laporan ini sudah diverifikasi/ditolak pencatat komunitas sehingga tidak bisa diedit lagi.</p>
      </div>
    );
  }

  return (
    <div>
      <AppBar title={editId ? 'Edit Laporan' : 'Lapor Mandiri'} subtitle="Catat setoranmu sendiri untuk diverifikasi pencatat komunitas" />
      <div className="p-4">
        <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-gold-soft p-3.5 text-xs text-gold-deep">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Laporan ini berstatus <b>menunggu verifikasi</b>. Poin baru cair setelah pencatat komunitas memverifikasi setoran ini.
          </p>
        </div>

        <FormSection step={1} title="Jenis Sampah">
          <WasteTypeGrid
            types={availableTypes}
            selectedSlug={selectedSlug}
            onSelect={setSelectedSlug}
            soonTypes={availableSoonTypes}
            onSoonClick={setSoonFacility}
          />
          {facilitiesLoaded && availableTypes.length === 0 && availableSoonTypes.length === 0 ? (
            <p className="text-xs text-muted">
              Komunitasmu belum mengaktifkan jenis sampah apa pun untuk setor mandiri. Hubungi Pengurus komunitas.
            </p>
          ) : null}
        </FormSection>

        <FormSection step={2} title="Pilih Item & Berat">
          <div className="flex flex-col divide-y divide-border">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-ink">{item.name}</div>
                  <div className="truncate text-xs text-muted">
                    {item.sku ? `${item.sku} · ` : ''}
                    {item.status === 'PENDING' || item.currentPrice == null || Number(item.currentPrice) <= 0
                      ? 'Belum bisa dinilai (harga belum diatur)'
                      : `Rp ${formatRupiah(Number(item.currentPrice))}/${item.uom}`}
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={0}
                  value={qtyByItem[item.id] ?? ''}
                  placeholder="0"
                  onChange={(e) => {
                    const raw = e.target.value;
                    setQtyByItem((prev) => {
                      if (raw === '') {
                        const { [item.id]: _omit, ...rest } = prev;
                        return rest;
                      }
                      return { ...prev, [item.id]: Number(raw) || 0 };
                    });
                  }}
                  onFocus={(e) => e.target.select()}
                  className="w-20 rounded-sm border border-border bg-surface px-2 py-1.5 text-right text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/30"
                />
                <span className="w-8 text-xs text-muted">{item.uom}</span>
              </div>
            ))}
            {items.length === 0 ? (
              <CatalogItemsState isLoading={catalogLoading} isError={catalogError} isEmpty={catalogLoaded} onRetry={refetchCatalog} />
            ) : null}
          </div>
        </FormSection>

        <div className="mb-4 flex items-center justify-between rounded-lg bg-primary-50 p-4">
          <div>
            <div className="text-xs font-semibold text-primary">
              Total {formatKg(totalWeight)} kg{totalPcs > 0 ? ` + ${totalPcs.toLocaleString('id-ID')} pcs` : ''}
            </div>
            <div className="text-lg font-extrabold text-primary">Rp {formatRupiah(totalValue)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">{preview.label}</div>
            <div className="text-lg font-extrabold text-gold-deep">{preview.value}</div>
          </div>
        </div>

        <FormSection step={3} title="Catatan">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan tambahan (opsional)" />
        </FormSection>

        <FormFooter
          onSubmit={() => submitMutation.mutate()}
          disabled={submitMutation.isPending || !hasDeposit || !komunitasId}
          label={submitMutation.isPending ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Kirim Laporan'}
        />
      </div>

      <Dialog open={!!soonFacility} onOpenChange={(open) => !open && setSoonFacility(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{soonFacility?.name}</DialogTitle>
            <DialogDescription>Pelaporan setoran untuk fasilitas ini belum tersedia — segera hadir.</DialogDescription>
          </DialogHeader>
          {soonFacility ? <p className="text-sm text-muted">{soonFacility.description}</p> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
