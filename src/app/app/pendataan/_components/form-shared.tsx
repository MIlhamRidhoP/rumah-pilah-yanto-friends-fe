'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { Recycle, ScanLine, X } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { cn, displayName } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FACILITY_ICONS } from '@/components/icons/waste-facility-icons';
import type { WasteTypeConfig } from '@/lib/waste-types';
import type { PaginatedData } from '@green-community/types';

export function FormHero({ label, icon, colorClass }: { label: string; icon: React.ReactNode; colorClass: string }) {
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const now = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    new Date()
  );

  return (
    <div className="mb-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg', colorClass)}>{icon}</div>
        <div>
          <div className="font-display text-sm font-bold text-ink">{label}</div>
          <div className="text-xs text-muted">{now}</div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
        {/* UX05: pencatat bisa Petugas atau Pengurus, jadi labelnya netral. */}
        <span className="text-muted">Dicatat oleh</span>
        <span className="font-semibold text-ink-2">
          {session?.user?.name} · {membership?.komunitasName}
        </span>
      </div>
    </div>
  );
}

export function FormFooter({ onSubmit, disabled, label }: { onSubmit: () => void; disabled?: boolean; label: React.ReactNode }) {
  // The "Simpan sebagai draft" button was removed — it only ever showed a toast and never
  // persisted anything (QA BUG-39/68). Bring it back once real draft storage exists.
  return (
    <Button className="w-full" onClick={onSubmit} disabled={disabled}>
      {label}
    </Button>
  );
}

interface MemberOption {
  id: string;
  role: string;
  memberCode: string | null;
  user: { name: string };
}

interface GuestScanResult {
  membershipId: string;
  memberCode: string | null;
  komunitasId: string;
  komunitasName: string;
  isGuest: boolean;
  user: { name: string };
}

export function FormSection({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="font-display text-sm font-bold text-ink">{title}</h4>
        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-50 text-[11px] font-bold text-primary-600">{step}</div>
      </div>
      {children}
    </div>
  );
}

/**
 * Status line for the catalog item list. Distinguishes "still loading" from "loaded but
 * empty" so an empty catalog no longer shows "Memuat katalog..." forever (QA BUG-105).
 * Renders nothing once there are items to show.
 */
export function CatalogItemsState({
  isLoading,
  isError,
  isEmpty,
  onRetry
}: {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  onRetry?: () => void;
}) {
  if (isLoading) {
    return <p className="py-4 text-center text-sm text-muted">Memuat katalog...</p>;
  }
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <p className="text-sm text-muted">Gagal memuat katalog item.</p>
        {onRetry ? (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Coba Lagi
          </Button>
        ) : null}
      </div>
    );
  }
  if (isEmpty) {
    // UX05: nama menu sesuai UI ("Harga & Poin"); Pengurus (yang berhak mengelola katalog) langsung diberi tautan.
    return <EmptyCatalogNotice />;
  }
  return null;
}

function EmptyCatalogNotice() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'PENGURUS') {
    return (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <p className="text-sm text-muted">Belum ada item katalog untuk kategori ini.</p>
        <Button asChild size="sm">
          <Link href="/app/daftar-harga">Tambah item di Harga &amp; Poin</Link>
        </Button>
      </div>
    );
  }
  return (
    <p className="py-4 text-center text-sm text-muted">
      Belum ada item katalog untuk kategori ini. Minta Pengurus menambahkannya di menu Harga &amp; Poin.
    </p>
  );
}

export function WeightField({ value, onChange, unit = 'kg' }: { value: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-3">
      <input
        type="number"
        step="0.1"
        min={0}
        max={100000}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value) || 0;
          onChange(Math.min(Math.max(n, 0), 100000));
        }}
        className="w-full bg-transparent text-2xl font-extrabold text-ink outline-none"
      />
      <span className="text-sm font-semibold text-muted">{unit}</span>
    </div>
  );
}

