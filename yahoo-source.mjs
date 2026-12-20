// Phase 1 price source: unlicensed Yahoo Finance daily bars, fetched server-side after market close.
// For a free test phase only. Replace with a licensed provider (TRENDFYR_EOD_URL) before paid sales.
// Enabled with TRENDFYR_EOD_SOURCE=yahoo. Serves pages in the same contract as the external adapter,
// so validation, storage and scoring in market-data.mjs stay unchanged.
import {readFileSync} from 'node:fs'

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const catalog=JSON.parse(html.slice(html.indexOf('const markets=')+14,html.indexOf(';/*endmarkets*/')))
// Market code -> Yahoo suffix and exchange name, as in nordic.py.
export const YAHOO_MARKETS={no:['OL','OSL'],se:['ST','STO'],dk:['CO','CPH'],fi:['HE','HEL'],is:['IC','ICE'],us:['',['NMS','NGM','NCM']]}
// Oslo hour from which today's bar counts as final. US sessions close at 22:00 Oslo time.
const CUTOFF_HOUR={us:23}
export const yahooEnabled=()=>process.env.TRENDFYR_EOD_SOURCE==='yahoo'
export const yahooMarket=m=>Object.hasOwn(YAHOO_MARKETS,m)

const dayFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'})
const hourFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Oslo',hour:'2-digit',hourCycle:'h23'})
const zoneDate=now=>dayFormat.format(now)
const osloHour=now=>Number(hourFormat.format(now))
const round=x=>Math.round(x*1e6)/1e6

// Convert one Yahoo chart response into Trendfyr bars [date, high, low, close, volume, open],
// adjusted for dividends and splits and scaled to the latest actual close.
export function parseChart(json,{symbol,currency,exchange,now=new Date(),cutoffHour=18}){
 const r=json?.chart?.result?.[0],m=r?.meta
 if(!r||!m||m.symbol!==symbol||m.currency!==currency||![exchange].flat().includes(m.exchangeName)||m.instrumentType&&m.instrumentType!=='EQUITY')return null
 const q=r.indicators?.quote?.[0],adj=r.indicators?.adjclose?.[0]?.adjclose
 if(!q||!Array.isArray(r.timestamp)||!Array.isArray(adj))return null
 const today=zoneDate(now),cutoff=osloHour(now)<cutoffHour,bars=new Map()
 // Yahoo often leaves the close of the latest daily bar empty for a day while the final price
 // sits in meta. Fill it from meta when meta belongs to that same session.
 const li=r.timestamp.length-1,mt=m.regularMarketTime
 if(li>=0&&q.close[li]==null&&Number.isFinite(m.regularMarketPrice)&&Number.isFinite(mt)&&zoneDate(new Date(mt*1000))===zoneDate(new Date(r.timestamp[li]*1000))){
  q.close[li]=m.regularMarketPrice;adj[li]=m.regularMarketPrice
  if(!Number.isFinite(q.high[li]))q.high[li]=m.regularMarketDayHigh
  if(!Number.isFinite(q.low[li]))q.low[li]=m.regularMarketDayLow
  if(!Number.isFinite(q.volume[li]))q.volume[li]=m.regularMarketVolume
 }
 r.timestamp.forEach((ts,i)=>{
  const h=q.high[i],l=q.low[i],c=q.close[i],v=q.volume[i],a=adj[i],o=q.open[i]
  const d=zoneDate(new Date(ts*1000))
  if(d>today||d===today&&cutoff)return
  if(![h,l,c,v,a].every(Number.isFinite)||Math.min(l,c,a)<=0||h<l||v<0)return
  const f=a/c
  bars.set(d,[h*f,l*f,a,v,c,Number.isFinite(o)&&o>0?o*f:null])
 })
 if(!bars.size)return null
 const dates=[...bars.keys()].sort(),last=bars.get(dates.at(-1)),scale=last[4]/last[2]
 if(!Number.isFinite(scale)||scale<=0)return null
 return dates.map(d=>{
  let [h,l,a,v,,o]=bars.get(d)
  h*=scale;l*=scale;a*=scale;if(o!=null)o*=scale
  // Keep OHLC internally consistent after adjustment and rounding.
  const hi=round(Math.max(h,a,o??a)),lo=round(Math.min(l,a,o??a)),cl=Math.min(hi,Math.max(lo,round(a)))
  const bar=[d,hi,lo,cl,Math.round(v)]
  if(o!=null)bar.push(Math.min(hi,Math.max(lo,round(o))))
  return bar
 })
}

