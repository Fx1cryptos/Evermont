import type { CurrencyTotal } from '../lib/adminMoney'
import { supportRequest } from './adminSupportRequest'

export interface Activity { id:string; entry_type?:string; action?:string; status:string; created_at?:string; timestamp?:string }
export interface StaffEvent { id:string; kind:string; priority:string; created_at:string }
export interface Summary {
  counts:Record<string,number|null>
  deposits: CurrencyTotal[]|null
  checking: CurrencyTotal[]|null
  savings: CurrencyTotal[]|null
  withdrawals: Summary['deposits']
  recent:Activity[]|null
  alerts:StaffEvent[]|null
}
export const adminDashboardService = {
  getMetrics: (owner:string) => supportRequest<Summary>('/api/admin-center?view=overview',{},owner),
}
