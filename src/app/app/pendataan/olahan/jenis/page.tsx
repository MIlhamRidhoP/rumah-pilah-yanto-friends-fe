'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { JenisOlahan1 } from '@/components/staf-1/olahan';
import { JenisOlahanPengurus1 } from '@/components/staf-1/olahan-pengurus';

/** Jenis olahan: Pengurus mengelola (Pengurus 1.0 section 27), Petugas hanya melihat (Petugas 1.0 frame 146610). */
export default function JenisOlahanPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PENGURUS' ? <JenisOlahanPengurus1 /> : <JenisOlahan1 />;
}
