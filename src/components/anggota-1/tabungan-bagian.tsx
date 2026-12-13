import { Lencana1 } from '@/components/pwa-1/elemen';

/** Lencana status pengajuan penarikan (Badge / Gold dan Badge / Danger di dialog Tarik Saldo). */
export function Badge1Pengajuan({ status }: { status: 'PENDING' | 'REJECTED' }) {
  return status === 'PENDING' ? <Lencana1 varian="menunggu" className="self-start text-xs">Menunggu persetujuan</Lencana1> : <Lencana1 varian="ditolak" className="self-start text-xs">Ditolak</Lencana1>;
}
