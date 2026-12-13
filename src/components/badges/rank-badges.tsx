'use client';

/**
 * RankBadges — badge peringkat komunitas sampah (5 tingkat).
 *   import RankBadges, { RankBadge, Medal, TIERS, tierForPoints } from '@/components/badges/rank-badges';
 *   <RankBadges />                        // grid 5 badge lengkap
 *   <RankBadge tier={TIERS[4]} />          // satu badge saja
 *   <Medal tier={tierForPoints(points)} scale={0.1} /> // hanya medali kecil (pill, avatar, dsb.)
 *
 * Font Cinzel + Manrope opsional — jatuh ke Georgia/system-ui bila belum di-load.
 * Animasi ring berputar memakai keyframes yang di-inject komponen ini.
 */

import * as React from 'react';

export type Tier = {
  id: string;
  name: string;
  points: string;
  minPoints: number;
  description: string;
  stars: number;
  tag?: string;
  cardBg: string;
  cardBorder: string;
  cardShadow?: string;
  halo: string;
  haloSize: number;
  haloPulse?: boolean;
  medalSize: number;
  ringConic: string;
  ringInset: number;
  ringPad: number;
  ringShadow: string;
  guideBorder?: string;
  dashBorder?: string;
  dashSpin?: string;
  coreW: number;
  coreH: number;
  coreBg: string;
  coreInset: string;
  numeral: string;
  numeralSize: number;
  numeralColor: string;
  numeralShadow: string;
  pipOn: string;
  pipOff: string;
  pipOffBorder: string;
  pipSize: number;
  pipGlow?: string;
  titleColor?: string;
  titleGradient?: string;
  titleSize: number;
  chipBg: string;
  chipBorder: string;
  chipColor: string;
  bodyColor: string;
};

