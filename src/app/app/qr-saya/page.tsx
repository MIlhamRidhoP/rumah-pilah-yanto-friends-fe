'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { AppBar } from '@/components/app-shell/app-bar';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { Medal, tierForPoints } from '@/components/badges/rank-badges';
import { formatRupiah } from '@/lib/format';
import type { PointsBalance } from '@green-community/types';
import { QrSaya1 } from '@/components/anggota-1/setor';

interface QrMeResponse {
  membershipId: string;
  memberCode: string;
  komunitasId: string;
  qrDataUrl: string;
}

function QrSayaLama() {
  const { data: session } = useSession();
  const api = useApi();
  const { membership } = useActiveMembership();

  const query = useQuery({
    queryKey: ['qr-me', membership?.komunitasId],
    queryFn: () => api<QrMeResponse>('/qr/me', { query: { komunitasId: membership?.komunitasId } }),
    enabled: !!membership
  });

  const { data: balance } = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: !!membership?.membershipId
  });

  if (!membership) {
    return <NoKomunitasNotice title="QR Setor Saya" />;
  }

  const currentTier = tierForPoints(balance?.lifetimePoints ?? balance?.balance ?? 0);

  return (
    <div>
      <AppBar title="QR Setor Saya" subtitle="Tunjukkan ke pencatat komunitas" />

      <div className="bg-brand-gradient px-6 pb-8 pt-5 text-center text-white">
        <div className="text-xs font-semibold uppercase tracking-wide opacity-80">Anggota Aktif</div>
        <div className="mt-1 font-display text-xl font-extrabold">{session?.user?.name}</div>
        <div className="mt-3 flex items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 py-1 pl-1 pr-3 text-[11px] font-bold text-gold">
            <Medal tier={currentTier} scale={0.1} /> {currentTier.name}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">{membership?.komunitasName}</span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4 p-6">
        <div className="relative -mt-14 flex h-64 w-64 items-center justify-center rounded-xl border border-border bg-card p-4 shadow-lg">
          {query.data ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={query.data.qrDataUrl} alt="QR kode anggota" className="h-full w-full" />
          ) : (
            <div className="h-full w-full animate-pulse rounded bg-surface" />
          )}
        </div>
        <div className="text-center">
          <div className="text-xs font-semibold text-muted">Kode Anggota</div>
          <div className="font-display text-lg font-extrabold tracking-wide text-ink">{query.data?.memberCode ?? '—'}</div>
        </div>

        <div className="grid w-full grid-cols-2 divide-x divide-border rounded-xl border border-border bg-card py-3 shadow-sm">
          <div className="text-center">
            <div className="font-display text-base font-extrabold text-ink">{formatRupiah(balance?.balance ?? 0)}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">Saldo Poin</div>
          </div>
          <div className="text-center">
            <div className="font-display text-base font-extrabold text-ink">{currentTier.name}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">Level</div>
          </div>
        </div>

        <div className="rounded-lg border-l-4 border-primary bg-primary-50 p-3.5 text-xs leading-relaxed text-ink-2">
          <b className="text-primary">Cara setor:</b> bawa sampah terpilah ke Pusat Komunitas, tunjukkan QR ini ke pencatat komunitas. Poin masuk
          setelah pencatat komunitas mencatat &amp; transaksi diverifikasi pencatat komunitas.
        </div>
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai QR saya 1.0; peran lain tetap layar lama. */
export default function QrSayaPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' ? <QrSaya1 /> : <QrSayaLama />;
}
