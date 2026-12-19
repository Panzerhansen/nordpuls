// Katalog for nettbutikk.trendfyr.no. Prisene her er fasit; kurven i nettleseren stoles aldri på.
export const MARKETS={
 no:{currency:'nok',locale:'nb',country:'NO',prices:{'t-skjorter':349,hoodies:699,capser:299,kopper:249},free:799,ship:79,home:60,base:'/'},
 sv:{currency:'sek',locale:'sv',country:'SE',prices:{'t-skjorter':349,hoodies:699,capser:299,kopper:249},free:799,ship:79,home:59,base:'/sv/'},
 da:{currency:'dkk',locale:'da',country:'DK',prices:{'t-skjorter':249,hoodies:499,capser:199,kopper:179},free:599,ship:59,home:45,base:'/da/'},
 fi:{currency:'eur',locale:'fi',country:'FI',prices:{'t-skjorter':34,hoodies:69,capser:29,kopper:24},free:79,ship:7,home:5,base:'/fi/'}
}
export const SIZES={'t-skjorter':['S','M','L','XL','XXL'],hoodies:['S','M','L','XL','XXL'],capser:['One size'],kopper:['325 ml']}
export const DARK=new Set(['navy','svart','skog'])
// id: [kategori, motiv, farger, navn per språk]
export const PRODUCTS={
 'kjop-dippen':['t-skjorter','dip',['navy','svart','hvit','gra'],{no:'Kjøp dippen',sv:'Köp dippen',da:'Køb dippet',fi:'Osta dippi'}],
 'stotte-motstand-kaffe':['t-skjorter','kaffe',['svart','navy','sand'],{no:'Støtte. Motstand. Kaffe.',sv:'Stöd. Motstånd. Kaffe.',da:'Støtte. Modstand. Kaffe.',fi:'Tuki. Vastus. Kahvi.'}],
 'borsen-stenger':['t-skjorter','klokke',['navy','hvit','skog'],{no:'Børsen stenger 16:20',sv:'Börsen stänger 17:30',da:'Børsen lukker 17:00',fi:'Pörssi sulkeutuu 18:30'}],
 'ikke-finansiell-radgivning':['t-skjorter','nfa',['hvit','svart','gra'],{no:'Ikke finansiell rådgivning',sv:'Inte finansiell rådgivning',da:'Ikke finansiel rådgivning',fi:'Ei sijoitusneuvontaa'}],
 'utbytte-kjaerlighetssprak':['t-skjorter','utbytte',['sand','hvit','navy'],{no:'Utbytte er mitt kjærlighetsspråk',sv:'Utdelning är mitt kärleksspråk',da:'Udbytte er mit kærlighedssprog',fi:'Osingot ovat rakkauden kieleni'}],
 'gronn-dag-hoodie':['hoodies','gronn',['svart','navy','skog'],{no:'Grønn dag',sv:'Grön dag',da:'Grøn dag',fi:'Vihreä päivä'}],
 'diamanthender-hoodie':['hoodies','diamant',['navy','svart','gra'],{no:'Diamanthender',sv:'Diamanthänder',da:'Diamanthænder',fi:'Timanttikädet'}],
 'langsiktig-investor-hoodie':['hoodies','lang',['gra','sand','navy'],{no:'Langsiktig investor',sv:'Långsiktig investerare',da:'Langsigtet investor',fi:'Pitkäjänteinen sijoittaja'}],
 'snittpris-ned-hoodie':['hoodies','dca',['skog','svart','navy'],{no:'Snittpris ned',sv:'Snittpris ner',da:'Gennemsnitspris ned',fi:'Keskihinta alas'}],
 'bull-caps':['capser','bull',['navy','svart','hvit'],{no:'Bull caps',sv:'Bull-keps',da:'Bull-kasket',fi:'Bull-lippis'}],
 'bear-caps':['capser','bear',['svart','navy','gra'],{no:'Bear caps',sv:'Bear-keps',da:'Bear-kasket',fi:'Bear-lippis'}],
 'trendfyr-caps':['capser','fyr',['navy','svart','skog'],{no:'Trendfyr fyrtårn caps',sv:'Trendfyr fyrtorn-keps',da:'Trendfyr fyrtårn-kasket',fi:'Trendfyr majakka -lippis'}],
 'stenger-caps':['capser','stenger',['hvit','sand','navy'],{no:'16:20 caps',sv:'17:30-keps',da:'17:00-kasket',fi:'18:30 -lippis'}],
 'opptrendskoppen':['kopper','opptrend',['svart','hvit'],{no:'Opptrendskoppen',sv:'Upptrendskoppen',da:'Optrendskoppen',fi:'Nousutrendimuki'}],
 'stottekoppen':['kopper','stotte',['svart','hvit'],{no:'Støttekoppen',sv:'Stödkoppen',da:'Støttekoppen',fi:'Tukitasomuki'}],
 'rodt-i-portefoljen':['kopper','rodt',['svart','hvit'],{no:'Rødt i porteføljen',sv:'Rött i portföljen',da:'Rødt i porteføljen',fi:'Punaista salkussa'}],
 'for-apning':['kopper','apning',['hvit','svart'],{no:'Før åpning 09:00',sv:'Före öppning 09:00',da:'Før åbning 09:00',fi:'Ennen avausta 10:00'}]
}
export const COLOR_NAMES={navy:'navy',svart:'black',hvit:'white',gra:'heather grey',skog:'forest green',sand:'sand'}
// Gelato productUid per kategori og farge. {size} byttes med størrelsen (små bokstaver).
// Fylles inn fra Gelato-katalogen når kontoen er klar. Tom verdi = ordren stoppes og logges.
const TEE='apparel_product_gca_t-shirt_gsc_crewneck_gcu_unisex_gqa_heavy-weight_gsi_{size}_gco_{c}_gpr_4-0_gildan_5000'
const HOOD='apparel_product_gca_hoodie_gsc_pullover_gcu_unisex_gqa_classic_gsi_{size}_gco_{c}_gpr_4-0_gildan_18500'
const CAP='apparel_product_gca_hat_gsc_dad-hat_gcu_unisex_gqa_classic_gsi_onesize_gco_{c}_gpr_4-0-emb_flexfit_6245cm'
// Kaffekopp 11 oz (325 ml), helomslag 200 x 96 mm. Svart = svart innside og hank, trykket med mørk bakgrunn.
const MUG='mug_product_msz_11-oz_mmat_ceramic-{c}_cl_4-0'
const map=(t,m)=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,t.replace('{c}',v)]))
// Gildan 5000 / 18500 og Flexfit 6245CM, hentet fra Gelato-katalogen 19. des 2026.
export const GELATO_UID={
 't-skjorter':map(TEE,{navy:'navy',svart:'black',hvit:'white',gra:'sport-grey',skog:'forest-green',sand:'sand'}),
 hoodies:map(HOOD,{navy:'navy',svart:'black',hvit:'white',gra:'sport-grey',skog:'forest-green',sand:'sand'}),
 capser:map(CAP,{navy:'navy',svart:'black',hvit:'white',gra:'dark-grey',skog:'spruce',sand:'stone'}),
 kopper:map(MUG,{svart:'black',hvit:'white'})
}
export const PRINT_BASE='https://app.trendfyr.no/nettbutikk/print/'
export function printUrl(lang,art,color){return PRINT_BASE+lang+'/'+art+'-'+(DARK.has(color)?'dark':'light')+'.png'}
export function gelatoUid(cat,color,size){
 const t=GELATO_UID[cat]?.[color];if(!t)return ''
 return t.replace('{size}',size==='XXL'?'2xl':size.toLowerCase())
}
// Gjør en kurv fra nettleseren om til sikre linjer med pris fra katalogen.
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
// Klar for salg når hvert produkt i hver farge har et Gelato-produkt.
export function catalogReady(){return Object.values(PRODUCTS).every(([cat,,colors])=>colors.every(c=>!!GELATO_UID[cat]?.[c]))}
