import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const piece=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))
const switchCode=piece('async function switchRegion(','function marketMenu(')
const scoreCode=piece('function scoreState(','function list(')
const newsCode=piece('const officialNews=','function showModule(')
const actualCatalog=JSON.parse(html.slice(html.indexOf('const markets=')+14,html.indexOf(';/*endmarkets*/')))
const el=()=>({hidden:false,open:false,textContent:'',children:[],attrs:{},className:'',style:{},replaceChildren(...nodes){this.children=nodes;this.textContent=''},append(...nodes){this.children.push(...nodes)},close(){this.open=false},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},querySelectorAll(){return []},classList:{toggle(){}}})
function fixture(next){
 const elements=new Map(),calls=[],navigations=[],renders=[]
 const $=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id)}
 $('desk').hidden=true
 const location={href:'https://app.trendfyr.no/api/member?marked=no',pathname:'/api/member',search:'?marked=no',hash:'',assign:u=>navigations.push(u)}
 const context={$,markets:actualCatalog,region:'no',market:actualCatalog.no,symbols:actualCatalog.no.rows,pre:'OSL:',currency:'NOK',marketName:'Norge',filename:'Trendfyr-no.json',cacheKey:'oslo',profileKey:'nordpulsReal',marketEpoch:0,marketSwitching:false,memberHost:true,me:{email:'fixture@example.invalid',active:true,rev:2},mode:2,notes:{ABC:'old market'},fav:['ABC'],hold:{ABC:[1,10]},db:[{t:'ABC'}],latest:'2026-12-15',selected:null,active:'OSL:EQNR',featured:'EQNR',onlyFav:true,moduleName:'Nyheter',feedVersion:'old',feedLast:150,feedBusy:true,autoFile:{},autoTime:20,autoBusy:true,embedded:null,m:el(),syncQueue:Promise.resolve(),syncIssue:false,params:new URLSearchParams(location.search),location,URL,history:{replaceState:(_a,_b,u)=>renders.push(['url',u])},
 api:async(a,p,scope)=>{calls.push([a,p,scope]);if(next instanceof Error)throw next;return next},
 closeDesk:()=>{$('desk').hidden=true},lockScreen:message=>renders.push(['lock',message]),embeddedForRegion:()=>null,
 marketMenu:()=>renders.push(['menu']),initMarket:i=>renders.push(['init',i]),terminal:(a,b)=>renders.push(['terminal',a,b]),console}
 vm.createContext(context);vm.runInContext(switchCode,context)
 return {context,$,calls,navigations,renders,switchTo:code=>vm.runInContext('switchRegion('+JSON.stringify(code)+')',context)}
}
test('In-session market change preserves auth and switches profile without navigating',async()=>{
 const {context,calls,navigations,renders,switchTo}=fixture({email:'fixture@example.invalid',active:true,rev:4,data:[['ALVO'],{ALVO:[2,44]},{ALVO:'Iceland'}]})
 await switchTo('is')
 assert.equal(calls[0][0],'session');assert.equal(calls[0][2],'is')
 assert.equal(context.region,'is');assert.equal(context.currency,'ISK');assert.equal(context.active,'OMXICE:'+actualCatalog.is.examples[0])
 assert.deepEqual(context.fav,['ALVO']);assert.equal(context.notes.ALVO,'Iceland');assert.equal(context.notes.ABC,undefined)
 assert.equal(context.me.rev,4);assert.equal(context.db.length,0);assert.equal(context.feedVersion,null);assert.equal(context.autoFile,null);assert.equal(context.marketEpoch,1)
 assert.deepEqual(navigations,[]);assert.ok(renders.some(x=>x[0]==='url'&&x[1].includes('marked=is')));assert.ok(renders.some(x=>x[0]==='init'&&x[1]===2));assert.ok(!renders.some(x=>x[0]==='lock'))
})
test('A failing market request leaves current market and authenticated profile untouched',async()=>{
 const {context,navigations,renders,switchTo,$}=fixture(new Error('offline fixture'))
 await switchTo('se')
 assert.equal(context.region,'no');assert.equal(context.me.active,true);assert.equal(context.notes.ABC,'old market')
 assert.deepEqual(navigations,[]);assert.deepEqual(renders,[]);assert.match($('sync').textContent,/Kunne ikke bytte/)
})
test('A previously open company view stays open on the new market default instrument',async()=>{
 const {context,$,renders,switchTo}=fixture({email:'fixture@example.invalid',active:true,rev:0,data:[[],{},{}]})
 $('desk').hidden=false
 await switchTo('dk')
 assert.ok(renders.some(x=>x[0]==='terminal'&&x[1]===context.active&&x[2]==='Nyheter'))
})
test('Score labels distinguish buys, sells, neutral, missing and historical data',()=>{
 const x={tr:(no)=>no,stale:day=>day!=='today'}
 vm.createContext(x);vm.runInContext(scoreCode,x)
 assert.equal(x.scoreState(26,'today').kind,'pos');assert.equal(x.scoreState(-26,'today').kind,'neg')
 assert.equal(x.scoreState(25,'today').kind,'neutral');assert.equal(x.scoreState(-25,'today').kind,'neutral')
 assert.equal(x.scoreState(null,'today').kind,'missing');assert.equal(x.scoreState(70,'old').kind,'historical')
 assert.match(x.scoreCell(42,'today'),/\+42 \/ 100/);assert.match(x.scoreCell(null,'today'),/Mangler kursdata/)
})
test('News always provides a source fallback; Icelandic ALVO has verified issuer and alternate listing',()=>{
 const x={markets:actualCatalog,tr:(no)=>no,active:'OMXICE:ALVO',pre:'OMXICE:',region:'is',listed:()=>['ALVO','Alvotech'],ticker:()=> 'ALVO',document:{createElement:()=>el()},$:()=>el(),btn:(_root,_label,_action)=>el(),embedCalls:[]}
 x.embed=(root,type,options)=>x.embedCalls.push(options)
 vm.createContext(x);vm.runInContext(newsCode,x)
 const links=x.newsSources('OMXICE:ALVO','is')
 assert.ok(links.some(v=>v.url==='https://www.alvotech.com/newsroom'))
 assert.ok(links.some(v=>v.url.includes('nasdaq.com/european-market-activity/news/company-news')))
 assert.ok(x.newsSources('OSL:EQNR','no').some(v=>v.url.includes('equinor.com/news')))
 assert.ok(x.newsSources('OMXICE:ARION','is').some(v=>v.name==='Nasdaq Nordic'))
 x.newsPanel(el())
 assert.ok(x.embedCalls.some(v=>v.symbol==='NASDAQ:ALVO'&&v.feedMode==='symbol'))
 assert.ok(x.embedCalls.some(v=>v.feedMode==='all_symbols'))
})
test('Member script still parses',()=>assert.doesNotThrow(()=>new Function(piece("<script>'use strict';",'</script><script defer').slice(8))))
test('A pending old-market price response cannot modify the newly selected market',async()=>{
 const source=piece('let feedBusy=false','let autoFile=null')
 let resolve,loaded=false
 const stamp=el()
 const c={memberHost:true,me:{email:'fixture@example.invalid',active:true},autoFile:null,document:{hidden:false},region:'no',currency:'NOK',marketEpoch:0,db:[],latest:'',api:()=>new Promise(r=>resolve=r),tr:no=>no,$:()=>stamp,load:()=>{loaded=true},date:d=>d,stale:()=>false}
 vm.createContext(c);vm.runInContext(source,c)
 const job=vm.runInContext('updatePrices(true)',c)
 while(!resolve)await new Promise(r=>setImmediate(r)) // the stored copy is read first
 c.marketEpoch=1;c.region='se';c.currency='SEK';stamp.textContent='Sweden'
 resolve({configured:true,market:'no',currency:'NOK',asof:'2025-12-15',snapshot:'old',stocks:[],more:false})
 await job
 assert.equal(loaded,false);assert.equal(stamp.textContent,'Sweden')
})

