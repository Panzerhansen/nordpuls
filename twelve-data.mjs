// Server-side, private evaluation only. No API keys, raw data or scores are logged.
import {validatePage,validDate} from './market-data.mjs'
import {MODEL_VERSION} from './model-core.mjs'

export const PILOT_BRANCH='preview/twelve-data-oslo'
export const PILOT_SYMBOLS=Object.freeze({EQNR:'Equinor ASA',DNB:'DNB Bank ASA',NHY:'Norsk Hydro ASA'})
const HOUR=3600000
const osloDay=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
export const pilotAllowed=env=>env.VERCEL_ENV==='preview'&&env.VERCEL_GIT_COMMIT_REF===PILOT_BRANCH
class DataFailure extends Error {
 constructor(code){super(code);this.code=code}
}
function fail(code){throw new DataFailure(code)}
function numeric(value){
 if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))fail('invalid_ohlcv')
 const n=Number(value)
 if(!Number.isFinite(n))fail('invalid_ohlcv')
 return n
}
function providerError(code){
 switch(Number(code)){
 case 401:return 'authentication_failed'
 case 403:return 'access_not_entitled'
 case 404:return 'symbol_not_found'
 case 429:return 'rate_limited'
 case 400:return 'invalid_request_or_symbol'
 default:return 'provider_unavailable'
 }
}
export async function fetchOsloDaily(symbol,{key,fetcher=fetch,now=new Date()}={}){
 if(!Object.hasOwn(PILOT_SYMBOLS,symbol))fail('unknown_symbol')
 if(!key)fail('key_missing')
 const url=new URL('https://api.twelvedata.com/time_series')
 for(const [k,v] of Object.entries({symbol,mic_code:'XOSL',interval:'1day',outputsize:'756',order:'asc',adjust:'all',timezone:'Exchange'}))url.searchParams.set(k,v)
 let response
 try{response=await fetcher(url,{headers:{Authorization:'apikey '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)})}catch{fail('network_or_timeout')}
 if(!response.ok)fail(providerError(response.status))
 let data
 try{data=await response.json()}catch{fail('invalid_response')}
 if(data?.status==='error'||data?.code)fail(providerError(data.code))
 const m=data?.meta
 if(m?.symbol!==symbol||m?.mic_code!=='XOSL'||m?.currency!=='NOK'||m?.interval!=='1day')fail('instrument_mismatch')
 if(!Array.isArray(data.values)||!data.values.length||data.values.length>756)fail('invalid_history')
 const today=osloDay(now),days=new Set(),bars=[]
 for(const v of data.values){
  if(!validDate(v?.datetime)||v.datetime>today||days.has(v.datetime))fail('invalid_dates')
  days.add(v.datetime)
  // The current session is excluded even after close until the following calendar day.
  if(v.datetime===today)continue
  bars.push([v.datetime,numeric(v.high),numeric(v.low),numeric(v.close),numeric(v.volume),numeric(v.open)])
 }
 bars.sort((a,b)=>a[0].localeCompare(b[0]))
 if(!bars.length)fail('no_completed_history')
 const asof=bars.at(-1)[0]
 let page
 try{page=validatePage({market:'no',currency:'NOK',asof,more:false,stocks:[{t:symbol,n:PILOT_SYMBOLS[symbol],bars}]},'no',0,asof,now)}catch{fail('invalid_ohlcv')}
 return page
}
export async function inspectPilot({key,fetcher=fetch,now=new Date()}={}){
 const results=[]
 // Fixed, sequential requests; three credits for a successful evaluation.
 for(const symbol of Object.keys(PILOT_SYMBOLS)){
  try{
   const page=await fetchOsloDaily(symbol,{key,fetcher,now})
   const stock=page.stocks[0],ageDays=Math.round((Date.parse(osloDay(now))-Date.parse(page.asof))/86400000)
   results.push({symbol,status:'validated',asof:page.asof,bars:stock.bars.length,scoreAvailable:Number.isFinite(stock.score.total),horizonsAvailable:stock.score.horizons.map(Number.isFinite),ageDays,stale:ageDays>4})
  }catch(e){results.push({symbol,status:e instanceof DataFailure?e.code:'internal_error',scoreAvailable:false})}
 }
 const validated=results.filter(r=>r.status==='validated')
 return {source:'Twelve Data',market:'XOSL',currency:'NOK',interval:'1day',modelVersion:MODEL_VERSION,checkedAt:now.toISOString(),live:false,allValidated:validated.length===3,allScoresAvailable:results.every(r=>r.scoreAvailable),matchingDates:validated.length===3&&new Set(validated.map(r=>r.asof)).size===1,results}
}
export function createPilotCache({inspect=inspectPilot,clock=Date.now,ttl=HOUR}={}){
 let last=null,checked=0,inflight=null
 return async key=>{
  if(last&&clock()-checked<ttl)return {...last,cached:true}
  if(inflight)return inflight
  inflight=(async()=>{
   const report=await inspect({key,now:new Date(clock())})
   last=report;checked=clock()
   return {...report,cached:false}
  })().finally(()=>{inflight=null})
  return inflight
 }
}
