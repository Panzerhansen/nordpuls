import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {randomBytes,createHash,timingSafeEqual,scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import {readFileSync} from 'node:fs'
import {makeBookHandler} from './ebook.mjs'
import {siteFooter,siteFooterCSS} from './info-pages.mjs'
import {schema as marketSchema,knownMarket,refreshMarket,readPrices,sourceConfigured,readDemo,readScores} from './market-data.mjs'
import {mailReady,sendReset} from './reset-mail.mjs'
import {PLANS,planFor,planAllows} from './plans.mjs'
process.umask(0o077)
const {PORT=8713}=process.env
const key=process.env.STRIPE_SECRET_KEY||process.env.STRIPE_TEST_KEY
// Norsk MVA 25 % (inkludert i prisen) på abonnementet: ID til en Stripe Tax Rate, settes i Vercel.
const taxRate=process.env.STRIPE_TAX_RATE_PREMIUM||''
const origin=process.env.ORIGIN||'http://127.0.0.1:'+PORT
const secure=origin.startsWith('https://')
const ebook=makeBookHandler({origin})
const memberHTML=()=>readFileSync('index.html','utf8').replace('<script type="application/json" id="snapshot">','<style>'+siteFooterCSS+'</style>'+siteFooter+'<script type="application/json" id="snapshot">')
if(!secure&&origin!=='http://127.0.0.1:'+PORT)throw Error('HTTPS required')
const stripeMode=key?.includes('_live_')?'live':'test'
const selling=!!(stripeMode==='live'&&(key?.startsWith('sk_live_')||key?.startsWith('rk_live_'))&&Object.values(PLANS).every(p=>p.price?.startsWith('price_')))
let pending
// Complimentary access is configured on the server, never supplied by the client.
const complimentaryEmails=new Set((process.env.TRENDFYR_COMPLIMENTARY_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))
const complimentary=user=>!!user&&complimentaryEmails.has(user.email)
// Returns 'basis', 'premium' or 'ultra' for an active customer, otherwise null. Stripe is the source of truth.
async function accessPlan(user){
 if(!user)return null
 if(complimentary(user))return 'ultra'
 if(!selling||!user.customer)return null
 return planFor(await subscriptions(user.customer))
}
// The subscription behind the customer's plan, with the date it renews or ends.
async function billing(customer){
 const list=await subscriptions(customer),plan=planFor(list),sub=plan&&list.find(x=>planFor([x])===plan)
 if(!sub)return null
 const period=sub.items?.data?.[0]?.current_period_end??sub.current_period_end??null
 return {id:sub.id,plan,ending:!!(sub.cancel_at||sub.cancel_at_period_end),date:sub.cancel_at||period}
}
const subscriptions=async customer=>(await stripe('subscriptions?customer='+encodeURIComponent(customer)+'&status=active&limit=100')).data
// Only the production deployment may reach the database. Preview deployments run without one.
const databaseAllowed=!process.env.VERCEL_ENV||process.env.VERCEL_ENV==='production'
const databaseUrl=databaseAllowed?process.env.DATABASE_URL||process.env.TRENDFYR_DATABASE_URL:undefined
async function storage(){
 const schema='CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash BYTEA,customer TEXT UNIQUE); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,email TEXT,expires BIGINT); CREATE TABLE IF NOT EXISTS resets(token TEXT PRIMARY KEY,email TEXT NOT NULL,created BIGINT NOT NULL,expires BIGINT NOT NULL); CREATE TABLE IF NOT EXISTS profiles(email TEXT PRIMARY KEY,rev INTEGER NOT NULL,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS market_profiles(email TEXT NOT NULL,market TEXT NOT NULL,rev INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(email,market)); '+marketSchema
 if(databaseUrl){
 const {Pool}=await import('pg')
 const pool=new Pool({connectionString:databaseUrl,max:3,connectionTimeoutMillis:5000})
 await pool.query(schema)
 const query=(q,args)=>{let n=0;return pool.query(q.replaceAll('?',()=>'$'+(++n)),args)}
 return {run:async(q,...args)=>(await query(q,args)).rowCount,get:async(q,...args)=>(await query(q,args)).rows[0]}
 }
 if(process.env.VERCEL||secure)throw Error('Database required')
 const {DatabaseSync}=await import('node:sqlite')
 const db=new DatabaseSync(process.env.DB_PATH||'private.sqlite')
 db.exec(schema)
 return {run:(q,...args)=>db.prepare(q).run(...args).changes,get:(q,...args)=>db.prepare(q).get(...args)}
}
function validProfile(data){
 const ticker=t=>typeof t==='string'&&/^[A-Z0-9._-]{1,24}$/.test(t)
 const dict=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(ticker)
 return Array.isArray(data)&&data.length===3&&Array.isArray(data[0])&&data[0].every(ticker)&&dict(data[1])&&Object.values(data[1]).every(v=>Array.isArray(v)&&v.length===2&&v.every(x=>Number.isFinite(x)&&x>0))&&dict(data[2])&&Object.values(data[2]).every(v=>typeof v==='string'&&v.length<=1500)
}
const rand=()=>randomBytes(32).toString('hex'),digest=t=>createHash('sha256').update(t).digest('hex')
const derive=(p,s)=>promisify(scrypt)(p,s,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
const attempts=new Map()
setInterval(()=>attempts.clear(),60000).unref()
async function stripe(path,params,id){
 const res=await fetch('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+key,...(id?{'Idempotency-Key':id}:{})},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error('Stripe')
 return res.json()
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 const fail=(error='Kontroller e-post og passord.')=>send(400,{error})
 try{
 const url=new URL(req.url,origin)
 if(await ebook(req,res,url))return
 if(!process.env.VERCEL&&req.method==='GET'&&/^\/(?:personvern|vilkar|kontakt|om-trendfyr|metode|risiko|ordliste|sporsmal|e-bok(?:\/takk|\/hent)?)$/.test(url.pathname)){
  const html=readFileSync('public'+url.pathname+'.html','utf8');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)
 }
 if(!process.env.VERCEL&&req.method==='GET'&&['/ebook-cover.webp','/ebook-smakebit.pdf'].includes(url.pathname)){
  const buf=readFileSync('public'+url.pathname);res.writeHead(200,{'Content-Type':url.pathname.endsWith('pdf')?'application/pdf':'image/webp'});return res.end(buf)
 }
 if(req.method==='GET'&&url.pathname==='/api/prices-cron'){
  const secret=process.env.CRON_SECRET
  if(!secret||!timingSafeEqual(Buffer.from(digest(req.headers.authorization||'')),Buffer.from(digest('Bearer '+secret))))return send(403,{error:'Avvist'})
  const market=url.searchParams.get('market')||'no'
  if(!knownMarket(market))return fail('Ukjent marked.')
  if(!sourceConfigured(market))return send(503,{configured:false})
  const db=await (pending??=storage().catch(e=>{pending=null;throw e}))
  const current=await refreshMarket(db,market,true)
  return send(current?.failed?503:200,{market,asof:current?.asof,count:current?.count,refreshFailed:!!current?.failed})
 }
 if(req.method==='GET'&&url.pathname==='/api/demo'){
  const db=await (pending??=storage().catch(e=>{pending=null;throw e}))
  const data=await readDemo(db,'no',['EQNR','DNB','NHY'])
  res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=3600')
  res.setHeader('Access-Control-Allow-Origin','https://demo.trendfyr.no')
  return send(data.stocks?.length?200:503,data)
 }
 if(req.method==='GET'&&url.pathname==='/api/score'){
  const market=url.searchParams.get('market')||'us',tickers=[...new Set((url.searchParams.get('t')||'').toUpperCase().split(',').filter(t=>/^[A-Z0-9_]{1,12}$/.test(t)))].slice(0,10),top=Math.min(50,Math.max(0,parseInt(url.searchParams.get('top')||'0',10)||0))
  if(!knownMarket(market)||!tickers.length&&!top)return fail('Ugyldig forespørsel.')
  const db=await (pending??=storage().catch(e=>{pending=null;throw e}))
  const data=await readScores(db,market,tickers,{top})
  res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=3600')
  res.setHeader('Access-Control-Allow-Origin','https://trendfyr.no')
  return send(data.stocks?.length||data.top?.length?200:503,data)
 }
 if(req.method==='GET'&&url.pathname==='/api/member'){
 const redirect=()=>{res.writeHead(303,{Location:'/'});res.end()}
 const id=req.headers.cookie?.match(/(?:^|; *)np=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(!id)return redirect()
 const {get}=await (pending??=storage().catch(e=>{pending=null;throw e}))
 const member=await get('SELECT users.email,customer FROM users JOIN sessions USING(email) WHERE token=? AND expires>?',digest(id),Date.now())
 if(!(await accessPlan(member)))return redirect()
 const html=memberHTML()
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Vary':'Cookie'})
 return res.end(html)
 }
 if(!process.env.VERCEL&&req.method==='GET'&&url.pathname==='/'){
 const html=memberHTML()
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
 return res.end(selling&&stripeMode==='test'?html.replace('Månedlig abonnement · administrer på Min side','TESTBETALING · Ingen ekte trekk').replace('Til betaling ·','Til testbetaling ·'):selling?html.replace('Forhåndsvisning · Salget har ikke åpnet','Betaling med Stripe · fra 99 kr/mnd'):html)
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{error:'Avvist'})
 if(process.env.VERCEL&&!process.env.ORIGIN)return fail('Mangler konfigurasjon')
 const {run,get}=await (pending??=storage().catch(e=>{pending=null;throw e}))
 let body=req.body?JSON.stringify(req.body):''
 if(!body)for await(const part of req){body+=part;if(body.length>131072)return fail()}
 if(body.length>131072)return fail()
 const {email:addr,password,current,data,rev,owner,region='no'}=JSON.parse(body)
 if(!['no','se','dk','fi','is','ngm','senok','seeur','ngmeur'].includes(region))return fail('Ukjent marked.')
 const action=url.pathname.slice(5),token=digest(req.headers.cookie?.match(/(?:^|; )np=([a-f0-9]{64})(?:;|$)/)?.[1]||'')
 await run('DELETE FROM sessions WHERE expires<=?',Date.now())
 const user=await get('SELECT users.* FROM users JOIN sessions USING(email) WHERE token=?',token)
 function cookie(value,age){res.setHeader('Set-Cookie','np='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':''))}
 if(action==='logout'){await run('DELETE FROM sessions WHERE token=?',token);cookie('',0);return send(200,{})}
 if(action==='session'&&!user)return send(200,{selling,live:stripeMode==='live'})
 const ip=process.env.VERCEL?req.headers['x-real-ip']:req.socket.remoteAddress
 attempts.set(ip,(attempts.get(ip)||0)+1)
 if(attempts.get(ip)>40)return send(429,{error:'Vent ett minutt.'})
 async function start(email){
 const id=rand()
 await run('DELETE FROM sessions WHERE token=?',token)
 await run('INSERT INTO sessions VALUES(?,?,?)',digest(id),email,Date.now()+86400000)
 cookie(id,86400);return send(200,{})
 }
 // Forgotten password. The answer and its timing are the same whether or not the account exists.
 if(action==='forgot'){
 const email=String(addr||'').trim().toLowerCase()
 if(!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email))return fail('Bruk en gyldig e-postadresse.')
 if(!mailReady())return send(503,{error:'E-post er ikke satt opp.'})
 const work=async()=>{
 const now=Date.now()
 await run('DELETE FROM resets WHERE expires<=?',now)
 if(!await get('SELECT email FROM users WHERE email=?',email))return
 if(await get('SELECT token FROM resets WHERE email=? AND created>?',email,now-120000))return
 const secret=rand()
 await run('INSERT INTO resets VALUES(?,?,?,?)',digest(secret),email,now,now+3600000)
 try{await sendReset(email,origin+'/#reset='+secret,JSON.parse(body).lang)}
 catch(e){console.error('Reset mail failed:',e.message);await run('DELETE FROM resets WHERE token=?',digest(secret))}
 }
 await Promise.all([work(),new Promise(r=>setTimeout(r,1500))])
 return send(200,{})
 }
 if(action==='reset'){
 const secret=JSON.parse(body).token,old='Lenken er brukt eller utløpt.'
 if(typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret))return fail(old)
 if(typeof password!=='string'||password.length<12||password.length>128)return fail('Bruk 12–128 tegn i passordet.')
 const row=await get('SELECT email FROM resets WHERE token=? AND expires>?',digest(secret),Date.now())
 if(!row)return fail(old)
 const salt=rand(),hash=await derive(password,salt)
 if(!await run('DELETE FROM resets WHERE token=?',digest(secret)))return fail(old)
 await run('UPDATE users SET salt=?,hash=? WHERE email=?',salt,hash,row.email)
 await run('DELETE FROM resets WHERE email=?',row.email)
 await run('DELETE FROM sessions WHERE email=?',row.email)
 return start(row.email)
 }
 if(['login','signup','password'].includes(action)){
 const change=action==='password',email=change?user?.email:String(addr||'').trim().toLowerCase()
 if(!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<12||password.length>128)return fail('Bruk gyldig e-post og 12–128 tegn i passordet.')
 const record=await get('SELECT * FROM users WHERE email=?',email)
 const salt=rand(),p=change?current:password
 if(typeof p!=='string'||p.length>128)return fail()
 const hash=await derive(p,record?.salt||salt)
 if(action==='signup'){
 if(record||complimentaryEmails.has(email))return fail()
 await run('INSERT INTO users(email,salt,hash) VALUES(?,?,?)',email,salt,hash)
 }else{
 if(!record||!timingSafeEqual(hash,record.hash))return fail()
 const fresh=change?await derive(password,salt):null
 if((await get('SELECT salt FROM users WHERE email=?',email))?.salt!==record.salt)return fail()
 if(change){
 await run('UPDATE users SET salt=?,hash=? WHERE email=?',salt,fresh,email)
 await run('DELETE FROM sessions WHERE email=?',email)
 await run('DELETE FROM resets WHERE email=?',email)
 }
 }
 return start(email)
 }
 if(!user)return fail('Logg inn først.')
 const {email,customer}=user
 const plan=await accessPlan(user),active=!!plan
 if(action==='prices'){
 if(!active)return fail('Aktivt abonnement kreves.')
 const {market,offset=0,asof,snapshot}=JSON.parse(body)
 if(!knownMarket(market)||!Number.isInteger(offset)||offset<0||offset>=1000||offset%50!==0)return fail('Ugyldig marked eller side')
 if(!planAllows(plan,market))return send(403,{error:'Markedet er ikke med i abonnementet ditt.'})
 return send(200,await readPrices({run,get},{market,offset,asof,snapshot}))
 }
 if(action==='profile'){
 if(!active)return fail('Aktivt abonnement kreves.')
 if(!planAllows(plan,region))return send(403,{error:'Markedet er ikke med i abonnementet ditt.'})
 if(owner!==email||!validProfile(data)||!Number.isSafeInteger(rev)||rev<0)return fail('Ugyldig profil')
 const saved=region!=='no'?(rev===0?
 await run('INSERT INTO market_profiles(email,market,rev,data) VALUES(?,?,1,?) ON CONFLICT(email,market) DO NOTHING',email,region,JSON.stringify(data)):
 await run('UPDATE market_profiles SET rev=rev+1,data=? WHERE email=? AND market=? AND rev=?',JSON.stringify(data),email,region,rev)
 ):rev===0?await run('INSERT INTO profiles VALUES(?,1,?) ON CONFLICT(email) DO NOTHING',email,JSON.stringify(data)):await run('UPDATE profiles SET rev=rev+1,data=? WHERE email=? AND rev=?',JSON.stringify(data),email,rev)
 if(!saved)return send(409,{error:'Endret på en annen enhet. Last siden på nytt før du fortsetter.'})
 return send(200,{rev:rev+1})
 }
 const profile=action!=='session'||!active||!planAllows(plan,region)?null:region==='no'?await get('SELECT rev,data FROM profiles WHERE email=?',email):await get('SELECT rev,data FROM market_profiles WHERE email=? AND market=?',email,region)
 if(action==='session'&&!active)return send(200,{email,active:false,selling,live:stripeMode==='live',customer:!!customer,data:[[],{},{}],rev:0})
 const paid=action==='session'&&selling&&customer?await billing(customer).catch(()=>null):null
 if(action==='session')return send(200,{email,billing:paid&&{plan:paid.plan,ending:paid.ending,date:paid.date},rev:profile?.rev||0,data:profile?JSON.parse(profile.data):[[],{},{}],active,plan,markets:PLANS[plan].markets,complimentary:complimentary(user),selling,live:stripeMode==='live',customer:!!customer&&selling})
 if(!selling)return fail('Betaling er stengt.')
 if(action==='portal'&&customer){
 const back=origin+'/?account'
 // Straight to Stripe's cancellation page. Never fall back to the ordinary portal here: the customer must not think it worked.
 if(JSON.parse(body).cancel===true){
 const sub=await billing(customer)
 if(!sub)return fail('Fant ikke noe aktivt abonnement.')
 const result=await stripe('billing_portal/sessions',{customer,return_url:back,'flow_data[type]':'subscription_cancel','flow_data[subscription_cancel][subscription]':sub.id,'flow_data[after_completion][type]':'redirect','flow_data[after_completion][redirect][return_url]':back})
 return send(200,{url:result.url})
 }
 // Go straight to the plan change when plan switching is enabled in the Stripe portal, otherwise open the ordinary portal.
 let result=null
 if(active&&JSON.parse(body).change===true){
 const sub=(await subscriptions(customer)).find(x=>planFor([x]))
 if(sub)try{result=await stripe('billing_portal/sessions',{customer,return_url:back,'flow_data[type]':'subscription_update','flow_data[subscription_update][subscription]':sub.id})}catch{result=null}
 }
 result??=await stripe('billing_portal/sessions',{customer,return_url:back})
 return send(200,{url:result.url})
 }
 if(action==='checkout'&&!active){
 const chosen=JSON.parse(body).plan
 if(typeof chosen!=='string'||!Object.hasOwn(PLANS,chosen))return fail('Velg Basis, Premium eller Ultra.')
 const {price,amount}=PLANS[chosen]
 const item=await stripe('prices/'+price)
 if(!item.active||item.unit_amount!==amount||item.currency!=='nok'||item.recurring?.interval!=='month'||item.recurring.interval_count!==1||item.recurring.usage_type!=='licensed')return fail('Feil prisoppsett.')
 const cid=customer||(await stripe('customers',{email},digest(email))).id
 if(!customer)await run('UPDATE users SET customer=? WHERE email=?',cid,email)
 const result=await stripe('checkout/sessions',{mode:'subscription',customer:cid,'line_items[0][price]':price,'line_items[0][quantity]':1,...(taxRate?{'line_items[0][tax_rates][0]':taxRate}:{}),success_url:origin+'/?account',cancel_url:origin+'/?account'},cid+'-'+chosen+'-'+Math.floor(Date.now()/1800000))
 return send(200,{url:result.url})
 }
 return fail('Utilgjengelig')
 }catch{return send(503,{error:'Tjenesten er utilgjengelig. Prøv igjen.'})}
}
if(!process.env.VERCEL&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)createServer(handler).listen(Number(PORT),'127.0.0.1')
