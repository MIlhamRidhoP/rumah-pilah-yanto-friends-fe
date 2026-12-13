'use client';

import { useState } from 'react';
import { Recycle } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Progress } from '@/components/ui/progress';
import { LineDirection, UnitOfMeasure } from '@green-community/types';
import type { WasteTypeConfig } from '@/lib/waste-types';
import { ChipOption, FormFooter, FormHero, FormSection, WeightField } from './form-shared';
import { usePointRules } from '@/hooks/use-point-rules';
import { pointsForWeight } from '@/lib/points';
import { useCreateTransaction } from './use-create-transaction';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { formatKg, formatRupiah } from '@/lib/format';

const BENTUK_OPTIONS = [
  { value: 'Cacahan', hint: 'Mesh 5–10 mm' },
  { value: 'Flake', hint: 'Halus 1–3 mm' },
  { value: 'Pellet', hint: 'Butir leleh' }
];
const WARNA_OPTIONS = [
  { value: 'Bening', swatch: '#F4F7F3' },
  { value: 'Putih', swatch: '#FFFFFF' },
  { value: 'Hitam', swatch: '#1F2A24' },
  { value: 'Campur', swatch: 'linear-gradient(135deg,#D14343,#4A8FE7,#F1A73A)' }
];
const DISTRIBUSI_OPTIONS = [
  { value: 'PT Daur Plastik Nusantara', hint: 'Pabrik · Rp 9.5k/kg', pricePerKg: 9500 },
  { value: 'Stok Internal Komunitas', hint: 'Disimpan · jual saat harga naik', pricePerKg: 0 },
  { value: 'Komunitas Mawar Hijau (Mitra)', hint: 'Konsinyasi · barter dengan kompos', pricePerKg: 0 }
];

