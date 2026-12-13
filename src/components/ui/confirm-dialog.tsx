'use client';

import * as React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog';
import { Button } from './button';

interface ConfirmReasonField {
  label: string;
  required?: boolean;
  placeholder?: string;
}

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Render a reason textarea; the entered text comes back in the result. */
  reason?: ConfirmReasonField;
}

export interface ConfirmResult {
  confirmed: boolean;
  reason: string;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<ConfirmResult>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

/**
 * RGS02: dialog hilang pada klik pertama, sehingga klik kedua dari klik ganda jatuh ke tombol di bawahnya (mis. Tolak Setoran lalu
 * Edit Setoran terbuka). Klik dan tekan penunjuk sesaat sesudah dialog ditutup diabaikan.
 */
const CLICK_THROUGH_GUARD_MS = 400;
function swallowClickThrough() {
  if (typeof document === 'undefined') return;
  const stop = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const events = ['pointerdown', 'mousedown', 'click'] as const;
  for (const type of events) document.addEventListener(type, stop, true);
  window.setTimeout(() => {
    for (const type of events) document.removeEventListener(type, stop, true);
  }, CLICK_THROUGH_GUARD_MS);
}

/** Promise-based confirmation modal, styled with the app's Dialog — replaces window.confirm. */
export function useConfirm(): ConfirmFn {
  const ctx = React.useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within <ConfirmProvider>');
  return ctx;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<ConfirmOptions | null>(null);
  const [reasonText, setReasonText] = React.useState('');
  const resolverRef = React.useRef<((r: ConfirmResult) => void) | null>(null);
  const busyRef = React.useRef(false);

  const confirm = React.useCallback<ConfirmFn>((opts) => {
    setReasonText('');
    setState(opts);
    busyRef.current = false;
    return new Promise<ConfirmResult>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = React.useCallback((confirmed: boolean) => {
    // Guard against a double-submit resolving the promise twice.
    if (busyRef.current) return;
    busyRef.current = true;
    swallowClickThrough();
    resolverRef.current?.({ confirmed, reason: reasonText.trim() });
    resolverRef.current = null;
    setState(null);
  }, [reasonText]);

  const reasonMissing = !!state?.reason?.required && reasonText.trim().length === 0;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={!!state} onOpenChange={(open) => !open && settle(false)}>
        {state ? (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{state.title}</DialogTitle>
              {/* RGS11: deskripsi berupa elemen (mis. beberapa <p>) dibungkus <div>, karena <p> di dalam <p> bukan HTML valid (galat hidrasi). */}
              {state.description ? (
                typeof state.description === 'string' ? (
                  <DialogDescription>{state.description}</DialogDescription>
                ) : (
                  <DialogDescription asChild>
                    <div>{state.description}</div>
                  </DialogDescription>
                )
              ) : null}
            </DialogHeader>

            {state.reason ? (
              <div className="mb-4">
                <label className="mb-1 block text-xs font-semibold text-ink-2">
                  {state.reason.label}
                  {state.reason.required ? <span className="text-danger"> *</span> : null}
                </label>
                <textarea
                  autoFocus
                  value={reasonText}
                  maxLength={300}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder={state.reason.placeholder}
                  className="min-h-[72px] w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            ) : null}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" autoFocus={!state.reason} onClick={() => settle(false)}>
                {state.cancelLabel ?? 'Batal'}
              </Button>
              <Button
                variant={state.destructive ? 'danger' : 'primary'}
                className="flex-1"
                disabled={reasonMissing}
                onClick={() => settle(true)}
              >
                {state.confirmLabel ?? 'Lanjutkan'}
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </ConfirmContext.Provider>
  );
}
