// Private operator command; run AFTER the provider confirms the specified session is final.
// node scripts/publish-eod.mjs no 2026-12-15 /private/verified-symbols.json
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {catalog,validDate,normalizeSnapshot,publishSnapshot,closeMarketDatabase} from '../market-data.mjs'
const DAY=86400000
export function convert(rows,asof){
 if(!validDate(asof)||!Array.isArray(rows)||!rows.length)throw Error('No daily history')
 let last=''
 const adjusted=rows.map(({date,high,low,close,adjusted_close,volume,open})=>{
  if(!validDate(date)||date<=last||date>asof||![high,low,close,adjusted_close,open].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(volume)||volume<0||Math.max(open,close)>high||Math.min(open,close)<low)throw Error('Invalid daily history')
  last=date
  return {date,high,low,close,adjusted_close,volume,open}
 }).slice(-756)
 // A common scale with the latest raw close, adjusted for splits and dividends.
 // EODHD volumes are already split-adjusted; do not scale them again.
 const final=adjusted.at(-1),scale=final.close/final.adjusted_close
 return adjusted.map(({date,high,low,close,adjusted_close,volume,open},i)=>{
  const factor=scale*adjusted_close/close
  const c=i===adjusted.length-1?close:close*factor,o=open*factor
  return [date,Math.max(high*factor,c,o),Math.min(low*factor,c,o),c,volume,o]
 })
}
export async function collect(market,asof,map,token,{request=fetch,pause=ms=>new Promise(r=>setTimeout(r,ms)),now=new Date()}={}){
 const config=Object.hasOwn(catalog,market)&&catalog[market]
 if(!config||!validDate(asof)||Date.parse(asof)>+now||+now-Date.parse(asof)>8*DAY||!token||!map||typeof map!=='object'||Array.isArray(map))throw Error('Check market, final session, mapping and EODHD_API_TOKEN')
 const local=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(({type,value})=>[type,value]))
 const today=local.year+'-'+local.month+'-'+local.day
 if(asof>today||asof===today&&Number(local.hour)<19||[0,6].includes(new Date(asof).getUTCDay()))throw Error('Wait until the expected trading session is closed')
 const names=new Map(config.rows),entries=Object.entries(map)
 if(entries.length<Math.ceil(names.size*.85)||entries.length>names.size||new Set(Object.values(map)).size!==entries.length||entries.some(([t,s])=>!names.has(t)||typeof s!=='string'||!/^[-A-Z0-9._]+\.[A-Z0-9]+$/.test(s)))throw Error('Verify provider mapping and coverage')
 const from=new Date(Date.parse(asof)-4*366*DAY).toISOString().slice(0,10),stocks=[]
 for(const [t,symbol] of entries){
  const url=new URL('https://eodhd.com/api/eod/'+symbol)
  url.search=new URLSearchParams({api_token:token,from,to:asof,period:'d',fmt:'json',order:'a'})
  try{
   const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(20000)})
   if(!response.ok)throw Error('Provider response')
   stocks.push({t,bars:convert(await response.json(),asof)})
  }catch{throw Error('No valid provider history for '+t+'; nothing published')}
  await pause(250)
 }
 return normalizeSnapshot({market,currency:config.cc,asof,stocks},asof)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [market,asof,path]=process.argv.slice(2)
  if(process.env.TRENDFYR_EOD_LICENSE_CONFIRMED!=='yes')throw Error('Confirm commercial display and analysis rights via TRENDFYR_EOD_LICENSE_CONFIRMED=yes')
  if(!(process.env.DATABASE_URL||process.env.TRENDFYR_DATABASE_URL))throw Error('Database required')
  const data=await collect(market,asof,JSON.parse(readFileSync(path,'utf8')),process.env.EODHD_API_TOKEN)
  console.log('Published',await publishSnapshot(data,asof))
 }catch(error){console.error(error.message);process.exitCode=1}
 finally{await closeMarketDatabase()}
}
