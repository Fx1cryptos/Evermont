import { AdminRole } from '@/types/admin'

const ROLE_PERMISSIONS: Record<AdminRole, string[]> = {
  SUPER_ADMIN: ['*'],
  ADMIN: [
    'members:view',
    'members:update',
    'accounts:view',
    'accounts:update_status',
    'accounts:open',
    'transactions:view',
    'transactions:review',
    'funding:coordinate',
    'benefits:request',
    'reversals:request',
    'authorizations:view',
    'service_requests:manage',
    'audit_logs:view',
    'support:view',
    'support:manage',
  ],
  OPERATIONS: [
    'authorizations:view',
    'members:view',
    'accounts:view',
    'transactions:view',
    'support:view',
    'audit_logs:view',
  ],
  SUPPORT: [
    'members:view',
    'accounts:view',
    'support:view',
    'support:manage',
  ],
  COMPLIANCE: [
    'members:view',
    'accounts:view',
    'transactions:view',
    'audit_logs:view',
    'security:view',
  ],
  READ_ONLY: [
    'members:view',
    'accounts:view',
    'transactions:view',
  ],
}

export const adminAuthService = {
  permissions(role: AdminRole): readonly string[] {
    return [...ROLE_PERMISSIONS[role]]
  },
  hasPermission(role: AdminRole, requiredPermission: string): boolean {
    const permissions = ROLE_PERMISSIONS[role]
    if (!permissions) return false
    if (permissions.includes('*')) return true
    return permissions.includes(requiredPermission)
  },

  canViewMembers(role: AdminRole): boolean {
    return this.hasPermission(role, 'members:view')
  },

  canEditMembers(role: AdminRole): boolean {
    return this.hasPermission(role, 'members:update')
  },

  canViewAccounts(role: AdminRole): boolean {
    return this.hasPermission(role, 'accounts:view')
  },

  canUpdateAccountStatus(role: AdminRole): boolean {
    return this.hasPermission(role, 'accounts:update_status')
  },

  canViewTransactions(role: AdminRole): boolean {
    return this.hasPermission(role, 'transactions:view')
  },

  canReviewTransactions(role: AdminRole): boolean {
    return this.hasPermission(role, 'transactions:review')
  },

  canViewSupport(role: AdminRole): boolean {
    return this.hasPermission(role, 'support:view')
  },

  canManageSupport(role: AdminRole): boolean {
    return this.hasPermission(role, 'support:manage')
  },

  canViewAuditLogs(role: AdminRole): boolean {
    return this.hasPermission(role, 'audit_logs:view')
  },

  canViewSecurity(role: AdminRole): boolean {
    return this.hasPermission(role, 'security:view')
  },
}
