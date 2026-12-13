'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FilterPeriode, Tombol } from '@/components/admin-1';
import { inputKeIso, isoKeInput, isoValid, labelPeriode } from '@/lib/periode';

const masukanCls =
  'h-11 w-full rounded-r1-12 border border-krem-200 bg-kartu px-3 text-sm text-tinta-900 placeholder:text-tinta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';

/** Periode dari query URL halaman (`dari`, `sampai`). Nilai tidak valid dianggap kosong. */
export function usePeriode() {
  const sp = useSearchParams();
  return { dari: isoValid(sp.get('dari')), sampai: isoValid(sp.get('sampai')) };
}

/**
 * Filter periode di header (node 159315 / 248753). Periode disimpan di query URL (`?dari=&sampai=`) sehingga header dan halaman
 * berbagi state tanpa store global. Pemilih: dialog kecil dengan dua isian tanggal berformat Indonesia (hh/bb/tttt) dan tombol Terapkan/Hapus.
 */
export function PemilihPeriode() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { dari, sampai } = usePeriode();
  const [buka, setBuka] = React.useState(false);
  const [teksDari, setTeksDari] = React.useState('');
  const [teksSampai, setTeksSampai] = React.useState('');
  const [galat, setGalat] = React.useState<string | undefined>();
  const akar = React.useRef<HTMLDivElement>(null);
  const pemicu = React.useRef<HTMLButtonElement>(null);
  const masukanPertama = React.useRef<HTMLInputElement>(null);
  const idDialog = React.useId();

  React.useEffect(() => {
    if (!buka) return;
    setTeksDari(isoKeInput(dari));
    setTeksSampai(isoKeInput(sampai));
    setGalat(undefined);
    const tutupDiLuar = (e: MouseEvent) => {
      if (akar.current && !akar.current.contains(e.target as Node)) setBuka(false);
    };
    const tutupEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBuka(false);
        pemicu.current?.focus();
      }
    };
    document.addEventListener('mousedown', tutupDiLuar);
    document.addEventListener('keydown', tutupEsc);
    const t = window.setTimeout(() => masukanPertama.current?.focus(), 0);
    return () => {
      document.removeEventListener('mousedown', tutupDiLuar);
      document.removeEventListener('keydown', tutupEsc);
      window.clearTimeout(t);
    };
    // Isian hanya disalin dari URL saat dialog dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka]);

  function simpan(nilaiDari: string, nilaiSampai: string) {
    const params = new URLSearchParams(sp.toString());
    if (nilaiDari) params.set('dari', nilaiDari);
    else params.delete('dari');
    if (nilaiSampai) params.set('sampai', nilaiSampai);
    else params.delete('sampai');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    setBuka(false);
    pemicu.current?.focus();
  }

  function terapkan(e: React.FormEvent) {
    e.preventDefault();
    const a = teksDari.trim() ? inputKeIso(teksDari) : '';
    const z = teksSampai.trim() ? inputKeIso(teksSampai) : '';
    if ((teksDari.trim() && !a) || (teksSampai.trim() && !z)) {
      setGalat('Tulis tanggal dengan format hh/bb/tttt, mis. 18/11/2026.');
      return;
    }
    if (a && z && a > z) {
      setGalat('Tanggal mulai tidak boleh setelah tanggal akhir.');
      return;
    }
    simpan(a, z);
  }

  return (
    <div ref={akar} className="relative">
      <FilterPeriode
        ref={pemicu}
        nilai={labelPeriode(dari, sampai)}
        onKlik={() => setBuka((b) => !b)}
        aria-haspopup="dialog"
        aria-expanded={buka}
        aria-controls={buka ? idDialog : undefined}
      />
      {buka ? (
        <form
          id={idDialog}
          role="dialog"
          aria-label="Pilih periode"
          onSubmit={terapkan}
          className="absolute right-0 top-12 z-30 flex w-[320px] flex-col gap-3 rounded-r1-12 bg-kartu p-4 text-tinta-900 shadow-r1-kartu"
        >
          <label className="flex flex-col gap-1 text-xs font-semibold text-tinta-700">
            Dari tanggal
            <input
              ref={masukanPertama}
              value={teksDari}
              onChange={(e) => setTeksDari(e.target.value)}
              inputMode="numeric"
              placeholder="hh/bb/tttt"
              autoComplete="off"
              className={masukanCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-tinta-700">
            Sampai tanggal
            <input
              value={teksSampai}
              onChange={(e) => setTeksSampai(e.target.value)}
              inputMode="numeric"
              placeholder="hh/bb/tttt"
              autoComplete="off"
              className={masukanCls}
            />
          </label>
          {galat ? (
            <p role="alert" className="text-xs font-semibold text-bahaya-600">
              {galat}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <Tombol type="button" varian="sekunder" onClick={() => simpan('', '')} disabled={!dari && !sampai}>
              Hapus
            </Tombol>
            <Tombol type="submit">Terapkan</Tombol>
          </div>
        </form>
      ) : null}
    </div>
  );
}
