import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash,timingSafeEqual,scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import {readFileSync} from 'node:fs'
process.umask(0o077)
const {PORT=8713,STRIPE_TEST_KEY:key,STRIPE_TEST_PRICE:price}=process.env
const origin=process.env.ORIGIN||'http://127.0.0.1:'+PORT
const secure=origin.startsWith('https://')
if(!secure&&origin!=='http://127.0.0.1:'+PORT)throw Error('HTTPS required')
const selling=!!(key?.startsWith('sk_test_')&&price?.startsWith('price_'))
const db=new DatabaseSync(process.env.DB_PATH||'private.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash BLOB,customer TEXT UNIQUE); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,email TEXT,expires INTEGER)')
const run=(q,...args)=>db.prepare(q).run(...args),get=(q,...args)=>db.prepare(q).get(...args)
const rand=()=>randomBytes(32).toString('hex'),digest=t=>createHash('sha256').update(t).digest('hex')
const derive=(p,s)=>promisify(scrypt)(p,s,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
const attempts=new Map()
setInterval(()=>attempts.clear(),60000).unref()
async function stripe(path,params,id){
 const res=await fetch('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+key,...(id?{'Idempotency-Key':id}:{})},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error('Stripe')
 return res.json()
}
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 const fail=(error='Kontroller e-post og passord.')=>send(400,{error})
 try{
 const url=new URL(req.url,origin)
 if(req.method==='GET'&&url.pathname==='/'){
 const html=readFileSync('index.html','utf8')
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
 return res.end(selling?html.replace('Månedlig abonnement · administrer på Min side','TESTBETALING · Ingen ekte trekk').replace('Til betaling ·','Til testbetaling ·'):html)
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{error:'Avvist'})
 let body=''
 for await(const part of req){body+=part;if(body.length>4096)return fail()}
 const {email:addr,password,current}=JSON.parse(body)
 const action=url.pathname.slice(5),token=digest(req.headers.cookie?.match(/(?:^|; )np=([a-f0-9]{64})(?:;|$)/)?.[1]||'')
 run('DELETE FROM sessions WHERE expires<=?',Date.now())
 const user=get('SELECT users.* FROM users JOIN sessions USING(email) WHERE token=?',token)
 function cookie(value,age){res.setHeader('Set-Cookie','np='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':''))}
 if(action==='logout'){run('DELETE FROM sessions WHERE token=?',token);cookie('',0);return send(200,{})}
 if(action==='session'&&!user)return send(200,{selling})
 const ip=req.socket.remoteAddress
 attempts.set(ip,(attempts.get(ip)||0)+1)
 if(attempts.get(ip)>40)return send(429,{error:'Vent ett minutt.'})
 if(['login','signup','password'].includes(action)){
 const change=action==='password',email=change?user?.email:String(addr||'').trim().toLowerCase()
 if(!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<12||password.length>128)return fail('Bruk gyldig e-post og 12–128 tegn i passordet.')
 const record=get('SELECT * FROM users WHERE email=?',email)
 const salt=rand(),p=change?current:password
 if(typeof p!=='string'||p.length>128)return fail()
 const hash=await derive(p,record?.salt||salt)
 if(action==='signup'){
 if(record)return fail()
 run('INSERT INTO users(email,salt,hash) VALUES(?,?,?)',email,salt,hash)
 }else{
 if(!record||!timingSafeEqual(hash,record.hash))return fail()
 const fresh=change?await derive(password,salt):null
 if(get('SELECT salt FROM users WHERE email=?',email)?.salt!==record.salt)return fail()
 if(change){
 run('UPDATE users SET salt=?,hash=? WHERE email=?',salt,fresh,email)
 run('DELETE FROM sessions WHERE email=?',email)
 }
 }
 const id=rand()
 run('DELETE FROM sessions WHERE token=?',token)
 run('INSERT INTO sessions VALUES(?,?,?)',digest(id),email,Date.now()+86400000)
 cookie(id,86400);return send(200,{})
 }
 if(!user)return fail('Logg inn først.')
 const {email,customer}=user
 const active=!!(selling&&customer&&(await stripe('subscriptions?customer='+customer+'&status=active&price='+price)).data.length)
 if(action==='session')return send(200,{email,active,selling,customer:!!customer&&selling})
 if(!selling)return fail('Betaling er stengt.')
 if(action==='portal'&&customer){
 const result=await stripe('billing_portal/sessions',{customer,return_url:origin})
 return send(200,{url:result.url})
 }
 if(action==='checkout'&&!active){
 const item=await stripe('prices/'+price)
 if(!item.active||item.unit_amount!==19900||item.currency!=='nok'||item.recurring?.interval!=='month'||item.recurring.interval_count!==1||item.recurring.usage_type!=='licensed')return fail('Feil prisoppsett.')
 const cid=customer||(await stripe('customers',{email},digest(email))).id
 if(!customer)run('UPDATE users SET customer=? WHERE email=?',cid,email)
 const result=await stripe('checkout/sessions',{mode:'subscription',customer:cid,'line_items[0][price]':price,'line_items[0][quantity]':1,success_url:origin+'/?account',cancel_url:origin+'/?account'},cid+'-'+Math.floor(Date.now()/1800000))
 return send(200,{url:result.url})
 }
 return fail('Utilgjengelig')
 }catch{return send(503,{error:'Tjenesten er utilgjengelig. Prøv igjen.'})}
}).listen(Number(PORT),'127.0.0.1')
