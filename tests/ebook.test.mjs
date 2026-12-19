import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCipheriv,createHash,randomBytes} from 'node:crypto'
import {createServer} from 'node:http'
import {BOOK,decryptBook,makeBookHandler,validPaidSession} from '../ebook.mjs'
const secret=randomBytes(32).toString('hex'),iv=randomBytes(12),c=createCipheriv('aes-256-gcm',Buffer.from(secret,'hex'),iv)
c.setAAD(Buffer.from(BOOK.sku))
const pdf=Buffer.from('%PDF-1.5\nnot a real book, test fixture');const enc=Buffer.concat([iv,c.update(pdf),c.final(),c.getAuthTag()]).toString('base64')
const price={id:'price_TEST',active:true,livemode:true,type:'one_time',currency:'nok',unit_amount:6900,product:BOOK.product,lookup_key:BOOK.lookup,recurring:null}
const sid='cs_live_SIMULATED123456789'
function paid(binding){return {id:sid,livemode:true,mode:'payment',status:'complete',payment_status:'paid',amount_total:6900,currency:'nok',metadata:{sku:BOOK.sku,binding,price_id:price.id},line_items:{has_more:false,data:[{quantity:1,amount_total:6900,currency:'nok',price}]},payment_intent:{status:'succeeded',currency:'nok',amount_received:6900,latest_charge:{paid:true,status:'succeeded',refunded:false,amount_refunded:0,disputed:false}}}}
test('the encrypted payload authenticates and wrong keys fail',()=>{
 assert.equal(decryptBook(secret,enc).toString(),pdf.toString())
 assert.throws(()=>decryptBook('0'.repeat(64),enc))
 assert.throws(()=>decryptBook(secret,enc.slice(0,-8)+'AAAAAAAA'))
})
test('checkout requires exact paid live one-time product, amount, browser binding, and unrefunded charge',()=>{
 const b='b'.repeat(64)
 assert.equal(validPaidSession(paid(b),b),true)
 for(const mutate of [
 s=>s.livemode=false,s=>s.payment_status='unpaid',s=>s.mode='subscription',s=>s.amount_total=19900,s=>s.currency='usd',
 s=>s.metadata.binding='c'.repeat(64), s=>s.line_items.data[0].quantity=2,s=>s.line_items.data[0].price={...price,product:'other'},s=>s.payment_intent.latest_charge.refunded=true,s=>s.payment_intent.latest_charge.amount_refunded=1,s=>s.payment_intent.latest_charge.disputed=true,s=>s.payment_intent.latest_charge=null
 ]){const s=structuredClone(paid(b));mutate(s);assert.equal(validPaidSession(s,b),false)}
})
test('local-currency purchases validate against the fixed SEK, DKK and EUR amounts',()=>{
 const b='b'.repeat(64)
 const local=(cur,amt)=>{const s=structuredClone(paid(b));s.currency=cur;s.amount_total=amt;s.line_items.data[0].currency=cur;s.line_items.data[0].amount_total=amt;s.payment_intent.currency=cur;s.payment_intent.amount_received=amt;return s}
 for(const [cur,amt] of Object.entries(BOOK.local))assert.equal(validPaidSession(local(cur,amt),b),true)
 assert.equal(validPaidSession(local('sek',4500),b),false)
 assert.equal(validPaidSession(local('eur',6900),b),false)
 const mixed=local('sek',BOOK.local.sek);mixed.payment_intent.currency='nok';assert.equal(validPaidSession(mixed,b),false)
})
test('end-to-end checkout, unpaid denial, browser binding, verified PDF download and invoice',async()=>{
 let session,binding,priceCreated=0,productCreated=0
 const stripe=async(url,options)=>{
  const p=new URL(url).pathname,body=options.body
  if(p==='/v1/prices'&&!body)return Response.json({data:[]})
  if(p==='/v1/products/'+BOOK.product)return new Response('missing',{status:404})
  if(p==='/v1/products'){productCreated++;assert.equal(body.get('id'),BOOK.product);return Response.json({id:BOOK.product,active:true,livemode:true,metadata:{sku:BOOK.sku}})}
  if(p==='/v1/prices'&&body){priceCreated++;assert.equal(body.get('unit_amount'),'6900');assert.equal(body.get('lookup_key'),BOOK.lookup);return Response.json(price)}
  if(p==='/v1/checkout/sessions'){
   assert.equal(body.get('mode'),'payment');assert.equal(body.get('line_items[0][price]'),price.id)
   assert.equal(body.get('allowed_payment_method_types[0]'),'card');assert.equal(body.has('payment_method_types[0]'),false)
   assert.equal(body.get('customer_email'),'test@example.com')
   assert.equal(body.get('payment_intent_data[receipt_email]'),'test@example.com')
   assert.equal(body.get('invoice_creation[enabled]'),'true')
   binding=body.get('metadata[binding]');session=paid(binding);session.payment_status='unpaid'
   return Response.json({id:sid,livemode:true,url:'https://checkout.stripe.com/c/pay/cs_live_SIMULATED'})
  }
  if(p==='/v1/checkout/sessions/'+sid)return Response.json(session)
  if(p.startsWith('/v1/checkout/sessions/cs_live_'))return new Response('{}',{status:404})
  throw Error('Unknown provider call: '+p)
 }
 const origin='https://app.trendfyr.no',handler=makeBookHandler({key:'sk_live_FAKE',deliveryKey:secret,origin,request:stripe,bookData:enc})
 const server=createServer(async(req,res)=>{if(!await handler(req,res,new URL(req.url,origin))){res.writeHead(404);res.end()}})
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port
 try{
  assert.deepEqual(await (await fetch(url+'/api/ebook-config')).json(),{available:true,edition:1,epub:false})
  const checkout=(body,o=origin)=>fetch(url+'/api/ebook-checkout',{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify(body)})
  assert.equal((await checkout({email:'test@example.com',accept:false})).status,400)
  assert.equal((await checkout({email:'test@example.com',accept:true},'https://evil.example')).status,403)
  const created=await checkout({email:'test@example.com',accept:true})
  assert.equal(created.status,200);assert.equal(priceCreated,1);assert.equal(productCreated,1)
  const cookie=created.headers.get('set-cookie').split(';')[0]
  assert.match(created.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/)
  assert.equal(binding,createHash('sha256').update(cookie.split('=')[1]).digest('hex'))
  const link='/api/ebook-download?session_id='+sid
  assert.equal((await fetch(url+link,{headers:{cookie}})).status,403)
  session.payment_status='paid';session.invoice={hosted_invoice_url:'https://invoice.stripe.com/i/xyz'}
  // Betalingsreferansen alene er nok: andre nettlesere og enheter får også boka.
  assert.equal((await fetch(url+link)).status,200)
  assert.equal((await fetch(url+'/api/ebook-download?session_id=cs_live_WRONG12345678')).status,404)
  const result=await fetch(url+link,{headers:{cookie}})
  assert.equal(result.status,200);assert.equal(result.headers.get('content-type'),'application/pdf')
  assert.equal(Buffer.from(await result.arrayBuffer()).toString(),pdf.toString())
  assert.deepEqual(await (await fetch(url+'/api/ebook-confirm?session_id='+sid,{headers:{cookie}})).json(),{paid:true,epub:false,receipt:'https://invoice.stripe.com/i/xyz'})
  assert.equal((await fetch(url+'/ebook-payload.mjs')).status,404)
  session.payment_intent.latest_charge.amount_refunded=6900
  assert.equal((await fetch(url+link,{headers:{cookie}})).status,403)
 }finally{server.close()}
})

