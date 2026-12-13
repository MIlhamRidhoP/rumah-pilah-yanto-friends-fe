import { KerangkaAdmin } from '@/components/admin-shell-1/kerangka';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <KerangkaAdmin>{children}</KerangkaAdmin>;
}
