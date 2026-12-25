// Logo og meny på pausesiden: logoen går til trendfyr.no, menyen viser kursene på kurs.vestlien.no og e-boka.
const K='https://kurs.vestlien.no'
const courses={
 no:['/kurs',['merkevareledelse','Merkevareledelse'],['markedsforingsledelse','Markedsføringsledelse og strategi'],['betalt-sok','Betalt søk og inkrementell annonsering'],['betalt-sosiale-medier','Betalt annonsering i sosiale medier'],['organisk-sosiale-medier','Organisk sosiale medier'],['seo','Søkemotoroptimalisering (SEO)'],['ai-sok','AI-søk og GEO'],['kjopsatferd','Kjøpsatferd og atferdsøkonomi'],['prising','Prising og prisstrategi']],
 sv:['/sv/kurser',['varumarkesledning','Varumärkesledning'],['marknadsforingsledning','Marknadsledning och strategi'],['betald-sokning','Betald sökning och inkrementell annonsering'],['betalda-sociala-medier','Betald annonsering i sociala medier'],['organiska-sociala-medier','Organiska sociala medier'],['seo','Sökmotoroptimering (SEO)'],['ai-sok','AI-sök och GEO'],['kopbeteende','Köpbeteende och beteendeekonomi'],['prissattning','Prissättning och prisstrategi']],
 da:['/da/kurser',['brandledelse','Brandledelse'],['markedsfoeringsledelse','Marketingledelse og strategi'],['betalt-soegning','Betalt søgning og inkrementel annoncering'],['betalte-sociale-medier','Betalt annoncering på sociale medier'],['organiske-sociale-medier','Organiske sociale medier'],['seo','Søgemaskineoptimering (SEO)'],['ai-soegning','AI-søgning og GEO'],['koebsadfaerd','Købsadfærd og adfærdsøkonomi'],['prissaetning','Prissætning og prisstrategi']],
 en:['/en/courses',['brand-management','Brand management'],['marketing-management','Marketing management and strategy'],['paid-search','Paid search and incremental advertising'],['paid-social','Paid social media advertising'],['organic-social','Organic social media'],['seo','Search engine optimisation (SEO)'],['ai-search','AI search and GEO'],['buyer-behaviour','Buyer behaviour and behavioural economics'],['pricing','Pricing and pricing strategy']],
 fi:['/fi/kurssit',['brandijohtaminen','Brändijohtaminen'],['markkinoinnin-johtaminen','Markkinoinnin johtaminen ja strategia'],['hakusanamainonta','Hakusanamainonta ja inkrementaalinen mainonta'],['maksettu-some','Maksettu mainonta sosiaalisessa mediassa'],['orgaaninen-some','Orgaaninen sosiaalinen media'],['seo','Hakukoneoptimointi (SEO)'],['tekoalyhaku','Tekoälyhaku ja GEO'],['ostokayttaytyminen','Ostokäyttäytyminen ja käyttäytymistaloustiede'],['hinnoittelu','Hinnoittelu ja hinnoittelustrategia']]}
// portal, tre temaer, e-bok, alle kurs, fra kursportalen, om e-boka, les mer
const words={
 no:['Kursportal','Merkevare og strategi','Søk og AI','Sosiale medier','E-bok','Se alle ni kurs','Fra kursportalen','Teknisk analyse av aksjer','Se e-boka'],
 sv:['Kursportal','Varumärke och strategi','Sök och AI','Sociala medier','E-bok','Se alla nio kurser','Från kursportalen','Teknisk analyse av aksjer','Se e-boken'],
 da:['Kursusportal','Brand og strategi','Søgning og AI','Sociale medier','E-bog','Se alle ni kurser','Fra kursusportalen','Teknisk analyse av aksjer','Se e-bogen'],
 en:['Course portal','Brand and strategy','Search and AI','Social media','E-book','See all nine courses','From the course portal','Teknisk analyse av aksjer','View the e-book'],
 fi:['Kurssiportaali','Brändi ja strategia','Haku ja tekoäly','Sosiaalinen media','E-kirja','Katso kaikki yhdeksän kurssia','Kurssiportaalista','Teknisk analyse av aksjer','Tutustu e-kirjaan']}
// Ett lite motiv per kurs, i samme rekkefølge som listene over.
const art=[
 '<path d="M24 9l5 8H19zM17 20h14l4 7H13zM11 30h26l4 8H7z" fill="currentColor"/>',
 '<path d="M7 37l9-9 7 4 8-15 10-6" class=ln /><circle cx="41" cy="11" r="3.4" fill="currentColor"/>',
 '<path d="M8 38V27h6v11zM17 38V19h6v19zM26 38V13h6v25zM35 38V10h6v28z" fill="currentColor"/>',
 '<circle cx="19" cy="24" r="11" fill="currentColor" opacity=".55"/><circle cx="30" cy="24" r="11" fill="currentColor" opacity=".75"/>',
 '<path d="M6 17q6-7 12 0t12 0 12 0M6 26q6-7 12 0t12 0 12 0M6 35q6-7 12 0t12 0 12 0" class=ln />',
 '<path d="M8 10h32v7H8zM8 21h23v7H8zM8 32h14v7H8z" fill="currentColor"/>',
 '<path d="M24 6q2 16 18 18-16 2-18 18-2-16-18-18 16-2 18-18z" fill="currentColor"/>',
 '<path d="M24 24q3-4 6 0t-6 7-12-7 12-13 18 13-11 17" class=ln />',
 '<path d="M7 39v-8h9v-8h9v-7h8V9h8" class=ln />']
