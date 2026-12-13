import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';

/**
 * Setelan koreksi/hapus untuk PENGURUS (Pengurus 1.0 section 4, frame 86554 dan 86509). Field ini akan ditambah BE pada GET /komunitas/:id;
 * sampai ada, dibaca opsional dengan bawaan di bawah (batas 365 hari, tanpa persetujuan, hapus diizinkan). BE tetap yang memutuskan:
 * 400 lewat batas, 403 perlu persetujuan, 403 hapus tidak diizinkan ditangani di layar dari pesan BE.
 */
export interface SetelanPengurus {
  /** Batas hari koreksi setoran terverifikasi oleh Pengurus (bawaan 365). */
  pengurusCorrectionLimitDays: number;
  /** true = koreksi Pengurus perlu persetujuan Pengurus lain (bawaan false). */
  pengurusCorrectionNeedsApproval: boolean;
  /** false = tombol Hapus setoran disembunyikan (bawaan true). */
  pengurusCanDeleteDeposits: boolean;
}

type DetailDenganSetelan = Partial<SetelanPengurus> | undefined;

export function useSetelanPengurus(komunitasId: string | null | undefined): SetelanPengurus {
  const { data } = useKomunitasDetail(komunitasId);
  const d = data as unknown as DetailDenganSetelan;
  return {
    pengurusCorrectionLimitDays: typeof d?.pengurusCorrectionLimitDays === 'number' ? d.pengurusCorrectionLimitDays : 365,
    pengurusCorrectionNeedsApproval: d?.pengurusCorrectionNeedsApproval ?? false,
    pengurusCanDeleteDeposits: d?.pengurusCanDeleteDeposits ?? true
  };
}
