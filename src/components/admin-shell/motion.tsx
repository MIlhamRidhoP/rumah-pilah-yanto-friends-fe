'use client';

import * as React from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';

export function Reveal({
  children,
  delay = 0,
  className
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({
  children,
  className,
  staggerDelay = 0.08
}: {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}) {
  const items = React.Children.toArray(children);
  return (
    <div className={className}>
      {items.map((child, i) =>
        React.isValidElement(child)
          ? React.cloneElement(child as React.ReactElement<{ delay?: number }>, { delay: i * staggerDelay })
          : child
      )}
    </div>
  );
}

export function AnimatedNumber({
  value,
  format = (n: number) => Math.round(n).toString(),
  duration = 1
}: {
  value: number;
  format?: (value: number) => string;
  duration?: number;
}) {
  const motionValue = useMotionValue(0);
  const display = useTransform(motionValue, (latest) => format(latest));

  React.useEffect(() => {
    const controls = animate(motionValue, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return controls.stop;
  }, [value, duration, motionValue]);

  return <motion.span>{display}</motion.span>;
}
