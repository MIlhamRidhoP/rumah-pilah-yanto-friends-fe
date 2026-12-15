'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Banknote, ChevronRight, ClipboardCheck, Recycle, Sparkles } from 'lucide-react';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { Chip1, KeadaanKosong1, Lencana1 } from '@/components/pwa-1/elemen';
import { Tema1 } from '@/components/tema-1/tema-1';
import { PilihCaraCatat1 } from '@/components/staf-1/pilih-cara';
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
    <Tema1 className="min-h-full bg-krem-50 pb-6">
      <AppBarDetail1 judul="Pendataan Sampah" />

      <div className="flex flex-col gap-3 px-5">
        <div className="flex items-center gap-3 rounded-r1-20 bg-daun-100 p-[14px]">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-kartu text-hutan-700">
            <ClipboardCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-hutan-900">{activeWasteTypes.length} fasilitas aktif di Pusat Komunitas</p>
            <p className="text-xs text-tinta-700">Tambah atau ubah fasilitas di Profil Komunitas.</p>
          </div>
        </div>

        {(membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') && showsRupiah(komunitas?.rewardDisplay) ? (
          <Link
            href="/app/pendataan/setoran-bank"
            className="flex min-h-[64px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-[14px] hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-kuning-100 text-kuning-900">
              <Banknote className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-tinta-900">Setoran Bank Sampah</span>
              <span className="block text-xs text-tinta-700">Catat uang yang diterima lalu bagikan ke anggota.</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-tinta-500" />
          </Link>
        ) : null}
      </div>

      <div role="group" aria-label="Saring fasilitas" className="mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            ['semua', `Semua (${activeWasteTypes.length})`],
            ['pengumpulan', 'Pengumpulan'],
            ['pengolahan', 'Pengolahan'],
            ['hari-ini', 'Hari ini']
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <Chip1 key={key} aktif={tab === key} onClick={() => setTab(key)}>
            {label}
          </Chip1>
        ))}
      </div>

      <ul className="flex flex-col gap-3 px-5 pt-3">
        {facilities.map((wt) => {
          const stats = statsByType.get(wt.wasteType) ?? { todayKg: 0, monthCount: 0 };
          const isProduction = wt.formKind === 'bijih';
          const FacilityIcon = FACILITY_ICONS[wt.wasteType];
          return (
            <li key={wt.slug}>
              <Link
                href={`/app/pendataan/${wt.slug}`}
                className="block rounded-r1-24 border border-krem-200 bg-kartu p-4 shadow-r1-kartu hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 ${wt.colorClass}`}>
                    {FacilityIcon ? <FacilityIcon className="h-6 w-6" /> : <Recycle className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold leading-5 text-tinta-900">{wt.name}</span>
                    <span className="block truncate text-[13px] text-tinta-700">{wt.description}</span>
                  </span>
                  <Lencana1 varian={isProduction ? 'menunggu' : 'terverifikasi'} className="min-h-[24px] px-2.5 text-xs">
                    {isProduction ? 'Produksi' : 'Aktif'}
                  </Lencana1>
                </div>
                <div className="mt-3 flex items-center gap-4 border-t border-krem-200 pt-3">
                  <span className="min-w-0">
                    <span className="block text-base font-bold text-tinta-900">
                      {formatKg(stats.todayKg)}
                      <small className="text-xs font-medium text-tinta-700"> kg</small>
                    </span>
                    <span className="block text-xs text-tinta-700">{isProduction ? 'Dihasilkan hari ini' : 'Masuk hari ini'}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base font-bold text-tinta-900">
                      {stats.monthCount}
                      <small className="text-xs font-medium text-tinta-700"> lot</small>
                    </span>
                    <span className="block text-xs text-tinta-700">Total bulan ini</span>
                  </span>
                  {pointsPerKg ? (
                    <span className="min-w-0">
                      <span className="flex items-center gap-1 text-base font-bold text-kuning-900">
                        <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                        {pointsPerKg}
                        <small className="text-xs font-medium text-tinta-700">/kg</small>
                      </span>
                      <span className="block text-xs text-tinta-700">Estimasi poin</span>
                    </span>
                  ) : null}
                  <ChevronRight aria-hidden="true" className="ml-auto h-5 w-5 shrink-0 text-tinta-500" />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {facilities.length === 0 ? (
        <div className="px-5 pt-3">
          <KeadaanKosong1 judul="Tidak ada fasilitas" keterangan="Tidak ada fasilitas di kategori ini." />
        </div>
      ) : null}
    </Tema1>
  );
}

/** Pengurus 1.0 "Catat / Pilih cara" (frame 97069): FAB Catat Pengurus membuka pilihan Catat langsung atau Input dari kertas. Petugas: daftar fasilitas (token dan komponen 1.0). */
export default function PendataanPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PENGURUS' ? <PilihCaraCatat1 /> : <PendataanListPage />;
}
