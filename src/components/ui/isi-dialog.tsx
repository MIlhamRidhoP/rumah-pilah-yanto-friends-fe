'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useFokusKembali } from './fokus-kembali';

/** `DialogPrimitive.Content` yang mengembalikan fokus ke tombol pembukanya saat ditutup. Pakai ini untuk semua dialog dan lembar aplikasi. */
export const IsiDialog = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, 'onCloseAutoFocus'>
>(({ onOpenAutoFocus, ...props }, ref) => {
  const fokus = useFokusKembali(onOpenAutoFocus);
  return <DialogPrimitive.Content ref={ref} {...props} {...fokus} />;
});
IsiDialog.displayName = 'IsiDialog';
