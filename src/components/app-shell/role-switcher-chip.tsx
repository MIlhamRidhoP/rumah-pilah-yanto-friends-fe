'use client';

import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';

/**
 * Pemilih keanggotaan Akun 1.0 saat pengguna punya lebih dari satu keanggotaan komunitas (ganti peran/komunitas aktif).
 * Gaya 1.0: pemicu kartu radius 20 bergaris pasir/200 (tinggi min 56), menu radius 20 putih bergaris krem/200, baris tinggi 52, centang daun/600.
 */
export function RoleSwitcherChip() {
  const { membership, memberships, setActiveMembershipId } = useActiveMembership();

  if (memberships.length < 2 || !membership) return null;

  return (
    <div className="w-full">
      <DropdownMenuPrimitive.Root>
        <DropdownMenuPrimitive.Trigger asChild>
          <button
            type="button"
            className="flex min-h-14 w-full items-center gap-3 rounded-r1-20 border border-pasir-200 bg-kartu px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-tinta-900">
              <Repeat className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold leading-5 text-tinta-900">{KOMUNITAS_ROLE_LABEL[membership.role] ?? membership.role}</span>
              <span className="block truncate text-[13px] leading-4 text-tinta-500">{membership.komunitasName}</span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-tinta-900" aria-hidden="true" />
          </button>
        </DropdownMenuPrimitive.Trigger>
        <DropdownMenuPrimitive.Portal>
          <DropdownMenuPrimitive.Content
            align="start"
            sideOffset={6}
            className="z-[60] w-[calc(100vw-2rem)] max-w-md rounded-r1-20 border border-krem-200 bg-kartu p-1.5 font-r1 text-tinta-900 shadow-r1-sheet"
          >
            {memberships.map((m) => {
              const aktif = m.membershipId === membership.membershipId && m.role === membership.role;
              return (
                <DropdownMenuPrimitive.Item
                  key={m.membershipId}
                  onSelect={() => {
                    if (aktif) return;
                    setActiveMembershipId(m.membershipId);
                    // UX14: perpindahan keanggotaan diberi umpan balik.
                    toast.success(`Sekarang sebagai ${KOMUNITAS_ROLE_LABEL[m.role] ?? m.role} · ${m.komunitasName}`);
                  }}
                  className={cn(
                    'flex min-h-[52px] cursor-pointer items-center justify-between gap-2 rounded-r1-16 px-3.5 py-2 outline-none data-[highlighted]:bg-krem-50',
                    aktif && 'bg-daun-100 data-[highlighted]:bg-daun-100'
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-bold leading-5">{KOMUNITAS_ROLE_LABEL[m.role] ?? m.role}</span>
                    <span className="block truncate text-[13px] leading-4 text-tinta-500">{m.komunitasName}</span>
                  </span>
                  {aktif ? <Check className="h-5 w-5 shrink-0 text-hutan-700" aria-label="Aktif" /> : null}
                </DropdownMenuPrimitive.Item>
              );
            })}
          </DropdownMenuPrimitive.Content>
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>
    </div>
  );
}
