import { TokenIdentity } from '@/components/TokenIdentity'
import {useEffect,useState} from 'react'
import {Link,NavLink,Navigate,useParams} from 'react-router-dom'
import {PortalShell} from '@/components/member/PortalShell'
import {assets,endpoint,quotes,type Quote,type Asset} from '@/digital/market'
import {initial,trade,startCapital} from '@/digital/practice'
const tabs={overview:'Overview',markets:'Crypto markets',watchlist:'Watchlist',...(import.meta.env.DEV ? {portfolio:'Portfolio',simulator:'Crypto simulator'} : {}),support:'Digital assets support'}
const usd=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4})
function Chart({q}:{q:Quote}){
  if(q.history.length<2)return <p>Price history unavailable.</p>
  const min=Math.min(...q.history), max=Math.max(...q.history)
  return <figure><figcaption>Past seven days · USD {usd(min)} to {usd(max)}</figcaption><svg viewBox="0 0 240 50" className="h-14 w-full" role="img" aria-label={assets[q.id]+' price trend'}><polyline fill="none" stroke="#0504AA" strokeWidth="2" points={q.history.map((v,i)=>[i*238/(q.history.length-1)+1,48-46*(v-min)/(max-min||1)].join(',')).join(' ')}/></svg></figure>
}
export function DigitalAssets(){
  const {section='overview'}=useParams()
  const [rows,setRows]=useState<Quote[]>([]),[status,setStatus]=useState('Loading quotes…'),[refresh,setRefresh]=useState(0)
  const [stars,setStars]=useState<Asset[]>([]),[search,setSearch]=useState(''),[book,setBook]=useState(initial),[asset,setAsset]=useState<Asset>('bitcoin'),[qty,setQty]=useState(''),[notice,setNotice]=useState('')
  useEffect(()=>{const ac=new AbortController();let active=true;setStatus('Loading quotes…');setRows([])
    fetch(endpoint,{signal:AbortSignal.any([ac.signal,AbortSignal.timeout(10000)]),credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(quotes).then(r=>{if(active){setRows(r);setStatus('')}}).catch(()=>{if(active)setStatus('Market data unavailable. Please try again later.')});return()=>{active=false;ac.abort()}
  },[refresh])
  if(!Object.prototype.hasOwnProperty.call(tabs,section))return <Navigate replace to="/digital-assets/overview"/>
  const positions=Object.entries(book.units).filter(([,n])=>n>0),values=positions.map(([id,n])=>n*(rows.find(q=>q.id===id)?.price??NaN)),total=values.reduce((a,b)=>a+b,book.cash)
  const selected=rows.find(q=>q.id===asset)
  function execute(buy:boolean){try{const q=rows.find(r=>r.id===asset);if(!q)throw Error('A current provider price is required.');setBook(trade(book,q,qty,buy,Date.now()));setNotice('Simulated trade recorded.');setQty('')}catch(e){setNotice((e as Error).message)}}
  const visible=rows.filter(q=>(section!=='watchlist'||stars.includes(q.id))&&(section!=='markets'||(q.id+' '+assets[q.id]).toLowerCase().includes(search.toLowerCase())))
  return <PortalShell title="Digital Assets"><header className="rounded-2xl bg-[#081937] p-6 text-white"><p className="text-sm text-[#E8C866]">EVERMONT · Member education</p><h2 className="text-3xl font-semibold">{tabs[section as keyof typeof tabs]}</h2><p>Explore public market prices and your watchlist. No custody or real trading is available.</p></header>
  <TokenIdentity/>
  <nav aria-label="Digital assets" className="my-4 flex flex-wrap gap-2">{Object.entries(tabs).map(([k,v])=><NavLink key={k} to={'/digital-assets/'+k} className={({isActive})=>'rounded-lg border px-3 py-2 '+(isActive?'bg-[#0504AA] text-white':'bg-white')}>{v}</NavLink>)}</nav>
  {section==='support'?<section className="private-surface p-5"><h2>Talk to member support</h2><p>For account access or security concerns, request human support. Never send seed phrases or private keys.</p><Link className="underline" to="/support">Open secure support inbox</Link></section>:<>
  <p>Source: <a className="underline" href="https://www.coingecko.com/">CoinGecko</a> · USD quotes · <button disabled={status.startsWith('Loading')} onClick={()=>setRefresh(n=>n+1)}>Refresh prices</button></p><p role="status">{status}</p>{!status&&rows.length<Object.keys(assets).length&&<p>Some assets have no verified provider quote.</p>}
  {['markets','overview','watchlist'].includes(section)&&<><p className="my-3">{section==='watchlist'?'Your selections last while this workspace is open.':'Prices reflect market activity, not member holdings. Open an asset for its seven-day range.'}</p>{section==='markets'&&<label>Search markets <input className="rounded border p-2" value={search} onChange={e=>setSearch(e.target.value)}/></label>}
  <div className="my-4 grid gap-3 sm:grid-cols-2">{visible.map(q=><article className="private-surface p-4" key={q.id}><h2 className="font-bold">{assets[q.id]} · {q.id}</h2><strong className="text-2xl">{usd(q.price)}</strong><p>24h change: {q.change===null?'Unavailable':q.change.toFixed(2)+'%'}</p><p>Updated {new Date(q.time).toLocaleString()}</p><details><summary>Price history</summary><Chart q={q}/></details><button className="mt-2 rounded border px-3 py-2" aria-pressed={stars.includes(q.id)} onClick={()=>setStars(s=>s.includes(q.id)?s.filter(i=>i!==q.id):[...s,q.id])}>{stars.includes(q.id)?'Remove from':'Add to'} watchlist</button></article>)}</div>{!status&&!visible.length&&<p>No matching assets. Browse Crypto markets to choose assets.</p>}</>}
  {import.meta.env.DEV && ['portfolio','simulator'].includes(section)&&<section className="private-surface space-y-3 p-5"><h2 className="text-xl font-bold">Simulator account · Virtual USD</h2><p>Starts with {usd(startCapital)} in practice money. Leaving this workspace, refreshing or signing out clears this exercise. Virtual funds cannot be transferred or withdrawn.</p><p>Virtual cash: {usd(book.cash)} · Simulated P&amp;L: {Number.isFinite(total)?usd(total-startCapital):'Price unavailable'}</p>{positions.length?positions.map(([id,n],i)=><p key={id}>{assets[id as Asset]}: {n.toFixed(8)} virtual units · {Number.isFinite(total)?(100*values[i]/total).toFixed(1)+'% of virtual portfolio':'Allocation unavailable'}</p>):<p>No virtual holdings yet.</p>}
  {section==='simulator'&&selected&&<div><p>Practice quote · {assets[selected.id]} {usd(selected.price)} · {new Date(selected.time).toLocaleString()}</p><Chart q={selected}/></div>}
  {section==='simulator'&&<div className="flex flex-wrap items-center gap-3"><label>Asset <select value={asset} onChange={e=>setAsset(e.target.value as Asset)}>{Object.entries(assets).map(([id,v])=><option value={id} key={id}>{v}</option>)}</select></label><label>Virtual units <input className="w-28 rounded border p-2" inputMode="decimal" value={qty} onChange={e=>setQty(e.target.value)}/></label>{['Buy','Sell'].map(s=><button key={s} disabled={!rows.some(q=>q.id===asset)} className="rounded-lg bg-[#0504AA] px-3 py-2 text-white disabled:opacity-50" onClick={()=>execute(s==='Buy')}>Simulate {s.toLowerCase()}</button>)}<p role="status">{notice}</p></div>}
  <h3>Simulated trade history</h3>{!book.history.length?'No simulated trades.':<ol>{book.history.map((t,i)=><li key={i}>{new Date(t.date).toLocaleString()} · {t.qty>0?'Buy':'Sell'} {Math.abs(t.qty)} {assets[t.asset]} at {usd(t.price)}</li>)}</ol>}</section>}</>}</PortalShell>
}
