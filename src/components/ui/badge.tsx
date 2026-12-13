import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold', {
  variants: {
    variant: {
      default: 'bg-primary-50 text-primary-600',
      gold: 'bg-gold-soft text-gold-deep',
      danger: 'bg-danger-soft text-danger',
      muted: 'bg-surface text-muted',
      plastic: 'bg-plastic-soft text-plastic',
      organic: 'bg-organic-soft text-organic'
    }
  },
  defaultVariants: { variant: 'default' }
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  // UP17/UR18: <span> (konten frasa) agar sah di dalam <p>, mis. DialogDescription; dulu <div> memicu galat hidrasi.
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
