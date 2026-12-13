'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Clock, MapPin, QrCode, SquareCheckBig, Tag } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { HIDDEN_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import type { PaginatedData, WasteTransactionSummary } from '@green-community/types';
import { formatKg } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { SetorAnggota1 } from '@/components/anggota-1/setor';

interface QrMeResponse {
  membershipId: string;
  memberCode: string;
  komunitasId: string;
  qrDataUrl: string;
}

function SetorSampahLama() {
  const api = useApi();
  const { membership } = useActiveMembership();
  const { data: komunitasInfo } = useKomunitasDetail(membership?.komunitasId);
  const isAnggota = membership?.role === 'ANGGOTA';

  // Kode QR anggota: endpoint yang sama dengan /app/qr-saya (GET /qr/me), tidak ada perubahan di BE.
  const qrQuery = useQuery({
    queryKey: ['qr-me', membership?.komunitasId],
    queryFn: () => api<QrMeResponse>('/qr/me', { query: { komunitasId: membership?.komunitasId } }),
    enabled: !!membership
  });

  // Setoran berstatus menunggu verifikasi milik anggota ini (dari semua komunitas). Kunci diawali 'riwayat-setoran'
  // supaya ikut tersegarkan setiap kali Riwayat diubah.
  const pendingQuery = useQuery({
    queryKey: ['riwayat-setoran', membership?.membershipId, 'menunggu'],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { anggotaMembershipId: membership!.membershipId, status: 'SUBMITTED', pageSize: 50 }
      }),
    enabled: !!membership && isAnggota
  });

  if (!membership) {
    return <NoKomunitasNotice title="Setor Sampah" />;
  }

  const pendingItems = (pendingQuery.data?.items ?? []).filter((t) => !HIDDEN_WASTE_FACILITY_TYPES.has(t.wasteType));
  const pendingKg = pendingItems.reduce((sum, t) => sum + Number(t.totalWeightKg), 0);

  return (
    <div>
      <AppBar title="Setor Sampah" />

      <div className="p-4">
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary">
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-ink">{membership.komunitasName}</div>
            <div className="truncate text-xs text-muted">
              Pusat Komunitas{komunitasInfo?.address ? ` · ${komunitasInfo.address}` : ''}
            </div>
          </div>
        </div>

        <h3 className="mb-3 font-display text-sm font-bold text-ink">Pilih cara setor</h3>

        <div className="flex flex-col gap-3">
          <div className="relative rounded-xl border-2 border-primary bg-primary-50 p-4 shadow-sm">
            <span className="absolute -top-2.5 right-4 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Direkomendasikan
            </span>
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
                <QrCode className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-ink">Scan QR ke {KOMUNITAS_ROLE_LABEL.PETUGAS}</div>
                <div className="text-xs text-muted">{KOMUNITAS_ROLE_LABEL.PETUGAS} menimbang &amp; mencatat langsung. Poin masuk otomatis.</div>
              </div>
            </div>

            <div className="mt-4 flex flex-col items-center gap-2 rounded-lg bg-card p-4">
              {qrQuery.data ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrQuery.data.qrDataUrl} alt="Kode QR anggota" className="h-48 w-48" />
                  <div className="text-center">
                    <div className="text-[11px] font-semibold text-muted">Kode Anggota</div>
                    <div className="font-display text-sm font-extrabold tracking-wide text-ink">{qrQuery.data.memberCode}</div>
                  </div>
                </>
              ) : qrQuery.isError ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <p className="text-sm font-semibold text-ink">Kode QR gagal dimuat</p>
                  <p className="text-xs text-muted">Periksa koneksi internet, lalu coba lagi.</p>
                  <Button size="sm" variant="outline" onClick={() => qrQuery.refetch()}>
                    Coba Lagi
                  </Button>
                </div>
              ) : (
                <div className="h-48 w-48 animate-pulse rounded bg-surface" aria-label="Memuat kode QR" />
              )}
              <p className="text-center text-xs text-muted">Tunjukkan kode ini ke pencatat komunitas saat menyetor.</p>
            </div>
          </div>

          {komunitasInfo?.selfReportEnabled !== false ? (
            <Link
              href="/app/setor/lapor-mandiri"
              className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/40 active:bg-surface"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary">
                <SquareCheckBig className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-ink">Lapor Mandiri</div>
                <div className="text-xs text-muted">Catat setoran sendiri, lalu dicek Pengurus atau Petugas sebelum sah.</div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
            </Link>
          ) : (
            <div
              className="flex cursor-not-allowed items-center gap-4 rounded-xl border border-border bg-surface p-4 opacity-70"
              aria-disabled="true"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-border text-muted">
                <SquareCheckBig className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-muted">Lapor Mandiri</div>
                <div className="text-xs text-muted">Nonaktif di komunitas ini — semua setoran dicatat lewat pencatat komunitas.</div>
              </div>
            </div>
          )}
        </div>

        {isAnggota && pendingItems.length > 0 ? (
          <Link
            href="/app/riwayat?status=SUBMITTED"
            className="mt-4 flex items-center gap-3 rounded-xl border border-gold/40 bg-gold/10 p-3.5 transition-colors active:bg-gold/20"
          >
            <Clock className="h-5 w-5 shrink-0 text-gold-deep" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-ink">{pendingItems.length} setoran menunggu verifikasi</div>
              <div className="text-xs text-muted">{formatKg(pendingKg)} kg · belum masuk saldo</div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </Link>
        ) : null}

        {/* Pintasan "Cara memilah" menyusul di PR 3 (Pengetahuan): hanya aktif bila ada Panduan untuk kode itu. */}
        <div className="mt-4">
          {/* UR11: satu elemen interaktif (tautan bergaya tombol), bukan <button> di dalam <a>. */}
          <Button asChild variant="outline" className="w-full">
            <Link href="/app/daftar-harga">
              <Tag className="mr-2 h-4 w-4" /> Daftar Harga
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Setor Anggota 1.0; peran lain tetap layar lama. */
export default function SetorSampahPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' ? <SetorAnggota1 /> : <SetorSampahLama />;
}
