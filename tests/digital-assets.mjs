import assert from 'node:assert/strict'
import test from 'node:test'
import {quotes} from '../src/digital/market.ts'
import {initial,trade} from '../src/digital/practice.ts'
const t=Date.now(),raw={id:'bitcoin',symbol:'btc',current_price:100,last_updated:new Date(t).toISOString()}
test('only recognized dated provider quotes and valid history survive',()=>{
 const rows=quotes([raw,raw,{...raw,id:'unknown'},{...raw,id:'solana'},{...raw,current_price:-1}])
 assert.equal(rows.length,1);assert.equal(rows[0].price,100);assert.deepEqual(rows[0].history,[])
 assert.throws(()=>quotes([{...raw,last_updated:'invalid'}]))
})
test('practice trades conserve equity at execution, stay scoped to the exercise and reject stale or unfunded orders',()=>{
 const a=initial(),b=initial(),q=quotes([raw])[0],buy=trade(a,q,'2',true,t)
 assert.equal(buy.cash,9800);assert.deepEqual(b,initial());assert.deepEqual(a,b)
 const sell=trade(buy,{...q,price:125},'2',false,t)
 assert.equal(sell.cash,10050);assert.equal(sell.units.bitcoin,0);assert.equal(sell.history.length,2)
 for(const [qty,side,now] of [['1',false,t],['101',true,t],['-1',true,t],['1',true,t+300001]])assert.throws(()=>trade(a,q,qty,side,now))
})
