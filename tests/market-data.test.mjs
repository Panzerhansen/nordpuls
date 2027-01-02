import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {collectSnapshot,validatePage,validDate,refreshMarket,readPrices,readDemo,readScores,DEMO_TICKERS,schema} from '../market-data.mjs'
import {modelAt,marketMedian63} from '../model-core.mjs'

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const catalog=JSON.parse(html.slice(html.indexOf('const markets=')+14,html.indexOf(';/*endmarkets*/')))
const first=html.slice(html.indexOf('function modelAt('),html.indexOf('function measure('))
const second=html.slice(html.indexOf('function analyse('),html.indexOf("if(typeof module!=='undefined')module.exports=analyse;"))
const historySource=html.slice(html.indexOf('function tfScoreHistory('),html.indexOf('function tfHistoryChart('))
const browserModel=runInNewContext(first+second+';modelAt')
const browserHistory=runInNewContext(first+second+historySource+';tfScoreHistory')
const end='2025-12-15',next='2025-12-16'
const bars=(day=end,shift=0,n=320)=>Array.from({length:n},(_,i)=>{
 const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-n+i+1)
 const close=100+i*.05+Math.sin(i/10)*4+shift
 return [d.toISOString().slice(0,10),close+2,close-2,close,1000,close]
})
const isDemo=r=>DEMO_TICKERS.no.includes(r[0])
const instruments=[...catalog.no.rows.filter(r=>!isDemo(r)).slice(0,49),...catalog.no.rows.filter(isDemo)]
let mode='valid',last=end,revision=0,calls=0
const provider=async(resource,opts)=>{
 calls++
 const target=new URL(resource),offset=+target.searchParams.get('offset')
 assert.equal(target.searchParams.get('market'),'no')
 assert.equal(target.searchParams.get('limit'),'50')
 assert.equal(opts.redirect,'error')
 if(offset)assert.equal(target.searchParams.get('asof'),last)
 if(mode==='network')throw Error('Offline fixture')
 let rows=instruments.slice(offset,offset+50).map(([t,n])=>({t,n,bars:bars(last,revision),privateField:'never forwarded'}))
 if(mode==='duplicate'&&offset)rows[0].t=instruments[0][0]
 if(mode==='coverage'&&offset)rows=rows.slice(0,1)
 if(mode==='badBar'&&offset)rows[0].bars.at(-1)[3]=9999
 if(mode==='partial'&&!offset)rows=rows.slice(0,15)
 return new Response(JSON.stringify({market:'no',currency:mode==='currency'?'USD':'NOK',asof:last,stocks:rows,more:mode!=='partial'&&!offset}))
}
const db=new DatabaseSync(':memory:')
db.exec(schema)
const storage={get:(q,...v)=>db.prepare(q).get(...v),run:(q,...v)=>db.prepare(q).run(...v).changes}

test('Model math matches browser and history does not use future prices',()=>{
 const b=bars()
 assert.deepEqual(JSON.parse(JSON.stringify(browserModel(b))),modelAt(b))
 const a=browserHistory(b),longer=b.concat([bars(next).at(-1)])
 for(const point of a){
  const prefix=b.slice(0,b.findIndex(x=>x[0]===point.day)+1)
  assert.equal(point.score,modelAt(prefix).total)
 }
 assert.equal(a.at(-1).day,end)
 assert.equal(browserHistory(longer).at(-1).day,next)
 assert.equal(modelAt(bars(end,0,100)).total,null)
})

test('Reject invalid dates, unknown symbols, wrong currency and broken OHLCV',()=>{
 assert.equal(validDate('2025-02-30'),false)
 assert.equal(validDate('2024-02-29'),true)
 const stock={t:instruments[0][0],n:instruments[0][1],bars:bars()}
 const payload={market:'no',currency:'NOK',asof:end,more:false,stocks:[stock]}
 const page=validatePage(payload,'no',0)
 assert.equal(page.stocks[0].score.total,modelAt(stock.bars).total)
 assert.throws(()=>validatePage({...payload,currency:'EUR'},'no',0))
 assert.throws(()=>validatePage({...payload,asof:'2099-01-01'},'no',0))
 for(const invalid of [{...stock,t:'NOT_REAL'},{...stock,bars:[stock.bars[1],stock.bars[0]]},{...stock,bars:[['2025-12-15',101,99,102,1]]},{...stock,bars:[['2025-12-15',101,99,100,-1]]},{...stock,bars:[['2025-12-15',101,99,100,1,102]]}]){
  assert.throws(()=>validatePage({...payload,stocks:[invalid]},'no',0))
 }
})

test('Whole snapshot rejects duplicates and shrinking or older coverage',async()=>{
 for(const m of ['duplicate','badBar','currency','partial','network']){
  mode=m
  await assert.rejects(collectSnapshot('no',{url:'https://data.example.invalid/ohlcv',fetcher:provider,previous:{count:52,asof:end}}))
 }
 mode='valid'
 await assert.rejects(collectSnapshot('no',{url:'https://data.example.invalid/ohlcv',fetcher:provider,previous:{count:52,asof:next}}))
 const current=await collectSnapshot('no',{url:'https://data.example.invalid/ohlcv',fetcher:provider})
 assert.equal(current.count,52)
 assert.equal(current.pages.length,2)
 const first=JSON.parse(current.pages[0].data)
 assert.equal(first.stocks[0].privateField,undefined)
 assert.equal(first.stocks[0].score.version,'2.0')
})

