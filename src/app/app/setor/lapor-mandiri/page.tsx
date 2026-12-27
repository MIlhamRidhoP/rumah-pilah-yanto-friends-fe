'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AppBarDetail1, Kartu1, kelasIsian1 } from '@/components/anggota-1/umum';
import { ChipKategori1 } from '@/components/anggota-1/pasar';
import { AksiBawah1, Banner1, DialogKonfirmasi1, KeadaanGagal1, MemuatBaris1, Tombol1 } from '@/components/pwa-1';
import { LaporMandiriNonaktif1 } from '@/components/anggota-1/setor';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { ApiError } from '@/lib/api-client';
import { buatKunciIdempoten } from '@/lib/catat-setoran';
import { formatKg, formatRupiah } from '@/lib/format';
import { bulatkanKg, galatBeratSetoran, parseWeighingInput } from '@/lib/weighings';
import { COLLECTION_WASTE_TYPES, SOON_COLLECTION_WASTE_TYPES, WASTE_TYPES, type WasteTypeConfig } from '@/lib/waste-types';
import { cn } from '@/lib/utils';
import { rewardPreview, showsRupiah } from '@/components/payout/cash-payout-row';
import type { PaginatedData, WasteCatalogItemSummary, WasteTransactionSummary } from '@green-community/types';
import { LayarTulisDimatikan1 } from '@/components/anggota-1/nonaktif';
import { useActiveMembership } from '@/hooks/use-active-membership';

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

