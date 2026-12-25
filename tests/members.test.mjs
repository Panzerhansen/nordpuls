import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {test} from 'node:test'
// Run in an isolated process. Do not use a network or an external database.
for(const name of ['VERCEL','DATABASE_URL','TRENDFYR_DATABASE_URL','TRENDFYR_EOD_URL','TRENDFYR_EOD_TOKEN','TRENDFYR_COMPLIMENTARY_EMAILS'])delete process.env[name]
Object.assign(process.env,{PORT:'8713',ORIGIN:'http://127.0.0.1:8713',DB_PATH:':memory:',STRIPE_SECRET_KEY:'sk_live_local_fixture',STRIPE_PRICE_ID:'price_fixture',STRIPE_PRICE_BASIS:'price_basis',STRIPE_PRICE_ULTRA:'price_ultra'})
let ending=false,portal=null,portalDown=false,customerId='cus_test',active=false,price=19900,plan='price_fixture'
const email='qa@example.invalid',password=randomUUID(),url='https://checkout.example.invalid/'
global.fetch=async (resource,opts)=>{
 const u=new URL(resource)
 assert.equal(u.hostname,'api.stripe.com')
 const path=u.pathname.slice(4)
 const routes={
 'prices/price_fixture':{active:true,unit_amount:price,currency:'nok',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}},
 'prices/price_basis':{active:true,unit_amount:9900,currency:'nok',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}},
 'prices/price_ultra':{active:true,unit_amount:39900,currency:'nok',recurring:{interval:'month',interval_count:1,usage_type:'licensed'}},
 customers:{id:customerId},subscriptions:{data:active?[{id:'sub_test',cancel_at_period_end:ending,items:{data:[{price:{id:plan},current_period_end:1800000000}]}}]:[]},
 'checkout/sessions':{url},'billing_portal/sessions':{url}
 }
 assert.ok(Object.hasOwn(routes,path))
 if(path==='checkout/sessions'){
 bought=opts.body.get('line_items[0][price]')
 assert.equal(opts.body.get('customer'),customerId)
 }
 if(path==='billing_portal/sessions'){portal=opts.body;if(portalDown)return {ok:false}}
 return {ok:true,json:async()=>routes[path]}
}
const {default:handler}=await import('../server.mjs')
let cookie='',bought=''
async function request(action,body={},status=200,token=cookie){
 let result,code
 await handler({url:'/api/'+action,method:action==='member'?'GET':'POST',body,headers:{origin:process.env.ORIGIN,'content-type':'application/json',cookie:token},socket:{remoteAddress:customerId}},{
 setHeader(key,val){if(key==='Set-Cookie')cookie=val.split(';')[0]},
 writeHead(n){code=n},end(value){result=action==='member'?value:JSON.parse(value)}
 })
 assert.equal(code,status,action+' '+(result?.error||''))
 return result
}
test('Account, billing gate, independent market revisions and logout',async()=>{
 await request('member',{},303)
 await request('signup',{email,password})
 assert.equal((await request('session')).active,false)
 await request('member',{},303)
 await request('prices',{market:'no'},400)
 await request('checkout',{},400);await request('checkout',{plan:'toString'},400)
 for(const [p,id] of [['basis','price_basis'],['ultra','price_ultra']]){await request('checkout',{plan:p});assert.equal(bought,id)}
 price=19901;await request('checkout',{plan:'premium'},400)
 price=19900;assert.equal((await request('checkout',{plan:'premium'})).url,url);assert.equal(bought,'price_fixture')
 active=true
 assert.match(await request('member'),/function tfModelPanel/)
 assert.equal((await request('session')).active,true)
 assert.deepEqual(await request('prices',{market:'no'}),{configured:false})
 const data=[['ABC'],{ABC:[2,200]},{ABC:'Oslo'}]
 const other=[['ABC','VOLV_B'],{ABC:[1,300]},{ABC:'Stockholm'}]
 const save={owner:email,data,rev:0}
 await request('profile',save)
 await request('profile',{...save,region:'se',data:other})
 await request('profile',{...save,region:'se',data:other},409)
 await request('profile',{...save,region:'fake'},400)
 assert.deepEqual((await request('session',{region:'se'})).data,other)
 assert.deepEqual((await request('session',{region:'no'})).data,data)
 assert.deepEqual((await request('session',{region:'dk'})).data,[[],{},{}])
 assert.equal((await request('profile',{...save,region:'se',rev:1,data:other})).rev,2)
 assert.equal((await request('session')).rev,1)
 assert.equal((await request('portal')).url,url)
 const old=cookie,newPassword=randomUUID()
 await request('password',{current:password,password:newPassword})
 await request('member',{},303,old)
 await request('logout')
 await request('member',{},303)
 await request('login',{email,password:newPassword})
 assert.deepEqual((await request('session',{region:'se'})).data,other)
 active=false
 await request('member',{},303)
 await request('profile',{...save,rev:1},400)
 assert.deepEqual((await request('session')).data,[[],{},{}])
})
test('A member can cancel from the account page and sees when access ends',async()=>{
 const email='cancel@example.invalid',password=randomUUID()
 customerId='cus_cancel'
 await request('signup',{email,password});await request('checkout',{plan:'premium'})
 await request('portal',{cancel:true},400)
 active=true
 assert.deepEqual((await request('session')).billing,{plan:'premium',ending:false,date:1800000000})
 assert.equal((await request('portal',{cancel:true})).url,url)
 assert.equal(portal.get('flow_data[type]'),'subscription_cancel')
 assert.equal(portal.get('flow_data[subscription_cancel][subscription]'),'sub_test')
 assert.equal(portal.get('return_url'),process.env.ORIGIN+'/?account')
 portalDown=true;await request('portal',{cancel:true},503);portalDown=false
 ending=true;assert.equal((await request('session')).billing.ending,true)
 ending=false;active=false
})
test('Plans open only their own markets',async()=>{
 const email='plans@example.invalid',password=randomUUID()
 customerId='cus_plans'
 await request('signup',{email,password});await request('checkout',{plan:'basis'})
 active=true
 for(const [id,name,ok,no] of [['price_basis','basis',['no'],['se','us']],['price_fixture','premium',['no','se','is'],['us']],['price_ultra','ultra',['no','se','us'],[]]]){
  plan=id
  const s=await request('session');assert.equal(s.plan,name)
  for(const m of ok)await request('prices',{market:m})
  for(const m of no){await request('prices',{market:m},403);assert.ok(!s.markets.includes(m))}
 }
 plan='price_basis';await request('profile',{owner:email,data:[[],{},{}],rev:0,region:'se'},403)
 plan='price_unknown';assert.equal((await request('session')).active,false);await request('prices',{market:'no'},400)
 active=false;plan='price_fixture'
})
test('Scheduled refresh cannot run without its secret or configured provider',async()=>{
 const req=async authorization=>{
  let status,result
  await handler({url:'/api/prices-cron?market=no',method:'GET',headers:{authorization}},{setHeader(){},writeHead(n){status=n},end(x){result=JSON.parse(x)}})
  return {status,result}
 }
 delete process.env.CRON_SECRET
 assert.equal((await req('Bearer fixture')).status,403)
 process.env.CRON_SECRET='fixture'
 assert.equal((await req('Bearer invalid')).status,403)
 assert.deepEqual(await req('Bearer fixture'),{status:503,result:{configured:false}})
 delete process.env.CRON_SECRET
})
