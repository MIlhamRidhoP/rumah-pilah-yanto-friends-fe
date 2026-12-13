'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Banknote, ChevronRight, ClipboardCheck, Recycle, Sparkles } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { PilihCaraCatat1 } from '@/components/staf-1/pilih-cara';
import { Badge } from '@/components/ui/badge';
import { showsRupiah } from '@/components/payout/cash-payout-row';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { usePointRules } from '@/hooks/use-point-rules';
import { activeWasteTypesForKomunitas } from '@/lib/waste-types';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import { weighedThisMonth, weighedToday } from '@/lib/contribution';
import { formatKg } from '@/lib/format';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';


const PROCESSING_TYPES = new Set(['CAMPUR', 'INSENERATOR', 'BIJIH_PLASTIK']);
type TabKey = 'semua' | 'pengumpulan' | 'pengolahan' | 'hari-ini';


function PendataanListPage() {
  const api = useApi();
  const { membership } = useActiveMembership();
  const [tab, setTab] = useState<TabKey>('semua');

  const { data: tx } = useQuery({
    queryKey: ['waste-transactions', membership?.komunitasId, 'pendataan-stats'],
    queryFn: () => api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', { query: { komunitasId: membership?.komunitasId, page: 1, pageSize: 300 } }),
    enabled: !!membership?.komunitasId
  });

  const { data: komunitas } = useKomunitasDetail(membership?.komunitasId);
  const { pointsPerKg } = usePointRules();

  // A transaction can span several waste types (e.g. a self-report covering Plastik +
  // Organik) — distribute its weight/lot count to every type its lines actually contain,
  // not just the transaction's primary type, so each facility card reflects reality.
  const statsByType = new Map<string, { todayKg: number; monthCount: number }>();
  for (const t of tx?.items ?? []) {
    const breakdown = t.wasteTypeBreakdown?.length ? t.wasteTypeBreakdown : [{ wasteType: t.wasteType, weightKg: Number(t.totalWeightKg) }];
    for (const b of breakdown) {
      const s = statsByType.get(b.wasteType) ?? { todayKg: 0, monthCount: 0 };
      // E05/D16 (K6): menurut tanggal timbang, menunggu + terverifikasi, tanpa ditolak (util bersama src/lib/contribution.ts).
      if (weighedToday(t)) s.todayKg += b.weightKg;
      if (weighedThisMonth(t)) s.monthCount += 1;
      statsByType.set(b.wasteType, s);
    }
  }

  const activeWasteTypes = activeWasteTypesForKomunitas(komunitas?.facilities);

  const facilities = activeWasteTypes.filter((wt) => {
    if (tab === 'semua') return true;
    if (tab === 'pengolahan') return PROCESSING_TYPES.has(wt.wasteType);
    if (tab === 'pengumpulan') return !PROCESSING_TYPES.has(wt.wasteType);
    if (tab === 'hari-ini') return (statsByType.get(wt.wasteType)?.todayKg ?? 0) > 0;
    return true;
  });

  return (
    <div>
      <AppBar title="Pendataan Sampah" subtitle={`${activeWasteTypes.length} fasilitas aktif di Pusat Komunitas`} />

      <div className="mx-4 mt-4 flex items-center gap-3 rounded-lg bg-primary-50 p-3.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-primary">
          <ClipboardCheck className="h-[18px] w-[18px]" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-ink">{activeWasteTypes.length} fasilitas aktif di Pusat Komunitas</p>
          <p className="text-xs text-muted">Tambah atau ubah fasilitas di Profil Komunitas.</p>
        </div>
      </div>

      {(membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') && showsRupiah(komunitas?.rewardDisplay) ? (
        <Link
          href="/app/pendataan/setoran-bank"
          className="mx-4 mt-3 flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 shadow-sm transition-shadow hover:shadow-md"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
            <Banknote className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-ink">Setoran Bank Sampah</p>
            <p className="text-xs text-muted">Catat uang yang diterima lalu bagikan ke anggota.</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
        </Link>
      ) : null}

      <div className="mx-4 mt-4 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            ['semua', `Semua (${activeWasteTypes.length})`],
            ['pengumpulan', 'Pengumpulan'],
            ['pengolahan', 'Pengolahan'],
            ['hari-ini', 'Hari ini']
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
              tab === key ? 'bg-ink text-white' : 'bg-surface text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 p-4">
        {facilities.map((wt) => {
          const stats = statsByType.get(wt.wasteType) ?? { todayKg: 0, monthCount: 0 };
          const isProduction = wt.formKind === 'bijih';
          const FacilityIcon = FACILITY_ICONS[wt.wasteType];
          return (
            <Link key={wt.slug} href={`/app/pendataan/${wt.slug}`} className="rounded-lg border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${wt.colorClass}`}>
                  {FacilityIcon ? <FacilityIcon className="h-6 w-6" /> : <Recycle className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-ink">{wt.name}</div>
                  <div className="truncate text-xs text-muted">{wt.description}</div>
                </div>
                <Badge variant={isProduction ? 'gold' : 'default'}>{isProduction ? 'Produksi' : 'Aktif'}</Badge>
              </div>
              <div className="mt-3 flex items-center gap-4 border-t border-border pt-3">
                <div>
                  <div className="font-display text-base font-extrabold text-ink">
                    {formatKg(stats.todayKg)}
                    <small className="text-xs font-medium text-muted"> kg</small>
                  </div>
                  <div className="text-[11px] text-muted">{isProduction ? 'Dihasilkan hari ini' : 'Masuk hari ini'}</div>
                </div>
                <div>
                  <div className="font-display text-base font-extrabold text-ink">
                    {stats.monthCount}
                    <small className="text-xs font-medium text-muted"> lot</small>
                  </div>
                  <div className="text-[11px] text-muted">Total bulan ini</div>
                </div>
                {pointsPerKg ? (
                  <div>
                    <div className="flex items-center gap-1 font-display text-base font-extrabold text-gold-deep">
                      <Sparkles className="h-3.5 w-3.5" />
                      {pointsPerKg}
                      <small className="text-xs font-medium text-muted">/kg</small>
                    </div>
                    <div className="text-[11px] text-muted">Estimasi poin</div>
                  </div>
                ) : null}
                <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted" />
              </div>
            </Link>
          );
        })}
        {facilities.length === 0 ? <p className="py-8 text-center text-sm text-muted">Tidak ada fasilitas di kategori ini.</p> : null}
      </div>
    </div>
  );
}

/** Pengurus 1.0 "Catat / Pilih cara" (frame 97069): FAB Catat Pengurus membuka pilihan Catat langsung atau Input dari kertas. Petugas tetap daftar fasilitas lama. */
export default function PendataanPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PENGURUS' ? <PilihCaraCatat1 /> : <PendataanListPage />;
}
