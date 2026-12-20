import test from 'node:test'
import assert from 'node:assert/strict'
import {parseChart,collectYahooMarket,yahooPageFetcher,yahooSymbol} from '../yahoo-source.mjs'
import {collectSnapshot} from '../market-data.mjs'

const day=86400
// Synthetic Yahoo chart payload: weekdays only, ending on the given date.
function chart(symbol,{end='2026-12-16',n=800,currency='NOK',exchange='OSL',split=1}={}){
 const ts=[],high=[],low=[],close=[],open=[],volume=[],adj=[]
 let t=Date.parse(end+'T15:20:00Z')/1000,k=0
 while(ts.length<n){const wd=new Date(t*1000).getUTCDay();if(wd&&wd<6){const c=100+10*Math.sin(k/9)+k*.02;ts.unshift(t);close.unshift(c*split);high.unshift((c+1)*split);low.unshift((c-1)*split);open.unshift(c*split);volume.unshift(1000+k);adj.unshift(c*.9);k++}t-=day}
 return {chart:{result:[{meta:{symbol,currency,exchangeName:exchange,instrumentType:'EQUITY'},timestamp:ts,indicators:{quote:[{high,low,close,open,volume}],adjclose:[{adjclose:adj}]}}]}}
}
const now=new Date('2026-12-17T07:00:00Z')

test('parses and adjusts Yahoo bars to the latest close scale', ()=>{
 const bars=parseChart(chart('EQNR.OL',{split:2}),{symbol:'EQNR.OL',currency:'NOK',exchange:'OSL',now})
 assert.equal(bars.at(-1)[0],'2026-12-16')
 for(const [d,h,l,c,v,o] of bars){assert.ok(h>=l&&c<=h&&c>=l&&o<=h&&o>=l&&v>=0,d)}
 const raw=chart('EQNR.OL',{split:2}).chart.result[0].indicators.quote[0].close.at(-1)
 assert.ok(Math.abs(bars.at(-1)[3]-raw)<1e-6)
 assert.equal(parseChart(chart('EQNR.OL',{currency:'USD'}),{symbol:'EQNR.OL',currency:'NOK',exchange:'OSL',now}),null)
})

test('drops an unfinished trading day before 18:00 Oslo time', ()=>{
 const bars=parseChart(chart('EQNR.OL',{end:'2026-12-17'}),{symbol:'EQNR.OL',currency:'NOK',exchange:'OSL',now:new Date('2026-12-17T14:00:00Z')})
 assert.equal(bars.at(-1)[0],'2026-12-16')
})

test('maps catalog tickers to Yahoo symbols', ()=>{
 assert.equal(yahooSymbol('EQNR','no'),'EQNR.OL')
 assert.equal(yahooSymbol('MAERSK_B','dk'),'MAERSK-B.CO')
})

test('full Oslo market passes snapshot validation and gets scores', async()=>{
 const fetcher=async url=>{
  const sym=decodeURIComponent(new URL(url).pathname.split('/').pop())
  if(sym.startsWith('A'))return {ok:false,status:404}
  return {ok:true,status:200,json:async()=>chart(sym)}
 }
 const pages=await collectYahooMarket('no',{fetcher,now})
 assert.ok(pages.length>1&&pages.every((p,i)=>p.more===(i<pages.length-1)&&p.asof==='2026-12-16'))
 const result=await collectSnapshot('no',{url:'https://yahoo.trendfyr.invalid/eod',fetcher:yahooPageFetcher('no',{fetcher,now}),now})
 assert.equal(result.asof,'2026-12-16')
 const first=JSON.parse(result.pages[0].data)
 assert.ok(first.stocks.every(s=>Number.isFinite(s.score.total)))
})

test('fills an empty latest close from meta of the same session', ()=>{
 const empty=offset=>{const c=chart('EQNR.OL'),r=c.chart.result[0],i=r.timestamp.length-1
  r.indicators.quote[0].close[i]=null;r.indicators.adjclose[0].adjclose[i]=null
  r.meta.regularMarketPrice=123.4;r.meta.regularMarketTime=r.timestamp[i]+offset;return c}
 const bars=parseChart(empty(3600),{symbol:'EQNR.OL',currency:'NOK',exchange:'OSL',now})
 assert.equal(bars.at(-1)[0],'2026-12-16');assert.equal(bars.at(-1)[3],123.4)
 assert.equal(parseChart(empty(-day),{symbol:'EQNR.OL',currency:'NOK',exchange:'OSL',now}).at(-1)[0],'2026-12-15')
})

test('US listings use plain tickers, Nasdaq exchange codes and a 22:00 close', ()=>{
 assert.equal(yahooSymbol('TSLA','us'),'TSLA')
 assert.equal(yahooSymbol('EQNR','no'),'EQNR.OL')
 const opts={symbol:'TSLA',currency:'USD',exchange:['NMS','NGM','NCM'],cutoffHour:23}
 const live=parseChart(chart('TSLA',{end:'2026-12-17',currency:'USD',exchange:'NMS'}),{...opts,now:new Date('2026-12-17T20:00:00Z')})
 assert.equal(live.at(-1)[0],'2026-12-16')
 const closed=parseChart(chart('TSLA',{end:'2026-12-17',currency:'USD',exchange:'NMS'}),{...opts,now:new Date('2026-12-17T22:30:00Z')})
 assert.equal(closed.at(-1)[0],'2026-12-17')
 assert.equal(parseChart(chart('TSLA',{currency:'USD',exchange:'NYQ'}),{...opts,now}),null)
})
