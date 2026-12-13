'use client';

import { Suspense } from 'react';
import { JudulHalaman } from '@/components/admin-1';
import { BarisKpi } from './baris-kpi';
import { KartuAktivitas } from './kartu-aktivitas';
import { KartuAntrean } from './kartu-antrean';
import { KartuJenis } from './kartu-jenis';
import { KartuKomunitas } from './kartu-komunitas';
import { KartuAnomali, KartuEvent, KartuOlahanDasbor, KartuPasar, KartuPeta } from './kartu-baru';
import { KartuTren } from './kartu-tren';

/**
 * Dasbor Admin 1.0 (section 150465: Normal 149364, peta 260706, tablet 262004/262759, Memuat 193688, Kosong 194721, Gagal 195717).
 * Pemilih periode di header (query dari/sampai) dikirim sebagai dateFrom/dateTo ke /dashboard/* dan /reports/summary. Tiap kartu punya
 * keadaan Memuat, Kosong, dan Gagal sendiri. Kartu Anomali (C1), Pasar dan Olahan (C9), Event (lencana lingkup), dan Peta (C7) memakai data nyata.
 * Kartu angka, jenis, dan tren menuju daftar tersaring (Laporan, Setoran, Antrean). Tren harian/mingguan tetap jendela tetap (BUTUH BE: /reports/trend
 * tanpa rentang tanggal). Frame Berhasil (toast) tidak berlaku: Dasbor tidak punya aksi tulis.
 */
export default function DasborPage() {
  // Pemilih periode memakai useSearchParams: wajib di dalam <Suspense>.
  return (
    <Suspense fallback={null}>
      <Dasbor />
    </Suspense>
  );
}

function Dasbor() {
  return (
    <>
      <JudulHalaman
        remahRoti={
          <nav aria-label="Remah roti">
            Admin <span aria-hidden="true">/</span> Dasbor
          </nav>
        }
        judul="Dasbor"
        subjudul="Ringkasan operasional seluruh komunitas dalam cakupan Anda. Pilih periode di kanan atas."
      />
      <KartuAntrean />
      <div className="flex flex-wrap items-stretch gap-6">
        <KartuAnomali />
        <KartuPasar />
        <KartuOlahanDasbor />
      </div>
      <BarisKpi />
      <div className="flex flex-wrap items-stretch gap-6">
        <KartuTren />
        <KartuJenis />
      </div>
      <KartuPeta />
      <div className="flex flex-wrap items-stretch gap-6">
        <KartuEvent />
        <KartuAktivitas />
      </div>
      <KartuKomunitas />
    </>
  );
}
