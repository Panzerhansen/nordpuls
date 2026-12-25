// Logo og meny på pausesiden. Bare Trendfyr: det som er inne i appen, aksjeanalyse, aksjer, nettbutikk og e-bok.
// Punkt: [navn, lenke], [navn, [[tittel, tekst, lenke, ikon]], alle-tekst, alle-lenke] eller sist e-boka [navn, lenke, knapp].
const menus={
 "no": [
  [
   "Inne i Trendfyr",
   [
    [
     "Marked",
     "Børsene i Norden og USA",
     "https://trendfyr.no/#markeder",
     "line"
    ],
    [
     "Signaler",
     "Brudd og test av nivåer",
     "https://trendfyr.no/aksjeanalyse/brudd/",
     "signal"
    ],
    [
     "Trendfyr-score",
     "Fra −100 til +100",
     "https://trendfyr.no/om/trendfyr-score/",
     "gauge"
    ],
    [
     "Favoritter",
     "Aksjene du følger",
     "https://trendfyr.no/#plattform",
     "star"
    ],
    [
     "Portefølje",
     "Posisjonene dine samlet",
     "https://trendfyr.no/#plattform",
     "pie"
    ],
    [
     "Grafer",
     "Interaktive grafer fra TradingView",
     "https://trendfyr.no/#plattform",
     "candle"
    ]
   ]
  ],
  [
   "Aksjeanalyse",
   [
    [
     "Støtte og motstand",
     "",
     "https://trendfyr.no/aksjeanalyse/stotte-og-motstand/",
     "levels"
    ],
    [
     "Aksjetrender",
     "",
     "https://trendfyr.no/aksjeanalyse/aksjetrender/",
     "line"
    ],
    [
     "Candlestick",
     "",
     "https://trendfyr.no/aksjeanalyse/candlestick/",
     "candle"
    ],
    [
     "RSI",
     "",
     "https://trendfyr.no/aksjeanalyse/rsi/",
     "wave"
    ],
    [
     "MACD",
     "",
     "https://trendfyr.no/aksjeanalyse/macd/",
     "bars"
    ],
    [
     "Glidende gjennomsnitt",
     "",
     "https://trendfyr.no/aksjeanalyse/glidende-gjennomsnitt/",
     "wave2"
    ]
   ],
   "Se alle guidene",
   "https://trendfyr.no/aksjeanalyse/"
  ],
  [
   "Aksjer",
   [
    [
     "Norske aksjer",
     "",
     "https://trendfyr.no/aksjer/alle-norske-aksjer/",
     "no"
    ],
    [
     "Svenske aksjer",
     "",
     "https://trendfyr.no/aksjer/alle-svenske-aksjer/",
     "se"
    ],
    [
     "Danske aksjer",
     "",
     "https://trendfyr.no/aksjer/alle-danske-aksjer/",
     "dk"
    ],
    [
     "Finske aksjer",
     "",
     "https://trendfyr.no/aksjer/alle-finske-aksjer/",
     "fi"
    ],
    [
     "Islandske aksjer",
     "",
     "https://trendfyr.no/aksjer/alle-islandske-aksjer/",
     "is"
    ],
    [
     "Amerikanske aksjer",
     "",
     "https://trendfyr.no/aksjer/store-amerikanske-aksjer/",
     "us"
    ]
   ],
   "Se alle aksjer",
   "https://trendfyr.no/aksjer/"
  ],
  [
   "Nettbutikk",
   "https://nettbutikk.trendfyr.no/"
  ],
  [
   "E-bok",
   "https://trendfyr.no/e-bok/",
   "Se e-boka"
  ]
 ],
 "sv": [
  [
   "Inne i Trendfyr",
   [
    [
     "Marknad",
     "Börserna i Norden och USA",
     "https://trendfyr.no/sv/#markeder",
     "line"
    ],
    [
     "Signaler",
     "Brott och test av nivåer",
     "https://trendfyr.no/sv/#plattform",
     "signal"
    ],
    [
     "Trendfyr-poäng",
     "Från −100 till +100",
     "https://trendfyr.no/sv/#plattform",
     "gauge"
    ],
    [
     "Favoriter",
     "Aktierna du följer",
     "https://trendfyr.no/sv/#plattform",
     "star"
    ],
    [
     "Portfölj",
     "Dina positioner samlade",
     "https://trendfyr.no/sv/#plattform",
     "pie"
    ],
    [
     "Grafer",
     "Interaktiva grafer från TradingView",
     "https://trendfyr.no/sv/#plattform",
     "candle"
    ]
   ]
  ],
  [
   "Aktieanalys",
   "https://trendfyr.no/sv/aktieanalys/"
  ],
  [
   "Aktier",
   "https://trendfyr.no/sv/aktier/"
  ],
  [
   "Butik",
   "https://nettbutikk.trendfyr.no/sv/"
  ],
  [
   "E-bok",
   "https://trendfyr.no/sv/#eboken",
   "Se e-boken"
  ]
 ],
 "da": [
  [
   "Inde i Trendfyr",
   [
    [
     "Marked",
     "Børserne i Norden og USA",
     "https://trendfyr.no/da/#markeder",
     "line"
    ],
    [
     "Signaler",
     "Brud og test af niveauer",
     "https://trendfyr.no/da/#plattform",
     "signal"
    ],
    [
     "Trendfyr-score",
     "Fra −100 til +100",
     "https://trendfyr.no/da/#plattform",
     "gauge"
    ],
    [
     "Favoritter",
     "Aktierne, du følger",
     "https://trendfyr.no/da/#plattform",
     "star"
    ],
    [
     "Portefølje",
     "Dine positioner samlet",
     "https://trendfyr.no/da/#plattform",
     "pie"
    ],
    [
     "Grafer",
     "Interaktive grafer fra TradingView",
     "https://trendfyr.no/da/#plattform",
     "candle"
    ]
   ]
  ],
  [
   "Aktieanalyse",
   "https://trendfyr.no/da/aktieanalyse/"
  ],
  [
   "Aktier",
   "https://trendfyr.no/da/aktieoversigt/"
  ],
  [
   "Butik",
   "https://nettbutikk.trendfyr.no/da/"
  ],
  [
   "E-bog",
   "https://trendfyr.no/da/#eboken",
   "Se e-bogen"
  ]
 ],
 "en": [
  [
   "Inside Trendfyr",
   [
    [
     "Markets",
     "Nordic and US exchanges",
     "https://trendfyr.no/en/#markeder",
     "line"
    ],
    [
     "Signals",
     "Breakouts and level tests",
     "https://trendfyr.no/en/#plattform",
     "signal"
    ],
    [
     "Trendfyr score",
     "From −100 to +100",
     "https://trendfyr.no/en/#plattform",
     "gauge"
    ],
    [
     "Favorites",
     "The stocks you follow",
     "https://trendfyr.no/en/#plattform",
     "star"
    ],
    [
     "Portfolio",
     "Your positions in one place",
     "https://trendfyr.no/en/#plattform",
     "pie"
    ],
    [
     "Charts",
     "Interactive TradingView charts",
     "https://trendfyr.no/en/#plattform",
     "candle"
    ]
   ]
  ],
  [
   "Stock analysis",
   "https://trendfyr.no/en/stock-analysis/"
  ],
  [
   "Shop",
   "https://nettbutikk.trendfyr.no/"
  ],
  [
   "E-book",
   "https://trendfyr.no/en/#eboken",
   "View the e-book"
  ]
 ],
 "fi": [
  [
   "Trendfyrin sisällä",
   [
    [
     "Markkinat",
     "Pohjoismaiden ja USA:n pörssit",
     "https://trendfyr.no/fi/#markeder",
     "line"
    ],
    [
     "Signaalit",
     "Läpimurrot ja tasojen testit",
     "https://trendfyr.no/fi/#plattform",
     "signal"
    ],
    [
     "Trendfyr-pisteet",
     "Asteikolla −100…+100",
     "https://trendfyr.no/fi/#plattform",
     "gauge"
    ],
    [
     "Suosikit",
     "Seuraamasi osakkeet",
     "https://trendfyr.no/fi/#plattform",
     "star"
    ],
    [
     "Salkku",
     "Omistuksesi yhdessä paikassa",
     "https://trendfyr.no/fi/#plattform",
     "pie"
    ],
    [
     "Kaaviot",
     "Interaktiiviset TradingView-kaaviot",
     "https://trendfyr.no/fi/#plattform",
     "candle"
    ]
   ]
  ],
  [
   "Osakeanalyysi",
   "https://trendfyr.no/fi/osakeanalyysi/"
  ],
  [
   "Osakkeet",
   "https://trendfyr.no/fi/osakkeet/"
  ],
  [
   "Kauppa",
   "https://nettbutikk.trendfyr.no/fi/"
  ],
  [
   "E-kirja",
   "https://trendfyr.no/fi/#eboken",
   "Tutustu e-kirjaan"
  ]
 ]
}
const art={
 "line": "<path d=\"M7 37l9-9 7 4 8-15 10-6\" class=ln /><circle cx=\"41\" cy=\"11\" r=\"3.4\" fill=\"currentColor\"/>",
 "signal": "<path d=\"M7 18h34\" class=ln stroke-dasharray=\"1 6\"/><path d=\"M8 38l9-10 6 5 9-20M25 13h8v8\" class=ln />",
 "gauge": "<path d=\"M7 34a17 17 0 0 1 34 0M24 33l8-11\" class=ln /><circle cx=\"24\" cy=\"34\" r=\"3.6\" fill=\"currentColor\"/>",
 "star": "<path d=\"M24 6l5.500 11.600 12.700 1.700-9.300 8.800 2.300 12.600L24 34.500l-11.200 6.200 2.300-12.600-9.300-8.800 12.700-1.700z\" fill=\"currentColor\"/>",
 "pie": "<path d=\"M22 8a17 17 0 1 0 17 18H22z\" fill=\"currentColor\"/><path d=\"M27 5v16h16A16 16 0 0 0 27 5z\" fill=\"currentColor\" opacity=\".55\"/>",
 "candle": "<path d=\"M12 12v28M24 8v28M36 5v26\" class=ln /><path d=\"M8 20h8v14H8zM20 13h8v16h-8zM32 10h8v14h-8z\" fill=\"currentColor\"/>",
 "levels": "<path d=\"M6 11h36M6 37h36\" class=ln /><path d=\"M8 34l8-18 8 16 8-17 8 12\" class=ln opacity=\".7\"/>",
 "wave": "<path d=\"M6 14h36M6 34h36\" class=ln stroke-dasharray=\"1 6\"/><path d=\"M6 27q6-20 12-3t11 5 13-15\" class=ln />",
 "bars": "<path d=\"M7 24h5v10H7zM15 24h5v5h-5zM23 17h5v7h-5zM31 10h5v14h-5zM39 14h5v10h-5z\" fill=\"currentColor\"/>",
 "wave2": "<path d=\"M6 35q12-2 18-13T42 9\" class=ln /><path d=\"M6 28q14 4 22-2t14-7\" class=ln opacity=\".6\"/>",
 "no": "<rect width=\"62\" height=\"44\" fill=\"#ba0c2f\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#fff\" stroke-width=\"11\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#00205b\" stroke-width=\"5\"/>",
 "se": "<rect width=\"62\" height=\"44\" fill=\"#006aa7\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#fecc02\" stroke-width=\"9\"/>",
 "dk": "<rect width=\"62\" height=\"44\" fill=\"#c8102e\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#fff\" stroke-width=\"9\"/>",
 "fi": "<rect width=\"62\" height=\"44\" fill=\"#fff\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#002f6c\" stroke-width=\"9\"/>",
 "is": "<rect width=\"62\" height=\"44\" fill=\"#02529c\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#fff\" stroke-width=\"11\"/><path d=\"M0 22h62M22 0v44\" stroke=\"#dc1e35\" stroke-width=\"5\"/>",
 "us": "<rect width=\"62\" height=\"44\" fill=\"#fff\"/><path d=\"M0 3h62M0 10h62M0 17h62M0 24h62M0 31h62M0 38h62\" stroke=\"#b22234\" stroke-width=\"3.500\"/><rect width=\"28\" height=\"22\" fill=\"#3c3b6e\"/>"
}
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
body.soon nav #soonNav .port{background:linear-gradient(100deg,#a4ecd9,#5fd6b6);border-color:transparent;color:#11132c;font-weight:700}
body.soon nav #soonNav .port[aria-expanded=true]{background:#ffab81;color:#221828}
body.soon nav #soonNav .port:hover{filter:brightness(1.1);background:linear-gradient(100deg,#a4ecd9,#5fd6b6)}
body.soon nav #soonNav .bk{color:#a4ecd9;border-color:rgba(164,236,217,.5)}body.soon nav #soonNav .bk[aria-expanded=true]{color:#11132c}
#soonNav :focus-visible,#soonPanel :focus-visible{outline:3px solid #ffab81;outline-offset:3px}
#soonPanel{position:absolute;top:calc(100% - 10px);left:50%;width:min(760px,92%);transform:translateX(-50%);padding:24px;border-radius:22px;background:radial-gradient(at 90% 0,#3a3e70,transparent 60%),#171a3a;border:1px solid rgba(255,255,255,.14);box-shadow:0 34px 80px rgba(4,5,20,.7);color:#fff;animation:soonDrop .28s cubic-bezier(.2,.8,.2,1)}
@keyframes soonDrop{from{opacity:0;transform:translate(-50%,-10px)}}
#soonPanel h2{font:700 14px/1.2 Inter,Arial,sans-serif;color:#b9bddc;margin:0 0 14px}
#soonPanel .cs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#soonPanel .cs a{display:flex;align-items:center;gap:15px;padding:11px;border-radius:15px;color:#fff;text-decoration:none;font:700 16px/1.3 Manrope,Inter,sans-serif;transition:background .2s}
#soonPanel .cs a:hover{background:rgba(255,255,255,.08)}
#soonPanel .cs svg{flex:none;width:62px;height:62px;padding:7px;border-radius:13px;background:linear-gradient(145deg,#0b1626,#17355a);color:#7fc6d6;transition:color .2s,transform .3s}
#soonPanel .cs em{display:block;margin-top:3px;font:normal 400 14px/1.35 Inter,Arial,sans-serif;color:#c4c7e0}
#soonPanel .cs .flag{padding:0;height:44px;border-radius:9px}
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
export const menuJS='const soonMenus='+JSON.stringify(menus)+',soonArt='+JSON.stringify(art)+'\n'+String.raw`function soonMenu(){
 const nav=document.querySelector?.('header nav');if(!nav)return
 const l=soonMenus[tfLang()]?tfLang():'no',menu=soonMenus[l],home='https://trendfyr.no/'+(l==='no'?'':l+'/')
 const logo=nav.querySelector('strong'),svg=logo.querySelector('svg').outerHTML
 for(const a of ['role','tabindex','onclick','onkeydown'])logo.removeAttribute(a)
 logo.innerHTML='<a class=soonLogo href="'+home+'" aria-label="Trendfyr">'+svg+'<i class=ray></i><b>Trend</b><b>fyr</b></a>'
 $('soon').querySelector('.soonCopy a').href=home
 nav.querySelector('.tf-book-link')?.remove()
 const bar=document.createElement('div'),panel=document.createElement('div');bar.id='soonNav';panel.id='soonPanel';panel.hidden=true
 const book=menu.length-1
 bar.innerHTML=menu.map((m,i)=>typeof m[1]==='string'&&i!==book?'<a href="'+m[1]+'">'+m[0]+'</a>':'<button type=button aria-expanded=false aria-controls=soonPanel data-i='+i+(i===0?' class=port':i===book?' class=bk':'')+'>'+m[0]+'</button>').join('')
 nav.append(bar,panel)
 const close=()=>{panel.hidden=true;bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-expanded','false'))}
 bar.onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const was=b.getAttribute('aria-expanded')==='true';close();if(was)return
  const i=+b.dataset.i,m=menu[i]
  panel.innerHTML=i===book
   ?'<a class=bok href="'+m[1]+'"><img src="/ebook-cover.webp" alt=""><span><strong>Teknisk analyse av aksjer</strong><span>'+m[2]+'</span></span></a>'
   :'<div class=cs>'+m[1].map(x=>'<a href="'+x[2]+'"><svg '+(x[3].length===2?'class=flag viewBox="0 0 62 44"':'viewBox="0 0 48 48"')+' aria-hidden=true>'+soonArt[x[3]]+'</svg><span>'+x[0]+(x[1]?'<em>'+x[1]+'</em>':'')+'</span></a>').join('')+'</div>'+(m[2]?'<a class=all href="'+m[3]+'">'+m[2]+'</a>':'')
  b.setAttribute('aria-expanded','true');void panel.offsetWidth;panel.hidden=false;b.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 document.addEventListener('click',e=>{if(!nav.contains(e.target))close()})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){const b=bar.querySelector('[aria-expanded=true]');close();b?.focus()}})
}`
