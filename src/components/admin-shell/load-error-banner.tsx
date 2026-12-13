import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** C15: galat memuat ditampilkan sebagai galat, bukan angka 0 yang tampak seperti data sungguhan. */
export function LoadErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mb-4 flex items-center gap-3 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3">
      <CloudOff className="h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
      <p className="flex-1 text-sm text-ink-2">{message}</p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Coba Lagi
      </Button>
    </div>
  );
}