export const TIERS: Tier[] = [
  {
    id: 'pemula',
    name: 'Hijau Pemula',
    points: 'Min. 0 poin',
    minPoints: 0,
    description: 'Level awal setiap anggota baru bergabung. Mulai setor sampah untuk mengumpulkan poin pertamamu.',
    stars: 1,
    cardBg: 'linear-gradient(180deg, oklch(0.22 0.02 160) 0%, oklch(0.13 0.015 160) 100%)',
    cardBorder: 'oklch(0.32 0.02 160)',
    halo: 'radial-gradient(circle, oklch(0.75 0.04 165 / 0.28) 0%, transparent 68%)',
    haloSize: 260,
    medalSize: 190,
    ringConic:
      'conic-gradient(from 0deg, oklch(0.88 0.02 165), oklch(0.5 0.02 165), oklch(0.95 0.02 165), oklch(0.45 0.02 165), oklch(0.88 0.02 165))',
    ringInset: 26,
    ringPad: 5,
    ringShadow: '0 8px 24px oklch(0.1 0.02 160 / 0.7)',
    guideBorder: '1px solid oklch(0.55 0.03 165 / 0.5)',
    coreW: 118,
    coreH: 128,
    coreBg: 'linear-gradient(165deg, oklch(0.62 0.07 162) 0%, oklch(0.4 0.06 162) 100%)',
    coreInset: 'inset 0 2px 10px oklch(0.95 0.02 160 / 0.35)',
    numeral: 'I',
    numeralSize: 40,
    numeralColor: 'oklch(0.98 0.01 160)',
    numeralShadow: '0 2px 6px oklch(0.2 0.03 160 / 0.8)',
    pipOn: 'oklch(0.9 0.02 165)',
    pipOff: 'oklch(0.3 0.01 165)',
    pipOffBorder: 'oklch(0.45 0.01 165)',
    pipSize: 9,
    titleColor: 'oklch(0.95 0.02 165)',
    titleSize: 25,
    chipBg: 'oklch(0.28 0.02 165)',
    chipBorder: 'oklch(0.42 0.02 165)',
    chipColor: 'oklch(0.88 0.02 165)',
    bodyColor: 'oklch(0.72 0.01 160)'
  },
  {
    id: 'muda',
    name: 'Hijau Muda',
    points: 'Min. 500 poin',
    minPoints: 500,
    description: 'Tercapai setelah mengumpulkan 500 poin. Tandanya kamu sudah rutin berkontribusi memilah sampah.',
    stars: 2,
    cardBg: 'linear-gradient(180deg, oklch(0.24 0.04 90) 0%, oklch(0.13 0.02 120) 100%)',
    cardBorder: 'oklch(0.36 0.05 85)',
    halo: 'radial-gradient(circle, oklch(0.72 0.12 75 / 0.3) 0%, transparent 68%)',
    haloSize: 260,
    medalSize: 190,
    ringConic:
      'conic-gradient(from 20deg, oklch(0.85 0.11 85), oklch(0.5 0.09 60), oklch(0.92 0.09 90), oklch(0.45 0.08 55), oklch(0.85 0.11 85))',
    ringInset: 26,
    ringPad: 5,
    ringShadow: '0 8px 26px oklch(0.12 0.03 80 / 0.75)',
    guideBorder: '1px solid oklch(0.6 0.09 80 / 0.55)',
    coreW: 118,
    coreH: 128,
    coreBg: 'linear-gradient(165deg, oklch(0.58 0.13 152) 0%, oklch(0.34 0.09 152) 100%)',
    coreInset: 'inset 0 2px 10px oklch(0.95 0.05 120 / 0.3)',
    numeral: 'II',
    numeralSize: 38,
    numeralColor: 'oklch(0.97 0.05 100)',
    numeralShadow: '0 2px 6px oklch(0.2 0.05 120 / 0.85)',
    pipOn: 'oklch(0.86 0.12 85)',
    pipOff: 'oklch(0.3 0.02 90)',
    pipOffBorder: 'oklch(0.48 0.04 85)',
    pipSize: 9,
    titleColor: 'oklch(0.94 0.06 90)',
    titleSize: 25,
    chipBg: 'oklch(0.3 0.04 85)',
    chipBorder: 'oklch(0.5 0.07 85)',
    chipColor: 'oklch(0.9 0.09 88)',
    bodyColor: 'oklch(0.74 0.02 110)'
  },
  {
    id: 'madya',
    name: 'Hijau Madya',
    points: 'Min. 1.500 poin',
    minPoints: 1500,
    description: 'Tercapai setelah mengumpulkan 1.500 poin. Kontribusimu terhadap komunitas sudah cukup signifikan.',
    stars: 3,
    cardBg: 'linear-gradient(180deg, oklch(0.25 0.07 150) 0%, oklch(0.13 0.03 152) 100%)',
    cardBorder: 'oklch(0.4 0.09 150)',
    halo: 'radial-gradient(circle, oklch(0.78 0.16 150 / 0.32) 0%, transparent 68%)',
    haloSize: 280,
    medalSize: 190,
    ringConic:
      'conic-gradient(from 40deg, oklch(0.92 0.13 150), oklch(0.48 0.1 150), oklch(0.96 0.08 155), oklch(0.42 0.09 150), oklch(0.92 0.13 150))',
    ringInset: 20,
    ringPad: 6,
    ringShadow: '0 10px 30px oklch(0.18 0.08 150 / 0.8)',
    dashBorder: '1px dashed oklch(0.6 0.12 150 / 0.45)',
    dashSpin: 'om-badge-spin 26s linear infinite',
    coreW: 124,
    coreH: 134,
    coreBg: 'linear-gradient(165deg, oklch(0.52 0.15 150) 0%, oklch(0.26 0.09 152) 100%)',
    coreInset: 'inset 0 2px 12px oklch(0.95 0.1 150 / 0.35)',
    numeral: 'III',
    numeralSize: 34,
    numeralColor: 'oklch(0.97 0.06 150)',
    numeralShadow: '0 2px 8px oklch(0.15 0.06 150 / 0.9)',
    pipOn: 'oklch(0.86 0.15 150)',
    pipOff: 'oklch(0.3 0.04 150)',
    pipOffBorder: 'oklch(0.5 0.08 150)',
    pipSize: 9,
    titleColor: 'oklch(0.95 0.08 150)',
    titleSize: 25,
    chipBg: 'oklch(0.3 0.07 150)',
    chipBorder: 'oklch(0.52 0.11 150)',
    chipColor: 'oklch(0.9 0.12 150)',
    bodyColor: 'oklch(0.76 0.03 150)'
  },
  {
    id: 'senior',
    name: 'Hijau Senior',
    points: 'Min. 3.000 poin',
    minPoints: 3000,
    description: 'Tercapai setelah mengumpulkan 3.000 poin. Kamu termasuk anggota paling aktif di komunitasmu.',
    stars: 4,
    cardBg: 'linear-gradient(180deg, oklch(0.26 0.06 155) 0%, oklch(0.12 0.03 155) 100%)',
    cardBorder: 'oklch(0.48 0.1 95)',
    halo: 'radial-gradient(circle, oklch(0.85 0.15 95 / 0.3) 0%, transparent 66%)',
    haloSize: 300,
    medalSize: 196,
    ringConic:
      'conic-gradient(from 60deg, oklch(0.95 0.14 100), oklch(0.55 0.12 80), oklch(0.98 0.1 105), oklch(0.5 0.11 75), oklch(0.95 0.14 100))',
    ringInset: 22,
    ringPad: 7,
    ringShadow: '0 12px 34px oklch(0.2 0.08 95 / 0.8)',
    guideBorder: '1px solid oklch(0.7 0.13 95 / 0.4)',
    dashBorder: '1px dashed oklch(0.75 0.14 95 / 0.5)',
    dashSpin: 'om-badge-spin 34s linear infinite reverse',
    coreW: 126,
    coreH: 138,
    coreBg: 'linear-gradient(165deg, oklch(0.44 0.14 152) 0%, oklch(0.2 0.08 155) 100%)',
    coreInset: 'inset 0 2px 14px oklch(0.95 0.12 100 / 0.35)',
    numeral: 'IV',
    numeralSize: 34,
    numeralColor: 'oklch(0.95 0.13 100)',
    numeralShadow: '0 2px 8px oklch(0.15 0.05 150 / 0.9)',
    pipOn: 'oklch(0.9 0.15 98)',
    pipOff: 'oklch(0.3 0.04 120)',
    pipOffBorder: 'oklch(0.55 0.1 95)',
    pipSize: 10,
    titleGradient: 'linear-gradient(180deg, #fff 0%, oklch(0.88 0.14 98) 100%)',
    titleSize: 25,
    chipBg: 'oklch(0.3 0.05 100)',
    chipBorder: 'oklch(0.58 0.12 98)',
    chipColor: 'oklch(0.92 0.13 98)',
    bodyColor: 'oklch(0.76 0.02 130)'
  },
  {
    id: 'utama',
    name: 'Hijau Utama',
    points: 'Min. 5.000 poin',
    minPoints: 5000,
    description: 'Level tertinggi, tercapai setelah mengumpulkan 5.000 poin. Kontribusi luar biasa untuk lingkungan!',
    stars: 5,
    tag: 'Tertinggi',
    cardBg: 'linear-gradient(180deg, oklch(0.3 0.09 158) 0%, oklch(0.14 0.05 165) 55%, oklch(0.1 0.03 170) 100%)',
    cardBorder: 'oklch(0.6 0.13 160)',
    cardShadow: '0 0 0 1px oklch(0.5 0.12 165 / 0.35), 0 26px 70px oklch(0.5 0.14 160 / 0.22)',
    halo: 'radial-gradient(circle, oklch(0.86 0.18 165 / 0.36) 0%, transparent 64%)',
    haloSize: 330,
    haloPulse: true,
    medalSize: 204,
    ringConic:
      'conic-gradient(from 90deg, oklch(0.97 0.13 170), oklch(0.6 0.16 150), oklch(0.95 0.14 100), oklch(0.55 0.14 175), oklch(0.97 0.13 170))',
    ringInset: 24,
    ringPad: 8,
    ringShadow: '0 14px 44px oklch(0.5 0.14 165 / 0.5)',
    guideBorder: '1px solid oklch(0.8 0.15 165 / 0.45)',
    dashBorder: '2px dashed oklch(0.85 0.16 165 / 0.55)',
    dashSpin: 'om-badge-spin 22s linear infinite',
    coreW: 132,
    coreH: 144,
    coreBg: 'linear-gradient(165deg, oklch(0.5 0.16 160) 0%, oklch(0.18 0.07 168) 100%)',
    coreInset: 'inset 0 3px 18px oklch(0.98 0.14 165 / 0.4)',
    numeral: 'V',
    numeralSize: 40,
    numeralColor: 'oklch(0.98 0.09 168)',
    numeralShadow: '0 0 18px oklch(0.9 0.17 165 / 0.9)',
    pipOn: 'oklch(0.94 0.16 168)',
    pipOff: 'oklch(0.3 0.04 168)',
    pipOffBorder: 'oklch(0.55 0.1 168)',
    pipSize: 11,
    pipGlow: '0 0 10px oklch(0.9 0.16 168 / 0.8)',
    titleGradient: 'linear-gradient(180deg, #fff 0%, oklch(0.9 0.17 166) 100%)',
    titleSize: 27,
    chipBg: 'oklch(0.32 0.09 165)',
    chipBorder: 'oklch(0.68 0.15 165)',
    chipColor: 'oklch(0.94 0.15 166)',
    bodyColor: 'oklch(0.8 0.04 165)'
  }
];

