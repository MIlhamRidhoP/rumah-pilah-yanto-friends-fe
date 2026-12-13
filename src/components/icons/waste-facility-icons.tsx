import type { SVGProps } from 'react';
import type { WasteFacility } from '@green-community/types';

type IconProps = SVGProps<SVGSVGElement>;

export function InseneratorIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M3.5 11.4h12.2v9.1H3.5z" fill="oklch(0.83 0.08 45)" />
      <path d="M17.3 7.2h3.2v13.3h-3.2z" fill="oklch(0.76 0.1 45)" />
      <path d="M3.5 11.4h12.2v1.7H3.5z" fill="oklch(0.7 0.13 45)" />
      <path
        d="M9.5 13c1.8 1.5 2.9 2.7 2.9 4.4a2.9 2.9 0 0 1-5.8 0c0-1.3 1.1-2.3 1.7-3.5.4.5.9.8 1.2 1z"
        fill="oklch(0.62 0.19 45)"
      />
      <path d="M18.9 5.5c-1.7-1 1.7-1.9 0-3.2" stroke="oklch(0.62 0.19 45)" strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

export function PlastikIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d="M9.6 5c0 1.8-2.3 2.4-2.3 4.8v9.6a2.6 2.6 0 0 0 2.6 2.6h4.2a2.6 2.6 0 0 0 2.6-2.6V9.8c0-2.4-2.3-3-2.3-4.8z"
        fill="oklch(0.85 0.07 235)"
      />
      <path d="M9.6 2.3h4.8V5H9.6z" fill="oklch(0.62 0.17 235)" />
      <path d="M7.3 12.2h9.4v2.3H7.3z" fill="oklch(0.7 0.13 235)" />
      <path d="M10.4 16.4v3.4M13.6 16.4v3.4" stroke="oklch(0.62 0.17 235)" strokeWidth={1.4} strokeLinecap="round" />
    </svg>
  );
}

export function OrganikIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d="M12 8.1c2-2.3 5.6-1.7 6.5 1.2 1 3.2-1.4 8.1-3.6 10.5-1.6 1.7-4.2 1.7-5.8 0C6.9 17.4 4.5 12.5 5.5 9.3 6.4 6.4 10 5.8 12 8.1z"
        fill="oklch(0.84 0.08 145)"
      />
      <path d="M12 8.1c2-2.3 5.6-1.7 6.5 1.2.7 2.2-.2 5.2-1.6 7.6-1.5-3.3-2.8-6.2-4.9-8.8z" fill="oklch(0.72 0.13 145)" />
      <path d="M12 7.6V4.2" stroke="oklch(0.45 0.1 145)" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M12.5 6.3c.5-2 2.5-3.2 4.4-3-.2 2-1.9 3.5-4.1 3.4z" fill="oklch(0.55 0.15 145)" />
    </svg>
  );
}

export function BesiIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M7.3 5.6h9.4v12.9a2.6 2.6 0 0 1-2.6 2.6H9.9a2.6 2.6 0 0 1-2.6-2.6z" fill="oklch(0.84 0.02 250)" />
      <path d="M9.9 5.6h1.9v15.5H9.9z" fill="oklch(0.92 0.012 250)" />
      <ellipse cx={12} cy={5.6} rx={4.7} ry={2.3} fill="oklch(0.6 0.04 250)" />
      <ellipse cx={12} cy={5.6} rx={2.6} ry={1.2} fill="oklch(0.78 0.03 250)" />
      <path d="M7.3 12.4h9.4v2.2H7.3z" fill="oklch(0.66 0.035 250)" />
    </svg>
  );
}

export function LogamIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M12 12.8 19.5 20.3" stroke="oklch(0.58 0.09 65)" strokeWidth={2.6} strokeLinecap="round" />
      <rect x={2.9} y={2.9} width={5.2} height={5.2} rx={1} transform="rotate(45 5.5 5.5)" fill="oklch(0.6 0.1 65)" />
      <path d="M12 4.2 18 7.6 18 13.4 12 16.8 6 13.4 6 7.6z" fill="oklch(0.74 0.09 70)" />
      <path d="M12 4.2 18 7.6 12 10.5 6 7.6z" fill="oklch(0.82 0.06 70)" />
      <circle cx={12} cy={10.5} r={2.7} fill="oklch(0.95 0.012 70)" />
    </svg>
  );
}

export function KertasIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d="M3.6 6.6h9.6l3 3v11.9H3.6z" fill="oklch(0.75 0.11 85)" />
      <path d="M7.4 2.6h8.2l4.8 4.8v11.5H7.4z" fill="oklch(0.88 0.07 85)" />
      <path d="M15.6 2.6v4.8h4.8z" fill="oklch(0.66 0.14 85)" />
      <path d="M10.3 11.2h6.6M10.3 14.6h6.6" stroke="oklch(0.56 0.13 85)" strokeWidth={1.7} strokeLinecap="round" />
    </svg>
  );
}

export function ElektronikIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d="M4 8.5h11.5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4z"
        fill="oklch(0.6 0.13 285)"
      />
      <path d="M4 8.5h11.5a2 2 0 0 1 2 2v1.4H4z" fill="oklch(0.72 0.11 285)" />
      <rect x={6.4} y={11} width={4.2} height={4} rx={0.6} fill="oklch(0.88 0.06 285)" />
      <path
        d="M17.5 6.6c1.4-.9 3.4 0 3.4 1.9M17.5 10.4c1.4-.9 3.4 0 3.4 1.9M17.5 14.2c1.4-.9 3.4 0 3.4 1.9"
        stroke="oklch(0.62 0.17 285)"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <path d="M6 17.5v2.6M13.6 17.5v2.6" stroke="oklch(0.5 0.1 285)" strokeWidth={1.4} strokeLinecap="round" />
    </svg>
  );
}

export function KacaIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d="M6.9 2.7h10.2l-1.3 16.6a2.4 2.4 0 0 1-2.4 2.2h-2.8a2.4 2.4 0 0 1-2.4-2.2z"
        fill="oklch(0.88 0.06 195)"
      />
      <path
        d="M7.9 10.4h8.2l-.7 8.9a2.4 2.4 0 0 1-2.4 2.2h-2.8a2.4 2.4 0 0 1-2.4-2.2z"
        fill="oklch(0.6 0.13 195)"
      />
      <path d="M6.9 2.7h10.2l-.17 2.2H7.07z" fill="oklch(0.72 0.1 195)" />
      <path d="M9.9 6.4 9.3 17" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.85} />
    </svg>
  );
}

/** Illustrated glyphs for each waste facility category, matching Ikon Menu Rumah Pilah design variant 2. */
export const FACILITY_ICONS: Partial<Record<WasteFacility, (props: IconProps) => JSX.Element>> = {
  INSENERATOR: InseneratorIcon,
  PLASTIK: PlastikIcon,
  ORGANIK: OrganikIcon,
  BESI: BesiIcon,
  LOGAM: LogamIcon,
  KERTAS: KertasIcon,
  KACA: KacaIcon,
  ELEKTRONIK: ElektronikIcon
};
