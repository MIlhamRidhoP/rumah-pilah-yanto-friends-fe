'use client';

import * as React from 'react';
import Link from 'next/link';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { formatNumber } from '@/lib/format';
import { labelStatusPeta, labelTierPeta, nadaTitik, type NadaPenanda, type TitikKomunitas } from './peta-komunitas';

/* Isi peta (Leaflet menyentuh `window`): hanya dimuat lewat dynamic(ssr:false) dari peta-komunitas.tsx. */

// Kelas Tailwind harus tertulis utuh agar ikut dipindai.
const kelasPenanda: Record<NadaPenanda, string> = {
  baik: 'bg-hutan-700',
  perhatian: 'bg-kuning-500',
  bahaya: 'bg-bahaya-600',
  nonaktif: 'bg-tinta-500'
};

function ikon(nada: NadaPenanda) {
  return L.divIcon({
    className: '',
    html: `<span class="block h-5 w-5 rounded-full border-2 border-white shadow-r1-dialog ${kelasPenanda[nada]}"></span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12]
  });
}

/** Geser peta ke penanda yang dipilih di daftar. */
function KeTerpilih({ titik, terpilihId }: { titik: { id: string; lat: number; lng: number }[]; terpilihId: string | null }) {
  const peta = useMap();
  React.useEffect(() => {
    const t = titik.find((x) => x.id === terpilihId);
    if (t) peta.flyTo([t.lat, t.lng], Math.max(peta.getZoom(), 14), { duration: 0.6 });
  }, [peta, titik, terpilihId]);
  return null;
}

function PasKeTitik({ titik }: { titik: { lat: number; lng: number }[] }) {
  const peta = useMap();
  React.useEffect(() => {
    if (titik.length === 0) return;
    if (titik.length === 1) {
      peta.setView([titik[0].lat, titik[0].lng], 13);
      return;
    }
    peta.fitBounds(
      titik.map((t) => [t.lat, t.lng] as [number, number]),
      { padding: [32, 32], maxZoom: 14 }
    );
  }, [peta, titik]);
  return null;
}

export default function PetaKomunitasIsi({ titik, tinggi, terpilihId, href }: { titik: (TitikKomunitas & { lat: number; lng: number })[]; tinggi: number; terpilihId: string | null; href: (id: string) => string }) {
  return (
    <MapContainer center={[-2.5, 118]} zoom={5} scrollWheelZoom style={{ height: tinggi, width: '100%' }} className="rounded-r1-20">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <PasKeTitik titik={titik} />
      <KeTerpilih titik={titik} terpilihId={terpilihId} />
      {titik.map((t) => (
        <Marker key={t.id} position={[t.lat, t.lng]} icon={ikon(nadaTitik(t))} title={t.name} alt={`${t.name}, ${labelStatusPeta(t.status)}`}>
          <Popup>
            <div className="flex min-w-[180px] flex-col gap-1 font-r1 text-tinta-900">
              <p className="text-sm font-bold text-hutan-900">{t.name}</p>
              <p className="text-xs">Sampah: {formatNumber(Math.round(t.kgPeriode * 10) / 10)} kg ({labelTierPeta(t.tier)})</p>
              <p className="text-xs">Anggota: {formatNumber(t.anggota)}</p>
              <p className="text-xs">Status: {labelStatusPeta(t.status)}</p>
              <Link href={href(t.id)} className="mt-1 text-xs font-semibold text-hutan-700 underline">
                Lihat detail
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
