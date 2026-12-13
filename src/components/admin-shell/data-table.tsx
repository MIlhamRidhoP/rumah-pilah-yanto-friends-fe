'use client';

import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type SortOrder = 'asc' | 'desc';

export interface Column<T> {
  header: string;
  cell: (row: T, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
  /** Server-side sort field this column represents. Omit for columns that can't be sorted (e.g. derived/relation columns). */
  sortKey?: string;
}

const ROW_STAGGER_STEP = 0.04;
const ROW_STAGGER_CAP_INDEX = 8;
const SKELETON_ROW_COUNT = 5;

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  loading = false,
  emptyLabel = 'Tidak ada data.',
  sortBy,
  sortOrder = 'asc',
  onSortChange
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyLabel?: string;
  /** Active sort column's sortKey, and its direction. Pair with onSortChange to enable clickable headers. */
  sortBy?: string;
  sortOrder?: SortOrder;
  onSortChange?: (sortBy: string, sortOrder: SortOrder) => void;
}) {
  function handleSortClick(col: Column<T>) {
    if (!col.sortKey || !onSortChange) return;
    onSortChange(col.sortKey, sortBy === col.sortKey && sortOrder === 'asc' ? 'desc' : 'asc');
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-surface">
            {columns.map((col) => {
              const sortable = !!col.sortKey && !!onSortChange;
              const active = sortable && sortBy === col.sortKey;
              const SortIcon = active ? (sortOrder === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th
                  key={col.header}
                  aria-sort={active ? (sortOrder === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={cn('whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted', col.headerClassName)}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSortClick(col)}
                      // UR08: target minimal 24px (dulu 16px).
                      className={cn('inline-flex min-h-6 items-center gap-1 transition-colors hover:text-ink', active && 'text-ink')}
                    >
                      {col.header}
                      <SortIcon className={cn('h-3.5 w-3.5', active ? 'text-primary' : 'text-muted/50')} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: SKELETON_ROW_COUNT }).map((_, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  {columns.map((col) => (
                    <td key={col.header} className={cn('px-4 py-3 align-middle', col.className)}>
                      <div className="h-4 w-full max-w-[160px] animate-pulse rounded bg-border/60" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row, i) => (
                <motion.tr
                  key={rowKey(row)}
                  onClick={() => onRowClick?.(row)}
                  className={cn('border-b border-border last:border-0', onRowClick && 'cursor-pointer hover:bg-surface')}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, delay: Math.min(i, ROW_STAGGER_CAP_INDEX) * ROW_STAGGER_STEP }}
                >
                  {columns.map((col) => (
                    <td key={col.header} className={cn('px-4 py-3 align-middle', col.className)}>
                      {col.cell(row, i)}
                    </td>
                  ))}
                </motion.tr>
              ))}
          {!loading && rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-muted">
                {emptyLabel}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Sebelumnya
      </Button>
      <span className="text-xs text-muted">
        Halaman {page} dari {totalPages}
      </span>
      <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Selanjutnya
      </Button>
    </div>
  );
}
