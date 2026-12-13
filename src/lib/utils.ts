import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const AVATAR_COLORS = ['bg-primary', 'bg-gold', 'bg-plastic', 'bg-organic', 'bg-metal'];

/** Deterministic avatar background color for a given name/id, so list rows aren't all the same color. */
export function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/** Safe display name for records whose `name` may be empty (legacy data). */
export function displayName(name: string | null | undefined): string {
  return name?.trim() || 'Tanpa Nama';
}

/** Two-letter initials, falling back to "?" when there is no usable name. */
export function initialsOf(name: string | null | undefined): string {
  const clean = name?.trim();
  if (!clean) return '?';
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';
}