export function AnggotaSelect({
  komunitasId,
  value,
  onChange,
  initialGuest
}: {
  komunitasId: string;
  value: string | null;
  onChange: (membershipId: string | null, name: string | null) => void;
  initialGuest?: { membershipId: string; memberCode: string | null; komunitasName: string; name: string } | null;
}) {
  const api = useApi();
  const [mode, setMode] = useState<'lokal' | 'tamu'>(initialGuest ? 'tamu' : 'lokal');
  const [code, setCode] = useState('');
  const [guest, setGuest] = useState<GuestScanResult | null>(
    initialGuest
      ? {
          membershipId: initialGuest.membershipId,
          memberCode: initialGuest.memberCode,
          komunitasId,
          komunitasName: initialGuest.komunitasName,
          isGuest: true,
          user: { name: initialGuest.name }
        }
      : null
  );

  const { data } = useQuery({
    queryKey: ['komunitas-members', komunitasId, 'ANGGOTA'],
    queryFn: () =>
      api<PaginatedData<MemberOption>>(`/komunitas/${komunitasId}/members`, { query: { role: 'ANGGOTA', pageSize: 100 } }),
    enabled: !!komunitasId
  });

  const members = data?.items ?? [];

  const scanMutation = useMutation({
    mutationFn: () => api<GuestScanResult>('/qr/scan', { method: 'POST', body: { code: code.trim(), komunitasId } }),
    onSuccess: (result) => {
      setGuest(result);
      onChange(result.membershipId, result.user.name);
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Kode anggota tidak ditemukan')
  });

  function switchMode(next: 'lokal' | 'tamu') {
    setMode(next);
    setGuest(null);
    setCode('');
    onChange(null, null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => switchMode('lokal')}
          className={cn(
            'min-h-11 flex-1 rounded-full px-3 text-xs font-semibold transition-colors',
            mode === 'lokal' ? 'bg-primary text-white' : 'bg-surface text-ink-2'
          )}
        >
          Anggota Komunitas Ini
        </button>
        <button
          type="button"
          onClick={() => switchMode('tamu')}
          className={cn(
            'min-h-11 flex-1 rounded-full px-3 text-xs font-semibold transition-colors',
            mode === 'tamu' ? 'bg-primary text-white' : 'bg-surface text-ink-2'
          )}
        >
          Tamu (Kode Anggota)
        </button>
      </div>

      {mode === 'lokal' ? (
        <Select
          value={value ?? 'none'}
          onValueChange={(v) => {
            if (v === 'none') return onChange(null, null);
            const member = members.find((m) => m.id === v);
            onChange(v, member?.user.name ?? null);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Pilih anggota" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Tanpa anggota (internal)</SelectItem>
            {members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {displayName(m.user.name)} {m.memberCode ? `· ${m.memberCode}` : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : guest ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary-50 p-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-ink">{displayName(guest.user.name)}</div>
            <div className="truncate text-xs text-primary">Tamu dari {guest.komunitasName}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setGuest(null);
              setCode('');
              onChange(null, null);
            }}
            className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface before:absolute before:-inset-2 before:content-['']"
            aria-label="Ganti anggota tamu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <ScanLine className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Kode anggota, mis. AGT-MELATI-001"
              className="pl-9"
            />
          </div>
          <Button type="button" variant="secondary" disabled={!code.trim() || scanMutation.isPending} onClick={() => scanMutation.mutate()}>
            {scanMutation.isPending ? 'Mencari...' : 'Cari'}
          </Button>
        </div>
      )}
      {mode === 'tamu' && !guest ? (
        <p className="text-[11px] text-muted">Anggota bisa menyetor di komunitas mana pun — masukkan kode anggota dari QR mereka.</p>
      ) : null}
    </div>
  );
}

// Box-grid "Jenis Sampah" picker — mirrors the icon-box-over-label menu tiles on the app
// home (ForYouTile / "Fasilitas Aktif"), so the same waste-type identity (colorClass +
// FACILITY_ICONS) reads consistently whether it's a menu shortcut or a selector here.
// Shared by catat, lapor-mandiri, and koreksi so all three stay visually in sync.
export function WasteTypeGrid({
  types,
  selectedSlug,
  onSelect,
  soonTypes,
  onSoonClick
}: {
  types: WasteTypeConfig[];
  selectedSlug: string | undefined;
  onSelect: (slug: string) => void;
  soonTypes?: WasteTypeConfig[];
  onSoonClick?: (wt: WasteTypeConfig) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {types.map((wt) => {
        const FacilityIcon = FACILITY_ICONS[wt.wasteType];
        const active = selectedSlug === wt.slug;
        return (
          <button
            key={wt.slug}
            type="button"
            onClick={() => onSelect(wt.slug)}
            className={cn('rounded-xl border p-3 text-center transition-colors', active ? 'border-primary bg-primary-50' : 'border-border bg-card')}
          >
            <div className={cn('mx-auto mb-1.5 flex h-10 w-10 items-center justify-center rounded-lg', wt.colorClass)}>
              {FacilityIcon ? <FacilityIcon className="h-5 w-5" /> : <Recycle className="h-5 w-5" />}
            </div>
            <div className={cn('text-[11px] font-semibold leading-tight', active ? 'text-primary' : 'text-ink-2')}>
              {wt.name.replace(/^Pengumpulan\s+/, '')}
            </div>
          </button>
        );
      })}
      {soonTypes?.map((wt) => {
        const FacilityIcon = FACILITY_ICONS[wt.wasteType];
        return (
          <button
            key={wt.slug}
            type="button"
            onClick={() => onSoonClick?.(wt)}
            className="relative rounded-xl border border-dashed border-border bg-card p-3 text-center text-muted transition-colors"
          >
            <span className="absolute right-1.5 top-1.5 rounded-full bg-surface px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-muted">
              Soon
            </span>
            <div className="mx-auto mb-1.5 flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-muted">
              {FacilityIcon ? <FacilityIcon className="h-5 w-5" /> : <Recycle className="h-5 w-5" />}
            </div>
            <div className="text-[11px] font-semibold leading-tight">{wt.name.replace(/^(Pengumpulan|Mesin)\s+/, '')}</div>
          </button>
        );
      })}
    </div>
  );
}

export function ChipOption({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-xs font-semibold transition-colors',
        active ? 'border-primary bg-primary-50 text-primary-600' : 'border-border bg-card text-ink-2'
      )}
    >
      {children}
    </button>
  );
}
