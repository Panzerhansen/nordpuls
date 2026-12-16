import {snapshot,convert} from './daily.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const html=readFileSync('index.html','utf8'),market=JSON.parse(html.match(/const markets=(\{.*\})/)[1]).no
const now=new Date('2026-12-15T19:00Z'),rows=Array.from({length:800},(_,i)=>({date:new Date(+now-(799-i)*86400000).toISOString().slice(0,10),high:115+i,low:99+i,open:100+i,close:101+i,volume:123456}))
const run=fn=>snapshot('no',market,{EQNR:'EQNR.OL'},'dummy',fn,now)
const result=await run(async u=>({ok:u.pathname==='/api/eod/EQNR.OL',json:async()=>rows}))
assert.equal(result.currency,'NOK')
const b=result.stocks[0].bars
assert.equal(b.length,756)
assert.deepEqual(b.at(-1),['2026-12-15',914,898,900,123456,899])
for(const r of [[],rows.slice(0,5),rows.slice().reverse(),[rows[0],rows[0]],[{...rows.at(-1),volume:-1}],[{...rows.at(-1),close:1000}]])await assert.rejects(run(async()=>({ok:true,json:async()=>r})))
await assert.rejects(run(async()=>({ok:false})))
const analyse=new Function(html.slice(html.indexOf('function analyse('),html.indexOf("if(typeof module"))+';return analyse')()
for(const n of [40,120,250])assert.ok(Number.isFinite(analyse(b,n).c))
console.log('OK')