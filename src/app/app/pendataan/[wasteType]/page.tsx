'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { getWasteTypeConfig } from '@/lib/waste-types';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { consumeScannedMember } from '@/lib/scan-handoff';
import { BalanceForm } from '../_components/balance-form';
import { MultiItemForm } from '../_components/multi-item-form';
import { BijihForm } from '../_components/bijih-form';

export default function PendataanFormPage() {
  const params = useParams<{ wasteType: string }>();
  const config = getWasteTypeConfig(params.wasteType);
  const { membership } = useActiveMembership();
  const [initialAnggota] = useState(() => consumeScannedMember());

  if (!config) {
    return <div className="p-6 text-center text-sm text-muted">Jenis sampah tidak dikenali.</div>;
  }
  if (!membership) {
    return <div className="p-6 text-center text-sm text-muted">Memuat...</div>;
  }

  switch (config.formKind) {
    case 'balance':
      return <BalanceForm config={config} komunitasId={membership.komunitasId} initialAnggota={initialAnggota} />;
    case 'multi-item':
      return <MultiItemForm config={config} komunitasId={membership.komunitasId} initialAnggota={initialAnggota} />;
    case 'bijih':
      return <BijihForm config={config} komunitasId={membership.komunitasId} />;
    default:
      return null;
  }
}
