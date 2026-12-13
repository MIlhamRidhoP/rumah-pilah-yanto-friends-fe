'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { CalendarDays, ChevronRight, Inbox, SquarePen } from 'lucide-react';
import { AppBarAntrean1 } from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { daftarDraf, jumlahTerisi, type DrafSesi } from '@/lib/kertas-draf';
import { tanggalPanjangId } from '@/lib/catat-setoran';

/*
 * Pengurus 1.0 section 8 "Catat / Pilih cara" (frame 97069): judul layar 22/700 dengan keterangan 14, dua kartu cara (radius 20, garis pasir/200,
 * padding 16, jarak 14, lingkar ikon 48 hutan/100, judul 18/700, keterangan 14) dan baris "Draf sesi belum dikirim" (radius 16, padding 12,
 * lingkar ikon 40 daun/100). Draf Input dari kertas ada di perangkat (localStorage), bukan di BE; baris draf hanya tampil bila ada.
 */

function KartuCara1({ href, ikon, judul, keterangan }: { href: string; ikon: React.ReactNode; judul: string; keterangan: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-[111px] items-center gap-3.5 rounded-r1-20 border border-pasir-200 bg-kartu p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-hutan-100 text-hutan-900">
        {ikon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-lg font-bold leading-[22px] text-tinta-900">{judul}</span>
        <span className="text-sm text-tinta-500">{keterangan}</span>
      </span>
      <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
    </Link>
  );
}

export function PilihCaraCatat1() {
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const userId = session?.user?.id;
  const [draf, setDraf] = useState<DrafSesi[]>([]);
  useEffect(() => {
    if (!komunitasId || !userId) return;
    setDraf(daftarDraf(komunitasId, userId));
  }, [komunitasId, userId]);

  return (
    <div>
      <AppBarAntrean1 judul="Catat setoran" />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-2">
        <div className="flex flex-col gap-1 pt-2">
          <h2 className="text-[22px] font-bold leading-[27px] text-tinta-900">Pilih cara mencatat</h2>
          <p className="text-sm text-tinta-500">Anda bisa mencatat untuk semua Anggota aktif.</p>
        </div>
        <KartuCara1 href="/app/scan-qr" ikon={<SquarePen className="h-6 w-6" />} judul="Catat langsung" keterangan="Satu anggota, langsung saat menimbang. Pindai QR atau cari nama." />
        <KartuCara1 href="/app/pendataan/kertas" ikon={<Inbox className="h-6 w-6" />} judul="Input dari catatan kertas" keterangan="Satu sesi timbang sekaligus, banyak nasabah dari buku catatan." />
        {draf.length > 0 ? (
          <>
            <h2 className="text-base font-semibold leading-[19px] text-tinta-900">Draf sesi belum dikirim</h2>
            {draf.map((d) => (
              <Link
                key={d.tanggal}
                href="/app/pendataan/kertas"
                className="flex min-h-[64px] items-center gap-3 rounded-r1-16 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              >
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-900">
                  <CalendarDays className="h-6 w-6" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-base font-bold leading-5 text-tinta-900">Sesi {tanggalPanjangId(d.tanggal)}</span>
                  <span className="text-sm text-tinta-500">
                    {jumlahTerisi(d).toLocaleString('id-ID')} dari {(d.jumlahNasabah || jumlahTerisi(d)).toLocaleString('id-ID')} nasabah sudah diisi
                  </span>
                </span>
                <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
              </Link>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
}
