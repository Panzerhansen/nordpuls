// Nettbutikk: Stripe Checkout inn, Gelato-ordre ut.
// Miljøvariabler (Vercel):
//  SHOP_STRIPE_KEY            sk_test_/rk_test_ til testing, sk_live_/rk_live_ når butikken åpner. Uten den er kassen i demomodus.
//  SHOP_STRIPE_WEBHOOK_SECRET whsec_ fra webhooken https://app.trendfyr.no/api/shop?a=webhook
//  GELATO_API_KEY             API-nøkkel fra Gelato-dashbordet
//  GELATO_ORDER_TYPE          'draft' (standard, ingenting produseres) eller 'order' (ekte produksjon)
import crypto from 'node:crypto'
import {MARKETS,PRODUCTS,COLOR_NAMES,priceCart,gelatoUid,printUrl,catalogReady} from '../shop-catalog.mjs'
const key=process.env.SHOP_STRIPE_KEY||'',whsec=process.env.SHOP_STRIPE_WEBHOOK_SECRET||'',gkey=process.env.GELATO_API_KEY||''
const orderType=process.env.GELATO_ORDER_TYPE==='order'?'order':'draft'
// Live-nøkkel åpner kassen først når katalogen er komplett (SHOP_FORCE_OPEN=1 overstyrer).
const open=()=>!!key&&(key.includes('_test_')||catalogReady()||process.env.SHOP_FORCE_OPEN==='1')
const SITE='https://nettbutikk.trendfyr.no'
const ALLOWED=new Set([SITE,'https://app.trendfyr.no'])
function send(res,code,body){res.statusCode=code;res.setHeader('content-type','application/json; charset=utf-8');res.setHeader('cache-control','no-store');res.end(JSON.stringify(body))}
async function raw(req){const c=[];for await(const x of req)c.push(typeof x==='string'?Buffer.from(x):x);return Buffer.concat(c).toString('utf8')}
function flat(o,p='',out={}){for(const [k,v] of Object.entries(o)){const n=p?p+'['+k+']':k;if(v&&typeof v==='object')flat(v,n,out);else if(v!==undefined&&v!==null)out[n]=String(v)}return out}
async function stripe(path,params,idem){
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers:{Authorization:'Bearer '+key,...(idem?{'Idempotency-Key':idem}:{})},body:params?new URLSearchParams(flat(params)):undefined,signal:AbortSignal.timeout(15000)})
 const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Stripe-feil');return j
}
function verify(body,header){
 if(!whsec||!header)return false
 const parts=Object.fromEntries(header.split(',').map(x=>x.split('=')))
 const t=+parts.t;if(!t||Math.abs(Date.now()/1000-t)>300)return false
 const sig=crypto.createHmac('sha256',whsec).update(t+'.'+body).digest('hex')
 return header.split(',').filter(x=>x.startsWith('v1=')).some(x=>{const v=Buffer.from(x.slice(3));const s=Buffer.from(sig);return v.length===s.length&&crypto.timingSafeEqual(v,s)})
}
async function checkout(req,res){
 const origin=req.headers.origin||''
 if(!ALLOWED.has(origin))return send(res,403,{error:'Ugyldig opprinnelse'})
 if(!open())return send(res,503,{error:'Kassen er i demomodus'})
 let body;try{body=JSON.parse(await raw(req))}catch{return send(res,400,{error:'Ugyldig forespørsel'})}
 let c;try{c=priceCart(body.lang,body.items)}catch(e){return send(res,400,{error:e.message})}
 const {m,lines,subtotal,shipping}=c,cur=m.currency,minor=n=>Math.round(n*100)
 const ship=(name,amount,min,max)=>({shipping_rate_data:{type:'fixed_amount',display_name:name,fixed_amount:{amount:minor(amount),currency:cur},delivery_estimate:{minimum:{unit:'business_day',value:min},maximum:{unit:'business_day',value:max}}}})
 const names={no:['Hentested','Hjemlevering'],sv:['Ombud','Hemleverans'],da:['Pakkeshop','Levering til døren'],fi:['Noutopiste','Kotiinkuljetus']}[body.lang]
 const params={
  mode:'payment',locale:m.locale,
  line_items:Object.fromEntries(lines.map((l,i)=>[i,{quantity:l.q,price_data:{currency:cur,unit_amount:minor(l.unit),product_data:{name:l.name,description:COLOR_NAMES[l.color]+' · '+l.size}}}])),
  shipping_address_collection:{allowed_countries:{0:m.country}},
  shipping_options:{0:ship(names[0],shipping,5,9),1:ship(names[1],shipping+m.home,5,9)},
  phone_number_collection:{enabled:true},
  metadata:{shop:'trendfyr',lang:body.lang,cart:lines.map(l=>[l.id,l.color,l.size,l.q].join(':')).join(',')},
  payment_intent_data:{metadata:{shop:'trendfyr'}},
  success_url:SITE+m.base+'#/takk/{CHECKOUT_SESSION_ID}',
  cancel_url:SITE+m.base+'#/kasse'
 }
 if(params.metadata.cart.length>490)return send(res,400,{error:'For mange varer'})
 try{const s=await stripe('checkout/sessions',params,crypto.createHash('sha256').update(JSON.stringify(params)+Math.floor(Date.now()/600000)).digest('hex'));return send(res,200,{url:s.url})}
 catch(e){console.error('shop checkout',e.message);return send(res,502,{error:'Kunne ikke åpne betalingen'})}
}
async function gelatoOrder(session){
 const lang=session.metadata?.lang,cart=(session.metadata?.cart||'').split(',').filter(Boolean)
 const m=MARKETS[lang];if(!m)throw Error('Mangler språk')
 const cd=session.customer_details||{},sd=session.collected_information?.shipping_details||session.shipping_details||{},a=sd.address||cd.address||{}
 const [first,...rest]=(sd.name||cd.name||'').trim().split(/\s+/)
 const items=cart.map((x,i)=>{const [id,color,size,q]=x.split(':'),p=PRODUCTS[id],uid=p&&gelatoUid(p[0],color,size);if(!uid)throw Error('Mangler Gelato-produkt for '+x);return {itemReferenceId:session.id+'-'+i,productUid:uid,quantity:+q,files:[{type:'default',url:printUrl(lang,p[1],color)}]}})
 const order={orderType,orderReferenceId:session.id,customerReferenceId:cd.email||session.id,currency:m.currency.toUpperCase(),items,
  shippingAddress:{firstName:first||'Kunde',lastName:rest.join(' ')||'-',addressLine1:a.line1||'',addressLine2:a.line2||'',city:a.city||'',postCode:a.postal_code||'',state:a.state||'',country:a.country||m.country,email:cd.email||'',phone:cd.phone||''}}
 const r=await fetch('https://order.gelatoapis.com/v4/orders',{method:'POST',headers:{'X-API-KEY':gkey,'content-type':'application/json'},body:JSON.stringify(order),signal:AbortSignal.timeout(20000)})
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Error('Gelato '+r.status+': '+(j.message||JSON.stringify(j).slice(0,300)))
 return j
}
async function webhook(req,res){
 const body=await raw(req)
 if(!verify(body,req.headers['stripe-signature']))return send(res,400,{error:'Ugyldig signatur'})
 const ev=JSON.parse(body),s=ev.data?.object
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(ev.type)||s?.metadata?.shop!=='trendfyr')return send(res,200,{ignored:true})
 if(s.payment_status!=='paid')return send(res,200,{waiting:true})
 if(!gkey){console.error('shop: GELATO_API_KEY mangler, ordre ikke sendt',s.id);return send(res,500,{error:'Gelato ikke koblet'})}
 try{const o=await gelatoOrder(s);console.log('shop: Gelato',orderType,o.id,'for',s.id);return send(res,200,{gelato:o.id,type:orderType})}
 catch(e){console.error('shop: Gelato-feil',s.id,e.message);return send(res,500,{error:'Gelato-feil'})}
}
export default async function handler(req,res){
 const a=new URL(req.url,'http://x').searchParams.get('a')
 if(req.method==='OPTIONS'){const o=req.headers.origin;if(ALLOWED.has(o)){res.setHeader('access-control-allow-origin',o);res.setHeader('access-control-allow-methods','GET,POST');res.setHeader('access-control-allow-headers','content-type')}res.statusCode=204;return res.end()}
 if(ALLOWED.has(req.headers.origin))res.setHeader('access-control-allow-origin',req.headers.origin)
 if(req.method==='GET'&&a==='config')return send(res,200,{enabled:open(),live:key.includes('_live_'),catalog:catalogReady(),gelato:!!gkey,orderType})
 if(req.method==='GET'&&a==='catalog'){
  // Kun lesing av Gelatos offentlige produktkatalog, brukes til å finne productUid.
  if(!gkey)return send(res,503,{error:'GELATO_API_KEY mangler'})
  const q=new URL(req.url,'http://x').searchParams,uid=(q.get('uid')||'').replace(/[^a-z0-9_-]/gi,''),f=q.get('f')
  const url='https://product.gelatoapis.com/v3/catalogs'+(uid?'/'+uid+(f?'/products:search':''):'')
  let body;if(f){try{body=JSON.stringify({attributeFilters:JSON.parse(f),limit:100})}catch{return send(res,400,{error:'Ugyldig filter'})}}
  const r=await fetch(url,{method:f?'POST':'GET',headers:{'X-API-KEY':gkey,'content-type':'application/json'},body,signal:AbortSignal.timeout(15000)})
  return send(res,r.status,await r.json().catch(()=>({})))
 }
 if(req.method==='POST'&&a==='checkout')return checkout(req,res)
 if(req.method==='POST'&&a==='webhook')return webhook(req,res)
 return send(res,404,{error:'Ukjent'})
}
