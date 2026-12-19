import {createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual} from 'node:crypto'
import payload from './ebook-payload.mjs'
import epubPayload from './ebook-epub-payload.mjs'
import pdfV2Payload from './ebook-pdf2-payload.mjs'
import v2WrappedKey from './ebook-v2-key.mjs'

export const BOOK = Object.freeze({sku:'trendfyr-ebook-2027-v1',product:'trendfyr_ebook_2027',lookup:'trendfyr_ebook_2027_nok_69',name:'Trendfyr – Teknisk analyse av aksjer (PDF)',amount:6900,currency:'nok',local:Object.freeze({sek:6900,dkk:4500,eur:590})})
// Beløp (inkl. avgifter) per valuta. NOK er grunnprisen; SEK/DKK/EUR ligger som currency_options på samme Stripe-pris.
const optionsOK=p=>Object.entries(p?.currency_options||{}).every(([c,o])=>amountFor(c)===o?.unit_amount)
const amountFor=c=>c===BOOK.currency?BOOK.amount:(Object.hasOwn(BOOK.local,c)?BOOK.local[c]:null)
const sha=s=>createHash('sha256').update(s).digest('hex')
const match=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const cookieValue=req=>req.headers.cookie?.match(/(?:^|; *)tfebook=([a-f0-9]{64})(?:;|$)/)?.[1]
const keyOK=k=>typeof k==='string'&&/^(?:sk|rk)_live_/.test(k)
const secretOK=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k)
const sidOK=s=>typeof s==='string'&&/^cs_live_[A-Za-z0-9_]{8,180}$/.test(s)
// Utgave 2.0 (PDF og EPUB) er kryptert med en egen innholdsnøkkel. Innholdsnøkkelen ligger i repoet
// pakket inn (AES-256-GCM) med en nøkkel avledet fra TRENDFYR_EBOOK_KEY_2027, så ingen ny Vercel-variabel trengs.
const wrapKey=k=>createHmac('sha256',Buffer.from(k,'hex')).update('trendfyr-v2-wrap').digest()
const gcm=(key,data,aad)=>{const b=Buffer.from(data,'base64'),d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAAD(Buffer.from(aad));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(12,-16)),d.final()])}
export function wrapContentKey(key,contentKey){
 if(!secretOK(key)||contentKey.length!==32)throw Error('Wrap not available')
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',wrapKey(key),iv);c.setAAD(Buffer.from(BOOK.sku+':v2-key'))
 return Buffer.concat([iv,c.update(contentKey),c.final(),c.getAuthTag()]).toString('base64')
}
export function openV2(key,kind,{wrapped=v2WrappedKey,pdf=pdfV2Payload,epub=epubPayload}={}){
 if(!secretOK(key))throw Error('Delivery not configured')
 const data=kind==='epub'?epub:pdf
 if(!wrapped||!data)return null
 const ck=gcm(wrapKey(key),wrapped,BOOK.sku+':v2-key')
 const out=gcm(ck,data,BOOK.sku+':'+kind+'-v2')
 const magic=kind==='epub'?'PK\x03\x04':'%PDF-'
 if(!out.subarray(0,magic.length).equals(Buffer.from(magic,'latin1')))throw Error('Invalid payload')
 return out
}
export function decryptBook(key,data=payload){
 if(!secretOK(key))throw Error('Delivery not configured')
 const b=Buffer.from(data,'base64'),d=createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),b.subarray(0,12))
 d.setAAD(Buffer.from(BOOK.sku));d.setAuthTag(b.subarray(-16))
 const pdf=Buffer.concat([d.update(b.subarray(12,-16)),d.final()])
 if(!pdf.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('Invalid book')
 return pdf
}
function validPrice(p){
 return p?.active===true && p.livemode===true && p.type==='one_time' && !p.recurring && p.currency===BOOK.currency && p.unit_amount===BOOK.amount && p.product===BOOK.product && p.lookup_key===BOOK.lookup && optionsOK(p)
}
export function validPaidSession(s,binding,expectedProduct=BOOK.product){
 if(!sidOK(s?.id)||s.livemode!==true||s.mode!=='payment'||s.status!=='complete'||s.payment_status!=='paid'||!amountFor(s.currency)||s.amount_total!==amountFor(s.currency)||s.metadata?.sku!==BOOK.sku||!match(s.metadata?.binding,binding))return false
 const lines=s.line_items?.data, item=Array.isArray(lines)&&lines.length===1&&lines[0]
 if(!item||s.line_items.has_more||item.quantity!==1||item.amount_total!==amountFor(s.currency)||item.currency!==s.currency||item.price?.id!==s.metadata.price_id || item.price?.product!==expectedProduct || item.price?.unit_amount!==BOOK.amount || item.price?.currency!==BOOK.currency || item.price?.type!=='one_time')return false
 const pi=s.payment_intent,ch=pi?.latest_charge
 return pi?.status==='succeeded' && pi.currency===s.currency && pi.amount_received===amountFor(s.currency) && ch?.paid===true && ch.status==='succeeded' && ch.refunded===false && ch.amount_refunded===0 && !ch.disputed
}
export function makeBookHandler({key=process.env.STRIPE_EBOOK_SECRET_KEY||process.env.STRIPE_SECRET_KEY,deliveryKey=process.env.TRENDFYR_EBOOK_KEY_2027,origin=process.env.ORIGIN,request=fetch,now=Date.now,bookData=payload,v2={},configuredPrice=process.env.STRIPE_EBOOK_PRICE_ID,configuredProduct=process.env.STRIPE_EBOOK_PRODUCT_ID||BOOK.product,bookTaxRate=process.env.STRIPE_TAX_RATE_EBOOK||'',automaticTax=process.env.STRIPE_EBOOK_AUTOMATIC_TAX==='1'}={}){
 let pricePromise=null
 const rate=new Map()
 async function stripe(path,params,id){
  const res=await request('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+key,...(id?{'Idempotency-Key':id}:{})},body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(15000)})
  if(!res.ok){const e=Error('Stripe response');e.status=res.status;e.stripeStage=path.split('?')[0].split('/')[0];if(e.stripeStage==='checkout')e.stripeStage='checkout/sessions';try{const body=await res.json();const code=body?.error?.code||body?.error?.type;if(typeof code==='string'&&/^[a-z0-9_]{1,80}$/.test(code))e.stripeCode=code}catch{}throw e}
  return res.json()
 }
 async function lookupPrice(){
  if(configuredPrice){
   if(!/^price_[A-Za-z0-9]+$/.test(configuredPrice))throw Error('Invalid configured price')
   const p=await stripe('prices/'+configuredPrice+'?expand[]=currency_options')
   if(!(p?.active&&p.livemode&&p.type==='one_time'&&!p.recurring&&p.currency===BOOK.currency&&p.unit_amount===BOOK.amount&&p.product===configuredProduct&&optionsOK(p)))throw Error('Configured price misconfigured')
   return p
  }
  const q=new URLSearchParams({'lookup_keys[]':BOOK.lookup,active:'true',limit:'2','expand[]':'data.currency_options'})
  const list=await stripe('prices?'+q)
  if(list.data?.length===1){
   if(!validPrice(list.data[0]))throw Error('Price misconfigured')
   return list.data[0]
  }
  if(list.data?.length)throw Error('Ambiguous price')
  let prod
  try{prod=await stripe('products/'+BOOK.product)}catch(e){
   if(e.status!==404)throw e
   try{
    prod=await stripe('products',{id:BOOK.product,name:BOOK.name,description:'39-siders norsk fagbok med 31 kapitler, figurer, eksempler, formelark og arbeidsark. Engangskjøp. PDF.', 'images[0]':origin+'/ebook-cover.webp','metadata[sku]':BOOK.sku},BOOK.sku+'-product')
   }catch(e){if(e.status!==400&&e.status!==409)throw e;prod=await stripe('products/'+BOOK.product)}
  }
  if(prod.id!==BOOK.product||prod.livemode!==true||prod.active!==true||prod.metadata?.sku!==BOOK.sku)throw Error('Product misconfigured')
  let price
  try{
   price=await stripe('prices',{product:BOOK.product,currency:BOOK.currency,unit_amount:String(BOOK.amount),lookup_key:BOOK.lookup,'metadata[sku]':BOOK.sku,tax_behavior:'inclusive',...Object.fromEntries(Object.entries(BOOK.local).flatMap(([c,a])=>[['currency_options['+c+'][unit_amount]',String(a)],['currency_options['+c+'][tax_behavior]','inclusive']]))},BOOK.sku+'-price')
  }catch(e){if(e.status!==400&&e.status!==409)throw e;const list=await stripe('prices?'+q);price=list.data?.[0]}
  if(!validPrice(price))throw Error('Price misconfigured')
  return price
 }
 const configured=()=>keyOK(key)&&secretOK(deliveryKey)&&typeof origin==='string'&&origin.startsWith('https://')
 const publicOrigin='https://trendfyr.no'
 const publicBook=publicOrigin+'/index.php/e-bok/'
 const publicAllowed=req=>req.headers.origin===publicOrigin
 const allowed=req=>req.headers.origin===origin&&String(req.headers['content-type']||'').split(';')[0]==='application/json'
 const throttle=req=>{
  const id=String(req.headers['x-real-ip']||req.socket?.remoteAddress||'unknown'),t=now()
  for(const [k,v] of rate)if(t-v.since>60000)rate.delete(k)
  const r=rate.get(id)||{since:t,count:0};r.count++;rate.set(id,r);return r.count<=15
 }
 async function body(req,form=false){
  if(req.body&&typeof req.body==='object')return req.body
  let s=typeof req.body==='string'?req.body:''
  if(!s)for await(const part of req){s+=part;if(s.length>4096)throw Error('Body too large')}
  if(s.length>4096)throw Error('Body too large')
  return form?Object.fromEntries(new URLSearchParams(s)):JSON.parse(s)
 }
 async function verify(req,url){
  // Betalingsreferansen (cs_live_…, lang og tilfeldig) er nok til å hente boka. Cookien er ikke lenger et krav,
  // slik at kjøpere som åpner lenken i en annen nettleser eller på mobilen også får boka si.
  const id=url.searchParams.get('session_id')
  if(!sidOK(id))return {error:'Betalingsreferansen mangler eller er ugyldig. Bruk lenken fra kjøpet, eller hent boka med e-posten din på trendfyr.no/e-bok/hent.',status:403}
  const base='checkout/sessions/'+encodeURIComponent(id)+'?expand[]=line_items&expand[]=payment_intent.latest_charge'
  let s
  try{s=await stripe(base+'&expand[]=invoice')}catch(e){
   // Nøkler uten lesetilgang til fakturaer skal ikke stoppe leveringen: prøv uten kvitteringen.
   if(e.status!==400&&e.status!==403&&e.status!==404)throw e
   console.error('ebook confirm retry without invoice',e.status,e.stripeCode||'-')
   try{s=await stripe(base)}catch(e2){if(e2.status===404)return {status:404,error:'Vi fant ikke dette kjøpet. Hent boka med e-posten din på app.trendfyr.no/e-bok/hent.'};throw e2}
  }
  if(!validPaidSession(s,s?.metadata?.binding,configuredProduct))return {status:403,error:'Betalingen er ikke bekreftet, eller kjøpet kan ikke verifiseres.'}
  return {s}
 }
 return async(req,res,url)=>{
  const path=url.pathname
  if(!['/api/ebook-config','/api/ebook-checkout','/api/ebook-order','/api/ebook-confirm','/api/ebook-download','/api/ebook-recover','/api/ebook-wrap'].includes(path))return false
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));return true}
  const publicOrder=path==='/api/ebook-order'
  const publicRedirect=issue=>{res.writeHead(303,{Location:publicBook+'?kjop='+issue+'#kjop'});res.end();return true}
  try{
   if(path==='/api/ebook-config'&&req.method==='GET'){
    if(publicAllowed(req)){res.setHeader('Access-Control-Allow-Origin',publicOrigin);res.setHeader('Vary','Origin')}
    if(!configured())return send(200,{available:false})
    decryptBook(deliveryKey,bookData)
    await (pricePromise??=lookupPrice().catch(e=>{pricePromise=null;throw e}))
    return send(200,{available:true})
   }
   if(publicOrder&&(!publicAllowed(req)||req.method!=='POST'||String(req.headers['content-type']||'').split(';')[0]!=='application/x-www-form-urlencoded'))return send(403,{error:'Avvist'})
   if(!configured())return publicOrder?publicRedirect('utilgjengelig'):send(503,{error:'Kjøp er midlertidig utilgjengelig.'})
   if(!throttle(req))return publicOrder?publicRedirect('vent'):send(429,{error:'For mange forsøk. Vent litt og prøv igjen.'})
   if((path==='/api/ebook-checkout'||publicOrder)&&req.method==='POST'){
    if(!publicOrder&&!allowed(req))return send(403,{error:'Avvist'})
    const data=await body(req,publicOrder),email=typeof data.email==='string'?data.email.trim():''
    if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||(publicOrder?data.accept!=='yes':data.accept!==true))return publicOrder?publicRedirect('kontroller'):send(400,{error:'Oppgi gyldig e-post og godta kjøpsvilkårene.'})
    decryptBook(deliveryKey,bookData); // Fail closed before taking payment.
    const nonce=cookieValue(req)||randomBytes(32).toString('hex')
    const p=await (pricePromise??=lookupPrice().catch(e=>{pricePromise=null;throw e}))
    const session=await stripe('checkout/sessions',{
      mode:'payment','allowed_payment_method_types[0]':'card',customer_email:email,
      'line_items[0][price]':p.id,'line_items[0][quantity]':'1',
      // E-bøker har nullsats (mval. § 6-4). En 0 %-sats gjør at kvitteringen viser MVA 0 %.
      ...(automaticTax?{'automatic_tax[enabled]':'true','billing_address_collection':'required'}:bookTaxRate?{'line_items[0][tax_rates][0]':bookTaxRate}:{}),
      'metadata[sku]':BOOK.sku,'metadata[binding]':sha(nonce),'metadata[price_id]':p.id,
      'payment_intent_data[receipt_email]':email,'payment_intent_data[description]':'Trendfyr – Teknisk analyse av aksjer (PDF). Engangskjøp.',
      'payment_intent_data[metadata][sku]':BOOK.sku,
      'invoice_creation[enabled]':'true',
      'invoice_creation[invoice_data][description]':'Teknisk analyse av aksjer - norsk e-bok (PDF og EPUB), engangskjøp. Last ned på https://app.trendfyr.no/e-bok/hent med e-posten din.',
      'invoice_creation[invoice_data][footer]':'MV Hansen Consult, org.nr. 934 227 115 MVA · Kjøp i Norge: e-bok fritatt for MVA (mval. § 6-4). Kjøp i EU: moms etter kjøperlandets sats er inkludert · Mistet nedlastingen? Hent boka på https://app.trendfyr.no/e-bok/hent · Kontakt: marius@vestlien.no · 948 80 177. Angrerett og reklamasjon: https://trendfyr.no/index.php/vilkar/. Kontakt oss innen 14 dager hvis du ønsker å angre.',
      'custom_text[submit][message]':'Engangskjøp. Du laster ned boka (PDF og EPUB) rett etter betalingen. Ingen abonnement.',
      success_url:origin+'/e-bok/takk?session_id={CHECKOUT_SESSION_ID}',
      cancel_url:publicOrder?publicBook+'?kjop=avbrutt#kjop':origin+'/e-bok?avbrutt=1',
     },sha(BOOK.sku+nonce+email.toLowerCase()+Math.floor(now()/600000)))
    if(session.livemode!==true||!sidOK(session.id)||typeof session.url!=='string'||new URL(session.url).origin!=='https://checkout.stripe.com')throw Error('Invalid Checkout response')
    res.setHeader('Set-Cookie','tfebook='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000')
    if(publicOrder){res.writeHead(303,{Location:session.url});res.end();return true}
    return send(200,{url:session.url})
   }
   if(path==='/api/ebook-wrap'&&req.method==='POST'){
    // MIDLERTIDIG: pakker inn innholdsnøkkelen til utgave 2.0. Avslører ingenting. Fjernes etter bruk.
    const d=await body(req),ck=Buffer.from(String(d.key||''),'hex')
    if(ck.length!==32)return send(400,{error:'key'})
    return send(200,{wrapped:wrapContentKey(deliveryKey,ck)})
   }
   if(path==='/api/ebook-recover'&&req.method==='POST'){
    // Gjenoppretting: finn betalte kjøp med e-posten og send kjøperen til nedlastingssiden.
    if(!allowed(req))return send(403,{error:'Avvist'})
    const data=await body(req),email=typeof data.email==='string'?data.email.trim().toLowerCase():''
    if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))return send(400,{error:'Skriv inn e-postadressen du brukte ved kjøpet.'})
    const list=await stripe('checkout/sessions?'+new URLSearchParams({'customer_details[email]':email,status:'complete',limit:'20'}))
    for(const c of list.data||[]){
     if(c.metadata?.sku!==BOOK.sku||c.payment_status!=='paid')continue
     const full=await stripe('checkout/sessions/'+encodeURIComponent(c.id)+'?expand[]=line_items&expand[]=payment_intent.latest_charge')
     if(validPaidSession(full,full?.metadata?.binding,configuredProduct))return send(200,{url:'/e-bok/takk?session_id='+encodeURIComponent(full.id)})
    }
    return send(404,{error:'Vi fant ikke noe betalt kjøp med denne e-postadressen. Sjekk at det er den samme som du brukte i Stripe, eller kontakt marius@vestlien.no.'})
   }
   if(req.method==='GET'&&['/api/ebook-confirm','/api/ebook-download'].includes(path)){
    const v=await verify(req,url)
    if(v.error)return send(v.status,{error:v.error})
    if(path==='/api/ebook-confirm'){
     const link=v.s.invoice?.hosted_invoice_url
     let epub=false;try{epub=!!openV2(deliveryKey,'epub',v2)}catch(e){console.error('ebook epub unavailable',e.name)}
     return send(200,{paid:true,epub,receipt:typeof link==='string'&&new URL(link).protocol==='https:'&&new URL(link).hostname.endsWith('.stripe.com')?link:null})
    }
    if(url.searchParams.get('format')==='epub'){
     const epub=openV2(deliveryKey,'epub',v2)
     if(!epub)return send(404,{error:'EPUB er ikke tilgjengelig ennå.'})
     res.writeHead(200,{'Content-Type':'application/epub+zip','Content-Disposition':'attachment; filename="Trendfyr-Teknisk-analyse-av-aksjer.epub"','Content-Length':epub.length})
     res.end(epub);return true
    }
    let pdf=null;try{pdf=openV2(deliveryKey,'pdf',v2)}catch(e){console.error('ebook pdf2 unavailable',e.name)}
    pdf??=decryptBook(deliveryKey,bookData)
    res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Trendfyr-Teknisk-analyse-av-aksjer.pdf"','Content-Length':pdf.length})
    res.end(pdf);return true
   }
   return send(405,{error:'Ugyldig forespørsel'})
  }catch(e){
   // No credentials, email addresses, session IDs, or raw provider response in logs.
   console.error('ebook service error',path,e.status||e.name||'error',e.stripeStage||'-',e.stripeCode||'-')
   if(path==='/api/ebook-config')return send(200,{available:false})
   if(publicOrder)return publicRedirect('utilgjengelig')
   return send(503,{error:'Boktjenesten er midlertidig utilgjengelig. Kontakt marius@vestlien.no hvis du har betalt.',ref:[e.status||e.name||'error',e.stripeStage||'-',e.stripeCode||'-'].join('/')})
  }
 }
}
