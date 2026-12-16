// Node 22+. Run after market close with a licensed EODHD_API_TOKEN.
// node daily.mjs no symbols.json Oslo.json
// symbols.json maps Trendfyr tickers to verified provider symbols for one market.
// Use the resulting file with "Følg kursfil". Never commit tokens or market data.
import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
export function convert(rows,today){
 if(!Array.isArray(rows)||!rows.length)throw Error('Empty history')
 let last=''
 return rows.map(({date,high,low,close,volume,open})=>{
  if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||new Date(date).toISOString().slice(0,10)!==date||date<=last||date>today||
   ![high,low,close,volume,open].every(Number.isFinite)||volume<0||low<=0||Math.max(open,close)>high||Math.min(open,close)<low)throw Error('Invalid daily bar')
  last=date
  return [date,high,low,close,volume,open]
 }).slice(-756)
}
export async function snapshot(market,config,map,token,request=fetch,now=new Date()){
 const entries=Object.entries(map),names=new Map(config.rows)
 if(!token||!entries.length||entries.length>1000||new Set(Object.values(map)).size!==entries.length||entries.some(([t,s])=>!names.has(t)||typeof s!=='string'||!/^[-A-Z0-9._]+\.[A-Z0-9]+$/.test(s)))throw Error('Check token and symbol mapping')
 const today=now.toISOString().slice(0,10),from=new Date(+now-4*366*86400000).toISOString().slice(0,10)
 const stocks=[]
 for(const [t,symbol] of entries){
  const u=new URL('https://eodhd.com/api/eod/'+symbol)
  u.search=new URLSearchParams({api_token:token,from,to:today,period:'d',fmt:'json',order:'a'})
  try{
   const response=await request(u,{redirect:'error',signal:AbortSignal.timeout(20000)})
   if(!response.ok)throw Error()
   const bars=convert(await response.json(),today)
   if(+now-Date.parse(bars.at(-1)[0])>7*86400000)throw Error()
   stocks.push({t,n:names.get(t),bars})
  }catch{throw Error('No valid response for '+t)}
  await new Promise(r=>setTimeout(r,250))
 }
 const asof=stocks.map(s=>s.bars.at(-1)[0]).sort().at(-1)
 return {market,currency:config.cc,asof,stocks}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [market,source,out]=process.argv.slice(2)
 if(!out?.endsWith('.json')||resolve(source)===resolve(out))throw Error('Specify separate JSON output')
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const config=JSON.parse(html.match(/const markets=(\{.*\})/)[1])[market]
 const data=await snapshot(market,config,JSON.parse(readFileSync(source,'utf8')),process.env.EODHD_API_TOKEN)
 try{
  const old=JSON.parse(readFileSync(out,'utf8'))
  if(old.market!==market||old.currency!==data.currency||!Array.isArray(old.stocks)||old.stocks.some(s=>!data.stocks.some(x=>x.t===s.t&&x.bars.at(-1)[0]>=s.bars.at(-1)[0]&&x.bars.length>=Math.min(756,s.bars.length))))throw Error('Refusing to replace more complete history')
 }catch(e){if(e.code!=='ENOENT')throw e}
 const tmp=out+'.'+process.pid+'.tmp'
 writeFileSync(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
 try{renameSync(tmp,out)}catch(e){unlinkSync(tmp);throw e}
 console.log(market,data.asof,data.stocks.length)
}
