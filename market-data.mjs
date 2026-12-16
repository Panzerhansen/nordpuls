// Shared, private EOD snapshots. Only the existing authenticated /api/prices
// handler should expose pages to members. No vendor credentials in the browser.
import {readFileSync} from 'node:fs'
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
export const catalog=JSON.parse(html.split('const markets=')[1].split(';/*endmarkets*/')[0])
export const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const dayMs=86400000
const finitePositive=x=>Number.isFinite(x)&&x>0
export function normalizeSnapshot(file,expectedSession,previous=null){
 if(!file||!Object.hasOwn(catalog,file.market))throw Error('Unknown market')
 const {market,currency,asof}=file,config=catalog[market],names=new Map(config.rows)
 if(currency!==config.cc||!validDate(asof)||asof!==expectedSession||[0,6].includes(new Date(asof).getUTCDay()))throw Error('Unexpected market, currency or session')
 if(!Array.isArray(file.stocks)||file.stocks.length<Math.ceil(names.size*.85)||file.stocks.length>names.size||file.stocks.length>1000)throw Error('Insufficient market coverage (minimum 85%)')
 const seen=new Set()
 let fresh=0
 const stocks=file.stocks.map(({t,bars})=>{
  if(typeof t!=='string'||!names.has(t)||seen.has(t)||!Array.isArray(bars)||bars.length<1||bars.length>756)throw Error('Invalid or duplicate ticker: '+t)
  seen.add(t)
  let last=''
  const clean=bars.map(row=>{
   if(!Array.isArray(row)||row.length!==6)throw Error('Invalid bar: '+t)
   const [d,h,l,c,v,o]=row
   if(!validDate(d)||d<=last||d>asof||![h,l,c,o].every(finitePositive)||!Number.isFinite(v)||v<0||Math.max(c,o)>h||Math.min(c,o)<l)throw Error('Invalid bar: '+t)
   last=d
   return [d,h,l,c,v,o]
  })
  if(last===asof)fresh++
  if(Date.parse(asof)-Date.parse(last)>7*dayMs)throw Error('Stale history: '+t)
  return {t,n:names.get(t),bars:clean}
 }).sort((a,b)=>a.t.localeCompare(b.t,'en'))
 if(fresh<Math.ceil(stocks.length*.9))throw Error('Insufficient coverage for expected session (minimum 90% of imported listings)')
 if(previous){
  if(previous.asof>asof||stocks.length<Math.ceil(previous.stocks.length*.9))throw Error('Refusing to replace newer or more complete snapshot')
  const existing=new Map(previous.stocks.map(s=>[s.t,s.bars]))
  for(const {t,bars} of stocks){
   const old=existing.get(t)
   if(old&&(bars.at(-1)[0]<old.at(-1)[0]||bars.length<Math.min(756,old.length)))throw Error('Regressed history: '+t)
  }
 }
 const canonical={market,currency,asof,stocks}
 // Check every API page against the serverless response budget before publishing.
 for(let i=0;i<stocks.length;i+=50)if(Buffer.byteLength(JSON.stringify(stocks.slice(i,i+50)))>3900000)throw Error('Oversized market page')
 return canonical
}
export function validatePage(page,market,offset,asof){
 const config=Object.hasOwn(catalog,market)&&catalog[market]
 if(!config||!page||page.market!==market||page.currency!==config.cc||!validDate(page.asof)||(offset>0&&page.asof!==asof)||!Array.isArray(page.stocks)||page.stocks.length>50||!page.stocks.length||typeof page.more!=='boolean'||page.more&&page.stocks.length!==50||Buffer.byteLength(JSON.stringify(page.stocks))>3900000)throw Error('Invalid price page')
 return page
}
let pending
async function db(){
 if(!pending)pending=(async()=>{
  const connectionString=process.env.DATABASE_URL||process.env.TRENDFYR_DATABASE_URL
  if(!connectionString)throw Error('Database required')
  const {Pool}=await import('pg')
  return new Pool({connectionString,max:2,connectionTimeoutMillis:5000})
 })().catch(e=>{pending=null;throw e})
 return pending
}
export const schema='CREATE TABLE IF NOT EXISTS trendfyr_eod_snapshots (market TEXT NOT NULL, asof TEXT NOT NULL, currency TEXT NOT NULL, stocks JSONB NOT NULL, PRIMARY KEY(market,asof))'
export async function readPricePage(market,offset,asof,pool=null){
 pool??=await db()
 const result=await pool.query(`SELECT market,asof,currency,jsonb_array_length(stocks) AS count,
  (SELECT jsonb_agg(value ORDER BY ord) FROM jsonb_array_elements(stocks) WITH ORDINALITY AS s(value,ord)
   WHERE ord>$2 AND ord<=$2+50) AS stocks
  FROM trendfyr_eod_snapshots WHERE market=$1 AND ($3::text IS NULL OR asof=$3)
  ORDER BY asof DESC LIMIT 1`,[market,offset,offset?asof:null])
 const row=result.rows[0]
 if(!row)throw Error('No published snapshot')
 return validatePage({market:row.market,currency:row.currency,asof:row.asof,stocks:row.stocks,more:offset+50<Number(row.count)},market,offset,asof)
}
export async function publishSnapshot(file,expectedSession,pool=null){
 const candidate=normalizeSnapshot(file,expectedSession)
 pool??=await db()
 await pool.query(schema)
 const client=await pool.connect()
 try{
  await client.query('BEGIN')
  // Serialize publication within each market, including simultaneous first imports.
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[candidate.market])
  const existing=(await client.query('SELECT asof,currency,stocks FROM trendfyr_eod_snapshots WHERE market=$1 ORDER BY asof DESC LIMIT 1',[candidate.market])).rows[0]
  const data=normalizeSnapshot(candidate,expectedSession,existing)
  if(existing?.asof===data.asof){
   const old=normalizeSnapshot({market:data.market,...existing},expectedSession)
   if(JSON.stringify(old)!==JSON.stringify(data))throw Error('Session already published. Use next session; same-day corrections need a versioned paging protocol.')
  }else await client.query('INSERT INTO trendfyr_eod_snapshots(market,asof,currency,stocks) VALUES($1,$2,$3,$4::jsonb)',[data.market,data.asof,data.currency,JSON.stringify(data.stocks)])
  await client.query('COMMIT')
  return {market:data.market,asof:data.asof,count:data.stocks.length}
 }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error}
 finally{client.release()}
}
export async function closeMarketDatabase(){if(pending){const pool=await pending;pending=null;await pool.end()}}
