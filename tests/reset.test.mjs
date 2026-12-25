import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {test} from 'node:test'
for(const name of ['VERCEL','DATABASE_URL','TRENDFYR_DATABASE_URL','STRIPE_SECRET_KEY','STRIPE_TEST_KEY','TRENDFYR_COMPLIMENTARY_EMAILS','RESEND_API_KEY'])delete process.env[name]
Object.assign(process.env,{PORT:'8713',ORIGIN:'http://127.0.0.1:8713',DB_PATH:':memory:'})
let mails=[],down=false
global.fetch=async(url,opts)=>{assert.equal(url,'https://api.resend.com/emails');mails.push(JSON.parse(opts.body));return {ok:!down,status:down?500:200}}
const {default:handler}=await import('../server.mjs')
let cookie=''
async function request(action,body={},status=200,token=''){
 let result,code
 await handler({url:'/api/'+action,method:'POST',body,headers:{origin:process.env.ORIGIN,'content-type':'application/json',cookie:token},socket:{remoteAddress:'local'}},{
 setHeader(key,val){if(key==='Set-Cookie')cookie=val.split(';')[0]},writeHead(n){code=n},end(value){result=JSON.parse(value)}})
 assert.equal(code,status,action+' '+(result?.error||''))
 return result
}
test('Forgotten password: one mail, one use, old sessions and password stop working',async()=>{
 const email='glemt@example.invalid',old=randomUUID(),fresh=randomUUID()
 await request('signup',{email,password:old});const before=cookie
 await request('forgot',{email},503)
 process.env.RESEND_API_KEY='fixture'
 assert.deepEqual(await request('forgot',{email:'ukjent@example.invalid'}),{});assert.equal(mails.length,0)
 down=true;assert.deepEqual(await request('forgot',{email}),{});down=false;mails=[]
 assert.deepEqual(await request('forgot',{email:email.toUpperCase(),lang:'sv'}),{})
 await request('forgot',{email});assert.equal(mails.length,1)
 assert.deepEqual(mails[0].to,[email]);assert.match(mails[0].subject,/Nytt lösenord/)
 const token=mails[0].text.match(/#reset=([a-f0-9]{64})/)[1]
 await request('reset',{token,password:'kort'},400)
 await request('reset',{token:'0'.repeat(64),password:fresh},400)
 await request('reset',{token,password:fresh})
 assert.equal((await request('session',{},200,cookie)).email,email)
 assert.equal((await request('session',{},200,before)).email,undefined)
 await request('reset',{token,password:randomUUID()},400)
 await request('login',{email,password:old},400)
 await request('login',{email,password:fresh})
})
