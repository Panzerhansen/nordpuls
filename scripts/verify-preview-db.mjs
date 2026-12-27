// Build-time, synthetic-only smoke test. No provider credentials read or requests sent.
import {isolatedConfig,pgStore,setupStore,runDaily,readStatus} from '../market-store.mjs'
import {pilotAllowed} from '../twelve-data.mjs'
import {INSTRUMENTS} from '../provider-engine.mjs'
if(pilotAllowed(process.env)){
 const config=isolatedConfig(process.env)
 if(!config.enabled){console.error('Preview database verification blocked: '+config.reason);process.exit(1)}
 if(config.mode!=='synthetic'){console.log('Preview synthetic smoke skipped: evaluation mode');process.exit(0)}
 let pool,second,stage='connect'
 try{
  const {Pool}=await import('pg')
  const options={connectionString:config.url,max:2,connectionTimeoutMillis:8000}
  pool=new Pool(options);second=new Pool(options)
  const db=pgStore(pool),other=pgStore(second)
  stage='migrate';await setupStore(db)
  stage='claim';const now=new Date()
  const results=await Promise.all([runDaily(db,{mode:'synthetic',now}),runDaily(other,{mode:'synthetic',now})])
  if(!results.every(r=>['complete','already_claimed'].includes(r.state)))throw Error('job')
  stage='persist';await pool.end();pool=null
  const status=await readStatus(other)
  const rows=await other.all('SELECT s.score,s.bars,s.mode FROM tf_eval_selections x JOIN tf_eval_series s ON x.series_id=s.id WHERE x.job_day=?',now.toISOString().slice(0,10))
  if(status.state!=='complete'||status.mode!=='synthetic'||status.day!==now.toISOString().slice(0,10)||rows.length!==INSTRUMENTS.length||!rows.every(r=>r.mode==='synthetic'&&JSON.parse(r.bars).length>=250&&Number.isFinite(JSON.parse(r.score).total)))throw Error('persistence')
  stage='quota';if((await runDaily(other,{mode:'synthetic',now})).state!=='already_claimed')throw Error('quota')
  console.log('TRENDFYR_PREVIEW_VERIFIED migration=ok persisted='+rows.length+' score='+rows.length+' daily_lock=ok provider_calls=0')
 }catch{console.error('Preview database verification failed at '+stage);process.exitCode=1}
 finally{if(pool)await pool.end().catch(()=>{});if(second)await second.end().catch(()=>{})}
}
