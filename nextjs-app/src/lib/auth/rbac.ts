import { auth } from './config';
import { redirect } from 'next/navigation';

export type Permission =
  | 'vehicles:read'
  | 'vehicles:write'
  | 'vehicles:delete'
  | 'dealers:read'
  | 'dealers:write'
  | 'dealers:delete'
  | 'users:read'
  | 'users:write'
  | 'users:delete'
  | 'admin:access'
  | 'admin:settings'
  | 'admin:monitoring'
  | 'admin:seo'
  | 'admin:normalization'
  | 'admin:facebook'
  | 'dealer:manage'
  | 'dealer:inventory'
  | 'dealer:chat';

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  admin: [
    'vehicles:read',
    'vehicles:write',
    'vehicles:delete',
    'dealers:read',
    'dealers:write',
    'dealers:delete',
    'users:read',
    'users:write',
    'users:delete',
    'admin:access',
    'admin:settings',
    'admin:monitoring',
    'admin:seo',
    'admin:normalization',
    'admin:facebook',
    'dealer:manage',
    'dealer:inventory',
    'dealer:chat',
  ],
  dealer_user: [
    'vehicles:read',
    'dealers:read',
    'dealer:manage',
    'dealer:inventory',
    'dealer:chat',
  ],
  consumer: ['vehicles:read', 'dealers:read'],
};

export async function getSession() {
  return auth();
}

export async function requireAuth() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }
  return session;
}

export async function requirePermission(permission: Permission) {
  const session = await requireAuth();
  const role = (session.user as any).role || 'consumer';
  const permissions = ROLE_PERMISSIONS[role] ?? [];

  if (!permissions.includes(permission)) {
    redirect('/unauthorized');
  }

  return session;
}

export async function requireAdmin() {
  return requirePermission('admin:access');
}

export function hasPermission(role: string, permission: Permission): boolean {
  const permissions = ROLE_PERMISSIONS[role] ?? [];
  return permissions.includes(permission);
}

export function getUserPermissions(role: string): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
