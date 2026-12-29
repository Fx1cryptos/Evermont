import type { AuditLog } from '@/types/admin'

// Keep callers fail-closed until a trusted audit writer and reader are approved.
interface AuditService {
  createAuditLog(staffId:string, action:string, resourceType:string, resourceId:string, details:Record<string,unknown>): Promise<AuditLog>
  getAuditLogs(limit?:number, offset?:number): Promise<AuditLog[]>
  getAuditLogsByStaff(staffId:string, limit?:number): Promise<AuditLog[]>
}
async function unavailable(): Promise<never> {
  throw Error('Audit history unavailable.')
}
export const auditService: AuditService = {
  async createAuditLog() { throw Error('Failed to create audit log: audit service unavailable.') },
  getAuditLogs: unavailable,
  getAuditLogsByStaff: unavailable,
}
