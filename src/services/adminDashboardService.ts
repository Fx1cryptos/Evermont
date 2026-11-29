import { supportRequest } from './adminSupportRequest'

export interface Activity { id:string; entry_type?:string; action?:string; status:string; created_at?:string; timestamp?:string }
export interface Summary {
  counts:Record<string,number|null>
  deposits: {total:number|string|null;currency:string}[]|null
  withdrawals: Summary['deposits']
  recent:Activity[]|null
  alerts:Activity[]|null
}
export const adminDashboardService = {
  getMetrics: () => supportRequest<Summary>('/api/admin-center?view=overview'),
}