function LaporMandiriPageIsi() {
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
  // T9: teks isian per item (koma atau titik desimal, sama dengan Catat langsung lewat parseWeighingInput); qtyByItem hanya menyimpan angka sahnya.
  const [teksByItem, setTeksByItem] = useState<Record<string, string>>({});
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
    setTeksByItem(Object.fromEntries(Object.entries(nextQtyByItem).map(([k, v]) => [k, String(v).replace('.', ',')])));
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
  // Isian yang tidak sah (bukan angka, lebih dari 2 desimal, PCS pecahan) memblokir pengiriman dan diberi pesan di barisnya.
  const galatByItem = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [itemId, teks] of Object.entries(teksByItem)) {
      const item = itemsById[itemId];
      if (!item) continue;
      const hasil = parseWeighingInput(teks, item.uom);
      if (hasil.error) out[itemId] = hasil.error;
    }
    return out;
  }, [teksByItem, itemsById]);
  const adaGalatIsian = Object.keys(galatByItem).length > 0;
  // BE menolak total berat 0 (termasuk hanya PCS) dan > 5.000 kg per setoran.
  const galatBeratTotal = hasDeposit ? galatBeratSetoran(totalWeight) : null;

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

  // Kunci idempoten per laporan: kirim ulang setelah sinyal putus tidak membuat laporan kedua.
  const kunciRef = useRef('');
  const submitMutation = useMutation({
    mutationFn: (): Promise<unknown> => {
      if (editId) {
        return api<WasteTransactionSummary>(`/waste-transactions/${editId}`, {
          method: 'PATCH',
          body: { notes: notes || undefined, totalWeightKg: bulatkanKg(totalWeight), lines: combinedLines }
        });
      }
      if (!kunciRef.current) kunciRef.current = buatKunciIdempoten();
      return api<WasteTransactionSummary>('/waste-transactions/self-report', {
        method: 'POST',
        timeoutMs: 20_000,
        body: { komunitasId, clientRequestId: kunciRef.current, notes: notes || undefined, totalWeightKg: bulatkanKg(totalWeight), lines: combinedLines }
      });
    },
    onSuccess: () => {
      toast.success(editId ? 'Perubahan laporan disimpan' : 'Laporan setoran dikirim, menunggu verifikasi Petugas');
      router.push('/app/riwayat');
    },
    onError: (err) => {
      if (!(err instanceof ApiError)) return void toast.error('Gagal mengirim laporan');
      if (!editId && err.status === 0) {
        toast.error('Belum ada jawaban server. Isian Anda masih ada. Tekan Kirim Laporan lagi; laporan yang sama tidak tercatat dua kali.');
        return;
      }
      if (err.code === 'SETORAN_SUDAH_TERCATAT') {
        toast.error(`${err.message} Ubah laporan itu dari Riwayat.`);
        router.push('/app/riwayat');
        return;
      }
      // 409 lain: laporan berkunci ini sudah dihapus, jadi kiriman berikutnya adalah laporan baru.
      if (err.status === 409) kunciRef.current = '';
      toast.error(err.message);
    }
  });

  // Keputusan tim No. 33 & 58: Lapor Mandiri diatur per komunitas oleh pengurus (komunitasDetailQuery.data.selfReportEnabled)
  // dan sakelar darurat env (SELF_REPORT_ENABLED / NEXT_PUBLIC_SELF_REPORT_ENABLED = 'false').
  if (
    process.env.NEXT_PUBLIC_SELF_REPORT_ENABLED === 'false' ||
    (facilitiesLoaded && komunitasDetailQuery.data?.selfReportEnabled === false)
  ) {
    return <LaporMandiriNonaktif1 />;
  }

  if (!homeKomunitasId) {
    return (
      <div>
        <AppBarDetail1 judul="Lapor Mandiri" onKembali={() => router.push('/app/setor')} />
        <div className="px-5 pb-8 pt-1">
          <Banner1 varian="info">Anda perlu menjadi anggota terdaftar di sebuah komunitas untuk melapor setoran mandiri.</Banner1>
        </div>
      </div>
    );
  }

  if (!facilitiesLoaded && !komunitasDetailQuery.isError) {
    return (
      <div>
        <AppBarDetail1 judul={editId ? 'Edit Laporan' : 'Lapor Mandiri'} onKembali={() => router.push(editId ? '/app/riwayat' : '/app/setor')} />
        <div className="px-5 pb-8 pt-1">
          <MemuatBaris1 jumlah={3} label="Memuat setelan komunitas" />
        </div>
      </div>
    );
  }

  if (editId && editQuery.isLoading) {
    return (
      <div>
        <AppBarDetail1 judul="Edit Laporan" onKembali={() => router.push('/app/riwayat')} />
        <div className="px-5 pb-8 pt-1">
          <MemuatBaris1 jumlah={3} label="Memuat laporan" />
        </div>
      </div>
    );
  }

  if (editId && !isEditableSelfReport) {
    return (
      <div>
        <AppBarDetail1 judul="Edit Laporan" onKembali={() => router.push('/app/riwayat')} />
        <div className="px-5 pb-8 pt-1">
          <Banner1 varian="info">Laporan ini sudah diverifikasi atau ditolak Petugas sehingga tidak bisa diedit lagi.</Banner1>
        </div>
      </div>
    );
  }

  const tombolKirim = submitMutation.isPending || !hasDeposit || !komunitasId || adaGalatIsian || !!galatBeratTotal;

  return (
    <div>
      <AppBarDetail1 judul={editId ? 'Edit Laporan' : 'Lapor Mandiri'} onKembali={() => router.push(editId ? '/app/riwayat' : '/app/setor')} />
      <div className="flex flex-col gap-3.5 px-5 pb-[120px] pt-1">
        <p className="text-base text-tinta-500">Catat setoran Anda sendiri untuk diverifikasi Petugas</p>
        <Banner1 varian="info">
          Laporan ini berstatus <b>menunggu verifikasi</b>. Poin baru cair setelah Petugas memverifikasi setoran ini.
        </Banner1>

        <Kartu1 className="flex flex-col gap-3">
          <h2 className="text-base font-bold text-tinta-900">1. Jenis Sampah</h2>
          <div role="group" aria-label="Jenis sampah" className="flex flex-wrap gap-2">
            {availableTypes.map((wt) => (
              <ChipKategori1 key={wt.slug} aktif={selectedSlug === wt.slug} className="px-4" onClick={() => setSelectedSlug(wt.slug)}>
                {wt.name.replace(/^Pengumpulan\s+/, '')}
              </ChipKategori1>
            ))}
            {availableSoonTypes.map((wt) => (
              <ChipKategori1 key={wt.slug} className="px-4 text-tinta-500" onClick={() => setSoonFacility(wt)}>
                {wt.name.replace(/^Pengumpulan\s+/, '')} (segera)
              </ChipKategori1>
            ))}
          </div>
          {facilitiesLoaded && availableTypes.length === 0 && availableSoonTypes.length === 0 ? (
            <p className="text-sm text-tinta-500">Komunitasmu belum mengaktifkan jenis sampah apa pun untuk setor mandiri. Hubungi Pengurus komunitas.</p>
          ) : null}
        </Kartu1>

        <Kartu1 className="flex flex-col gap-3">
          <h2 className="text-base font-bold text-tinta-900">2. Pilih Item dan Berat</h2>
          <div className="flex flex-col divide-y divide-krem-200">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-bold text-tinta-900">{item.name}</div>
                  <div className="truncate text-sm text-tinta-500">
                    {item.sku ? `${item.sku} · ` : ''}
                    {item.status === 'PENDING' || item.currentPrice == null || Number(item.currentPrice) <= 0
                      ? 'Belum bisa dinilai (harga belum diatur)'
                      : showsRupiah(komunitasDetailQuery.data?.rewardDisplay)
                        ? `Rp ${formatRupiah(Number(item.currentPrice))}/${item.uom.toLowerCase()}`
                        : item.uom === 'KG'
                          ? `${pointsPerKg.toLocaleString('id-ID')} pts/kg`
                          : 'Tidak menambah poin'}
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={`Jumlah ${item.name} (${item.uom})`}
                    aria-invalid={galatByItem[item.id] ? true : undefined}
                    value={teksByItem[item.id] ?? ''}
                    placeholder="0"
                    onChange={(e) => {
                      const raw = e.target.value;
                      setTeksByItem((prev) => {
                        if (raw === '') {
                          const { [item.id]: _omit, ...rest } = prev;
                          return rest;
                        }
                        return { ...prev, [item.id]: raw };
                      });
                      setQtyByItem((prev) => {
                        const hasil = parseWeighingInput(raw, item.uom);
                        if (hasil.empty) {
                          const { [item.id]: _omit, ...rest } = prev;
                          return rest;
                        }
                        return { ...prev, [item.id]: hasil.error ? 0 : hasil.value };
                      });
                    }}
                    onFocus={(e) => e.target.select()}
                    className={cn(kelasIsian1, 'w-24 px-3 text-right font-bold', galatByItem[item.id] && 'border-bahaya-600')}
                  />
                  {galatByItem[item.id] ? <span role="alert" className="mt-1 max-w-[180px] text-right text-sm text-bahaya-600">{galatByItem[item.id]}</span> : null}
                </div>
                <span className="w-8 text-sm text-tinta-500">{item.uom}</span>
              </div>
            ))}
          </div>
          {items.length === 0 && catalogLoading ? <MemuatBaris1 jumlah={3} label="Memuat item katalog" /> : null}
          {items.length === 0 && catalogError ? (
            <KeadaanGagal1 judul="Item katalog belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetchCatalog()} />
          ) : null}
          {items.length === 0 && catalogLoaded ? <p className="text-center text-sm text-tinta-500">Belum ada item untuk jenis sampah ini.</p> : null}
        </Kartu1>

        <Kartu1 className="flex items-center justify-between gap-3 bg-daun-100">
          <div>
            <div className="text-sm font-bold text-hutan-700">
              Total {formatKg(totalWeight)} kg{totalPcs > 0 ? ` + ${totalPcs.toLocaleString('id-ID')} pcs` : ''}
            </div>
            {/* R-6: mode "Poin saja" tidak menampilkan rupiah. */}
            {showsRupiah(komunitasDetailQuery.data?.rewardDisplay) ? <div className="text-[22px] font-bold leading-[27px] text-tinta-900">Rp {formatRupiah(totalValue)}</div> : null}
            {galatBeratTotal ? (
              <div role="alert" className="mt-1 text-sm font-bold text-bahaya-600">
                {galatBeratTotal}
              </div>
            ) : null}
          </div>
          <div className="text-right">
            <div className="text-sm text-tinta-500">{preview.label}</div>
            <div className="text-lg font-bold text-tinta-900">{preview.value}</div>
          </div>
        </Kartu1>

        <Kartu1 className="flex flex-col gap-2">
          <label htmlFor="catatan-lapor" className="text-base font-bold text-tinta-900">
            3. Catatan
          </label>
          <textarea
            id="catatan-lapor"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan tambahan (opsional)"
            rows={3}
            className={cn(kelasIsian1, 'h-auto min-h-[88px] py-3')}
          />
        </Kartu1>
      </div>

      <AksiBawah1>
        <Tombol1 disabled={tombolKirim} onClick={() => submitMutation.mutate()}>
          {submitMutation.isPending ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Kirim Laporan'}
        </Tombol1>
      </AksiBawah1>

      <DialogKonfirmasi1
        buka={!!soonFacility}
        onTutup={() => setSoonFacility(null)}
        judul={soonFacility?.name ?? ''}
        isi={
          <>
            <p>Pelaporan setoran untuk fasilitas ini belum tersedia, segera hadir.</p>
            {soonFacility ? <p className="mt-2 text-tinta-500">{soonFacility.description}</p> : null}
          </>
        }
        labelYa="Mengerti"
        labelBatal="Tutup"
        onYa={() => setSoonFacility(null)}
      />
    </div>
  );
}

/** Mode baca-saja (anggota nonaktif): halaman tulis diganti keterangan. Pembungkus ini menjaga jumlah hook komponen asli tetap. */
export default function LaporMandiriPage() {
  const { bacaSaja } = useActiveMembership();
  return bacaSaja ? <LayarTulisDimatikan1 judul="Lapor Setoran" /> : <LaporMandiriPageIsi />;
}
