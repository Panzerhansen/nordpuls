import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {isolatedConfig,setupStore,runDaily,readStatus} from '../market-store.mjs'
import {catalogAudit} from '../catalog-audit.mjs'
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'preview/twelve-data-oslo',TRENDFYR_DATABASE_URL:'postgresql://u:fixture@prod-pooler.example/db?sslmode=require',TRENDFYR_PREVIEW_DATABASE_URL:'postgresql://u:fixture@test.example/db?sslmode=require'}
const now=new Date('2026-12-16T09:00:00Z')
function wrap(db){return {run:async(q,...a)=>db.prepare(q).run(...a).changes,get:async(q,...a)=>db.prepare(q).get(...a),all:async(q,...a)=>db.prepare(q).all(...a)}}
test('only isolated preview DB, explicitly opted in for actual evaluation storage',()=>{
 assert.equal(isolatedConfig(env).mode,'synthetic')
 assert.equal(isolatedConfig({...env,TRENDFYR_PREVIEW_STORAGE_ALLOWED:'true'}).mode,'evaluation')
 assert.equal(isolatedConfig({...env,VERCEL_ENV:'production'}).enabled,false)
 assert.equal(isolatedConfig({...env,TRENDFYR_PREVIEW_DATABASE_URL:''}).reason,'isolated_database_missing')
 assert.equal(isolatedConfig({...env,TRENDFYR_PREVIEW_DATABASE_URL:'postgresql://u:other@prod.example/other?sslmode=require'}).reason,'shared_database_refused')
 assert.equal(isolatedConfig({...env,TRENDFYR_PREVIEW_DATABASE_URL:'postgresql://u:p@test.example/db'}).enabled,false)
})
test('persistent seven-instrument fixture history, selection and one daily reservation across separate connections',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'tf-store-'));const file=join(dir,'isolated.sqlite')
 const a=new DatabaseSync(file), b=new DatabaseSync(file)
 try{
  const x=wrap(a),y=wrap(b);await setupStore(x);await setupStore(y)
  const result=await Promise.all([runDaily(x,{mode:'synthetic',now}),runDaily(y,{mode:'synthetic',now})])
  assert.deepEqual(result.map(r=>r.state).sort(),['already_claimed','complete'])
  assert.equal((await x.get('SELECT count(*) AS n FROM tf_eval_series')).n,14)
  assert.equal((await x.get('SELECT count(*) AS n FROM tf_eval_selections')).n,7)
  assert.equal((await x.get('SELECT count(*) AS n FROM tf_eval_instruments')).n,7)
  a.close();b.close()
  const c=new DatabaseSync(file),z=wrap(c)
  try{
   assert.equal((await readStatus(z)).state,'complete')
   assert.equal((await readStatus(z)).report.results.length,7)
   assert.equal((await runDaily(z,{mode:'synthetic',now})).state,'already_claimed')
   assert.equal((await runDaily(z,{mode:'synthetic',now:new Date(+now+86400000)})).state,'complete')
   assert.equal((await z.get('SELECT count(*) AS n FROM tf_eval_series')).n,28)
  }finally{c.close()}
 }finally{rmSync(dir,{recursive:true,force:true})}
})
test('failed evaluation consumes daily job, keeps prior validated snapshots',async()=>{
 const db=new DatabaseSync(':memory:'),s=wrap(db)
 try{
  await setupStore(s);await runDaily(s,{mode:'synthetic',now})
  const tomorrow=new Date(+now+86400000)
  assert.equal((await runDaily(s,{mode:'evaluation',now:tomorrow,evaluate:async()=>{throw Error('upstream')}})).state,'failed')
  assert.equal((await runDaily(s,{mode:'evaluation',now:tomorrow})).state,'already_claimed')
  assert.equal((await s.get('SELECT count(*) AS n FROM tf_eval_series')).n,14)
 }finally{db.close()}
})
test('catalog mapping is explicit and unverified symbols are not assigned guessed provider codes',()=>{
 const a=catalogAudit()
 assert.equal(a.find(m=>m.market==='no').mapped.length,3)
 assert.equal(a.find(m=>m.market==='no').unmapped,283)
 assert.equal(a.find(m=>m.market==='us').memberCatalog,false)
 assert.equal(a.filter(m=>m.market!=='us').reduce((n,m)=>n+m.mapped.length,0),6)
})

test('integration URL takes precedence; missing production reference is fail-closed',()=>{
 const integration='postgresql://u:p@separate.example/db?sslmode=require'
 assert.equal(isolatedConfig({...env,TRENDFYR_PREVIEW_DATABASE_URL_DATABASE_URL:integration}).url,integration)
 assert.equal(isolatedConfig({...env,TRENDFYR_PREVIEW_DATABASE_URL_DATABASE_URL:env.TRENDFYR_DATABASE_URL}).reason,'shared_database_refused')
 assert.equal(isolatedConfig({...env,TRENDFYR_DATABASE_URL:''}).reason,'production_reference_missing')
})
test('review queue includes Nordic and US listings but cannot increase provider quota',()=>{
 const audit=catalogAudit()
 assert.equal(audit.reduce((n,m)=>n+m.candidates.length,0),33)
 assert.ok(audit.every(m=>m.candidates.every(c=>c.status==='pending_provider_verification'&&!m.mapped.some(v=>v.ticker===c.t))))
})

test('automatic worker checks weekday UTC window without using credentials',async()=>{
 const {scheduledWindow}=await import('../market-schedule.mjs')
 assert.equal(scheduledWindow(new Date('2026-12-16T05:59:59Z')),false)
 assert.equal(scheduledWindow(new Date('2026-12-16T06:00:00Z')),true)
 assert.equal(scheduledWindow(new Date('2026-12-19T12:00:00Z')),false)
})