function feedFixture(server){
 const source=piece('let feedBusy=false','let autoFile=null'),store=new Map(),loads=[],calls=[]
 const c={memberHost:true,me:{email:'fixture@example.invalid',active:true},autoFile:null,document:{hidden:false},region:'no',currency:'NOK',marketEpoch:0,db:[],latest:'',moduleName:'',active:'',tr:no=>no,date:d=>d,stale:()=>false,
  api:async(_a,p)=>{calls.push(JSON.parse(JSON.stringify(p)));return server(p)},
  storeDB:async action=>action({get:k=>store.get(k),put:(v,k)=>{store.set(k,structuredClone(v))}}),
  load:f=>{loads.push(f);c.db=f.stocks;c.latest=f.stocks[0].bars.at(-1)[0]}}
 const stamp=el(),desk=el();desk.hidden=true
 c.$=id=>id==='desk'?desk:stamp
 vm.createContext(c);vm.runInContext(source,c)
 return {c,store,loads,calls,stamp,update:(force=true)=>vm.runInContext('updatePrices('+force+')',c)}
}
const feedPage=(offset,snapshot='v1',asof='2026-12-30')=>({configured:true,market:'no',currency:'NOK',asof,snapshot,more:!offset,stocks:[{t:'S'+offset,n:'S',bars:[[asof,2,1,1.5,10]]}]})
const feedServer=state=>p=>!p.offset&&p.known===state.version?{configured:true,unchanged:true,market:'no',currency:'NOK',asof:state.asof,snapshot:state.version}:feedPage(p.offset,state.version,state.asof)
test('Prices are downloaded once and reused until the version changes',async()=>{
 const state={version:'v1',asof:'2026-12-30'},a=feedFixture(feedServer(state))
 await a.update()
 assert.equal(a.calls.length,2);assert.equal(a.loads.length,1)
 await a.update()
 assert.equal(a.calls.length,3);assert.equal(a.calls[2].known,'v1');assert.equal(a.loads.length,1)
 // Reopening the app: one short confirmation, then the stored copy.
 const b=feedFixture(feedServer(state));for(const [k,v] of a.store)b.store.set(k,v)
 await b.update(false)
 assert.equal(b.calls.length,1);assert.equal(b.loads[0].stocks.length,2);assert.match(b.stamp.textContent,/2026-12-30/)
 // New prices: a full download that replaces the stored copy.
 state.version='v2';state.asof='2026-12-31';await b.update()
 assert.equal(b.calls.length,3);assert.equal(b.c.latest,'2026-12-31');assert.equal(b.store.get('feed:no').snapshot,'v2')
})
test('A stored copy is never shown without confirmation from the server',async()=>{
 for(const server of [()=>{throw Error('no access')},()=>({configured:true,unchanged:true,market:'no',currency:'NOK',asof:'2026-12-30',snapshot:'other'}),()=>({configured:true,unchanged:true,market:'se',currency:'SEK',asof:'2026-12-30',snapshot:'v1'})]){
  const x=feedFixture(server);x.store.set('feed:no',{snapshot:'v1',stocks:feedPage(0).stocks})
  await x.update();assert.equal(x.loads.length,0)
 }
})
test('Blocked or damaged storage and a changed view fall back to a full download',async()=>{
 const state={version:'v1',asof:'2026-12-30'},x=feedFixture(feedServer(state))
 x.c.storeDB=async()=>{throw Error('blocked')}
 await x.update();assert.equal(x.loads.length,1);assert.equal(x.calls.length,2)
 const y=feedFixture(feedServer(state));y.store.set('feed:no',{snapshot:'v1',stocks:[]})
 await y.update();assert.equal(y.loads[0].stocks.length,2)
 y.c.latest='2026-12-01';await y.update()
 assert.equal(y.loads.length,2);assert.equal(y.loads[1].stocks.length,2)
})
