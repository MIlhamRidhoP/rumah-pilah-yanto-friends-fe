'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatNumber } from '@/lib/format';
import { labelPeriode } from '@/lib/periode';
import { JudulHalaman, KeadaanGagal, KeadaanKosong, MemuatTabel, PetaKomunitas } from '@/components/admin-1';
import type { AdminKomunitasMap } from '@green-community/types';
import { pesanGalat } from '../data';

/**
 * Peta komunitas layar penuh (frame 265245): GET /admin/komunitas/map (periode bawaan BE). Daftar komunitas di kiri, peta Leaflet + OpenStreetMap
 * di kanan, legenda, dan daftar komunitas tanpa koordinat di bawah. Admin Wilayah hanya melihat komunitas sewilayah (dipagari BE).
 */
export default function PetaKomunitasPage() {
  const api = useApi();
  const { status } = useSession();
  const q = useQuery({ queryKey: ['komunitas-peta-penuh'], queryFn: () => api<AdminKomunitasMap>('/admin/komunitas/map'), enabled: status === 'authenticated' });
  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Komunitas <span aria-hidden="true">/</span> Peta
        </nav>
      }
      judul="Peta komunitas"
      subjudul={q.data ? `Berat sampah ${labelPeriode(q.data.dateFrom.slice(0, 10), q.data.dateTo.slice(0, 10))} (30 hari terakhir) · ${formatNumber(q.data.items.length)} komunitas` : 'Sebaran komunitas dan berat sampah per periode.'}
      aksi={
        <Link
          href="/admin/komunitas"
          className="inline-flex h-11 items-center justify-center rounded-r1-12 border border-hutan-900 px-4 text-sm font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
        >
          Kembali ke daftar
        </Link>
      }
    />
  );
  return (
    <>
      {judul}
      <div className="rounded-r1-20 bg-kartu p-4">
        {q.isPending ? (
          <MemuatTabel baris={4} label="Memuat peta" />
        ) : q.isError || !q.data ? (
          <KeadaanGagal keterangan={pesanGalat(q.error, 'Peta tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
        ) : q.data.items.length === 0 && q.data.tanpaKoordinat.length === 0 ? (
          <KeadaanKosong judul="Belum ada komunitas" keterangan="Komunitas dalam cakupan Anda akan tampil di peta." />
        ) : (
          <PetaKomunitas data={q.data} tinggi={620} labelPeriode={labelPeriode(q.data.dateFrom.slice(0, 10), q.data.dateTo.slice(0, 10))} />
        )}
      </div>
    </>
  );
}
