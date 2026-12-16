import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog,normalizeSnapshot,readPricePage,publishSnapshot,validatePage} from '../market-data.mjs'
import {convert,collect} from '../scripts/publish-eod.mjs'

const asof='2026-12-15',next='2026-12-16'
const fixture=(market='no',day=asof,count=catalog[market].rows.length)=>({
 market,currency:catalog[market].cc,asof:day,
 stocks:catalog[market].rows.slice(0,count).map(([t])=>({t,n:'<ignored provider label>',bars:[[day,101,99,100,1234,100]]}))
})
const copy=structuredClone
test('validate complete snapshots, canonical names, freshness and dates',()=>{
 const data=normalizeSnapshot(fixture(),asof)
 assert.equal(data.stocks.length,catalog.no.rows.length)
 assert.equal(data.stocks.find(s=>s.t==='EQNR').n,new Map(catalog.no.rows).get('EQNR'))
 assert.throws(()=>normalizeSnapshot(fixture('no',asof,10),asof),/coverage/)
 for(const mutate of [
  f=>f.currency='SEK',
  f=>f.stocks[1].t=f.stocks[0].t,
  f=>f.stocks[0].t='UNKNOWN',
  f=>f.stocks[0].bars[0][0]='2026-02-31',
  f=>f.stocks[0].bars[0][0]='2026-12-17',
  f=>f.stocks[0].bars[0][3]=103,
  f=>f.stocks[0].bars[0][4]=-1,
  f=>f.stocks[0].bars[0][5]=0,
  f=>f.stocks[0].bars.push(f.stocks[0].bars[0]),
  f=>f.stocks.slice(0,40).forEach(s=>s.bars[0][0]='2026-12-14')
 ]){
  const f=fixture();mutate(f);assert.throws(()=>normalizeSnapshot(f,asof))
 }
 assert.throws(()=>normalizeSnapshot(fixture(),next))
 assert.throws(()=>normalizeSnapshot(fixture(),asof,normalizeSnapshot(fixture('no',next),next)),/newer/)
})
test('split adjustment uses common latest-raw scale, not raw discontinuity',()=>{
 const rows=[
  {date:'2026-12-14',high:404,low:396,close:400,adjusted_close:100,volume:500,open:400},
  {date:asof,high:102,low:98,close:100,adjusted_close:100,volume:600,open:100}
 ]
 assert.deepEqual(convert(rows,asof),[['2026-12-14',101,99,100,500,100],[asof,102,98,100,600,100]])
 assert.throws(()=>convert([{...rows[0],adjusted_close:0}],asof))
 assert.throws(()=>convert(rows.toReversed(),asof))
 assert.throws(()=>convert([{...rows[0],date:next}],asof))
})
test('provider collection requires verified mapping and final session, aborts on provider failure',async()=>{
 const t=catalog.seeur.rows[0][0],map={[t]:'TEST.X'}
 const now=new Date('2026-12-15T20:00:00Z')
 const rows=[{date:asof,high:102,low:98,close:100,adjusted_close:100,volume:600,open:100}]
 const request=async u=>{
  assert.equal(u.hostname,'eodhd.com');assert.equal(u.pathname,'/api/eod/TEST.X')
  assert.equal(u.searchParams.get('to'),asof)
  return {ok:true,json:async()=>rows}
 }
 const options={now,request,pause:async()=>{}}
 const result=await collect('seeur',asof,map,'fixture-token',options)
 assert.equal(result.currency,'EUR');assert.equal(result.stocks[0].t,t)
 await assert.rejects(collect('seeur',asof,map,'fixture-token',{...options,now:new Date('2026-12-15T10:00:00Z')}),/closed/)
 await assert.rejects(collect('seeur',asof,map,'fixture-token',{...options,request:async()=>({ok:false})}),/nothing published/)
 await assert.rejects(collect('no',asof,map,'fixture-token',options),/mapping/)
})
// An in-memory query double verifies application logic and transaction boundaries;
// production PostgreSQL compatibility still requires a staging DB test.
function database(){
 const snapshots=new Map(),calls=[]
 let rollback
 const query=async(sql,params=[])=>{
  calls.push(sql)
  const [market,session,currency,stocks]=params
  if(sql==='BEGIN'){rollback=new Map(snapshots);return {rows:[]}}
  if(sql==='ROLLBACK'){snapshots.clear();for(const x of rollback)snapshots.set(...x);return {rows:[]}}
  if(sql.startsWith('INSERT INTO')){
   snapshots.set(market+session,{market,asof:session,currency,stocks:JSON.parse(stocks)})
   return {rows:[]}
  }
  if(sql.includes('ORDER BY asof DESC')){
   const matches=[...snapshots.values()].filter(s=>s.market===market).sort((a,b)=>b.asof.localeCompare(a.asof))
   if(sql.includes('jsonb_array_elements')){
    const offset=session,at=currency,x=matches.find(s=>!at||s.asof===at)
    return {rows:x?[{...x,count:x.stocks.length,stocks:x.stocks.slice(offset,offset+50)}]:[]}
   }
   return {rows:matches.slice(0,1)}
  }
  return {rows:[]}
 }
 return {calls,snapshots,query,connect:async()=>({query,release(){}})}
}
test('publication is transactional, date-pinned across pages, repeatable and fails closed',async()=>{
 const pool=database(),first=fixture()
 await publishSnapshot(first,asof,pool)
 await publishSnapshot(first,asof,pool)
 const page1=await readPricePage('no',0,undefined,pool)
 assert.equal(page1.asof,asof);assert.equal(page1.stocks.length,50);assert.equal(page1.more,true)
 await publishSnapshot(fixture('no',next),next,pool)
 const page2=await readPricePage('no',50,asof,pool)
 assert.equal(page2.asof,asof);assert.ok(!page1.stocks.some(x=>page2.stocks.some(y=>y.t===x.t)))
 assert.equal((await readPricePage('no',0,undefined,pool)).asof,next)
 const changed=fixture('no',next);changed.stocks[0].bars[0][3]=100.5
 await assert.rejects(publishSnapshot(changed,next,pool),/already published/)
 await assert.rejects(publishSnapshot(first,asof,pool),/newer/)
 assert.equal(pool.snapshots.size,2);assert.ok(pool.calls.includes('ROLLBACK'))
 await assert.rejects(readPricePage('dk',0,undefined,pool),/No published/)
 assert.throws(()=>validatePage({...page1,currency:'SEK'},'no',0))
 assert.throws(()=>validatePage({...page1,asof:'2026-13-15'},'no',0))
 assert.throws(()=>validatePage(page1,'no',50,next))
})
test('all three existing Trendfyr scoring horizons accept adjusted fixture history',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 const analyse=new Function(html.slice(html.indexOf('function analyse('),html.indexOf('if(typeof module'))+';return analyse')()
 const rows=Array.from({length:300},(_,i)=>{
  const d=new Date(Date.parse(asof)-(299-i)*86400000).toISOString().slice(0,10),p=100+i*.4+Math.sin(i/4)*2
  return {date:d,high:p+1,low:p-1,close:p,open:p,volume:10000,adjusted_close:p}
 })
 const bars=convert(rows,asof)
 for(const n of [40,120,250]){
  const score=analyse(bars,n).c
  assert.ok(Number.isFinite(score)&&Math.abs(score)<=100)
 }
})
