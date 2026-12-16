import assert from 'node:assert/strict'
import {randomUUID,randomBytes,scryptSync} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
const dir=mkdtempSync(join(tmpdir(),'trendfyr-complimentary-'))
const path=join(dir,'test.sqlite')
const email='owner@example.invalid',password=randomUUID(),salt=randomBytes(32).toString('hex')
const db=new DatabaseSync(path)
db.exec('CREATE TABLE users(email TEXT PRIMARY KEY,salt TEXT,hash BYTEA,customer TEXT UNIQUE)')
db.prepare('INSERT INTO users(email,salt,hash) VALUES(?,?,?)').run(email,salt,scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}))
db.close()
for(const name of ['VERCEL','DATABASE_URL','TRENDFYR_DATABASE_URL','STRIPE_SECRET_KEY','STRIPE_TEST_KEY','TRENDFYR_EOD_URL','TRENDFYR_EOD_TOKEN'])delete process.env[name]
Object.assign(process.env,{PORT:'8713',ORIGIN:'http://127.0.0.1:8713',DB_PATH:path,TRENDFYR_COMPLIMENTARY_EMAILS:' Owner@Example.Invalid , reserved@example.invalid '})
global.fetch=async()=>{throw Error('Unexpected external request')}
const {default:handler}=await import('../server.mjs')
let cookie=''
async function request(action,body={},status=200,token=cookie){
 let result,code
 await handler({url:'/api/'+action,method:action==='member'?'GET':'POST',body,headers:{origin:process.env.ORIGIN,'content-type':'application/json',cookie:token},socket:{remoteAddress:'local'}},{
 setHeader(key,val){if(key==='Set-Cookie')cookie=val.split(';')[0]},
 writeHead(n){code=n},end(value){result=action==='member'?value:JSON.parse(value)}
 })
 assert.equal(code,status,action+' '+(result?.error||''))
 return result
}
test('Complimentary access requires an existing authenticated account and no Stripe',async()=>{
 try{
 await request('member',{},303)
 await request('signup',{email:'reserved@example.invalid',password},400)
 await request('signup',{email,password},400)
 await request('login',{email,password:'incorrect-password'},400)
 await request('login',{email:email.toUpperCase(),password})
 const session=await request('session')
 assert.equal(session.active,true)
 assert.equal(session.complimentary,true)
 assert.equal(session.selling,false)
 assert.match(await request('member'),/function tfModelPanel/)
 assert.deepEqual(await request('prices',{market:'no'}),{configured:false})
 for(const region of ['no','se','dk','fi','is','ngm','senok','seeur','ngmeur']){
 await request('profile',{region,owner:email,data:[[],{},{}],rev:0})
 assert.equal((await request('session',{region})).active,true)
 }
 await request('checkout',{},400)
 await request('logout')
 await request('member',{},303)
 await request('signup',{email:'ordinary@example.invalid',password})
 assert.equal((await request('session')).active,false)
 await request('member',{},303)
 await request('prices',{market:'no'},400)
 }finally{rmSync(dir,{recursive:true,force:true})}
})
