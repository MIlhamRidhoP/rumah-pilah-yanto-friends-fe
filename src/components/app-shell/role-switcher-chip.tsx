'use client';

import { Building2, Check, ChevronDown, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';

/** Pill shown on Akun (full) and Home header (compact, UX14) when a user holds more than one komunitas membership, letting them switch active role/komunitas. */
export function RoleSwitcherChip({ compact = false }: { compact?: boolean }) {
  const { membership, memberships, setActiveMembershipId } = useActiveMembership();

  if (memberships.length < 2 || !membership) return null;

  return (
    <div className={compact ? 'inline-block max-w-full' : 'w-full'}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {compact ? (
            <button
              type="button"
              aria-label={`Ganti keanggotaan (${memberships.length} keanggotaan), saat ini ${membership.komunitasName}`}
              className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-left text-xs font-semibold text-ink shadow-sm transition-colors hover:bg-surface"
            >
              <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">{membership.komunitasName}</span>
              <span className="shrink-0 rounded-full bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold text-primary-600">
                {memberships.length}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-left shadow-sm"
            >
              <Repeat className="h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-ink">{KOMUNITAS_ROLE_LABEL[membership.role] ?? membership.role}</div>
                <div className="truncate text-[11px] text-muted">{membership.komunitasName}</div>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
            </button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[calc(100vw-2rem)] max-w-md">
          {memberships.map((m) => (
            <DropdownMenuItem
              key={m.membershipId}
              onSelect={() => {
                if (m.membershipId === membership.membershipId && m.role === membership.role) return;
                setActiveMembershipId(m.membershipId);
                // UX14: perpindahan keanggotaan diberi umpan balik.
                toast.success(`Sekarang sebagai ${KOMUNITAS_ROLE_LABEL[m.role] ?? m.role} · ${m.komunitasName}`);
              }}
              className={cn('flex items-center justify-between gap-2', m.membershipId === membership.membershipId && m.role === membership.role && 'bg-primary-50')}
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-ink">{KOMUNITAS_ROLE_LABEL[m.role] ?? m.role}</div>
                <div className="truncate text-[11px] text-muted">{m.komunitasName}</div>
              </div>
              {m.membershipId === membership.membershipId && m.role === membership.role ? <Check className="h-4 w-4 shrink-0 text-primary" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