const KEYFRAMES = `
@keyframes om-badge-spin { to { transform: rotate(360deg); } }
@keyframes om-badge-pulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@keyframes om-badge-shine {
  0%, 8% { transform: translateX(-140%) rotate(10deg); opacity: 0; }
  16% { opacity: .95; }
  38%, 100% { transform: translateX(240%) rotate(10deg); opacity: 0; }
}
`;

const SERIF = 'Cinzel, Georgia, serif';
const SANS = 'Manrope, system-ui, sans-serif';
const SHIELD = 'polygon(50% 0%, 100% 18%, 100% 66%, 50% 100%, 0% 66%, 0% 18%)';

/** Medali saja — dipakai untuk avatar frame, list item, pill, dsb. */
export function Medal({ tier, scale = 1 }: { tier: Tier; scale?: number }) {
  const s = tier.medalSize * scale;
  return (
    <div
      style={{
        position: 'relative',
        width: s,
        height: s,
        display: 'grid',
        placeItems: 'center'
      }}
    >
      <style>{KEYFRAMES}</style>
      {tier.guideBorder && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: tier.guideBorder
          }}
        />
      )}
      {tier.dashBorder && (
        <div
          style={{
            position: 'absolute',
            inset: 5 * scale,
            borderRadius: '50%',
            border: tier.dashBorder,
            animation: tier.dashSpin
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          inset: tier.ringInset * scale,
          borderRadius: '50%',
          background: tier.ringConic,
          padding: tier.ringPad * scale,
          boxShadow: tier.ringShadow
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: tier.coreW * scale,
          height: tier.coreH * scale,
          clipPath: SHIELD,
          background: tier.coreBg,
          display: 'grid',
          placeItems: 'center',
          boxShadow: tier.coreInset
        }}
      >
        <span
          style={{
            fontFamily: SERIF,
            fontWeight: 900,
            fontSize: tier.numeralSize * scale,
            color: tier.numeralColor,
            textShadow: tier.numeralShadow,
            lineHeight: 1
          }}
        >
          {tier.numeral}
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          overflow: 'hidden',
          pointerEvents: 'none'
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '-30%',
            left: 0,
            width: '22%',
            height: '160%',
            background:
              'linear-gradient(100deg, transparent 0%, oklch(1 0 0 / 0.75) 45%, oklch(1 0 0 / 0.95) 50%, oklch(1 0 0 / 0.75) 55%, transparent 100%)',
            filter: 'blur(1.5px)',
            animation: 'om-badge-shine 3.6s ease-in-out infinite'
          }}
        />
      </div>
    </div>
  );
}

