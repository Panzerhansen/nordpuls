import {readFileSync} from 'node:fs'
import {CANDIDATES} from './instrument-candidates.mjs'
import {INSTRUMENTS} from './provider-engine.mjs'
export function catalogAudit(){
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const catalog=JSON.parse(html.slice(html.indexOf('const markets=')+14,html.indexOf(';/*endmarkets*/')))
 return Object.entries(catalog).map(([market,info])=>{
  const ticks=new Set(info.rows.map(r=>r[0]))
  const mapped=INSTRUMENTS.filter(i=>i.market===market&&ticks.has(i.t)&&i.currency===info.cc)
  return {market,currency:info.cc,total:ticks.size,mapped:mapped.map(i=>({ticker:i.t,mic:i.mic,eod:i.eod,td:i.td})),unmapped:ticks.size-mapped.length,candidates:CANDIDATES.filter(i=>i.market===market&&ticks.has(i.t)&&i.currency===info.cc)}
 }).concat([{market:'us',currency:'USD',total:0,mapped:INSTRUMENTS.filter(i=>i.market==='us').map(i=>({ticker:i.t,mic:i.mic,eod:i.eod,td:i.td})),unmapped:0,memberCatalog:false,candidates:CANDIDATES.filter(i=>i.market==='us')}])
}
