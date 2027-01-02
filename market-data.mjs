// Licensed EOD adapter. All pages are validated before publishing a snapshot.
// No provider data is bundled with the application.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {modelAt,marketMedian63,MODEL_VERSION} from './model-core.mjs'
import {yahooEnabled,yahooMarket,yahooPageFetcher} from './yahoo-source.mjs'

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const catalog=JSON.parse(html.slice(html.indexOf('const markets=')+14,html.indexOf(';/*endmarkets*/')))
const markets=Object.fromEntries(Object.entries(catalog).map(([key,v])=>[key,{currency:v.cc,tickers:new Set(v.rows.map(r=>r[0]))}]))
export const schema=`CREATE TABLE IF NOT EXISTS price_heads(market TEXT PRIMARY KEY,snapshot TEXT,asof TEXT,count INTEGER NOT NULL,checked BIGINT NOT NULL,failed INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS price_pages(snapshot TEXT NOT NULL,market TEXT NOT NULL,offset_num INTEGER NOT NULL,created BIGINT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(snapshot,offset_num));
CREATE TABLE IF NOT EXISTS price_summaries(snapshot TEXT NOT NULL,name TEXT NOT NULL,created BIGINT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(snapshot,name));`
const HOUR=3600000, RETENTION=48*HOUR
const inflight=new Map()
export const knownMarket=m=>typeof m==='string'&&Object.hasOwn(markets,m)
// A licensed adapter (TRENDFYR_EOD_URL) always wins. TRENDFYR_EOD_SOURCE=yahoo is the free test-phase source.
const useYahoo=market=>!process.env.TRENDFYR_EOD_URL&&yahooEnabled()&&yahooMarket(market)
export const sourceConfigured=market=>!!process.env.TRENDFYR_EOD_URL||useYahoo(market)
const datePattern=/^\d{4}-\d{2}-\d{2}$/
export function validDate(d){
 if(typeof d!=='string'||!datePattern.test(d))return false
 const parsed=new Date(d+'T00:00:00Z')
 return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===d
}
const osloDate=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
const finitePositive=x=>Number.isFinite(x)&&x>0
const scoreOf=(bars,asof,med)=>scoreFrom(bars.at(-1)[0]===asof?modelAt(bars,med).model:null)
function scoreFrom(model){
 return {version:MODEL_VERSION,total:model?.c??null,parts:model?.parts?.map(v=>Math.round(v*10)/10)??null}
}
export function validatePage(file,market,offset,expectedDate,now=new Date()){
 const info=markets[market]
 if(!info||!file||file.market!==market||file.currency!==info.currency||!validDate(file.asof)||file.asof>osloDate(now)||expectedDate&&file.asof!==expectedDate||typeof file.more!=='boolean'||!Array.isArray(file.stocks)||!file.stocks.length||file.stocks.length>50||file.more&&file.stocks.length!==50||file.more&&offset===950)throw Error('Invalid price page')
 if(Buffer.byteLength(JSON.stringify(file.stocks))>3900000)throw Error('Page too large')
 const stocks=file.stocks.map(stock=>{
  if(!stock||!info.tickers.has(stock.t)||typeof stock.n!=='string'||!stock.n.trim()||stock.n.length>200||/[<>\u0000-\u001f]/.test(stock.n)||!Array.isArray(stock.bars)||!stock.bars.length||stock.bars.length>5000)throw Error('Invalid instrument')
  let previous=''
  for(const bar of stock.bars){
   if(!Array.isArray(bar)||![5,6].includes(bar.length)||!validDate(bar[0])||bar[0]<=previous||bar[0]>file.asof||!bar.slice(1,4).every(finitePositive)||bar[1]<bar[2]||bar[3]>bar[1]||bar[3]<bar[2]||!Number.isFinite(bar[4])||bar[4]<0||bar[5]!=null&&(!finitePositive(bar[5])||bar[5]<bar[2]||bar[5]>bar[1]))throw Error('Invalid OHLCV')
   previous=bar[0]
  }
  return {t:stock.t,n:stock.n,bars:stock.bars,score:scoreOf(stock.bars,file.asof,null)}
 })
 return {market,currency:info.currency,asof:file.asof,more:file.more,stocks}
}
export async function collectSnapshot(market,{url,token,fetcher=fetch,now=new Date(),previous=null}){
 if(!knownMarket(market))throw Error('Unknown market')
 const pages=[],seen=new Set()
 let asof,latestCount=0,totalBytes=0
 const deadline=Date.now()+45000
 for(let offset=0;offset<1000;offset+=50){
  const target=new URL(url)
  if(target.protocol!=='https:'||target.username||target.password)throw Error('HTTPS provider required')
  target.searchParams.set('market',market)
  target.searchParams.set('offset',String(offset))
  target.searchParams.set('limit','50')
  if(asof)target.searchParams.set('asof',asof)
  else target.searchParams.delete('asof')
  const remaining=deadline-Date.now()
  if(remaining<=0)throw Error('Snapshot deadline exceeded')
  const res=await fetcher(target,{headers:token?{Authorization:'Bearer '+token}:{},redirect:'error',signal:AbortSignal.timeout(Math.min(13000,remaining))})
  if(!res.ok)throw Error('Provider unavailable')
  // Bound the upstream payload even if Content-Length is absent or incorrect.
  const declared=Number(res.headers?.get('content-length'))
  if(declared>4100000)throw Error('Provider response too large')
  let raw=''
  if(res.body?.getReader){
   const reader=res.body.getReader(),decoder=new TextDecoder()
   let bytes=0
   try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4100000){await reader.cancel();throw Error('Provider response too large')}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}finally{reader.releaseLock()}
  }else raw=await res.text()
  if(Buffer.byteLength(raw)>4100000)throw Error('Provider response too large')
  const page=validatePage(JSON.parse(raw),market,offset,asof,now)
  asof=page.asof
  for(const stock of page.stocks){
   if(seen.has(stock.t))throw Error('Duplicate instrument')
   seen.add(stock.t)
   if(stock.bars.at(-1)[0]===asof)latestCount++
  }
  pages.push({offset,page})
  if(!page.more)break
 }
 if(!asof||latestCount<seen.size*.85||previous?.asof&&asof<previous.asof||previous?.count&&seen.size<previous.count*.9)throw Error('Incomplete or older snapshot')
 // Relative strength needs the whole market, so final scores are set once all pages are in.
 const med=marketMedian63(pages.flatMap(({page})=>page.stocks.map(s=>s.bars)))
 const summary=summarize(market,pages.flatMap(({page})=>page.stocks),asof,med)
 const prepared=pages.map(({offset,page})=>{
  const data=JSON.stringify(page)
  if(Buffer.byteLength(data)>3950000)throw Error('Prepared page too large')
  totalBytes+=Buffer.byteLength(data)
  if(totalBytes>60000000)throw Error('Snapshot too large')
  return {offset,data}
 })
 return {asof,count:seen.size,pages:prepared,summary}
}
// Public endpoints read these small rows instead of the full price history, which is several MB per market.
// Rows per snapshot: 't:TICKER' (score summary), 'demo:TICKER' (bars for the public demo) and 'meta'.
// 'meta' is written last, so its presence means that the summary is complete.
export const DEMO_TICKERS={no:['EQNR','DNB','NHY']}
const TOP_MAX=50
// Sets the final score on each listing and returns the summary rows, in one pass over the model.
function summarize(market,stocks,asof,med){
 const r=x=>Number.isFinite(x)?Math.round(x*1e4)/1e4:null,rows=[],ranked=[]
 stocks.forEach((s,i)=>{
  const b=s.bars,c=b.map(x=>x[3]),last=c.at(-1),avg=k=>c.length>=k?c.slice(-k).reduce((x,y)=>x+y,0)/k:null
  const fresh=b.at(-1)[0]===asof,full=modelAt(b,med).model,m=b.length>=300?full:null
  s.score=scoreFrom(fresh?full:null)
  if(fresh&&Number.isFinite(s.score.total))ranked.push({t:s.t,n:s.n,score:s.score.total})
  rows.push(['t:'+s.t,{i,stock:{t:s.t,n:s.n,day:b.at(-1)[0],close:last,change:c.length>1?r(100*(last/c.at(-2)-1)):null,sma50:r(avg(50)),sma200:r(avg(200)),
   high52:Math.max(...b.slice(-252).map(x=>x[1])),low52:Math.min(...b.slice(-252).map(x=>x[2])),bars:b.length,
   ret63:c.length>63?r(last/c.at(-64)-1):null,ret252:c.length>252?r(last/c.at(-253)-1):null,
   score:s.score.total,version:s.score.version,
   model:m&&{trend:m.trend,signal:m.sig,support:r(m.sup),resistance:r(m.res),rsi:r(m.rsi),atr:r(m.a),ann:r(m.ann),r2:r(m.r2),rs63:r(m.rs63),locked:m.locked,parts:m.parts.map(v=>Math.round(v*10)/10)}}}])
  if(DEMO_TICKERS[market]?.includes(s.t))rows.push(['demo:'+s.t,{i,stock:{t:s.t,n:s.n,bars:b.slice(-800)}}])
 })
 ranked.sort((x,y)=>y.score-x.score)
 const med63=[...med.keys()].sort().slice(-5).map(d=>[d,med.get(d)])
 rows.push(['meta',{med63,top:ranked.slice(0,TOP_MAX)}])
 return rows
}
async function storeSummary(db,snapshot,created,rows){
 const insert=async part=>db.run('INSERT INTO price_summaries(snapshot,name,created,data) VALUES '+part.map(()=>'(?,?,?,?)').join(',')+' ON CONFLICT(snapshot,name) DO NOTHING',...part.flatMap(([name,data])=>[snapshot,name,created,JSON.stringify(data)]))
 const listings=rows.slice(0,-1)
 for(let i=0;i<listings.length;i+=100)await insert(listings.slice(i,i+100))
 await insert(rows.slice(-1))
}
const summaryJobs=new Map()
// Snapshots published before summaries existed get theirs on first use, with one full read.
async function buildSummary(db,market,current){
 const stocks=[]
 for(let offset=0;offset<1000;offset+=50){
  const page=await db.get('SELECT data FROM price_pages WHERE snapshot=? AND market=? AND offset_num=?',current.snapshot,market,offset)
  if(!page)break
  const data=JSON.parse(page.data)
  stocks.push(...data.stocks)
  if(!data.more)break
 }
 const rows=summarize(market,stocks,current.asof,marketMedian63(stocks.map(s=>s.bars)))
 await storeSummary(db,current.snapshot,Date.now(),rows)
}
async function summaryReader(db,market,current){
 const read=async name=>{const row=await db.get('SELECT data FROM price_summaries WHERE snapshot=? AND name=?',current.snapshot,name);return row?JSON.parse(row.data):null}
 let meta=await read('meta')
 if(!meta){
  const id=current.snapshot
  if(!summaryJobs.has(id))summaryJobs.set(id,buildSummary(db,market,current).finally(()=>summaryJobs.delete(id)))
  await summaryJobs.get(id)
  meta=await read('meta')
 }
 const list=async names=>(await Promise.all(names.map(read))).filter(Boolean).sort((a,b)=>a.i-b.i).map(x=>x.stock)
 return {meta,list}
}
const head=(db,market)=>db.get('SELECT * FROM price_heads WHERE market=?',market)
// The version follows from the content, so a refresh with the same prices keeps the version members already have.
const versionOf=pages=>{const h=createHash('sha256');for(const p of pages)h.update(p.offset+':'+p.data+'\n');return h.digest('hex').slice(0,32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')}
async function refresh(db,market,force){
 const started=Date.now(),previous=await head(db,market)
 if(!force&&previous&&started-Number(previous.checked)<HOUR)return previous
 try{
  const result=await collectSnapshot(market,useYahoo(market)?{url:'https://yahoo.trendfyr.invalid/eod',fetcher:yahooPageFetcher(market),previous}:{url:process.env.TRENDFYR_EOD_URL,token:process.env.TRENDFYR_EOD_TOKEN,previous})
  const snapshot=versionOf(result.pages)
  if(snapshot===previous?.snapshot){
   await db.run('UPDATE price_heads SET checked=?,failed=0 WHERE market=? AND snapshot=? AND checked<=?',started,market,snapshot,started)
   return head(db,market)
  }
  for(const page of result.pages)await db.run('INSERT INTO price_pages(snapshot,market,offset_num,created,data) VALUES(?,?,?,?,?) ON CONFLICT(snapshot,offset_num) DO UPDATE SET created=excluded.created',snapshot,market,page.offset,started,page.data)
  // A missing summary is rebuilt on first use, so it must never stop a price update.
  try{await storeSummary(db,snapshot,started,result.summary)}catch{/* rebuilt by summaryReader */}
  // Publish only once all pages are stored. Concurrent refreshes cannot roll dates back.
  await db.run(`INSERT INTO price_heads(market,snapshot,asof,count,checked,failed) VALUES(?,?,?,?,?,0)
   ON CONFLICT(market) DO UPDATE SET snapshot=excluded.snapshot,asof=excluded.asof,count=excluded.count,checked=excluded.checked,failed=0
   WHERE (price_heads.asof IS NULL OR excluded.asof>=price_heads.asof) AND excluded.checked>=price_heads.checked AND excluded.count>=price_heads.count*0.9`,market,snapshot,result.asof,result.count,started)
  // Keep older immutable pages briefly for readers paging through the previous version.
  try{await db.run('DELETE FROM price_pages WHERE created<? AND snapshot NOT IN (SELECT snapshot FROM price_heads WHERE snapshot IS NOT NULL)',started-RETENTION)
   await db.run('DELETE FROM price_summaries WHERE created<? AND snapshot NOT IN (SELECT snapshot FROM price_heads WHERE snapshot IS NOT NULL)',started-RETENTION)}catch{/* retry on the next refresh */}
 }catch{
  // Never replace a valid snapshot with an incomplete or failed response.
  await db.run(`INSERT INTO price_heads(market,snapshot,asof,count,checked,failed) VALUES(?,NULL,NULL,0,?,1)
    ON CONFLICT(market) DO UPDATE SET checked=excluded.checked,failed=1 WHERE excluded.checked>=price_heads.checked`,market,started)
 }
 return head(db,market)
}
export async function refreshMarket(db,market,force=false){
 if(!knownMarket(market))throw Error('Unknown market')
 if(!sourceConfigured(market))return null
 if(inflight.has(market))return inflight.get(market)
 const job=refresh(db,market,force).finally(()=>inflight.delete(market))
 inflight.set(market,job)
 return job
}
export async function readPrices(db,{market,offset=0,asof,snapshot,known}){
 if(!knownMarket(market)||!Number.isInteger(offset)||offset<0||offset>=1000||offset%50!==0||offset&&(!validDate(asof)||typeof snapshot!=='string'||!/^[a-f0-9-]{36}$/.test(snapshot)))throw Error('Invalid price request')
 if(!sourceConfigured(market))return {configured:false}
 // The Yahoo test source is refreshed by the daily cron. Readers only trigger a fetch when no snapshot exists yet.
 const stored=offset||useYahoo(market)?await head(db,market):null
 const current=offset||stored?.snapshot?stored:await refreshMarket(db,market)
 if(!current?.snapshot){if(offset)throw Error('Snapshot unavailable');return {configured:true,unavailable:true}}
 // A member who already has this version gets a short confirmation instead of the first page.
 if(!offset&&known===current.snapshot)return {configured:true,unchanged:true,market,currency:markets[market].currency,asof:current.asof,snapshot:current.snapshot,refreshFailed:!!current.failed}
 const version=offset?snapshot:current.snapshot
 const page=await db.get('SELECT data FROM price_pages WHERE snapshot=? AND market=? AND offset_num=?',version,market,offset)
 if(!page)throw Error('Snapshot page no longer available')
 const data=JSON.parse(page.data)
 if(offset&&data.asof!==asof)throw Error('Snapshot changed')
 return {...data,configured:true,snapshot:version,refreshFailed:!!current.failed}
}

// Public demo: a few listings from the latest published snapshot, with the market median needed for relative strength.
export async function readDemo(db,market){
 if(!knownMarket(market)||!sourceConfigured(market))return {configured:false}
 const current=await head(db,market)
 if(!current?.snapshot)return {configured:true,unavailable:true}
 const {meta,list}=await summaryReader(db,market,current)
 return {configured:true,market,asof:current.asof,med63:meta.med63,stocks:await list((DEMO_TICKERS[market]||[]).map(t=>'demo:'+t))}
}

// Public score for a few listings, used by the article pages on trendfyr.no. Only the latest
// published score, the model's levels and a short price summary are returned, never the price history.
// With top=N (at most 50) the N highest scored listings of the market are added as a short list.
export async function readScores(db,market,tickers,{top=0}={}){
 if(!knownMarket(market)||!sourceConfigured(market))return {configured:false}
 const current=await head(db,market)
 if(!current?.snapshot)return {configured:true,unavailable:true}
 const {meta,list}=await summaryReader(db,market,current)
 const stocks=await list([...new Set(tickers)].filter(t=>markets[market].tickers.has(t)).map(t=>'t:'+t))
 return {configured:true,market,currency:markets[market].currency,asof:current.asof,stocks,...(top?{top:meta.top.slice(0,top)}:{})}
}
