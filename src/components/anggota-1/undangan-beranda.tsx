'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { MailPlus } from 'lucide-react';
import { useApi } from '@/hooks/use-api';

interface UndanganSaya {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  status: string;
  komunitas: { id: string; name: string };
  invitedBy: { id: string; name: string } | null;
}

/**
 * Kartu "Undangan untuk Anda" di Beranda (audit N3): undangan bergabung berstatus PENDING dari endpoint yang sama dengan layar Gabung Komunitas
 * (kunci query dibagi, jadi tidak ada permintaan ganda). Mengetuk kartu membuka /app/gabung-komunitas tempat undangan diterima atau ditolak.
 */
export function KartuUndanganBeranda1() {
  const api = useApi();
  const { status } = useSession();
  const { data } = useQuery({
    queryKey: ['my-komunitas-invitations'],
    queryFn: () => api<UndanganSaya[]>('/komunitas/invitations/mine'),
    enabled: status === 'authenticated',
    retry: 1
  });
  const tertunda = (data ?? []).filter((u) => u.status === 'PENDING');
  if (tertunda.length === 0) return null;
  const pertama = tertunda[0];
  return (
    <Link
      href="/app/gabung-komunitas"
      className="flex items-center gap-3 rounded-r1-20 border border-daun-600 bg-daun-100 p-3.5 text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-hutan-700 text-white">
        <MailPlus className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold leading-5">Undangan untuk Anda{tertunda.length > 1 ? ` (${tertunda.length})` : ''}</span>
        <span className="block text-sm font-medium leading-[17px]">
          {tertunda.length > 1 ? `${pertama.komunitas.name} dan ${tertunda.length - 1} lainnya` : pertama.komunitas.name}
          {tertunda.length === 1 && pertama.invitedBy ? ` mengundang Anda bergabung` : ''}
          {'. Ketuk untuk menerima atau menolak.'}
        </span>
      </span>
    </Link>
  );
}
