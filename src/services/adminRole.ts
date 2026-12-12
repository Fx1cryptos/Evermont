import { supabase } from '@/lib/supabase'
import type { AdminRole } from '@/types/admin'

const knownRoles = new Set<string>(['SUPER_ADMIN', 'ADMIN', 'OPERATIONS', 'SUPPORT', 'COMPLIANCE', 'READ_ONLY'])

/** Call with the UID verified by Supabase Auth. The authenticated DB client is subject to RLS. */
export async function readAdminRole(uid: string): Promise<AdminRole | null> {
  const { data, error } = await supabase.from('admin_roles').select('user_id,role').eq('user_id', uid).maybeSingle()
  if (error || (data && (data.user_id !== uid || !knownRoles.has(data.role)))) {
    throw new Error('Staff access could not be verified.')
  }
  return data ? data.role as AdminRole : null
}
