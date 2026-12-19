// Katalog for nettbutikk.vestlien.no (merch knyttet til kurs.vestlien.no og bok.vestlien.no).
// Samme form som shop-catalog.mjs, så api/shop.mjs kan bruke begge. Prisene her er fasit.
// Gelato-produktene deles med Trendfyr: når GELATO_UID fylles inn der, virker de her også.
import {GELATO_UID,SIZES,DARK,COLOR_NAMES} from './shop-catalog.mjs'
export {SIZES,DARK,COLOR_NAMES,GELATO_UID}
export const MARKETS={
 no:{currency:'nok',locale:'nb',country:'NO',prices:{'t-skjorter':349,hoodies:699,capser:299},free:799,ship:79,home:60,base:'/'}
}
// id: [kategori, motiv, farger, navn per språk]
export const PRODUCTS={
 'it-depends':['t-skjorter','depends',['hvit','navy','svart'],{no:'It depends.'}],
 'last-click-lyver':['t-skjorter','lastclick',['navy','hvit','gra'],{no:'Last click lyver'}],
 'rabatt-er-ikke-en-strategi':['t-skjorter','rabatt',['sand','hvit','svart'],{no:'Rabatt er ikke en strategi'}],
 'seo-er-ikke-dodt':['hoodies','seo',['navy','svart','skog'],{no:'SEO er ikke dødt'}],
 'nar-himmelen-stopper':['hoodies','himmel',['navy','svart','gra'],{no:'Når himmelen stopper'}],
 'ctr-caps':['capser','ctr',['navy','hvit','skog'],{no:'CTR caps'}]
}
export const PRINT_BASE='https://app.trendfyr.no/butikk-vestlien/print/'
export function printUrl(lang,art,color){return PRINT_BASE+art+'-'+(DARK.has(color)?'dark':'light')+'.png'}
export function gelatoUid(cat,color,size){
 const t=GELATO_UID[cat]?.[color];if(!t)return ''
 return t.replace('{size}',size==='One size'?'one-size':size.toLowerCase())
}
export function priceCart(lang,items){
 const m=MARKETS[lang];if(!m)throw Error('Ukjent marked')
 if(!Array.isArray(items)||!items.length||items.length>20)throw Error('Tom eller ugyldig kurv')
 const lines=items.map(i=>{
  const p=PRODUCTS[i?.id],q=Math.floor(+i?.q)
  if(!p||!p[2].includes(i.c)||!SIZES[p[0]].includes(i.s)||!(q>=1&&q<=9))throw Error('Ugyldig vare')
  return {id:i.id,cat:p[0],art:p[1],color:i.c,size:i.s,q,name:p[3][lang],unit:m.prices[p[0]]}
 })
 const subtotal=lines.reduce((t,l)=>t+l.unit*l.q,0)
 return {m,lines,subtotal,shipping:subtotal>=m.free?0:m.ship}
}
export function catalogReady(){return Object.values(PRODUCTS).every(([cat,,colors])=>colors.every(c=>!!GELATO_UID[cat]?.[c]))}
