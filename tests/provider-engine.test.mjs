import test from 'node:test'
import assert from 'node:assert/strict'
import {INSTRUMENTS,fetchEodhd,fetchTwelve,selectSeries,evaluateProviders,buildMarketPage} from '../provider-engine.mjs'
import {modelAt} from '../model-core.mjs'
const now=new Date('2026-12-16T14:00:00Z'),key='fixture-no-real-secret',eq=INSTRUMENTS[0]
const data=Array.from({length:300},(_,i)=>{
 const date=new Date(Date.UTC(2026,2,1+i)).toISOString().slice(0,10),p=100+i*.1+Math.sin(i/4)*3
 return {date,open:p-.1,high:p+1,low:p-1,close:p,adjusted_close:p*(i<100?.5:1),volume:100000}
}).filter(v=>v.date<='2026-12-16')
const response=(v,status=200)=>new Response(JSON.stringify(v),{status})
const eod=async()=>response(data)
const td=(i,values=data)=>({status:'ok',meta:{symbol:i.td,mic_code:i.tdMic,currency:i.currency,interval:'1day'},values:values.map(r=>({datetime:r.date,open:r.open,high:r.high,low:r.low,close:r.close,volume:r.volume}))})
test('EODHD adjusts all OHLC, preserves volume, excludes today, computes canonical score',async()=>{
 const s=await fetchEodhd(eq,{key,now,fetcher:async(url,opts)=>{
  assert.equal(url.origin,'https://eodhd.com');assert.equal(url.pathname,'/api/eod/EQNR.OL');assert.equal(opts.redirect,'error')
  return response(data)
 }})
 assert.equal(s.asof,'2026-12-15');assert.equal(s.bars[0][3],data[0].close*.5)
 assert.equal(s.bars[0][1],data[0].high*.5);assert.equal(s.bars[0][4],data[0].volume)
 assert.equal(s.score.total,modelAt(s.bars).total);assert.ok(Number.isFinite(s.score.total))
})
test('reject malformed, duplicate, future, missing values and unknown listing',async()=>{
 for(const change of [r=>r.volume=null,r=>r.adjusted_close=0,r=>r.high=r.low-1,r=>r.date='2099-01-01',r=>r.date=data[1].date]){
  const clone=data.map(r=>({...r}));change(clone[0])
  await assert.rejects(fetchEodhd(eq,{key,now,fetcher:async()=>response(clone)}))
 }
 await assert.rejects(fetchEodhd({...eq},{key,fetcher:eod,now}))
})
test('Twelve verifies listing and currency and supports US canonical scoring',async()=>{
 const i=INSTRUMENTS.at(-1)
 const s=await fetchTwelve(i,{key,now,fetcher:async(u,o)=>{
  assert.equal(u.searchParams.get('mic_code'),'XNGS');assert.equal(o.headers.Authorization,'apikey '+key);assert.ok(!String(u).includes(key));return response(td(i))
 }})
 assert.ok(Number.isFinite(s.score.total))
 const bad=td(i);bad.meta.currency='NOK'
 await assert.rejects(fetchTwelve(i,{key,now,fetcher:async()=>response(bad)}))
})
test('fallback selects fresh complete histories without combining providers',async()=>{
 const a=await fetchEodhd(eq,{key,now,fetcher:eod})
 const b=await fetchTwelve(eq,{key,now,fetcher:async()=>response(td(eq))})
 assert.equal(selectSeries(eq,[a,b]).provider,'EODHD')
 assert.equal(selectSeries(eq,[{...a,stale:true},b]).provider,'Twelve Data')
 assert.equal(selectSeries(eq,[{...a,score:{total:null}},{...b,stale:true}]),null)
 assert.equal(selectSeries(eq,[{...a,asof:'2026-12-14'},b]).provider,'Twelve Data')
})
test('diagnostics preserve failure reasons, use fixed bounded symbols and never return bars, scores or keys',async()=>{
 const calls=[]
 const r=await evaluateProviders({keys:{EODHD:key,'Twelve Data':key},now,fetcher:async u=>{
  calls.push(u.origin)
  if(u.hostname==='eodhd.com')return response(data)
  const i=INSTRUMENTS.find(i=>i.td===u.searchParams.get('symbol')&&i.tdMic===u.searchParams.get('mic_code'))
  return i.market==='us'?response(td(i)):response({message:key},403)
 }})
 assert.equal(calls.length,14);assert.equal(r.results.length,7)
 assert.equal(r.results[0].selected,'EODHD');assert.equal(r.results.at(-1).selected,'Twelve Data')
 assert.equal(r.results[0].providers['Twelve Data'].status,'access_not_entitled')
 assert.ok(r.allScoresAvailable)
 const json=JSON.stringify(r)
 assert.ok(!json.includes(key)&&!json.includes('"close"')&&!json.includes('"total"')&&!json.includes('"adjusted_close"'))
})
test('existing snapshot contract fails closed for missing or inconsistent instruments',async()=>{
 const a=await fetchEodhd(eq,{key,now,fetcher:eod})
 assert.equal(buildMarketPage('no',['EQNR'],[a],now).stocks[0].score.total,a.score.total)
 assert.throws(()=>buildMarketPage('no',['EQNR','DNB'],[a],now))
 assert.throws(()=>buildMarketPage('no',['EQNR'],[{...a,stale:true}],now))
})
test('same-date discrepancy greater than tolerance blocks both sources',async()=>{
 const a=await fetchEodhd(eq,{key,now,fetcher:eod})
 const b=await fetchTwelve(eq,{key,now,fetcher:async()=>response(td(eq,data.map(r=>({...r,open:r.open*1.2,high:r.high*1.2,low:r.low*1.2,close:r.close*1.2}))))})
 assert.equal(selectSeries(eq,[a,b]),null)
})