test('public WordPress purchase form redirects directly to verified Stripe Checkout; origin and terms enforced',async()=>{
 let made=0
 const origin='https://app.trendfyr.no',publicOrigin='https://trendfyr.no'
 const request=async(url,opt)=>{
  const p=new URL(url).pathname
  if(p==='/v1/prices/price_TEST')return Response.json(price)
  if(p==='/v1/checkout/sessions'){
   made++;assert.equal(opt.body.get('mode'),'payment');assert.equal(opt.body.get('customer_email'),'public@example.com')
   assert.equal(opt.body.get('allowed_payment_method_types[0]'),'card');assert.equal(opt.body.has('payment_method_types[0]'),false)
   assert.equal(opt.body.get('cancel_url'),'https://trendfyr.no/index.php/e-bok/?kjop=avbrutt#kjop')
   assert.equal(opt.body.get('success_url'),origin+'/e-bok/takk?session_id={CHECKOUT_SESSION_ID}')
   return Response.json({id:sid,livemode:true,url:'https://checkout.stripe.com/c/pay/cs_live_SIMULATED'})
  }
  throw Error('unexpected '+p)
 }
 const h=makeBookHandler({key:'sk_live_FAKE',deliveryKey:secret,origin,request,configuredPrice:'price_TEST',bookData:enc})
 const server=createServer(async(req,res)=>{if(!await h(req,res,new URL(req.url,origin))){res.writeHead(404);res.end()}})
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port
 try{
  const config=await fetch(url+'/api/ebook-config',{headers:{origin:publicOrigin}})
  assert.equal(config.headers.get('access-control-allow-origin'),publicOrigin)
  assert.deepEqual(await config.json(),{available:true,edition:1,epub:false})
  const evil=await fetch(url+'/api/ebook-config',{headers:{origin:'https://evil.example'}})
  assert.equal(evil.headers.get('access-control-allow-origin'),null)
  const order=(origin,accept)=>fetch(url+'/api/ebook-order',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email:'public@example.com',accept}),redirect:'manual'})
  assert.equal((await order('https://evil.example','yes')).status,403)
  const missing=await order(publicOrigin,'no')
  assert.equal(missing.status,303);assert.match(missing.headers.get('location'),/kjop=kontroller/)
  assert.equal(made,0)
  const ok=await order(publicOrigin,'yes')
  assert.equal(ok.status,303);assert.equal(made,1);assert.equal(ok.headers.get('location'),'https://checkout.stripe.com/c/pay/cs_live_SIMULATED')
  assert.match(ok.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/)
 }finally{server.close()}
})
test('edition 2 PDF and EPUB open through the wrapped content key',async()=>{
 const {wrapContentKey,openV2}=await import('../ebook.mjs')
 const ck=randomBytes(32),seal=(buf,aad)=>{const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',ck,iv);c.setAAD(Buffer.from(aad));return Buffer.concat([iv,c.update(buf),c.final(),c.getAuthTag()]).toString('base64')}
 const epub=Buffer.from('PK\x03\x04mimetypeapplication/epub+zip','latin1'),pdf2=Buffer.from('%PDF-1.7 v2')
 const v2={wrapped:wrapContentKey(secret,ck),pdf:seal(pdf2,BOOK.sku+':pdf-v2'),epub:seal(epub,BOOK.sku+':epub-v2')}
 assert.equal(openV2(secret,'epub',v2).toString('latin1'),epub.toString('latin1'))
 assert.equal(openV2(secret,'pdf',v2).toString(),pdf2.toString())
 assert.equal(openV2(secret,'epub',{wrapped:'',pdf:'',epub:''}),null)
 assert.throws(()=>openV2('0'.repeat(64),'pdf',v2))
 assert.throws(()=>openV2(secret,'pdf',{...v2,pdf:v2.epub}))
})
