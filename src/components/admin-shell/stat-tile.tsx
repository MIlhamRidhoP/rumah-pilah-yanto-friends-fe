import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatTile({
  label,
  value,
  sub,
  colorClass = 'bg-primary-50 text-primary',
  icon: Icon
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  colorClass?: string;
  icon?: typeof import('lucide-react').Recycle;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        {Icon ? (
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', colorClass)}>
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
        <div className="min-w-0">
          <div className="text-xs font-semibold text-muted">{label}</div>
          <div className="font-display text-xl font-extrabold text-ink">{value}</div>
          {sub ? <div className="text-[11px] text-muted">{sub}</div> : null}
        </div>
      </CardContent>
    </Card>
  );
}
