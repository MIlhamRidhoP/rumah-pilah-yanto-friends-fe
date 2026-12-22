'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useUrlTab } from '@/hooks/use-url-tab';
import { ApiError } from '@/lib/api-client';
import { JudulHalaman, KeadaanGagal, KeadaanKosong, Lencana, MemuatRingkasan, MemuatTabel, Tombol } from '@/components/admin-1';
import { isSuperAdminUser, VerificationStatus } from '@green-community/types';
import { kondisiKomunitas, pesanGalat, type BarisKomunitas } from '../data';
import { DialogAksiKomunitas, type AksiKomunitas } from '../dialog-aksi';
import { komunitasDiLuarWilayah, useDetailAdmin } from './data';
import { TabAnggota } from './tab-anggota';
import { TabPengaturan } from './tab-pengaturan';
import { TabRingkasan } from './tab-ringkasan';
import { TabRiwayat } from './tab-riwayat';

const TAB = ['ringkasan', 'anggota', 'riwayat', 'pengaturan'] as const;
type Tab = (typeof TAB)[number];
const LABEL_TAB: Record<Tab, string> = { ringkasan: 'Ringkasan', anggota: 'Anggota', riwayat: 'Riwayat', pengaturan: 'Pengaturan' };

/*
 * Detail komunitas Admin 1.0: tab Ringkasan 265738, Anggota 266236, Riwayat 266801, Pengaturan 267285 (dialog lama ke baru 267872).
 * Menggantikan halaman profil lama. Data: GET /komunitas/:id (Admin: ringkasan, anomalyEffective, jumlah staf). Tab disimpan di ?tab=.
 */
export default function DetailKomunitasPage() {
  return (
    <Suspense fallback={null}>
      <Detail />
    </Suspense>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const dari = useSearchParams().get('dari');
  const { data: session } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const q = useDetailAdmin(id);
  const [tab, setTab] = useUrlTab<Tab>(TAB, 'ringkasan');
  const [aksi, setAksi] = useState<AksiKomunitas | null>(null);

  const balik = dari === 'peringkat' ? { href: '/admin/peringkat', label: 'Papan peringkat' } : { href: '/admin/komunitas', label: 'Daftar komunitas' };
  const d = q.data;
  // Admin Wilayah membuka komunitas luar wilayah lewat URL langsung: layar khusus tanpa aksi dan tanpa memanggil data turunan (members, ringkasan, setoran: 403).
  const diLuarWilayah = komunitasDiLuarWilayah(d, session?.user?.regionScope, superAdmin) || (q.error instanceof ApiError && q.error.status === 403);
  const baris = diLuarWilayah ? undefined : (d as unknown as BarisKomunitas | undefined);
  const kondisi = baris ? kondisiKomunitas(baris) : null;
  const disetujui = d?.verificationStatus === VerificationStatus.APPROVED;

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Komunitas <span aria-hidden="true">/</span> {diLuarWilayah ? 'Detail' : (d?.name ?? 'Detail')}
        </nav>
      }
      judul={diLuarWilayah ? 'Detail komunitas' : (d?.name ?? 'Detail komunitas')}
      subjudul={d && !diLuarWilayah ? [d.kelurahan, d.kecamatan && `Kec. ${d.kecamatan}`].filter(Boolean).join(', ') : undefined}
      aksi={
        <>
          {kondisi ? <Lencana varian={kondisi.varian}>{kondisi.label}</Lencana> : null}
          <Link
            href={balik.href}
            className="inline-flex h-11 items-center justify-center rounded-r1-12 border border-hutan-900 px-4 text-sm font-semibold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
          >
            {balik.label}
          </Link>
          {baris && disetujui ? (
            baris.suspendedAt ? (
              <Tombol varian="sekunder" onClick={() => setAksi({ jenis: 'pulihkan', row: baris })}>
                Pulihkan…
              </Tombol>
            ) : (
              <Tombol varian="sekunder" onClick={() => setAksi({ jenis: 'tangguhkan', row: baris })}>
                Tangguhkan
              </Tombol>
            )
          ) : null}
          {baris && superAdmin ? (
            <Tombol varian="bahayaGaris" onClick={() => setAksi({ jenis: 'hapus', row: baris })}>
              Hapus komunitas…
            </Tombol>
          ) : null}
        </>
      }
    />
  );

  if (diLuarWilayah) {
    return (
      <>
        {judul}
        <KeadaanKosong
          judul="Komunitas ini di luar wilayah tugas Anda"
          keterangan="Anda hanya bisa melihat dan mengelola komunitas di wilayah tugas Anda. Hubungi Super Admin bila perlu akses."
          aksi={{ label: balik.label, onKlik: () => router.push(balik.href) }}
        />
      </>
    );
  }
  if (q.isPending) {
    return (
      <>
        {judul}
        <p className="sr-only" role="status">
          Memuat komunitas…
        </p>
        <MemuatRingkasan jumlah={4} />
        <MemuatTabel />
      </>
    );
  }
  if (q.isError || !d) {
    return (
      <>
        {judul}
        <KeadaanGagal keterangan={pesanGalat(q.error, 'Komunitas tidak dapat dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      </>
    );
  }

  return (
    <>
      {judul}
      <div role="tablist" aria-label="Bagian detail komunitas" className="flex w-fit max-w-full gap-1 rounded-[14px] bg-kartu p-1">
        {TAB.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? 'flex h-11 items-center rounded-[10px] bg-hutan-900 px-[14px] text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700'
                : 'flex h-11 items-center rounded-[10px] px-[14px] text-sm text-tinta-700 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700'
            }
          >
            {LABEL_TAB[t]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex min-w-0 flex-col gap-6">
        {tab === 'ringkasan' ? <TabRingkasan d={d} /> : null}
        {tab === 'anggota' ? <TabAnggota d={d} /> : null}
        {tab === 'riwayat' ? <TabRiwayat d={d} /> : null}
        {tab === 'pengaturan' ? <TabPengaturan d={d} /> : null}
      </div>
      <DialogAksiKomunitas aksi={aksi} onUbah={setAksi} onTerhapus={() => router.replace(balik.href)} />
    </>
  );
}
