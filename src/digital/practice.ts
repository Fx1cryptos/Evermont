import type { Asset, Quote } from './market'
export const startCapital=10000
export interface Trade {asset:Asset;qty:number;price:number;date:number}
export interface Practice {cash:number;units:Partial<Record<Asset,number>>;history:Trade[]}
export const initial=():Practice=>({cash:startCapital,units:{},history:[]})
// Educational arithmetic only. No storage, network, banking SDK or posting operations.
export function trade(book:Practice,q:Quote,quantity:string,buy:boolean,now:number):Practice {
  if(!/^\d{1,8}(\.\d{1,8})?$/.test(quantity)||Number(quantity)<=0)throw Error('Enter a positive quantity with up to eight decimals.')
  if(!Number.isFinite(q.price)||q.price<=0||!Number.isFinite(q.time)||now-q.time>300000||q.time>now+30000)throw Error('Refresh market prices before practising.')
  const qty=Number(quantity)*(buy?1:-1), cost=qty*q.price, owned=book.units[q.id]||0
  if(Math.abs(cost)<0.01)throw Error('Practice orders must be worth at least one virtual cent.')
  if(cost>book.cash || -qty>owned)throw Error('Insufficient virtual cash or units.')
  return {cash:book.cash-cost,units:{...book.units,[q.id]:owned+qty},history:[{asset:q.id,qty,price:q.price,date:now},...book.history]}
}
