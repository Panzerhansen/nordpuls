// Clearly synthetic data for storage/scheduler end-to-end testing without vendor calls.
import {INSTRUMENTS,evaluateProviders} from './provider-engine.mjs'
export function fixtureEvaluation({now,onSeries}){
 const base=new Date(now);base.setUTCDate(base.getUTCDate()-350)
 const rows=Array.from({length:350},(_,n)=>{
  const d=new Date(+base+n*86400000),p=100+n*.1+Math.sin(n/4)*3
  return {date:d.toISOString().slice(0,10),open:p-.1,high:p+1,low:p-1,close:p,adjusted_close:p,volume:100000}
 })
 const fetcher=async url=>{
  if(url.hostname==='eodhd.com')return new Response(JSON.stringify(rows))
  const i=INSTRUMENTS.find(i=>i.td===url.searchParams.get('symbol')&&i.tdMic===url.searchParams.get('mic_code'))
  return new Response(JSON.stringify({status:'ok',meta:{symbol:i.td,mic_code:i.tdMic,currency:i.currency,interval:'1day'},values:rows.map(r=>({datetime:r.date,...r}))}))
 }
 return evaluateProviders({keys:{EODHD:'synthetic','Twelve Data':'synthetic'},fetcher,now,onSeries})
}
