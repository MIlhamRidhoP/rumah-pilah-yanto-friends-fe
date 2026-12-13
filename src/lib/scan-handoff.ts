export interface ScannedMember {
  membershipId: string;
  memberCode: string | null;
  komunitasName: string;
  isGuest: boolean;
  name: string;
  rtRw?: string | null;
}

const KEY = 'rp:scanned-member';

export function saveScannedMember(member: ScannedMember) {
  sessionStorage.setItem(KEY, JSON.stringify(member));
}

/** Reads and clears the pending scan result — single-use so it never leaks into a later, unrelated form visit. */
export function consumeScannedMember(): ScannedMember | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return null;
  sessionStorage.removeItem(KEY);
  try {
    return JSON.parse(raw) as ScannedMember;
  } catch {
    return null;
  }
}
