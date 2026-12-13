'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import type { WasteCatalogItemSummary } from '@green-community/types';

export interface EditCatalogItemDialogProps {
  item: WasteCatalogItemSummary | null;
  categories: string[];
  isPending: boolean;
  onClose: () => void;
  onSubmit: (payload: { id: string; name: string; category: string }) => void;
  /** Opsional: peta label cadangan bila kategori belum ada di CATALOG_CATEGORY_LABEL. */
  fallbackLabel?: (category: string) => string;
}

/**
 * Dialog ubah nama dan kategori item katalog (SKU baca saja), dipakai bersama oleh
 * Daftar Harga Pengurus (E7) dan Katalog Admin (G2 / PDF Ilham 10 C).
 */
export function EditCatalogItemDialog({
  item,
  categories,
  isPending,
  onClose,
  onSubmit,
  fallbackLabel
}: EditCatalogItemDialogProps) {
  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState<string>(item?.category ?? categories[0] ?? 'PLASTIK');

  useEffect(() => {
    if (!item) return;
    setName(item.name);
    setCategory(item.category);
  }, [item]);

  const options = useMemo(() => {
    if (!item) return categories;
    return categories.includes(item.category) ? categories : [item.category, ...categories];
  }, [categories, item]);

  const trimmed = name.trim();
  const unchanged = !!item && trimmed === item.name && category === item.category;

  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ubah Item Katalog</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <Label htmlFor="edit-item-sku">Kode SKU</Label>
            <Input id="edit-item-sku" value={item?.sku ?? ''} disabled readOnly className="bg-surface text-muted" />
            <p className="mt-1 text-[11px] text-muted">Kode SKU tidak dapat diubah.</p>
          </div>
          <div>
            <Label htmlFor="edit-item-name">Nama Item</Label>
            <Input
              id="edit-item-name"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama item katalog"
            />
          </div>
          <div>
            <Label>Kategori</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger aria-label="Kategori item" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((c) => (
                  <SelectItem key={c} value={c}>
                    {CATALOG_CATEGORY_LABEL[c] ?? fallbackLabel?.(c) ?? c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            className="h-11 w-full"
            disabled={isPending || !item || !trimmed || unchanged}
            onClick={() => item && onSubmit({ id: item.id, name: trimmed, category })}
          >
            {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
