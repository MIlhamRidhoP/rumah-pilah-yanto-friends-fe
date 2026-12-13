'use client';

import { useMemo, useState } from 'react';
import { Recycle } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Textarea } from '@/components/ui/textarea';
import { LineDirection, UnitOfMeasure } from '@green-community/types';
import type { WasteTypeConfig } from '@/lib/waste-types';
import type { ScannedMember } from '@/lib/scan-handoff';
import { AnggotaSelect, FormFooter, FormHero, FormSection, WeightField } from './form-shared';
import { useCreateTransaction } from './use-create-transaction';
import { rewardPreview } from '@/components/payout/cash-payout-row';
import { usePointRules } from '@/hooks/use-point-rules';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { formatKg, formatRupiah } from '@/lib/format';

const HERO_LABEL: Record<string, string> = {
  CAMPUR: 'Lot pemilahan baru',
  INSENERATOR: 'Batch pembakaran baru'
};

interface OutputLine {
  key: string;
  label: string;
  value: number;
}

// A new batch always starts from empty inputs — pre-filling weights makes the form look
// already valid (a phantom total, an active save button) before the operator types anything
// (QA BUG-106, same pattern fixed for the Organik form).
const OUTPUT_LINES: Record<string, { key: string; label: string }[]> = {
  CAMPUR: [
    { key: 'plastik', label: 'Plastik' },
    { key: 'organik', label: 'Organik' },
    { key: 'besi', label: 'Besi' }
  ],
  INSENERATOR: [
    { key: 'karbon', label: 'Karbon Aktif' },
    { key: 'abu', label: 'Abu Residu' }
  ]
};

/** Rp/kg used to value sorted output for the Pembagian Hasil card; mirrors the price scale seeded for the waste catalog. */
const PRICE_PER_KG: Record<string, Record<string, number>> = {
  CAMPUR: { plastik: 1500, organik: 300, besi: 3000 },
  INSENERATOR: { karbon: 4000, abu: 0 }
};

export function BalanceForm({
  config,
  komunitasId,
  initialAnggota
}: {
  config: WasteTypeConfig;
  komunitasId: string;
  initialAnggota?: ScannedMember | null;
}) {
  const template = OUTPUT_LINES[config.wasteType] ?? OUTPUT_LINES.CAMPUR;
  const prices = PRICE_PER_KG[config.wasteType] ?? {};
  const [lines, setLines] = useState<OutputLine[]>(template.map((t) => ({ key: t.key, label: t.label, value: 0 })));
  const [anggotaId, setAnggotaId] = useState<string | null>(initialAnggota?.membershipId ?? null);
  const [anggotaName, setAnggotaName] = useState<string | null>(initialAnggota?.name ?? null);
  const [notes, setNotes] = useState('');

  const totalOutput = useMemo(() => lines.reduce((sum, l) => sum + l.value, 0), [lines]);
  const totalValue = lines.reduce((sum, l) => sum + l.value * (prices[l.key] ?? 0), 0);
  const komunitasDetail = useKomunitasDetail(komunitasId);
  const { pointsPerKg, keaktifanPoints } = usePointRules();
  const preview = rewardPreview(komunitasDetail.data?.rewardDisplay, totalOutput, totalValue, pointsPerKg, keaktifanPoints);
  const createTransaction = useCreateTransaction();

  function updateLine(key: string, value: number) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, value } : l)));
  }

  // UX13: konfirmasi sebelum menyimpan, pola sama dengan Catat Setoran Petugas.
  const confirm = useConfirm();
  async function handleSubmit() {
    if (totalOutput <= 0) return;
    const { confirmed } = await confirm({
      title: 'Simpan setoran ini?',
      description: `${anggotaName ? `${anggotaName} · ` : ''}${formatKg(totalOutput)} kg · ${preview.value}`,
      confirmLabel: 'Ya, Simpan'
    });
    if (!confirmed) return;
    createTransaction.mutate({
      komunitasId,
      anggotaMembershipId: anggotaId ?? undefined,
      wasteType: config.wasteType,
      notes: notes || undefined,
      totalWeightKg: totalOutput,
      lines: [
        { material: `${config.name} (input)`, qty: totalOutput, uom: UnitOfMeasure.KG, unitPrice: 0, direction: LineDirection.INPUT },
        ...lines.map((l) => ({
          material: l.label,
          qty: l.value,
          uom: UnitOfMeasure.KG,
          unitPrice: prices[l.key] ?? 0,
          direction: LineDirection.OUTPUT
        }))
      ]
    });
  }

  const showAnggota = config.wasteType !== 'INSENERATOR';

  return (
    <div>
      <AppBar title={config.name} subtitle={config.description} />
      <div className="p-4">
        <FormHero label={HERO_LABEL[config.wasteType] ?? 'Pendataan baru'} icon={<Recycle className="h-5 w-5" />} colorClass={config.colorClass} />
        <FormSection step={1} title="Berat Input">
          <div className="flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-3">
            <span className="w-full text-2xl font-extrabold text-ink">{formatKg(totalOutput)}</span>
            <span className="text-sm font-semibold text-muted">kg</span>
          </div>
          <p className="mt-2 text-xs text-muted">Otomatis mengikuti total berat output di bawah.</p>
        </FormSection>

        {showAnggota ? (
          <FormSection step={2} title="Anggota (opsional)">
            <AnggotaSelect
              komunitasId={komunitasId}
              value={anggotaId}
              onChange={(id, name) => {
                setAnggotaId(id);
                setAnggotaName(name);
              }}
              initialGuest={initialAnggota?.isGuest ? initialAnggota : undefined}
            />
          </FormSection>
        ) : null}

        <FormSection step={showAnggota ? 3 : 2} title="Output Terpilah">
          <div className="flex flex-col gap-3">
            {lines.map((line) => (
              <div key={line.key} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-sm font-semibold text-ink-2">{line.label}</span>
                <WeightField value={line.value} onChange={(v) => updateLine(line.key, v)} />
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
              <span className="font-semibold text-ink-2">Total output</span>
              <span className="font-bold text-ink">{formatKg(totalOutput)} kg</span>
            </div>
          </div>
        </FormSection>

        <div className="mb-4 flex items-center justify-between rounded-lg bg-primary-50 p-4">
          <div>
            <div className="text-xs font-semibold text-primary">Estimasi Nilai</div>
            <div className="text-lg font-extrabold text-primary">Rp {formatRupiah(totalValue)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted">{preview.label}</div>
            <div className="text-lg font-extrabold text-gold-deep">{preview.value}</div>
          </div>
        </div>

        <FormSection step={showAnggota ? 4 : 3} title="Catatan">
          <Textarea value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan tambahan (opsional)" />
        </FormSection>

        {anggotaName ? <p className="mb-3 text-xs text-muted">Disetor oleh: {anggotaName}</p> : null}

        <FormFooter
          onSubmit={handleSubmit}
          disabled={createTransaction.isLocked || totalOutput <= 0}
          label={createTransaction.isPending ? 'Menyimpan...' : createTransaction.isSuccess ? 'Tersimpan' : 'Simpan'}
        />
      </div>
    </div>
  );
}
