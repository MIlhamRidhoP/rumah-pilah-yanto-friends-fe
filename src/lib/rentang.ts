export interface BatasAngka {
  min: number;
  max: number;
  /** Hanya bilangan bulat. */
  bulat?: boolean;
  /** Boleh dikosongkan. */
  bolehKosong?: boolean;
}

/** Pesan galat isian angka terhadap rentangnya; undefined bila sah. */
export function pesanRentang(nilai: string, { min, max, bulat, bolehKosong }: BatasAngka): string | undefined {
  if (nilai.trim() === '') return bolehKosong ? undefined : `Wajib diisi, ${min} sampai ${max}.`;
  const n = Number(nilai);
  if (!Number.isFinite(n) || n < min || n > max) return `Di luar rentang. Isi ${min} sampai ${max}.`;
  if (bulat && !Number.isInteger(n)) return 'Isi dengan bilangan bulat.';
  return undefined;
}
