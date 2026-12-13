import type { MarketOrderStatus, MarketProductCategory, MarketProductStatus } from '@green-community/types';

export const ORDER_STATUS_LABEL: Record<MarketOrderStatus, string> = {
  PENDING: 'Menunggu konfirmasi',
  CONFIRMED: 'Dikonfirmasi',
  COMPLETED: 'Selesai',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan'
};

export const ORDER_STATUS_VARIANT: Record<MarketOrderStatus, 'gold' | 'default' | 'danger' | 'muted'> = {
  PENDING: 'gold',
  CONFIRMED: 'default',
  COMPLETED: 'default',
  REJECTED: 'danger',
  CANCELLED: 'muted'
};

export const PRODUCT_STATUS_LABEL: Record<MarketProductStatus, string> = {
  DRAFT: 'Draf (belum disetujui)',
  ACTIVE: 'Tayang',
  INACTIVE: 'Nonaktif'
};

export const CATEGORY_LABEL: Record<MarketProductCategory, string> = {
  OLAHAN: 'Hasil olahan',
  PILAHAN: 'Sampah pilahan'
};

export const MARKET_CATEGORIES: MarketProductCategory[] = ['OLAHAN', 'PILAHAN'];
