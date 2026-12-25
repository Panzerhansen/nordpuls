import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {siteFooter,siteFooterCSS,buildInfoPages} from './info-pages.mjs'
import {soonHTML,soonCSS,soonJS} from './coming-soon.mjs'
import {menuCSS,menuJS} from './soon-menu.mjs'
const s=readFileSync('index.html','utf8')
// Innlogging, ny konto og kjøp på app.trendfyr.no er satt på pause til databasen har mer kapasitet.
// Sett til false for å åpne igjen.
const LOGIN_PAUSED=process.env.LOGIN_PAUSED?process.env.LOGIN_PAUSED==='1':true
function part(start,end){
 const i=s.indexOf(start),j=s.indexOf(end,i+1)
 if(i<0||j<0)throw Error('Missing public template '+start)
 return s.slice(i,j)
}
const html=part('<!doctype html>','<div id=features>')+(LOGIN_PAUSED?'<style>'+soonCSS+menuCSS+'</style>'+soonHTML:'')+'<div hidden id=features></div></section><dialog id=account></dialog>'
const marketIds=Object.keys(JSON.parse(part('const markets=',';/*endmarkets*/').slice('const markets='.length)))
const js=[
`const $=id=>document.getElementById(id),params=new URLSearchParams(location.search)
const demoHost=location.hostname==='demo.trendfyr.no',memberHost=!demoHost
const region=!demoHost&&${JSON.stringify(marketIds)}.includes(params.get('marked'))?params.get('marked'):'no'
const market={examples:['EQNR','DNB','NHY']},pre='OSL:',syncQueue=Promise.resolve()
let me=null,enabled=false,featured='EQNR'
function closeDesk(){}`,
part('let tfMed63=null','function measure('),
part('function stale(day){','function tfStats('),
part('// Visuell forklaring','function tfModelPanel('),
part('function btn(target','\n'),
part('function embed(root','function advanced('),
part('function lockScreen','function ranking(').replaceAll("$('home').hidden=true;","").replace("if(me?.active)page(0);",""),
part('async function api(','async function session('),
`async function session(){
 try{
 me=await api('session');enabled=true
 if(me.active){location.replace('/api/member'+location.search+location.hash);return}
 $('login').textContent=me.email?'Min side':'Logg inn'
 if(params.get('checkout')==='1'&&me.email&&buyPlan()){
 $('account').close();lockScreen('Du sendes videre til sikker betaling.')
 try{const result=await api('checkout',{plan:buyPlan()});if(!result.url)throw Error();location.assign(result.url)}
 catch(e){lockScreen('Kunne ikke åpne Stripe. Prøv igjen eller gå tilbake til forsiden.',true)}
 }else lockScreen(params.get('checkout')==='1'&&!buyPlan()?'Velg abonnementet som passer deg.':me.email?'Du trenger et aktivt abonnement for å bruke Trendfyr.':'Logg inn for å åpne Trendfyr.')
 }catch{enabled=false;me=null;lockScreen('Kunne ikke hente kontoen din. Prøv igjen.',true)}
}`,
part('function accountUI(','function openRoute(').replace(/ if\(me.active\)\{[\s\S]*? btn\(controls,'Logg ut'/," btn(controls,'Logg ut'").replace("await session();if(a===","await session();if(me?.active)return;if(a==="),
`const loginPaused=${LOGIN_PAUSED}
${LOGIN_PAUSED?soonJS+'\n'+menuJS:''}
function pausedScreen(){
 document.body.classList.add('locked');document.body.classList.add('soon')
 for(const id of ['hero','features','login','gate'])$(id).hidden=true
 $('landing').hidden=false;$('soon').hidden=false;soonMenu();soonScene()
}
if(demoHost){document.body.classList.add('demo');front()}
else if(loginPaused)pausedScreen()
else{
 lockScreen('Henter kontoen din …')
 session().then(()=>{
 if(!enabled||me.active)return
 if(params.get('checkout')==='1'&&buyPlan()&&!me.email)accountUI('signup')
 else if(params.has('account'))accountUI()
 })
}`
].join('\n')
new Function(js)
if(js.includes('function ranking')||js.includes('function terminal')||js.includes('function page(')||!js.includes('demoBuy'))throw Error('Check public bundle')
mkdirSync('public',{recursive:true})
writeFileSync('public/index.html',html+'<style>'+siteFooterCSS+'</style>'+siteFooter+'<script>'+js+'</script></body></html>')
buildInfoPages()