test('Published versions are atomic, shared, pinned during paging and retained after outages',async()=>{
 const originalFetch=global.fetch
 process.env.TRENDFYR_EOD_URL='https://data.example.invalid/ohlcv'
 global.fetch=provider
 try{
  mode='valid';last=end;calls=0
  const results=await Promise.all([refreshMarket(storage,'no'),refreshMarket(storage,'no')])
  assert.equal(calls,2)
  assert.equal(results[0].snapshot,results[1].snapshot)
  const p0=await readPrices(storage,{market:'no'})
  assert.equal(calls,2)
  const demo=await readDemo(storage,'no')
  assert.deepEqual(demo.stocks.map(x=>x.t),instruments.slice(49).map(r=>r[0]))
  assert.ok(demo.med63.length>0&&demo.stocks[0].bars.length<=800)
  assert.equal(p0.stocks.length,50)
  assert.equal(p0.more,true)
  // Members who have the current version get no price data, all others get the first page.
  assert.deepEqual(await readPrices(storage,{market:'no',known:p0.snapshot}),{configured:true,unchanged:true,market:'no',currency:'NOK',asof:end,snapshot:p0.snapshot,refreshFailed:false})
  for(const known of ['other',null,{},undefined])assert.equal((await readPrices(storage,{market:'no',known})).stocks.length,50)
  // A refresh with identical prices keeps the version.
  assert.equal((await refreshMarket(storage,'no',true)).snapshot,p0.snapshot)
  revision=1;last=next
  await refreshMarket(storage,'no',true)
  assert.equal((await readPrices(storage,{market:'no',known:p0.snapshot})).unchanged,undefined)
  const newer=await readPrices(storage,{market:'no'})
  assert.equal(newer.asof,next)
  assert.notEqual(newer.snapshot,p0.snapshot)
  const oldPage=await readPrices(storage,{market:'no',offset:50,asof:p0.asof,snapshot:p0.snapshot})
  assert.equal(oldPage.asof,end)
  assert.equal(oldPage.stocks.length,2)
  assert.equal(oldPage.more,false)
  assert.equal(oldPage.snapshot,p0.snapshot)
  mode='badBar';await refreshMarket(storage,'no',true)
  const fallback=await readPrices(storage,{market:'no'})
  assert.equal(fallback.snapshot,newer.snapshot)
  assert.equal(fallback.refreshFailed,true)
  mode='valid';last=end
  await refreshMarket(storage,'no',true)
  const noRollback=await readPrices(storage,{market:'no'})
  assert.equal(noRollback.asof,next)
  assert.equal(noRollback.snapshot,newer.snapshot)
  await assert.rejects(readPrices(storage,{market:'se',offset:50,asof:p0.asof,snapshot:p0.snapshot}))
  delete process.env.TRENDFYR_EOD_URL
  assert.deepEqual(await readPrices(storage,{market:'no'}),{configured:false})
 }finally{global.fetch=originalFetch;delete process.env.TRENDFYR_EOD_URL}
})

test('Score and demo read small summaries, rebuild missing ones and match the model',async()=>{
 const originalFetch=global.fetch,own=new DatabaseSync(':memory:')
 own.exec(schema)
 let bytes=0,pageReads=0
 const store={run:(q,...v)=>own.prepare(q).run(...v).changes,get:(q,...v)=>{const row=own.prepare(q).get(...v);if(row?.data){bytes+=row.data.length;if(q.includes('price_pages'))pageReads++}return row}}
 process.env.TRENDFYR_EOD_URL='https://data.example.invalid/ohlcv'
 global.fetch=provider
 try{
  mode='valid';last=end;revision=0
  const current=await refreshMarket(store,'no',true)
  const wanted=[instruments[51][0],instruments[0][0],instruments[0][0],'NOT_REAL']
  bytes=0;pageReads=0
  const scores=await readScores(store,'no',wanted,{top:5}),demo=await readDemo(store,'no')
  assert.equal(pageReads,0)
  assert.ok(bytes<200000)
  // Listing order follows the market, unknown tickers are ignored.
  assert.deepEqual(scores.stocks.map(s=>s.t),[instruments[0][0],instruments[51][0]])
  assert.equal(scores.top.length,5)
  assert.ok(scores.top.every((x,i,a)=>!i||a[i-1].score>=x.score))
  const b=bars(),model=modelAt(b,marketMedian63(instruments.map(()=>b))).model
  assert.equal(scores.stocks[0].score,model.c)
  assert.equal(scores.stocks[0].model.signal,model.sig)
  assert.equal(scores.stocks[0].close,b.at(-1)[3])
  // The stored page score and the public score are the same number.
  assert.equal((await readPrices(store,{market:'no'})).stocks[0].score.total,scores.stocks[0].score)
  // A snapshot from before this change has no summary: one rebuild, then small reads.
  own.exec('DELETE FROM price_summaries');pageReads=0
  const rebuilt=await Promise.all([readScores(store,'no',wanted,{top:5}),readScores(store,'no',wanted,{top:5})])
  assert.deepEqual(rebuilt[0],scores);assert.deepEqual(rebuilt[1],scores)
  assert.equal(pageReads,2)
  assert.deepEqual(await readDemo(store,'no'),demo)
  assert.equal(pageReads,2)
  // A failing summary write must not stop the price update.
  revision=1;last=next
  const broken={...store,run:(q,...v)=>{if(q.startsWith('INSERT INTO price_summaries'))throw Error('write failed');return store.run(q,...v)}}
  const updated=await refreshMarket(broken,'no',true)
  assert.notEqual(updated.snapshot,current.snapshot)
  assert.equal(updated.failed,0)
  assert.equal((await readScores(store,'no',wanted)).asof,next)
 }finally{global.fetch=originalFetch;delete process.env.TRENDFYR_EOD_URL}
})
