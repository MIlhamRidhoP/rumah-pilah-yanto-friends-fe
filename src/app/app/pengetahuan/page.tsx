'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileEdit } from 'lucide-react';
import { KNOWLEDGE_KINDS } from '@/components/pengetahuan/labels';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { PengetahuanDaftarAnggota1 } from '@/components/anggota-1/pengetahuan';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';

function PengetahuanContent() {
  const router = useRouter();
  const { membership, memberships } = useActiveMembership();
  const isPengurus = membership?.role === 'PENGURUS' || memberships.some((m) => m.role === 'PENGURUS');
  const jenis = useSearchParams().get('jenis')?.toUpperCase();
  const kode = useSearchParams().get('kode') ?? undefined;
  const initialKind = KNOWLEDGE_KINDS.find((k) => k === jenis);
  const tanpaKomunitas = useTanpaKomunitas();
  // Semua peran memakai daftar Pengetahuan 1.0 (frame 21458): data lewat sesi login.
  // Petugas dan Pengurus membukanya dari menu Lainnya, jadi kembali ke sana; Pengurus mendapat tombol Kelola Konten Komunitas.
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  return (
    <div>
      <AppBarDetail1 judul="Pengetahuan" onKembali={() => router.push(staf ? '/app/lainnya' : '/app')} />
      <PengetahuanDaftarAnggota1
        initialKind={initialKind}
        kode={kode}
        aksiAtas={
          isPengurus && !tanpaKomunitas ? (
            <Tombol1 varian="garis" onClick={() => router.push('/app/pengetahuan/kelola')}>
              <FileEdit className="h-4 w-4" aria-hidden="true" />
              Kelola Konten Komunitas
            </Tombol1>
          ) : null
        }
      />
    </div>
  );
}

export default function PengetahuanPage() {
  return (
    <Suspense fallback={null}>
      <PengetahuanContent />
    </Suspense>
  );
}
