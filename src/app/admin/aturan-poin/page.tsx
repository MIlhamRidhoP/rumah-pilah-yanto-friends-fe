'use client';

import { Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { LeaderboardPeriod } from '@green-community/types';
import { GalatKartu } from '../dashboard/bagian';
import { JudulHalaman, KartuRingkasan, MemuatRingkasan } from '@/components/admin-1';
import { usePointRules } from '@/hooks/use-point-rules';
import { FormulirAturan } from './formulir-aturan';
import { KartuPeringkatKomunitas, KartuTopAnggota, SegmenPilihan } from './kartu-peringkat';
import { OPSI_PERIODE, type UrutPeringkat } from './data';

/**
 * Poin dan peringkat Admin 1.0 (section 150479: Normal 155354, Dialog simpan aturan 169009, Memuat 222622, Kosong 223012, Gagal 223365,
 * Berhasil 223718, Peringkat anggota 227638 = /admin/peringkat, Admin Wilayah 231638). Tiap kartu punya Memuat, Kosong, dan Gagal sendiri;
 * Berhasil = toast simpan aturan. Aturan poin apa adanya dari GET /point-rules; PUT hanya Super Admin (Admin Wilayah baca saja).
 * Disembunyikan (tidak ada sumber data nyata): kartu "Poin diberikan" dan pemilih periode (BUTUH KEPUTUSAN / BUTUH BE), "Urut: poin"
 * (BE mengurutkan menurut berat), peringkat komunitas per periode (BE hanya sepanjang waktu).
 * A3 (frame 155354, 227638, tablet 276194): segmen periode (Bulan ini, Tahun ini, Sepanjang waktu; BE `period` untuk anggota) dan toggle urut
 * Berat/Poin (BE `urut`) disimpan di URL (`periode`, `urutan`); teks pengecualian mode Rupiah dari `dikecualikan`. Simpan aturan memakai
 * alasan opsional dan hanya Super Admin; Admin Wilayah baca saja.
 */
export default function PoinDanPeringkatPage() {
  // useSearchParams (periode dan urutan di URL) perlu batas Suspense agar build tidak gagal.
  return (
    <Suspense fallback={null}>
      <PoinDanPeringkat />
    </Suspense>
  );
}

function PoinDanPeringkat() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const periodeMentah = sp.get('periode');
  const periode: LeaderboardPeriod = periodeMentah === 'bulan' || periodeMentah === 'tahun' ? periodeMentah : 'all_time';
  const urut: UrutPeringkat = sp.get('urutan') === 'poin' ? 'poin' : 'berat';
  const ubahParam = (k: string, v: string | undefined) => {
    const p = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const aturan = usePointRules();
  return (
    <>
      <JudulHalaman
        remahRoti={
          <nav aria-label="Remah roti">
            Admin <span aria-hidden="true">/</span> Poin dan peringkat
          </nav>
        }
        judul="Poin dan peringkat"
        subjudul="Aturan poin yang berlaku dan papan peringkat komunitas."
      />

      {!aturan.isLoaded && aturan.isError ? (
        <GalatKartu pesan="Aturan poin tidak bisa dimuat. Periksa koneksi lalu coba lagi." onCobaLagi={aturan.refetch} />
      ) : !aturan.isLoaded ? (
        <MemuatRingkasan jumlah={3} label="Memuat aturan poin" />
      ) : (
        <div className="flex flex-wrap gap-6">
          <KartuRingkasan judul="Poin per kg" nilai={aturan.pointsPerKg} keterangan="poin per kg setoran" />
          <KartuRingkasan judul="Poin keaktifan" nilai={aturan.keaktifanPoints} keterangan="bonus tetap tiap setoran terverifikasi" />
          <KartuRingkasan judul="Poin event" nilai={aturan.eventPoints} keterangan="nilai bawaan bila event dibuat tanpa nilai poin" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-r1-20 bg-kartu p-4">
        <SegmenPilihan label="Periode peringkat anggota" nilai={periode} opsi={OPSI_PERIODE} onUbah={(v) => ubahParam('periode', v === 'all_time' ? undefined : v)} />
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-tinta-700" id="label-urut-peringkat">
            Urut
          </span>
          <SegmenPilihan
            label="Urut peringkat"
            nilai={urut}
            opsi={[
              { value: 'berat', label: 'Berat' },
              { value: 'poin', label: 'Poin' }
            ]}
            onUbah={(v) => ubahParam('urutan', v === 'poin' ? 'poin' : undefined)}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <KartuPeringkatKomunitas urut={urut} />
        <KartuTopAnggota period={periode} urut={urut} />
      </div>

      <FormulirAturan />
    </>
  );
}
