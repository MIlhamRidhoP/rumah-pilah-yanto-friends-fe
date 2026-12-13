'use client';

/**
 * CommunityBadges — lambang komunitas sampah (5 tingkat kolektif).
 *   import CommunityBadges, { CommunityBadge, CommunityMedal, COMMUNITY_TIERS, communityTierForPoints } from '@/components/badges/community-badges';
 *   <CommunityBadges />                                   // grid 5 lambang lengkap
 *   <CommunityBadge tier={COMMUNITY_TIERS[2]} />           // satu lambang saja
 *   <CommunityMedal tier={communityTierForPoints(pts)} scale={0.2} /> // hanya lambang kecil (header, list, dsb.)
 *
 * Struktur visual mengikuti bahasa desain RankBadges (cincin berputar, kilau, halo)
 * ditambah ikon globe di tengah perisai (mengikuti referensi badge-komunitas-globe)
 * supaya berbeda dari lambang perorangan, dan animasi mengambang halus pada kartu penuh.
 */

import * as React from 'react';

export type CommunityTier = {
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
  iconColor: string;
  iconGlow?: string;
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

export const COMMUNITY_TIERS: CommunityTier[] = [
  {
    id: 'rintisan',
    name: 'Rintisan',
    points: 'Min. 0 poin',
    minPoints: 0,
    description: 'Baru terbentuk. Kumpulkan anggota dan lakukan setoran pertama bersama.',
    stars: 1,
    cardBg: 'linear-gradient(180deg, oklch(0.24 0.015 110) 0%, oklch(0.14 0.01 110) 100%)',
    cardBorder: 'oklch(0.34 0.015 110)',
    halo: 'radial-gradient(circle, oklch(0.78 0.02 110 / 0.26) 0%, transparent 68%)',
    haloSize: 260,
    medalSize: 190,
    ringConic:
      'conic-gradient(from 0deg, oklch(0.86 0.015 110), oklch(0.5 0.015 110), oklch(0.94 0.015 110), oklch(0.45 0.015 110), oklch(0.86 0.015 110))',
    ringInset: 26,
    ringPad: 5,
    ringShadow: '0 8px 24px oklch(0.1 0.015 110 / 0.7)',
    guideBorder: '1px solid oklch(0.55 0.02 110 / 0.5)',
    coreW: 118,
    coreH: 128,
    coreBg: 'linear-gradient(165deg, oklch(0.6 0.02 110) 0%, oklch(0.38 0.015 110) 100%)',
    coreInset: 'inset 0 2px 10px oklch(0.95 0.015 110 / 0.35)',
    numeral: 'I',
    numeralSize: 28,
    numeralColor: 'oklch(0.98 0.01 110)',
    numeralShadow: '0 2px 6px oklch(0.2 0.02 110 / 0.8)',
    iconColor: 'oklch(0.95 0.015 110)',
    pipOn: 'oklch(0.9 0.015 110)',
    pipOff: 'oklch(0.3 0.01 110)',
    pipOffBorder: 'oklch(0.45 0.01 110)',
    pipSize: 9,
    titleColor: 'oklch(0.95 0.015 110)',
    titleSize: 25,
    chipBg: 'oklch(0.28 0.015 110)',
    chipBorder: 'oklch(0.42 0.015 110)',
    chipColor: 'oklch(0.88 0.015 110)',
    bodyColor: 'oklch(0.72 0.01 110)'
  },
  {
    id: 'berkembang',
    name: 'Berkembang',
    points: 'Min. 10.000 poin',
    minPoints: 10000,
    description: 'Setoran sudah rutin dan jumlah anggota aktif terus bertambah.',
    stars: 2,
    cardBg: 'linear-gradient(180deg, oklch(0.24 0.05 65) 0%, oklch(0.13 0.03 65) 100%)',
    cardBorder: 'oklch(0.38 0.06 65)',
    halo: 'radial-gradient(circle, oklch(0.72 0.12 65 / 0.3) 0%, transparent 68%)',
    haloSize: 260,
    medalSize: 190,
    ringConic:
      'conic-gradient(from 20deg, oklch(0.83 0.11 75), oklch(0.5 0.1 55), oklch(0.9 0.09 80), oklch(0.45 0.09 50), oklch(0.83 0.11 75))',
    ringInset: 26,
    ringPad: 5,
    ringShadow: '0 8px 26px oklch(0.12 0.04 60 / 0.75)',
    guideBorder: '1px solid oklch(0.6 0.09 65 / 0.55)',
    coreW: 118,
    coreH: 128,
    coreBg: 'linear-gradient(165deg, oklch(0.55 0.1 60) 0%, oklch(0.32 0.07 55) 100%)',
    coreInset: 'inset 0 2px 10px oklch(0.95 0.06 65 / 0.3)',
    numeral: 'II',
    numeralSize: 26,
    numeralColor: 'oklch(0.97 0.05 80)',
    numeralShadow: '0 2px 6px oklch(0.2 0.05 60 / 0.85)',
    iconColor: 'oklch(0.95 0.08 80)',
    pipOn: 'oklch(0.86 0.12 75)',
    pipOff: 'oklch(0.3 0.02 70)',
    pipOffBorder: 'oklch(0.48 0.04 70)',
    pipSize: 9,
    titleColor: 'oklch(0.94 0.06 80)',
    titleSize: 25,
    chipBg: 'oklch(0.3 0.04 65)',
    chipBorder: 'oklch(0.5 0.07 65)',
    chipColor: 'oklch(0.9 0.09 78)',
    bodyColor: 'oklch(0.74 0.02 90)'
  },
  {
    id: 'tangguh',
    name: 'Tangguh',
    points: 'Min. 30.000 poin',
    minPoints: 30000,
    description: 'Pengelolaan sampah stabil dan dampaknya terasa di lingkungan sekitar.',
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
    dashSpin: 'ck-badge-spin 26s linear infinite',
    coreW: 124,
    coreH: 134,
    coreBg: 'linear-gradient(165deg, oklch(0.52 0.15 150) 0%, oklch(0.26 0.09 152) 100%)',
    coreInset: 'inset 0 2px 12px oklch(0.95 0.1 150 / 0.35)',
    numeral: 'III',
    numeralSize: 23,
    numeralColor: 'oklch(0.97 0.06 150)',
    numeralShadow: '0 2px 8px oklch(0.15 0.06 150 / 0.9)',
    iconColor: 'oklch(0.96 0.09 150)',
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
    id: 'teladan',
    name: 'Teladan',
    points: 'Min. 75.000 poin',
    minPoints: 75000,
    description: 'Menjadi rujukan komunitas lain, dengan partisipasi anggota yang tinggi.',
    stars: 4,
    tag: 'Unggulan',
    cardBg: 'linear-gradient(180deg, oklch(0.26 0.06 95) 0%, oklch(0.12 0.03 100) 100%)',
    cardBorder: 'oklch(0.48 0.1 95)',
    halo: 'radial-gradient(circle, oklch(0.85 0.15 95 / 0.3) 0%, transparent 66%)',
    haloSize: 300,
    haloPulse: true,
    medalSize: 196,
    ringConic:
      'conic-gradient(from 60deg, oklch(0.95 0.14 100), oklch(0.55 0.12 80), oklch(0.98 0.1 105), oklch(0.5 0.11 75), oklch(0.95 0.14 100))',
    ringInset: 22,
    ringPad: 7,
    ringShadow: '0 12px 34px oklch(0.2 0.08 95 / 0.8)',
    guideBorder: '1px solid oklch(0.7 0.13 95 / 0.4)',
    dashBorder: '1px dashed oklch(0.75 0.14 95 / 0.5)',
    dashSpin: 'ck-badge-spin 34s linear infinite reverse',
    coreW: 126,
    coreH: 138,
    coreBg: 'linear-gradient(165deg, oklch(0.5 0.13 90) 0%, oklch(0.22 0.07 95) 100%)',
    coreInset: 'inset 0 2px 14px oklch(0.95 0.12 100 / 0.35)',
    numeral: 'IV',
    numeralSize: 23,
    numeralColor: 'oklch(0.95 0.13 100)',
    numeralShadow: '0 2px 8px oklch(0.15 0.05 95 / 0.9)',
    iconColor: 'oklch(0.96 0.14 98)',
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
    id: 'lestari',
    name: 'Lestari',
    points: 'Min. 150.000 poin',
    minPoints: 150000,
    description: 'Tingkat tertinggi. Pengelolaan sampah berjalan mandiri dan berkelanjutan.',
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
    dashSpin: 'ck-badge-spin 22s linear infinite',
    coreW: 132,
    coreH: 144,
    coreBg: 'linear-gradient(165deg, oklch(0.5 0.16 160) 0%, oklch(0.18 0.07 168) 100%)',
    coreInset: 'inset 0 3px 18px oklch(0.98 0.14 165 / 0.4)',
    numeral: 'V',
    numeralSize: 27,
    numeralColor: 'oklch(0.98 0.09 168)',
    numeralShadow: '0 0 18px oklch(0.9 0.17 165 / 0.9)',
    iconColor: 'oklch(0.98 0.12 168)',
    iconGlow: '0 0 10px oklch(0.9 0.16 168 / 0.8)',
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
@keyframes ck-badge-spin { to { transform: rotate(360deg); } }
@keyframes ck-badge-pulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@keyframes ck-badge-shine {
  0%, 8% { transform: translateX(-140%) rotate(10deg); opacity: 0; }
  16% { opacity: .95; }
  38%, 100% { transform: translateX(240%) rotate(10deg); opacity: 0; }
}
`;

const SERIF = 'Cinzel, Georgia, serif';
const SANS = 'Manrope, system-ui, sans-serif';
const SHIELD = 'polygon(50% 0%, 100% 18%, 100% 66%, 50% 100%, 0% 66%, 0% 18%)';

// Globe diameter grows with tier (1-5 stars), mirroring the badge-komunitas-globe reference.
const GLOBE_SIZE_BY_STARS = [40, 42, 46, 50, 54];
// Accent-dot positions around the globe, added in this order as the tier's star count grows.
const GLOBE_DOT_SLOTS = [
  { top: '4%', left: '8%' },
  { bottom: '6%', right: '4%' },
  { top: '12%', right: '-2%' },
  { bottom: '2%', left: '2%' },
  { top: '-4%', left: '50%', transform: 'translateX(-50%)' }
];

/** Ikon dunia di tengah perisai — cincin, garis khatulistiwa, meridian, dan orbit/aksen yang bertambah seiring tingkat. */
function Globe({ tier, scale }: { tier: CommunityTier; scale: number }) {
  const size = GLOBE_SIZE_BY_STARS[tier.stars - 1] * scale;
  const hasOrbit = tier.stars >= 3;
  const meridians = tier.stars >= 4 ? 2 : 1;
  const dots = tier.stars;
  const stroke = tier.iconColor;

  return (
    <div style={{ position: 'relative', width: size * 1.9, height: size * 1.15, display: 'grid', placeItems: 'center' }}>
      {hasOrbit && (
        <div
          style={{
            position: 'absolute',
            width: size * 1.9,
            height: size * 0.82,
            borderRadius: '50%',
            border: `${1.5 * scale}px solid ${stroke}`,
            opacity: 0.55,
            transform: 'rotate(-18deg)'
          }}
        />
      )}
      <div
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: '50%',
          border: `${2 * scale}px solid ${stroke}`,
          filter: tier.iconGlow ? `drop-shadow(${tier.iconGlow})` : undefined
        }}
      >
        <div style={{ position: 'absolute', left: -1, right: -1, top: '50%', height: 1.5 * scale, background: stroke }} />
        {Array.from({ length: meridians }).map((_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: -1,
              bottom: -1,
              left: '50%',
              transform: 'translateX(-50%)',
              width: size * (meridians === 1 ? 0.44 : i === 0 ? 0.46 : 0.86),
              borderRadius: '50%',
              border: `${1.5 * scale}px solid ${stroke}`
            }}
          />
        ))}
      </div>
      {GLOBE_DOT_SLOTS.slice(0, dots).map((slot, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            width: 8 * scale,
            height: 8 * scale,
            borderRadius: '50%',
            background: stroke,
            boxShadow: tier.iconGlow,
            ...slot
          }}
        />
      ))}
    </div>
  );
}

/** Lambang saja — dipakai untuk header komunitas, list, avatar frame, dsb. */
export function CommunityMedal({ tier, scale = 1 }: { tier: CommunityTier; scale?: number }) {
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
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4 * scale,
          boxShadow: tier.coreInset
        }}
      >
        <Globe tier={tier} scale={scale} />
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
            animation: 'ck-badge-shine 3.6s ease-in-out infinite'
          }}
        />
      </div>
    </div>
  );
}

function Pips({ tier }: { tier: CommunityTier }) {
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

export function CommunityBadge({
  tier,
  medalOnly = false,
  medalScale = 1
}: {
  tier: CommunityTier;
  medalOnly?: boolean;
  medalScale?: number;
}) {
  if (medalOnly) return <CommunityMedal tier={tier} scale={medalScale} />;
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
          animation: tier.haloPulse ? 'ck-badge-pulse 5s ease-in-out infinite' : undefined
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
      <CommunityMedal tier={tier} scale={medalScale} />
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

/** Helper: tentukan tingkat lambang dari jumlah poin kolektif komunitas. */
export function communityTierForPoints(points: number): CommunityTier {
  return [...COMMUNITY_TIERS].reverse().find((t) => points >= t.minPoints) ?? COMMUNITY_TIERS[0];
}

export default function CommunityBadges({ tiers = COMMUNITY_TIERS }: { tiers?: CommunityTier[] }) {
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
        <CommunityBadge key={t.id} tier={t} />
      ))}
    </div>
  );
}
