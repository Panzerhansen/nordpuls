// Isolated evaluation store. Never uses member/production database credentials.
import {createHash} from 'node:crypto'
import {INSTRUMENTS,evaluateProviders} from './provider-engine.mjs'
import {fixtureEvaluation} from './market-fixtures.mjs'
import {pilotAllowed} from './twelve-data.mjs'
export const SQL_SCHEMA=[
 'CREATE TABLE IF NOT EXISTS tf_eval_instruments (id TEXT PRIMARY KEY, market TEXT NOT NULL, ticker TEXT NOT NULL, mic TEXT NOT NULL, currency TEXT NOT NULL, mapping TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS tf_eval_daily_jobs (day TEXT PRIMARY KEY, mode TEXT NOT NULL, started TEXT NOT NULL, finished TEXT, state TEXT NOT NULL, report TEXT)',
 'CREATE TABLE IF NOT EXISTS tf_eval_series (id TEXT PRIMARY KEY, instrument_id TEXT NOT NULL, provider TEXT NOT NULL, asof TEXT NOT NULL, recorded TEXT NOT NULL, bars TEXT NOT NULL, score TEXT NOT NULL, mode TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS tf_eval_selections (job_day TEXT NOT NULL, instrument_id TEXT NOT NULL, series_id TEXT, PRIMARY KEY(job_day,instrument_id))',
 'CREATE INDEX IF NOT EXISTS tf_eval_series_lookup ON tf_eval_series(instrument_id,provider,asof)'
]
const id=i=>i.mic+':'+i.t
const sha=s=>createHash('sha256').update(s).digest('hex')
const syntheticMode='synthetic'
const evaluationMode='evaluation'
export function isolatedConfig(env){
 if(!pilotAllowed(env))return {enabled:false,reason:'not_preview'}
 // Prefer the URL directly injected by the dedicated Neon integration.
 const url=env.TRENDFYR_PREVIEW_DATABASE_URL_DATABASE_URL||env.TRENDFYR_PREVIEW_DATABASE_URL
 if(!url)return {enabled:false,reason:'isolated_database_missing'}
 try{
  const u=new URL(url)
  if(!['postgres:','postgresql:'].includes(u.protocol)||!u.hostname||!u.pathname||u.searchParams.get('sslmode')!=='require')return {enabled:false,reason:'invalid_isolated_database'}
  const base=h=>h.toLowerCase().replace('-pooler.','.')
  // A missing reference must not silently bypass the separation check.
  if(!env.TRENDFYR_DATABASE_URL&&!env.DATABASE_URL&&!env.TRENDFYR_PGHOST)return {enabled:false,reason:'production_reference_missing'}
  for(const k of ['DATABASE_URL','TRENDFYR_DATABASE_URL','TRENDFYR_DATABASE_URL_UNPOOLED','TRENDFYR_POSTGRES_URL','TRENDFYR_POSTGRES_URL_NON_POOLING','TRENDFYR_POSTGRES_PRISMA_URL']){
   if(env[k]&&base(new URL(env[k]).hostname)===base(u.hostname))return {enabled:false,reason:'shared_database_refused'}
  }
  if(env.TRENDFYR_PGHOST&&base(env.TRENDFYR_PGHOST)===base(u.hostname))return {enabled:false,reason:'shared_database_refused'}
 }catch{return {enabled:false,reason:'invalid_isolated_database'}}
 return {enabled:true,url,mode:env.TRENDFYR_PREVIEW_STORAGE_ALLOWED==='true'?evaluationMode:syntheticMode}
}
// q uses portable positional ? placeholders; only constant statements are accepted by callers.
export function pgStore(pool){
 const q=(sql,args)=>{let n=0;return pool.query(sql.replaceAll('?',()=>'$'+(++n)),args)}
 return {run:async(sql,...args)=>(await q(sql,args)).rowCount,get:async(sql,...args)=>(await q(sql,args)).rows[0],all:async(sql,...args)=>(await q(sql,args)).rows}
}
export async function setupStore(db){
 for(const sql of SQL_SCHEMA)await db.run(sql)
 for(const i of INSTRUMENTS)await db.run('INSERT INTO tf_eval_instruments(id,market,ticker,mic,currency,mapping) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',id(i),i.market,i.t,i.mic,i.currency,JSON.stringify({eod:i.eod,td:i.td,tdMic:i.tdMic,identity:'pilot_mapping'}))
}
export async function readStatus(db){
 const row=await db.get('SELECT day,mode,state,started,finished,report FROM tf_eval_daily_jobs ORDER BY day DESC LIMIT 1')
 if(!row)return {state:'empty',commercialActivation:false}
 return {day:row.day,mode:row.mode,state:row.state,started:row.started,finished:row.finished,report:row.report?JSON.parse(row.report):null,commercialActivation:false}
}
export async function runDaily(db,{mode,keys,now=new Date(),evaluate}={}){
 if(![syntheticMode,evaluationMode].includes(mode))throw Error('invalid_mode')
 if(INSTRUMENTS.length>7)throw Error('pilot_quota_exceeded')
 const stamp=now.toISOString(),day=stamp.slice(0,10)
 // One global attempt per UTC date, including failed or interrupted attempts.
 // With a seven-symbol fixed allowlist this reserves at most seven calls per provider.
 // No retry after a crash or 429. Never allow browser refresh to claim work.
 const claimed=await db.run('INSERT INTO tf_eval_daily_jobs(day,mode,started,state) VALUES(?,?,?,?) ON CONFLICT(day) DO NOTHING',day,mode,stamp,'running')
 if(!claimed)return {state:'already_claimed',day,commercialActivation:false}
 try{
  const evaluator=evaluate??(mode===syntheticMode?fixtureEvaluation:evaluateProviders)
  const report=await evaluator({keys:mode===syntheticMode?undefined:keys,now,onSeries:async(i,series,chosen)=>{
   if(!INSTRUMENTS.includes(i))throw Error('unmapped_instrument')
   const saved=new Map()
   for(const s of series){
    if(s.instrument!==i||!['EODHD','Twelve Data'].includes(s.provider)||!s.bars.length||s.bars.length>756)throw Error('invalid_series')
    const bars=JSON.stringify(s.bars),score=JSON.stringify(s.score)
    const sid=sha(JSON.stringify([mode,id(i),s.provider,s.asof,bars,score]))
    // Immutable adjusted series versions: no splicing providers; preserve old histories.
    await db.run('INSERT INTO tf_eval_series(id,instrument_id,provider,asof,recorded,bars,score,mode) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',sid,id(i),s.provider,s.asof,stamp,bars,score,mode)
    saved.set(s,sid)
   }
   await db.run('INSERT INTO tf_eval_selections(job_day,instrument_id,series_id) VALUES(?,?,?) ON CONFLICT(job_day,instrument_id) DO NOTHING',day,id(i),chosen?saved.get(chosen)??null:null)
  }})
  await db.run('UPDATE tf_eval_daily_jobs SET state=?,finished=?,report=? WHERE day=?','complete',new Date().toISOString(),JSON.stringify(report),day)
  return {state:'complete',day,mode,report,commercialActivation:false}
 }catch{
  await db.run('UPDATE tf_eval_daily_jobs SET state=?,finished=? WHERE day=?','failed',new Date().toISOString(),day)
  return {state:'failed',day,mode,commercialActivation:false}
 }
}
