import type { SupabaseClient } from '@supabase/supabase-js'

type Metric = 'checking'|'savings'|'deposit'|'withdrawal'
type Total = {currency:string;total:string}

// Some installations disable PostgREST aggregate expressions. A bounded,
// single response can still give an exact total. Never sum a partial page.
export async function readCurrencyTotals(db:SupabaseClient, metric:Metric):Promise<Total[]|null> {
  const account = metric === 'checking' || metric === 'savings'
  const read = (aggregate:boolean) => {
    const options = aggregate ? {} : {count:'exact' as const}
    const field = account ? 'balance' : 'amount'
    const value = aggregate ? 'total:'+field+'.sum()::text' : 'value:'+field+'::text'
    const query = account ? db.from('accounts').select('currency,'+value,options).eq('account_type',metric)
      : db.from('ledger_entries').select(value+',...accounts!inner(currency)',options)
        .eq('status','completed').eq('entry_type',metric).neq('category','reversal')
    return aggregate ? query : query.range(0,199)
  }
  const group = await read(true)
  if (!group.error) return group.data as unknown as Total[]
  if (group.error.code !== 'PGRST123') return null
  const {data,count,error} = await read(false)
  if (error || !data || count == null || count !== data.length || count > 200) return null
  const totals = new Map<string,bigint>()
  for (const {value,currency} of data as unknown as {value:string;currency:string}[]) {
    if (typeof value !== 'string' || !/^-?\d+(\.\d{1,2})?$/.test(value) || !/^[A-Z]{3}$/.test(currency)) return null
    const [units,fraction=''] = value.replace(/^-/,'').split('.')
    const cents = BigInt(units)*100n+BigInt(fraction.padEnd(2,'0'))
    totals.set(currency,(totals.get(currency)??0n)+(value.startsWith('-')?-cents:cents))
  }
  return [...totals].sort(([a],[b])=>a.localeCompare(b)).map(([currency,cents])=>{
    const abs = cents<0n ? -cents : cents
    return {currency,total:(cents<0n?'-':'')+String(abs/100n)+'.'+String(abs%100n).padStart(2,'0')}
  })
}
