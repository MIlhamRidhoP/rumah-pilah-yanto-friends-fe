'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

/*
 * Grafik batang bersama PWA 1.0 (gaya "Tren setoran mingguan" Home Anggota).
 * Batang rounded-[10px] bg-hutan-100, batang sorot bg-kuning-500 dengan label bawah bold kuning-900, label sumbu 12 px tinta-500.
 * Lebar batang flex-1 (min 6, maks 30 px) dengan justify-between, jadi 7, 11, atau 31 batang tetap rapi. Nilai 0 = garis 4 px krem-200.
 * Lebih dari 10 batang: label sumbu berselang (tiap 2 hingga 14 batang, tiap 5 di atasnya), label pertama, terakhir, dan sorot selalu tampil.
 * Animasi masuk: batang tumbuh dari bawah (scaleY 0 ke 1, 500 ms ease-out, jeda 30 ms antarbatang) saat pertama terlihat; mati bila prefers-reduced-motion.
 *
 * Mode `interaktif` (permintaan pemilik 11 Des): tiap batang jadi `button` (aria-label lengkap, aria-expanded). Ketuk batang = batang tersorot hijau
 * (bg-daun-600) + tooltip kartu putih radius 12 di atasnya: label lengkap, nilai, baris `detail`, dan tautan bila `href` ada.
 * Ketuk batang yang sama, ketuk di luar, atau Escape menutup. Tooltip dijepit agar tidak keluar dari lebar grafik. Animasi tooltip mati bila kurangi gerak.
 * Area ketuk kolom maks 44 px lebar dan setinggi grafik; pada grafik dengan batang rapat (lebih dari ~7) lebar kolom tak bisa mencapai 44 px.
 */

export interface DatumBatang1 {
  label: string;
  nilai: number;
  /** Teks untuk pembaca layar (lebih lengkap dari label sumbu); juga judul tooltip. */
  labelSr?: string;
  /** Baris tambahan di tooltip (mis. "Rp 50.000", "3 setoran"). */
  detail?: string[];
  /** Tautan di tooltip (mis. detail sesi). Tanpa ini tooltip tidak berisi tautan. */
  href?: string;
}

interface Props {
  data: DatumBatang1[];
  /** Indeks batang sorot, atau 'puncak' (nilai terbesar, bila > 0). Tanpa prop: tidak ada sorot. */
  sorot?: number | 'puncak';
  /** Satuan untuk pembaca layar, mis. 'kg'. */
  satuan: string;
  /** Tinggi total area (batang + label sumbu), px. Bawaan 100. */
  tinggi?: number;
  /** Tampilkan nilai di atas batang sorot saja (12 px bold). */
  tampilkanNilaiSorot?: boolean;
  /** Garis putus tipis pada nilai rata-rata, dengan keterangan kecil di bawah grafik. */
  garisRataRata?: { nilai: number; keterangan: string };
  ariaLabel: string;
  formatNilai?: (n: number) => string;
  className?: string;
  /** Batang bisa diketuk (tooltip). Bawaan mati: grafik hanya gambar dengan ringkasan untuk pembaca layar. */
  interaktif?: boolean;
  /** Dipanggil saat pilihan berubah (indeks batang, atau null saat ditutup). */
  onPilih?: (indeks: number | null) => void;
  /** Teks tautan di tooltip. Bawaan "Lihat sesi". */
  labelTautan?: string;
  /** Teks tooltip 14 px (lebih besar, untuk Anggota). Bawaan: judul 14, baris tambahan 12. */
  teksBesar?: boolean;
}

const TINGGI_LABEL = 16;
const JARAK_LABEL = 6;
const TINGGI_NILAI = 18;
const formatBawaan = (n: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n);

