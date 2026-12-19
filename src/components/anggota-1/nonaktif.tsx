'use client';

import Link from 'next/link';
import { Banner1, KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useSavingsBalance } from '@/hooks/use-savings';
import { AppBarDetail1, rupiah1 } from './umum';

/**
 * Keterangan tetap untuk aksi yang dimatikan di mode baca-saja (keputusan 3a). Dipakai di samping/bawah tombol yang disembunyikan,
 * supaya pengguna tahu alasannya (BE menolak semua tulis dengan 403 MEMBERSHIP_INACTIVE).
 */
export const KETERANGAN_NONAKTIF = 'Tidak tersedia: akun Anda sedang dinonaktifkan Pengurus. Hubungi Pengurus.';

/**
 * Banner mode baca-saja: tampil di semua layar Anggota 1.0 bagi pemilik keanggotaan yang dinonaktifkan Pengurus.
 * Saldo diambil dari buku tabungan keanggotaan nonaktif itu (BE mengizinkan baca); bila belum termuat, kalimat saldo dilewati.
 */
export function BannerNonaktif1({ className }: { className?: string }) {
  const { bacaSaja, nonaktif } = useActiveMembership();
  const saldo = useSavingsBalance(bacaSaja ? nonaktif?.membershipId : undefined);
  if (!bacaSaja || !nonaktif) return null;
  const adaSaldo = saldo.data && Number.isFinite(saldo.data.balance);
  return (
    <div className={className}>
      <Banner1 varian="peringatan" judul={`Akun Anda di ${nonaktif.komunitasName} dinonaktifkan Pengurus`}>
        <p className="mt-0.5 font-normal">
          {adaSaldo ? `Saldo ${rupiah1(saldo.data!.balance)} tetap aman. ` : 'Saldo Anda tetap aman. '}
          Hubungi Pengurus. Anda masih bisa melihat saldo, poin, dan riwayat; setor, tarik saldo, tukar hadiah, Pasar, dan event dimatikan.
        </p>
        {nonaktif.deactivatedReason ? <p className="mt-1 font-normal">Alasan: {nonaktif.deactivatedReason}</p> : null}
      </Banner1>
    </div>
  );
}

/**
 * Layar pengganti untuk halaman yang seluruhnya aksi tulis (Setor, Lapor mandiri, Tukar hadiah, Keranjang Pasar, Buat post) bila
 * akun dinonaktifkan Pengurus. Dipasang sebagai pembungkus ekspor halaman (bukan `return` dini di tengah komponen) supaya jumlah hook
 * komponen asli tidak berubah antar-render (menghindari galat React #310).
 */
export function LayarTulisDimatikan1({ judul }: { judul: string }) {
  const { nonaktif } = useActiveMembership();
  return (
    <div>
      <AppBarDetail1 judul={judul} />
      <div className="px-5 pb-8 pt-2">
        <KeadaanKosong1
          judul="Tidak tersedia untuk akun nonaktif"
          keterangan={`Akun Anda${nonaktif ? ` di ${nonaktif.komunitasName}` : ''} dinonaktifkan Pengurus, jadi aksi ini dimatikan. Saldo dan poin tetap aman. Hubungi Pengurus.`}
          aksi={
            <Link href="/app" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
              Kembali ke Beranda
            </Link>
          }
        />
      </div>
    </div>
  );
}

/**
 * Keterangan pengganti untuk bagian yang datanya tidak boleh dibaca akun nonaktif (Hadiah, Pasar, Feed, Event, QR). Dipakai bersama gerbang
 * `enabled` pada query-nya, jadi tidak ada permintaan yang pasti ditolak 403/404 dan tidak ada pesan "Periksa koneksi internet" yang menyesatkan.
 */
export function BagianNonaktif1({ judul = 'Tidak tersedia untuk akun nonaktif', keterangan }: { judul?: string; keterangan?: string }) {
  const { nonaktif } = useActiveMembership();
  return (
    <KeadaanKosong1
      judul={judul}
      keterangan={keterangan ?? `Akun Anda${nonaktif ? ` di ${nonaktif.komunitasName}` : ''} dinonaktifkan Pengurus, jadi bagian ini dimatikan. Saldo dan poin tetap aman. Hubungi Pengurus.`}
    />
  );
}