export function BijihForm({ config, komunitasId }: { config: WasteTypeConfig; komunitasId: string }) {
  const [pet, setPet] = useState(14.5);
  const [hdpe, setHdpe] = useState(6.5);
  const [pp, setPp] = useState(3.0);
  const [output, setOutput] = useState(18.2);
  const [bentuk, setBentuk] = useState('Cacahan');
  const [warna, setWarna] = useState('Bening');
  const [distribusi, setDistribusi] = useState(DISTRIBUSI_OPTIONS[0].value);
  const createTransaction = useCreateTransaction();

  const totalInput = pet + hdpe + pp;
  const yieldPct = totalInput > 0 ? Math.round((output / totalInput) * 100) : 0;
  const targetReached = yieldPct >= 70;
  const dist = DISTRIBUSI_OPTIONS.find((d) => d.value === distribusi) ?? DISTRIBUSI_OPTIONS[0];
  const revenue = Math.round(output * dist.pricePerKg);
  const co2 = Math.round(output * 2.1 * 10) / 10;
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const estimatedPoints = output > 0 ? pointsForWeight(output, pointsPerKg) + keaktifanPoints : 0;

  // UX13: konfirmasi sebelum menyimpan, pola sama dengan Catat Setoran Petugas.
  const confirm = useConfirm();
  async function handleSubmit() {
    const { confirmed } = await confirm({
      title: 'Simpan batch ini?',
      description: `Output ${formatKg(output)} kg · ± ${estimatedPoints} poin`,
      confirmLabel: 'Ya, Simpan'
    });
    if (!confirmed) return;
    createTransaction.mutate({
      komunitasId,
      wasteType: config.wasteType,
      totalWeightKg: output,
      metadata: { bentukOutput: bentuk, warnaDominan: warna, tujuanDistribusi: distribusi, yieldPct, estimasiRevenue: revenue, estimasiCO2Kg: co2 },
      lines: [
        { material: 'PET', qty: pet, uom: UnitOfMeasure.KG, unitPrice: 0, direction: LineDirection.INPUT },
        { material: 'HDPE', qty: hdpe, uom: UnitOfMeasure.KG, unitPrice: 0, direction: LineDirection.INPUT },
        { material: 'PP', qty: pp, uom: UnitOfMeasure.KG, unitPrice: 0, direction: LineDirection.INPUT },
        { material: `Bijih Plastik (${bentuk})`, qty: output, uom: UnitOfMeasure.KG, unitPrice: dist.pricePerKg, direction: LineDirection.OUTPUT }
      ]
    });
  }

  return (
    <div>
      <AppBar title={config.name} subtitle="Operasi internal" />
      <div className="p-4">
        <FormHero label="Batch produksi baru" icon={<Recycle className="h-5 w-5" />} colorClass={config.colorClass} />
        <FormSection step={1} title="Bahan Baku (Input)">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-sm font-semibold text-ink-2">PET</span>
              <WeightField value={pet} onChange={setPet} />
            </div>
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-sm font-semibold text-ink-2">HDPE</span>
              <WeightField value={hdpe} onChange={setHdpe} />
            </div>
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-sm font-semibold text-ink-2">PP</span>
              <WeightField value={pp} onChange={setPp} />
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2 text-sm">
              <span className="font-semibold text-ink-2">Total bahan baku</span>
              <span className="font-bold text-ink">{formatKg(totalInput)} kg</span>
            </div>
          </div>
        </FormSection>

        <FormSection step={2} title="Hasil Produksi (Output)">
          <WeightField value={output} onChange={setOutput} />
          <p className="mt-2 text-xs text-muted">Selisih = susut akibat air, kotoran, dan label yang terbuang saat cuci-cacah.</p>
        </FormSection>

        <div className="mb-4 rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="font-display text-sm font-bold text-ink">Yield Rate Batch</h4>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${targetReached ? 'bg-organic-soft text-organic' : 'bg-danger-soft text-danger'}`}>
              {targetReached ? 'Target tercapai' : 'Di bawah target'}
            </span>
          </div>
          <div className="mb-2 text-3xl font-extrabold text-ink">{yieldPct}%</div>
          <Progress value={yieldPct} />
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>0%</span>
            <span>Target 70%</span>
            <span>100%</span>
          </div>
        </div>

        <FormSection step={3} title="Bentuk Output">
          <div className="flex flex-wrap gap-2">
            {BENTUK_OPTIONS.map((b) => (
              <ChipOption key={b.value} active={bentuk === b.value} onClick={() => setBentuk(b.value)}>
                {b.value}
              </ChipOption>
            ))}
          </div>
        </FormSection>

        <FormSection step={4} title="Warna Dominan">
          <div className="flex gap-3">
            {WARNA_OPTIONS.map((w) => (
              <button key={w.value} type="button" onClick={() => setWarna(w.value)} className="flex flex-col items-center gap-1">
                <span
                  className={`h-8 w-8 rounded-full border-2 ${warna === w.value ? 'border-primary' : 'border-border'}`}
                  style={{ background: w.swatch }}
                />
                <span className="text-[11px] text-ink-2">{w.value}</span>
              </button>
            ))}
          </div>
        </FormSection>

        <FormSection step={5} title="Tujuan Distribusi">
          <div className="flex flex-col gap-2">
            {DISTRIBUSI_OPTIONS.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setDistribusi(d.value)}
                className={`rounded-sm border p-3 text-left ${distribusi === d.value ? 'border-primary bg-primary-50' : 'border-border bg-card'}`}
              >
                <div className="text-sm font-bold text-ink">{d.value}</div>
                <div className="text-xs text-muted">{d.hint}</div>
              </button>
            ))}
          </div>
        </FormSection>

        <div className="mb-4 rounded-lg bg-primary-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-primary">Estimasi Pendapatan</div>
              <div className="text-lg font-extrabold text-primary">Rp {formatRupiah(revenue)}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted">Karbon Tertangkap</div>
              <div className="text-lg font-extrabold text-gold-deep">{co2} kg CO₂e</div>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-primary/20 pt-2">
            <span className="text-xs text-muted">Estimasi Poin</span>
            <span className="text-sm font-extrabold text-gold-deep">{estimatedPoints} poin</span>
          </div>
        </div>

        <FormFooter
          onSubmit={handleSubmit}
          disabled={createTransaction.isLocked}
          label={createTransaction.isPending ? 'Menyimpan...' : createTransaction.isSuccess ? 'Tersimpan' : 'Tutup Batch'}
        />
      </div>
    </div>
  );
}
