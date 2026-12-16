// Optional real database integration test. Never point this variable at production.
// A unique schema is created and removed; the normal application tables are untouched.
import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {catalog,readPricePage,publishSnapshot} from '../market-data.mjs'
const url=process.env.TRENDFYR_TEST_DATABASE_URL
test('PostgreSQL EOD publication, pagination, rollback and idempotency',{skip:!url},async()=>{
 const {Pool}=await import('pg')
 const namespace='tf_test_'+randomBytes(8).toString('hex')
 const root=new Pool({connectionString:url,max:1})
 let pool
 try{
  await root.query('CREATE SCHEMA '+namespace)
  pool=new Pool({connectionString:url,max:2,options:'-c search_path='+namespace})
  const market='no',asof='2026-12-15',next='2026-12-16'
  const fixture=day=>({market,asof:day,currency:'NOK',stocks:catalog.no.rows.map(([t])=>({t,bars:[[day,101,99,100,1000,100]]}))})
  await publishSnapshot(fixture(asof),asof,pool)
  await publishSnapshot(fixture(asof),asof,pool)
  const first=await readPricePage(market,0,undefined,pool)
  assert.equal(first.asof,asof);assert.equal(first.stocks.length,50)
  await publishSnapshot(fixture(next),next,pool)
  const second=await readPricePage(market,50,asof,pool)
  assert.equal(second.asof,asof);assert.ok(second.stocks.every(x=>!first.stocks.some(y=>y.t===x.t)))
  assert.equal((await readPricePage(market,0,undefined,pool)).asof,next)
  const changed=fixture(next);changed.stocks[0].bars[0][4]++
  await assert.rejects(publishSnapshot(changed,next,pool),/already published/)
  assert.equal((await pool.query('SELECT count(*) FROM trendfyr_eod_snapshots')).rows[0].count,'2')
 }finally{
  if(pool)await pool.end()
  try{await root.query('DROP SCHEMA IF EXISTS '+namespace+' CASCADE')}finally{await root.end()}
 }
})