export function GrafikBatang1({
  data,
  sorot,
  satuan,
  tinggi = 100,
  tampilkanNilaiSorot = false,
  garisRataRata,
  ariaLabel,
  formatNilai = formatBawaan,
  className,
  interaktif = false,
  onPilih,
  labelTautan = 'Lihat sesi',
  teksBesar = false
}: Props) {
  const kurangiGerak = useReducedMotion();
  const idTooltip = useId();
  const n = data.length;
  const maks = Math.max(0, ...data.map((d) => d.nilai));
  const idxSorot = sorot === 'puncak' ? (maks > 0 ? data.findIndex((d) => d.nilai === maks) : -1) : typeof sorot === 'number' && sorot >= 0 && sorot < n ? sorot : -1;
  const areaBatang = tinggi - TINGGI_LABEL - JARAK_LABEL;
  const tinggiMaksBatang = Math.max(8, areaBatang - (tampilkanNilaiSorot ? TINGGI_NILAI : 0));

  const [dipilih, setDipilih] = useState<number | null>(null);
  const [geser, setGeser] = useState(0);
  const aktif = interaktif && dipilih !== null && dipilih < n ? dipilih : null;
  const pembungkus = useRef<HTMLDivElement>(null);
  const kolom = useRef<(HTMLDivElement | null)[]>([]);
  const tombol = useRef<(HTMLButtonElement | null)[]>([]);
  const tooltip = useRef<HTMLDivElement>(null);
  // Pemicu animasi diamati pada pembungkus, bukan per batang: batang ber-scaleY 0 tidak punya luas, jadi IntersectionObserver per batang bisa tidak pernah terpicu (batang tetap tak terlihat setelah gulir).
  const terlihat = useInView(pembungkus, { once: true, amount: 0.15 });

  const pilih = (i: number | null) => {
    setDipilih(i);
    onPilih?.(i);
  };

  // Jepit tooltip di dalam lebar grafik (tooltip bisa lebih lebar dari kolom batang).
  useLayoutEffect(() => {
    if (aktif === null) return;
    const kol = kolom.current[aktif];
    const tip = tooltip.current;
    const pem = pembungkus.current;
    if (!kol || !tip || !pem) return;
    const k = kol.getBoundingClientRect();
    const p = pem.getBoundingClientRect();
    const lebarTip = tip.offsetWidth;
    const kiri = k.left + k.width / 2 - lebarTip / 2;
    const dijepit = Math.max(p.left, Math.min(kiri, p.right - lebarTip));
    setGeser(dijepit - kiri);
  }, [aktif, data]);

  // Ketuk di luar menutup.
  useEffect(() => {
    if (aktif === null) return;
    const luar = (e: PointerEvent) => {
      if (pembungkus.current && !pembungkus.current.contains(e.target as Node)) {
        setDipilih(null);
        onPilih?.(null);
      }
    };
    document.addEventListener('pointerdown', luar);
    return () => document.removeEventListener('pointerdown', luar);
  }, [aktif, onPilih]);

  const langkah = n <= 10 ? 1 : n <= 14 ? 2 : 5;
  const wajib = [0, n - 1, idxSorot].filter((i) => i >= 0);
  const tampilLabel = (i: number) => {
    if (wajib.includes(i)) return true;
    if (langkah === 1) return true;
    return i % langkah === 0 && wajib.every((w) => Math.abs(w - i) >= langkah);
  };

  const sr = `${ariaLabel}: ${data.map((d) => `${d.labelSr ?? d.label} ${formatNilai(d.nilai)} ${satuan}`).join(', ')}`;
  const bawahGaris = garisRataRata && maks > 0 ? TINGGI_LABEL + JARAK_LABEL + Math.min(1, garisRataRata.nilai / maks) * tinggiMaksBatang : null;
  const dAktif = aktif !== null ? data[aktif] : null;
  const teksSr = dAktif ? [`${dAktif.labelSr ?? dAktif.label}: ${formatNilai(dAktif.nilai)} ${satuan}`, ...(dAktif.detail ?? [])].join('. ') : '';

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div
        ref={pembungkus}
        className="relative"
        style={{ height: tinggi }}
        {...(interaktif ? { role: 'group', 'aria-label': ariaLabel } : { role: 'img', 'aria-label': sr })}
        onKeyDown={
          interaktif
            ? (e) => {
                if (e.key === 'Escape' && aktif !== null) {
                  const i = aktif;
                  pilih(null);
                  tombol.current[i]?.focus();
                }
              }
            : undefined
        }
      >
        <div className="flex h-full items-end justify-between" aria-hidden={interaktif ? undefined : true}>
          {data.map((d, i) => {
            const sorotIni = i === idxSorot;
            const dipilihIni = i === aktif;
            const nol = d.nilai <= 0;
            const tinggiBatang = nol ? 4 : Math.max(12, Math.round((d.nilai / (maks || 1)) * tinggiMaksBatang));
            const kelasBatang = cn('block w-full', nol ? 'rounded-[2px] bg-krem-200' : cn('rounded-[10px]', dipilihIni ? 'bg-daun-600' : sorotIni ? 'bg-kuning-500' : 'bg-hutan-100'));
            const isi = (
              <>
                <div className={cn('flex w-full flex-col items-center justify-end gap-0.5', interaktif && 'max-w-[30px]')}>
                  {tampilkanNilaiSorot && sorotIni ? <span className="whitespace-nowrap text-xs font-bold leading-4 text-tinta-900">{formatNilai(d.nilai)}</span> : null}
                  {kurangiGerak || nol ? (
                    <span className={kelasBatang} style={{ height: tinggiBatang }} />
                  ) : (
                    <motion.span
                      className={kelasBatang}
                      style={{ height: tinggiBatang, transformOrigin: 'bottom' }}
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: terlihat ? 1 : 0 }}
                      transition={{ duration: 0.5, ease: 'easeOut', delay: i * 0.03 }}
                    />
                  )}
                </div>
                <span className={cn('flex items-center justify-center whitespace-nowrap text-xs', dipilihIni ? 'font-bold text-hutan-900' : sorotIni ? 'font-bold text-kuning-900' : 'text-tinta-500')} style={{ height: TINGGI_LABEL }}>
                  {tampilLabel(i) || dipilihIni ? d.label : null}
                </span>
              </>
            );
            if (!interaktif) {
              return (
                <div key={i} className="flex min-w-[6px] max-w-[30px] flex-1 flex-col items-center justify-end" style={{ gap: JARAK_LABEL }}>
                  {isi}
                </div>
              );
            }
            const bawahTooltip = TINGGI_LABEL + JARAK_LABEL + tinggiBatang + (tampilkanNilaiSorot && sorotIni ? TINGGI_NILAI : 0) + 8;
            return (
              <div
                key={i}
                ref={(el) => {
                  kolom.current[i] = el;
                }}
                className="relative flex h-full min-w-[6px] max-w-[44px] flex-1 justify-center"
              >
                <button
                  type="button"
                  ref={(el) => {
                    tombol.current[i] = el;
                  }}
                  aria-label={`${d.labelSr ?? d.label}: ${formatNilai(d.nilai)} ${satuan}`}
                  aria-expanded={dipilihIni}
                  aria-controls={dipilihIni ? idTooltip : undefined}
                  onClick={() => pilih(dipilihIni ? null : i)}
                  className="flex h-full w-full flex-col items-center justify-end rounded-r1-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  style={{ gap: JARAK_LABEL }}
                >
                  {isi}
                </button>
                <div className="absolute left-1/2 z-20" style={{ bottom: bawahTooltip, transform: `translateX(calc(-50% + ${geser}px))` }}>
                  <AnimatePresence>
                    {dipilihIni ? (
                      <motion.div
                        ref={tooltip}
                        id={idTooltip}
                        role="group"
                        aria-label={`Rincian ${d.labelSr ?? d.label}`}
                        initial={kurangiGerak ? false : { opacity: 0, y: 4, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={kurangiGerak ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 4, scale: 0.96, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="relative flex w-max max-w-[220px] flex-col gap-0.5 rounded-r1-12 border border-pasir-200 bg-kartu px-3 py-2 text-left shadow-r1-tooltip"
                      >
                        <p className="text-sm font-bold leading-[18px] text-tinta-900">{d.labelSr ?? d.label}</p>
                        <p className="text-sm leading-[18px] text-tinta-900">
                          {formatNilai(d.nilai)} {satuan}
                        </p>
                        {(d.detail ?? []).map((baris, j) => (
                          <p key={j} className={cn('leading-[18px] text-tinta-500', teksBesar ? 'text-sm' : 'text-xs')}>
                            {baris}
                          </p>
                        ))}
                        {d.href ? (
                          <Link href={d.href} className="-mx-1 inline-flex min-h-11 items-center px-1 text-sm font-bold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                            {labelTautan}
                          </Link>
                        ) : null}
                        <span aria-hidden="true" className="absolute -bottom-1 h-2 w-2 rotate-45 border-b border-r border-pasir-200 bg-kartu" style={{ left: `calc(50% - ${geser}px - 4px)` }} />
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
        {interaktif ? (
          <p className="sr-only" aria-live="polite">
            {teksSr}
          </p>
        ) : null}
        {bawahGaris !== null ? <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-tinta-500" style={{ bottom: bawahGaris }} /> : null}
      </div>
      {garisRataRata && bawahGaris !== null ? (
        <p className="flex items-center gap-2 text-xs text-tinta-500">
          <span aria-hidden="true" className="w-5 shrink-0 border-t border-dashed border-tinta-500" />
          {garisRataRata.keterangan}
        </p>
      ) : null}
    </div>
  );
}
