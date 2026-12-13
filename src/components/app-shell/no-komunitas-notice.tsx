import Link from 'next/link';
import { Users } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Button } from '@/components/ui/button';

/** Shown instead of a feature's normal content when the viewer has no active komunitas membership yet. */
export function NoKomunitasNotice({ title }: { title: string }) {
  return (
    <div>
      <AppBar title={title} />
      <div className="flex flex-col items-center gap-4 p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary">
          <Users className="h-6 w-6" />
        </div>
        <div>
          <p className="text-sm font-bold text-ink">Anda belum tergabung di komunitas manapun</p>
          <p className="mt-1 text-xs text-muted">Gabung ke komunitas dulu untuk bisa menyetor sampah dan menukar poin.</p>
        </div>
        <Button asChild>
          <Link href="/app/gabung-komunitas">Cari & Gabung Komunitas</Link>
        </Button>
      </div>
    </div>
  );
}
