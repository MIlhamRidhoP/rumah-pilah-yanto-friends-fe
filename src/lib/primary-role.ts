import type { KomunitasRole, MembershipSummary } from '@green-community/types';

const ROLE_PRIORITY: KomunitasRole[] = ['PENGURUS' as KomunitasRole, 'PETUGAS' as KomunitasRole, 'ANGGOTA' as KomunitasRole];

/** When a user holds multiple komunitas memberships, pick the highest-priority role's membership to drive the mobile shell. */
export function getPrimaryMembership(memberships: MembershipSummary[]): MembershipSummary | undefined {
  for (const role of ROLE_PRIORITY) {
    const found = memberships.find((m) => m.role === role);
    if (found) return found;
  }
  return memberships[0];
}
