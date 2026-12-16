// Private evaluation adapters. Fixed listing registry; no live or licensed-production claim.
import {validDate,validatePage} from './market-data.mjs'
import {modelAt,MODEL_VERSION} from './model-core.mjs'
const item=(market,t,name,mic,currency,tz,eod,td=t,tdMic=mic)=>Object.freeze({market,t,name,mic,currency,tz,eod,td,tdMic})
export const INSTRUMENTS=Object.freeze([
 item('no','EQNR','Equinor ASA','XOSL','NOK','Europe/Oslo','EQNR.OL'),
 item('no','DNB','DNB Bank ASA','XOSL','NOK','Europe/Oslo','DNB.OL'),
 item('no','NHY','Norsk Hydro ASA','XOSL','NOK','Europe/Oslo','NHY.OL'),
 item('se','VOLV_B','Volvo AB B','XSTO','SEK','Europe/Stockholm','VOLV-B.ST','VOLV.B'),
 item('dk','NOVO_B','Novo Nordisk B','XCSE','DKK','Europe/Copenhagen','NOVO-B.CO','NOVO.B'),
 item('fi','NOKIA','Nokia Oyj','XHEL','EUR','Europe/Helsinki','NOKIA.HE'),
 item('us','AAPL','Apple Inc.','XNAS','USD','America/New_York','AAPL.US','AAPL','XNGS')
])
const day=(d,tz)=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(d)
class ProviderFailure extends Error{constructor(code){super(code);this.code=code}}
const fail=code=>{throw new ProviderFailure(code)}
const statusCode=code=>({400:'invalid_request_or_symbol',401:'authentication_failed',402:'access_not_entitled',403:'access_not_entitled',404:'symbol_not_found',429:'rate_limited'}[Number(code)]||'provider_unavailable')
function number(v){
 if(typeof v!=='number'&&(typeof v!=='string'||!v.trim()))fail('invalid_ohlcv')
 const n=Number(v);if(!Number.isFinite(n))fail('invalid_ohlcv');return n
}
async function request(url,headers,fetcher){
 let r
 try{r=await fetcher(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)})}catch{fail('network_or_timeout')}
 if(!r.ok)fail(statusCode(r.status))
 let raw
 try{raw=await r.text()}catch{fail('invalid_response')}
 if(Buffer.byteLength(raw)>2000000)fail('response_too_large')
 try{return JSON.parse(raw)}catch{fail('invalid_response')}
}
function completed(rows,i,now,dateKey){
 if(!Array.isArray(rows)||!rows.length||rows.length>5000)fail('invalid_history')
 const today=day(now,i.tz),seen=new Set(),out=[]
 for(const r of rows){
  const d=r?.[dateKey]
  if(!validDate(d)||d>today||seen.has(d))fail('invalid_dates')
  seen.add(d)
  if(d!==today)out.push(r)
 }
 out.sort((a,b)=>a[dateKey].localeCompare(b[dateKey]))
 if(!out.length)fail('no_completed_history')
 return out
}
function makeSeries(i,bars,provider,now,identity){
 const asof=bars.at(-1)[0]
 for(const [,h,l,c,v,o] of bars)if(![h,l,c,o].every(n=>Number.isFinite(n)&&n>0)||h<l||c<l||c>h||o<l||o>h||!Number.isFinite(v)||v<0)fail('invalid_ohlcv')
 let score
 if(i.market==='us'){
  const m=modelAt(bars);score={version:MODEL_VERSION,total:m.total,horizons:m.horizons.map(h=>h.c)}
 }else{
  try{score=validatePage({market:i.market,currency:i.currency,asof,more:false,stocks:[{t:i.t,n:i.name,bars}]},i.market,0,asof,now).stocks[0].score}catch{fail('invalid_ohlcv_or_catalog')}
 }
 const ageDays=Math.round((Date.parse(day(now,i.tz))-Date.parse(asof))/86400000)
 return {instrument:i,provider,identity,asof,bars,score,ageDays,stale:ageDays>4,live:false}
}
export async function fetchEodhd(i,{key,fetcher=fetch,now=new Date()}={}){
 if(!INSTRUMENTS.includes(i))fail('unknown_symbol')
 if(!key)fail('key_missing')
 const url=new URL('https://eodhd.com/api/eod/'+encodeURIComponent(i.eod))
 const from=new Date(now);from.setUTCFullYear(from.getUTCFullYear()-3)
 for(const [k,v] of Object.entries({api_token:key,fmt:'json',period:'d',order:'a',from:from.toISOString().slice(0,10),to:day(now,i.tz)}))url.searchParams.set(k,v)
 // EODHD documents token in query. Never expose URL, errors, response or token in diagnostics.
 const data=await request(url,{Accept:'application/json'},fetcher)
 if(!Array.isArray(data))fail('invalid_response')
 const rows=completed(data,i,now,'date')
 // Adjust all OHLC consistently via adjusted_close/close, rebased to the last available raw close.
 const factor=r=>{const c=number(r.close),a=number(r.adjusted_close);if(c<=0||a<=0)fail('invalid_adjustment');return a/c}
 const base=factor(rows.at(-1))
 const bars=rows.slice(-756).map(r=>{
  const f=factor(r)/base
  return [r.date,number(r.high)*f,number(r.low)*f,number(r.close)*f,number(r.volume),number(r.open)*f]
 })
 // Fixed exchange-suffixed symbol; EOD response does not return listing/currency metadata.
 return makeSeries(i,bars,'EODHD',now,'fixed_exchange_symbol')
}
export async function fetchTwelve(i,{key,fetcher=fetch,now=new Date()}={}){
 if(!INSTRUMENTS.includes(i))fail('unknown_symbol')
 if(!key)fail('key_missing')
 const url=new URL('https://api.twelvedata.com/time_series')
 for(const [k,v] of Object.entries({symbol:i.td,mic_code:i.tdMic,interval:'1day',outputsize:'756',order:'asc',adjust:'all',timezone:'Exchange'}))url.searchParams.set(k,v)
 const data=await request(url,{Authorization:'apikey '+key,Accept:'application/json'},fetcher)
 if(data?.status==='error'||data?.code)fail(statusCode(data.code))
 const m=data?.meta
 if(m?.symbol!==i.td||![i.tdMic,i.mic].includes(m?.mic_code)||m?.currency!==i.currency||m?.interval!=='1day')fail('instrument_mismatch')
 const rows=completed(data.values,i,now,'datetime')
 const bars=rows.slice(-756).map(r=>[r.datetime,number(r.high),number(r.low),number(r.close),number(r.volume),number(r.open)])
 return makeSeries(i,bars,'Twelve Data',now,'provider_metadata')
}
const adapters={'EODHD':fetchEodhd,'Twelve Data':fetchTwelve}
const errorCode=e=>e instanceof ProviderFailure?e.code:'internal_error'
export function compareLatest(candidates){
 if(candidates.length!==2||candidates[0].asof!==candidates[1].asof)return 'not_comparable'
 const [a,b]=candidates.map(s=>s.bars.at(-1)[3])
 return Math.abs(a-b)/Math.max(a,b)>.02?'price_conflict':'within_2_percent'
}
export function selectSeries(i,candidates){
 if(compareLatest(candidates.filter(s=>s.instrument===i&&!s.stale))==='price_conflict')return null
 const compliant=candidates.filter(s=>s.instrument===i&&!s.stale&&Number.isFinite(s.score.total))
 // Prefer newer complete history; on ties prefer primary EODHD for Nordics, Twelve Data for USA.
 const prefer=i.market==='us'?'Twelve Data':'EODHD'
 return compliant.sort((a,b)=>b.asof.localeCompare(a.asof)||Number(b.provider===prefer)-Number(a.provider===prefer))[0]??null
}
const summarize=s=>({status:'validated',asof:s.asof,bars:s.bars.length,scoreAvailable:Number.isFinite(s.score.total),horizonsAvailable:s.score.horizons.map(Number.isFinite),stale:s.stale,identity:s.identity})
export async function evaluateProviders({keys,fetcher=fetch,now=new Date(),onSeries=async()=>{}}={}){
 const results=[]
 // Seven fixed instruments, at most seven calls per provider per evaluation. Bounded concurrency.
 for(let offset=0;offset<INSTRUMENTS.length;offset+=3){
  const rows=await Promise.all(INSTRUMENTS.slice(offset,offset+3).map(async i=>{
   const attempts=await Promise.all(Object.entries(adapters).map(async ([provider,adapter])=>{
    try{const series=await adapter(i,{key:keys?.[provider],fetcher,now});return {provider,series,diagnostic:summarize(series)}}
    catch(e){return {provider,diagnostic:{status:errorCode(e),scoreAvailable:false}}}
   }))
   const available=attempts.flatMap(a=>a.series?[a.series]:[])
   const chosen=selectSeries(i,available)
   await onSeries(i,available,chosen)
   return {symbol:i.t,market:i.market,currency:i.currency,mic:i.mic,providers:Object.fromEntries(attempts.map(a=>[a.provider,a.diagnostic])),priceComparison:compareLatest(available),selected:chosen?.provider??null,scoreAvailable:!!chosen,asof:chosen?.asof??null}
  }))
  results.push(...rows)
 }
 return {checkedAt:now.toISOString(),interval:'1day',live:false,modelVersion:MODEL_VERSION,results,allScoresAvailable:results.every(r=>r.scoreAvailable),commercialActivation:false}
}
// Construct the existing market page contract only from whole, same-date series.
// A pilot subset must never replace a production market snapshot.
export function buildMarketPage(market,expected,series,now=new Date()){
 if(!expected.length||market==='us'||new Set(expected).size!==expected.length||series.length!==expected.length)fail('incomplete_market')
 const selected=series.map(s=>{if(s.instrument.market!==market||s.stale||!expected.includes(s.instrument.t)||!Number.isFinite(s.score.total))fail('incomplete_market');return s})
 if(new Set(selected.map(s=>s.instrument.t)).size!==expected.length||new Set(selected.map(s=>s.asof)).size!==1||new Set(selected.map(s=>s.provider)).size!==1)fail('inconsistent_snapshot')
 return validatePage({market,currency:selected[0].instrument.currency,asof:selected[0].asof,more:false,stocks:selected.map(s=>({t:s.instrument.t,n:s.instrument.name,bars:s.bars}))},market,0,selected[0].asof,now)
}
