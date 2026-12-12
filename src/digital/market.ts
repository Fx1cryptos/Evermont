// Public provider identifiers. Only assets listed here may be displayed or practised.
export const assets = {bitcoin:'BTC', ethereum:'ETH', solana:'SOL', 'usd-coin':'USDC'} as const
export type Asset = keyof typeof assets
export interface Quote {id:Asset; price:number; change:number|null; time:number; history:number[]}
export const endpoint='https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&sparkline=true&ids='+Object.keys(assets).join(',')
const positive=(x:unknown):x is number=>typeof x==='number' && Number.isFinite(x) && x>0
export function quotes(input:unknown): Quote[] {
  if(!Array.isArray(input)) throw Error('Invalid quote response')
  const result:Quote[]=[]
  for(const r of input){
    if(!r || !Object.prototype.hasOwnProperty.call(assets,r.id) || assets[r.id as Asset]!==String(r.symbol).toUpperCase() || !positive(r.current_price) || result.some(q=>q.id===r.id))continue
    const time=Date.parse(r.last_updated)
    if(!Number.isFinite(time)||time>Date.now()+30000)continue
    const history=r.sparkline_in_7d?.price
    result.push({id:r.id,price:r.current_price,change:Number.isFinite(r.price_change_percentage_24h)?r.price_change_percentage_24h:null,time,history:Array.isArray(history)&&history.length<=200&&history.every(positive)?history:[]})
  }
  if(!result.length)throw Error('No valid quotes')
  return result
}