export const yahooSymbol=(ticker,market)=>{const t=ticker.replace(/[_.]/g,'-'),sfx=YAHOO_MARKETS[market][0];return sfx?t+'.'+sfx:t}

async function fetchOne(ticker,name,market,{fetcher,now,deadline}){
 const [,exchange]=YAHOO_MARKETS[market],symbol=yahooSymbol(ticker,market)
 for(const host of ['query2','query1']){
  const remaining=deadline-Date.now()
  if(remaining<=500)return null
  try{
   const res=await fetcher(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=3y&interval=1d`,{headers:{'User-Agent':'Mozilla/5.0','Accept':'application/json'},signal:AbortSignal.timeout(Math.min(10000,remaining))})
   if(res.status===404)return null
   if(!res.ok)continue
   const bars=parseChart(await res.json(),{symbol,currency:catalog[market].cc,exchange,now,cutoffHour:CUTOFF_HOUR[market]??18})
   if(!bars)return null
   // Skip suspended or delisted listings.
   if((+now-Date.parse(bars.at(-1)[0]+'T00:00:00Z'))/86400000>8)return null
   return {t:ticker,n:name.replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,200)||ticker,bars:bars.slice(-5000)}
  }catch{/* try next host */}
 }
 return null
}

// Fetch a full market with bounded concurrency. Returns provider-contract pages.
export async function collectYahooMarket(market,{fetcher=fetch,now=new Date(),concurrency=12,budget=38000}={}){
 if(!yahooMarket(market))throw Error('Market not covered by Yahoo source')
 const rows=catalog[market].rows,deadline=Date.now()+budget,results=new Array(rows.length)
 let next=0
 await Promise.all(Array.from({length:concurrency},async()=>{
  while(next<rows.length){const i=next++;results[i]=await fetchOne(rows[i][0],rows[i][1],market,{fetcher,now,deadline})}
 }))
 const stocks=results.filter(Boolean)
 if(!stocks.length)throw Error('No prices from Yahoo')
 // The confirmed session is the most common latest date. Later bars are dropped so all pages agree.
 const counts=new Map()
 for(const s of stocks){const d=s.bars.at(-1)[0];counts.set(d,(counts.get(d)||0)+1)}
 const asof=[...counts].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?1:-1))[0][0]
 const kept=stocks.map(s=>({...s,bars:s.bars.filter(b=>b[0]<=asof)})).filter(s=>s.bars.length)
 const pages=[]
 for(let o=0;o<kept.length;o+=50)pages.push({market,currency:catalog[market].cc,asof,more:o+50<kept.length,stocks:kept.slice(o,o+50)})
 return pages
}

// A fetch-compatible function for collectSnapshot. The first page triggers one full market fetch;
// later pages are served from that result, so pagination is consistent.
export function yahooPageFetcher(market,options={}){
 let job
 return async target=>{
  const offset=Number(new URL(target).searchParams.get('offset')||0)
  job??=collectYahooMarket(market,options)
  const pages=await job,page=pages[offset/50]
  if(!page)return {ok:false,status:404,headers:{get:()=>null},text:async()=>''}
  const body=JSON.stringify(page)
  return {ok:true,status:200,headers:{get:()=>null},text:async()=>body}
 }
}