function Pips({ tier }: { tier: Tier }) {
  return (
    <div style={{ display: 'flex', gap: 7 }}>
      {Array.from({ length: 5 }).map((_, i) => {
        const on = i < tier.stars;
        return (
          <div
            key={i}
            style={{
              width: tier.pipSize,
              height: tier.pipSize,
              transform: 'rotate(45deg)',
              background: on ? tier.pipOn : tier.pipOff,
              border: on ? undefined : `1px solid ${tier.pipOffBorder}`,
              boxShadow: on ? tier.pipGlow : undefined
            }}
          />
        );
      })}
    </div>
  );
}

export function RankBadge({ tier, medalOnly = false }: { tier: Tier; medalOnly?: boolean }) {
  if (medalOnly) return <Medal tier={tier} />;
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 22,
        padding: '44px 26px 30px',
        background: tier.cardBg,
        border: `1px solid ${tier.cardBorder}`,
        boxShadow: tier.cardShadow,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 22,
        overflow: 'hidden',
        fontFamily: SANS
      }}
    >
      <style>{KEYFRAMES}</style>
      <div
        style={{
          position: 'absolute',
          top: -(tier.haloSize * 0.27),
          left: '50%',
          transform: 'translateX(-50%)',
          width: tier.haloSize,
          height: tier.haloSize,
          borderRadius: '50%',
          background: tier.halo,
          pointerEvents: 'none',
          animation: tier.haloPulse ? 'om-badge-pulse 5s ease-in-out infinite' : undefined
        }}
      />
      {tier.tag && (
        <div
          style={{
            position: 'absolute',
            top: 14,
            right: 16,
            padding: '5px 11px',
            borderRadius: 6,
            background: tier.pipOn,
            color: 'oklch(0.2 0.06 165)',
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: '0.16em',
            textTransform: 'uppercase'
          }}
        >
          {tier.tag}
        </div>
      )}
      <Medal tier={tier} />
      <Pips tier={tier} />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12
        }}
      >
        <h2
          style={{
            margin: 0,
            fontFamily: SERIF,
            fontWeight: 900,
            fontSize: tier.titleSize,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            ...(tier.titleGradient
              ? {
                  background: tier.titleGradient,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent'
                }
              : { color: tier.titleColor })
          }}
        >
          {tier.name}
        </h2>
        <div
          style={{
            padding: '6px 16px',
            borderRadius: 999,
            background: tier.chipBg,
            border: `1px solid ${tier.chipBorder}`,
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: tier.chipColor
          }}
        >
          {tier.points}
        </div>
        <p
          style={{
            margin: '4px 0 0',
            fontSize: 14,
            lineHeight: 1.7,
            color: tier.bodyColor,
            textWrap: 'pretty'
          }}
        >
          {tier.description}
        </p>
      </div>
    </div>
  );
}

/** Helper: tentukan tingkat dari jumlah poin anggota. */
export function tierForPoints(points: number): Tier {
  return [...TIERS].reverse().find((t) => points >= t.minPoints) ?? TIERS[0];
}

export default function RankBadges({ tiers = TIERS }: { tiers?: Tier[] }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: 28,
        alignItems: 'start'
      }}
    >
      {tiers.map((t) => (
        <RankBadge key={t.id} tier={t} />
      ))}
    </div>
  );
}
