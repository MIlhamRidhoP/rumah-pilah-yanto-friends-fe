'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useApi } from '@/hooks/use-api';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { usePointRules } from '@/hooks/use-point-rules';
import { ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isSuperAdminUser, type PointRules } from '@green-community/types';

/** Parses a text field as a non-negative integer, or null while the field is empty/invalid. */
function parseWhole(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

/**
 * Platform-wide rules for how anggota earn points — per kg deposited, per transaction
 * ("keaktifan"), and per event joined. Applies to every komunitas.
 */
export function PointRulesCard() {
  const { data: session } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const rules = usePointRules();
  const confirm = useConfirm();
  // Keputusan tim No. 23: hanya Super Admin yang boleh mengubah aturan poin platform; Admin Wilayah baca saja.
  const canEdit = isSuperAdminUser(session?.user);
  // C08: sebelum aturan server termuat, kolom berisi nilai bawaan; menyimpan dalam keadaan itu menimpa kolom lain. Form dikunci.
  const locked = !rules.isLoaded || !canEdit;
  const [draft, setDraft] = useState<{ pointsPerKg: string; keaktifanPoints: string; eventPoints: string } | null>(null);

  const pointsPerKg = draft?.pointsPerKg ?? String(rules.pointsPerKg);
  const keaktifanPoints = draft?.keaktifanPoints ?? String(rules.keaktifanPoints);
  const eventPoints = draft?.eventPoints ?? String(rules.eventPoints);

  const parsed = {
    pointsPerKg: parseWhole(pointsPerKg),
    keaktifanPoints: parseWhole(keaktifanPoints),
    eventPoints: parseWhole(eventPoints)
  };
  const valid = parsed.pointsPerKg !== null && parsed.keaktifanPoints !== null && parsed.eventPoints !== null;
  const dirty =
    !locked &&
    valid &&
    (parsed.pointsPerKg !== rules.pointsPerKg || parsed.keaktifanPoints !== rules.keaktifanPoints || parsed.eventPoints !== rules.eventPoints);

  const saveMutation = useMutation({
    mutationFn: (body: Pick<PointRules, 'pointsPerKg' | 'keaktifanPoints' | 'eventPoints'>) =>
      api('/point-rules', { method: 'PUT', body }),
    onSuccess: () => {
      toast.success('Aturan poin disimpan');
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ['point-rules'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan aturan poin')
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Aturan Poin</CardTitle>
        <CardDescription>Berlaku untuk semua komunitas. Mengubahnya tidak mengubah poin yang sudah diberikan.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rules.isError && !rules.isLoaded ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
            <span>Aturan poin gagal dimuat. Form dikunci supaya nilai bawaan tidak tersimpan.</span>
            <Button size="sm" variant="outline" onClick={() => rules.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : !rules.isLoaded ? (
          <p className="text-xs text-muted">Memuat aturan poin...</p>
        ) : !canEdit ? (
          <p className="rounded-md bg-surface px-3 py-2 text-xs text-muted">
            Hanya Super Admin yang dapat mengubah aturan poin platform. Anda melihat pengaturan ini dalam mode baca saja.
          </p>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label>Poin per kg sampah</Label>
          <Input
            type="number"
            min={0}
            step={1}
            value={locked ? '' : pointsPerKg}
            disabled={locked}
            onChange={(e) => setDraft({ pointsPerKg: e.target.value, keaktifanPoints, eventPoints })}
          />
          <p className="text-[11px] text-muted">Setiap kg sampah yang diverifikasi memberi poin sebanyak ini, berapapun nilai/jenisnya.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Poin keaktifan per transaksi</Label>
          <Input
            type="number"
            min={0}
            step={1}
            value={locked ? '' : keaktifanPoints}
            disabled={locked}
            onChange={(e) => setDraft({ pointsPerKg, keaktifanPoints: e.target.value, eventPoints })}
          />
          <p className="text-[11px] text-muted">Bonus tetap setiap kali anggota melakukan setoran, di luar poin dari berat sampah.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Poin per event</Label>
          <Input
            type="number"
            min={0}
            step={1}
            value={locked ? '' : eventPoints}
            disabled={locked}
            onChange={(e) => setDraft({ pointsPerKg, keaktifanPoints, eventPoints: e.target.value })}
          />
          <p className="text-[11px] text-muted">Bonus tetap untuk anggota yang mengikuti sebuah event.</p>
        </div>
        <Button
          disabled={locked || !dirty || saveMutation.isPending}
          onClick={async () => {
            if (locked || !valid || saveMutation.isPending) return;
            const next = { pointsPerKg: parsed.pointsPerKg!, keaktifanPoints: parsed.keaktifanPoints!, eventPoints: parsed.eventPoints! };
            const { confirmed } = await confirm({
              title: 'Simpan aturan poin?',
              description: `Poin per kg ${rules.pointsPerKg} → ${next.pointsPerKg}, keaktifan ${rules.keaktifanPoints} → ${next.keaktifanPoints}, event ${rules.eventPoints} → ${next.eventPoints}. Berlaku untuk semua komunitas, termasuk setoran yang belum diverifikasi; poin yang sudah diberikan tidak berubah.`,
              confirmLabel: 'Ya, Simpan'
            });
            if (confirmed) saveMutation.mutate(next);
          }}
        >
          {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Aturan Poin'}
        </Button>
      </CardContent>
    </Card>
  );
}
