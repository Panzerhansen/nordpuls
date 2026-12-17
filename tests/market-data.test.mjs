import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {collectSnapshot,validatePage,validDate,refreshMarket,readPrices,readDemo,schema} from '../market-data.mjs'
import {modelAt} from '../model-core.mjs'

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
const instruments=catalog.no.rows.slice(0,52)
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
  const demo=await readDemo(storage,'no',[instruments[0][0],instruments[51][0]])
  assert.deepEqual(demo.stocks.map(x=>x.t),[instruments[0][0],instruments[51][0]])
  assert.ok(demo.med63.length>0&&demo.stocks[0].bars.length<=800)
  assert.equal(p0.stocks.length,50)
  assert.equal(p0.more,true)
  revision=1;last=next
  await refreshMarket(storage,'no',true)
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
