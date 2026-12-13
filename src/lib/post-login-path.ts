import type { AuthUser } from '@green-community/types';

export function getPostLoginPath(user: Pick<AuthUser, 'globalRole' | 'memberships'>): string {
  if (user.memberships.length > 0) {
    return '/app';
  }
  if (user.globalRole) {
    return '/admin/dashboard';
  }
  return '/app';
}
