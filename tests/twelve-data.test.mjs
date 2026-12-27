import test from 'node:test'
import assert from 'node:assert/strict'
import {fetchOsloDaily,inspectPilot,createPilotCache,pilotAllowed,PILOT_BRANCH} from '../twelve-data.mjs'
import {modelAt} from '../model-core.mjs'
const now=new Date('2026-12-16T14:00:00Z')
const key='test-secret-not-a-real-key'
const values=Array.from({length:300},(_,i)=>{
 const datetime=new Date(Date.UTC(2026,2,1+i)).toISOString().slice(0,10)
 const p=100+i*.1+Math.sin(i/4)*3
 return {datetime,open:String(p-.1),high:String(p+1),low:String(p-1),close:String(p),volume:'100000'}
}).filter(v=>v.datetime<='2026-12-16')
const fixture=(symbol)=>({meta:{symbol,mic_code:'XOSL',currency:'NOK',interval:'1day'},status:'ok',values:values.slice().reverse()})
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status})
test('adapter uses fixed Oslo MIC, header secret, historical adjustment and existing model',async()=>{
 const page=await fetchOsloDaily('EQNR',{key,now,fetcher:async(url,opts)=>{
  assert.equal(url.origin,'https://api.twelvedata.com')
  assert.equal(url.searchParams.get('mic_code'),'XOSL')
  assert.equal(url.searchParams.get('adjust'),'all')
  assert.equal(opts.headers.Authorization,'apikey '+key)
  assert.ok(!String(url).includes(key))
  return reply(fixture('EQNR'))
 }})
 const stock=page.stocks[0]
 assert.equal(page.asof,'2026-12-15')
 assert.equal(stock.score.total,modelAt(stock.bars).total)
 assert.ok(Number.isFinite(stock.score.total))
})
test('reject wrong listing, currency, missing volume, invalid dates, fake or duplicate bars',async()=>{
 for(const mutate of [d=>d.meta.mic_code='XNAS',d=>d.meta.currency='USD',d=>d.values[1].volume='',d=>d.values[1].datetime='2026-02-30',d=>d.values[1].close='99999',d=>d.values.push(d.values[1])]){
  const data=fixture('EQNR');data.values=data.values.map(v=>({...v}));mutate(data)
  await assert.rejects(fetchOsloDaily('EQNR',{key,now,fetcher:async()=>reply(data)}))
 }
})
test('three-symbol evaluation handles partial entitlement and never outputs secret or price data',async()=>{
 const report=await inspectPilot({key,now,fetcher:async url=>{
  const s=url.searchParams.get('symbol')
  return s==='DNB'?reply({status:'error',code:403,message:key}):reply(fixture(s))
 }})
 assert.equal(report.allValidated,false)
 assert.equal(report.results[1].status,'access_not_entitled')
 assert.equal(report.results[0].scoreAvailable,true)
 assert.equal(report.live,false)
 const out=JSON.stringify(report)
 assert.ok(!out.includes(key)&&!out.includes('"close"')&&!out.includes('"total"'))
})
test('cache coalesces concurrent refresh and waits an hour even for provider failures',async()=>{
 let calls=0,T=+now
 const get=createPilotCache({clock:()=>T,inspect:async()=>({calls:++calls})})
 await Promise.all([get(key),get(key)])
 assert.equal(calls,1)
 assert.equal((await get(key)).cached,true)
 T+=3600000;await get(key);assert.equal(calls,2)
})
test('pilot is restricted to designated Vercel preview branch',()=>{
 assert.equal(pilotAllowed({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:PILOT_BRANCH}),true)
 assert.equal(pilotAllowed({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:PILOT_BRANCH}),false)
 assert.equal(pilotAllowed({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'main'}),false)
})