export const menuCSS=`
body.soon header{position:relative;z-index:20}body.soon header nav{z-index:30}
body.soon header nav #tfLanguage{right:4%}
body.soon header nav strong{cursor:default}
.soonLogo{position:relative;display:inline-flex;align-items:center;gap:.24em;color:#fff!important;text-decoration:none;border-radius:18px;font-size:1.18em;isolation:isolate}
.soonLogo:focus-visible{outline:3px solid #ffab81;outline-offset:8px}
body.soon header nav .soonLogo svg{width:1.32em;height:1.32em;overflow:visible;filter:drop-shadow(0 0 14px rgba(255,171,129,.35));transition:transform .5s cubic-bezier(.2,.8,.2,1);transform-origin:50% 90%}
.soonLogo:hover svg{transform:scale(1.08) rotate(-2deg)}
.soonLogo .ray{position:absolute;z-index:-1;left:.66em;right:-1.2em;top:-.62em;height:2em;background:linear-gradient(90deg,rgba(255,190,150,.62),rgba(255,180,140,.16) 55%,transparent);clip-path:polygon(0 49%,100% 0,100% 100%,0 51%);filter:blur(3px);opacity:.3;transform-origin:0 50%;animation:soonRay 7s ease-in-out infinite;pointer-events:none}
.soonLogo b{font:inherit;padding:.06em 0 .2em;margin:-.06em 0 -.2em;line-height:1.05;color:transparent;-webkit-background-clip:text!important;background-clip:text!important;background:linear-gradient(105deg,transparent 40%,#ffd9c4 50%,transparent 60%) 150% 0/300% 100% no-repeat,linear-gradient(#fff,#fff);animation:soonGlint 7s ease-in-out infinite}
.soonLogo b+b{margin-left:-.24em;background:linear-gradient(105deg,transparent 40%,#fff 50%,transparent 60%) 150% 0/300% 100% no-repeat,linear-gradient(#a4ecd9,#5fd6b6);-webkit-background-clip:text!important;background-clip:text!important;animation-delay:.35s}
.soonLogo:hover .ray{animation-play-state:paused;opacity:.95}
@keyframes soonRay{0%,100%{opacity:.18;transform:rotate(-5deg)}50%{opacity:.85;transform:rotate(4deg)}}
@keyframes soonGlint{0%,28%{background-position:150% 0,0 0}72%,100%{background-position:-50% 0,0 0}}
#soonNav{display:flex;justify-content:center;gap:10px;flex:0 0 100%;min-width:0}
body.soon nav #soonNav :is(a,button){display:inline-flex!important;align-items:center;gap:9px;flex:none;min-height:44px;padding:0 18px;border-radius:99px;border:1px solid rgba(255,255,255,.28);background:transparent;color:#fff;font:500 15px/1 Inter,Arial,sans-serif;text-decoration:none;white-space:nowrap;cursor:pointer;transition:background .2s,border-color .2s}
body.soon nav #soonNav :is(a,button):hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.5)}
body.soon nav #soonNav button[aria-expanded=true]{background:#a4ecd9;border-color:#a4ecd9;color:#11132c}
body.soon nav #soonNav button:after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.6px 1.6px 0;transform:translateY(-2px) rotate(45deg);transition:transform .25s}
body.soon nav #soonNav button[aria-expanded=true]:after{transform:translateY(1px) rotate(225deg)}
body.soon nav #soonNav .port{background:linear-gradient(100deg,#5B8CFF,#34C27E);border-color:transparent;color:#07112a;font-weight:700}
body.soon nav #soonNav .port:hover{filter:brightness(1.1);background:linear-gradient(100deg,#5B8CFF,#34C27E)}
body.soon nav #soonNav .bk{color:#a4ecd9;border-color:rgba(164,236,217,.5)}body.soon nav #soonNav .bk[aria-expanded=true]{color:#11132c}
#soonNav :focus-visible,#soonPanel :focus-visible{outline:3px solid #ffab81;outline-offset:3px}
#soonPanel{position:absolute;top:calc(100% - 10px);left:50%;width:min(760px,92%);transform:translateX(-50%);padding:24px;border-radius:22px;background:radial-gradient(at 90% 0,#3a3e70,transparent 60%),#171a3a;border:1px solid rgba(255,255,255,.14);box-shadow:0 34px 80px rgba(4,5,20,.7);color:#fff;animation:soonDrop .28s cubic-bezier(.2,.8,.2,1)}
@keyframes soonDrop{from{opacity:0;transform:translate(-50%,-10px)}}
#soonPanel h2{font:700 14px/1.2 Inter,Arial,sans-serif;color:#b9bddc;margin:0 0 14px}
#soonPanel .cs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#soonPanel .cs a{display:flex;align-items:center;gap:15px;padding:11px;border-radius:15px;color:#fff;text-decoration:none;font:700 16px/1.3 Manrope,Inter,sans-serif;transition:background .2s}
#soonPanel .cs a:hover{background:rgba(255,255,255,.08)}
#soonPanel .cs svg{flex:none;width:62px;height:62px;padding:7px;border-radius:13px;background:linear-gradient(145deg,#0b1626,#17355a);color:#7fc6d6;transition:color .2s,transform .3s}
#soonPanel .cs a:hover svg{color:#ffab81;transform:rotate(-3deg) scale(1.05)}
#soonPanel .ln{fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
#soonPanel .all{display:inline-block;margin:16px 0 0 11px;color:#a4ecd9;font:600 15px Inter,Arial,sans-serif;text-underline-offset:4px}
#soonPanel .bok{display:flex;align-items:center;gap:28px;color:#fff;text-decoration:none}
#soonPanel .bok img{width:132px;height:auto;border-radius:8px;box-shadow:0 18px 40px rgba(0,0,0,.5);transition:transform .4s}
#soonPanel .bok:hover img{transform:rotate(-2deg) scale(1.03)}
#soonPanel .bok strong{display:block;position:static!important;font:800 clamp(22px,3vw,30px)/1.15 Manrope,Inter,sans-serif!important;letter-spacing:-.03em!important;margin:0 0 18px!important;color:#fff}
#soonPanel .bok span span{display:inline-block;background:#ffab81;color:#221828;border-radius:99px;padding:13px 22px;font:700 15px/1 Inter,sans-serif}
@media(max-width:900px){
 .soonLogo{font-size:1.05em}.soonLogo .ray{right:-.3em}
 #soonNav{justify-content:flex-start;overflow-x:auto;scrollbar-width:none;margin:0 -4.35%;padding:4px 4.35%;flex-basis:108.7%}
 body.soon nav #soonNav :is(a,button){min-height:44px;padding:0 15px;font-size:14px}
 #soonPanel{padding:16px;top:calc(100% - 6px)}
}
@media(max-width:620px){#soonPanel .cs{grid-template-columns:1fr;gap:4px}#soonPanel .cs svg{width:50px;height:50px}#soonPanel .bok{gap:18px}#soonPanel .bok img{width:96px}}
@media(prefers-reduced-motion:reduce){.soonLogo .ray,.soonLogo b,#soonPanel{animation:none}.soonLogo .ray{opacity:.6}}
`
export const menuJS='const soonCourses='+JSON.stringify(courses)+',soonWords='+JSON.stringify(words)+',soonArt='+JSON.stringify(art)+'\n'+String.raw`function soonMenu(){
 const nav=document.querySelector?.('header nav');if(!nav)return
 const l=soonWords[tfLang()]?tfLang():'no',w=soonWords[l],c=soonCourses[l],base='${K}'+c[0],home='https://trendfyr.no/'+(l==='no'?'':l+'/')
 const logo=nav.querySelector('strong'),svg=logo.querySelector('svg').outerHTML
 for(const a of ['role','tabindex','onclick','onkeydown'])logo.removeAttribute(a)
 logo.innerHTML='<a class=soonLogo href="'+home+'" aria-label="Trendfyr">'+svg+'<i class=ray></i><b>Trend</b><b>fyr</b></a>'
 $('soon').querySelector('.soonCopy a').href=home
 nav.querySelector('.tf-book-link')?.remove()
 const bar=document.createElement('div'),panel=document.createElement('div');bar.id='soonNav';panel.id='soonPanel';panel.hidden=true
 bar.innerHTML='<a class=port href="'+base+'">'+w[0]+'</a>'+[1,2,3,4].map(i=>'<button type=button aria-expanded=false aria-controls=soonPanel'+(i===4?' class=bk':'')+' data-i='+i+'>'+w[i]+'</button>').join('')
 nav.append(bar,panel)
 const groups={1:[0,1,8,7],2:[5,6,2],3:[3,4]}
 const close=()=>{panel.hidden=true;bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-expanded','false'))}
 bar.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const was=b.getAttribute('aria-expanded')==='true';close();if(was)return
  const i=b.dataset.i
  panel.innerHTML=i==='4'
   ?'<a class=bok href="https://trendfyr.no/e-bok/"><img src="/ebook-cover.webp" alt=""><span><strong>'+w[7]+'</strong><span>'+w[8]+'</span></span></a>'
   :'<h2>'+w[6]+'</h2><div class=cs>'+groups[i].map(n=>'<a href="'+base+'/'+c[n+1][0]+'"><svg viewBox="0 0 48 48" aria-hidden=true>'+soonArt[n]+'</svg>'+c[n+1][1]+'</a>').join('')+'</div><a class=all href="'+base+'">'+w[5]+'</a>'
  b.setAttribute('aria-expanded','true');panel.hidden=true;void panel.offsetWidth;panel.hidden=false;b.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 document.addEventListener('click',e=>{if(!nav.contains(e.target))close()})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){const b=bar.querySelector('[aria-expanded=true]');close();b?.focus()}})
}`
