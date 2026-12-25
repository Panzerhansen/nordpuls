// Pausesiden på app.trendfyr.no: fyrtårnet lyser opp et kursdiagram i mørket. Kursene er pynt, ikke ekte data.
export const soonHTML='<div id=soon hidden><canvas id=soonSky aria-hidden="true"></canvas><div class=soonCopy><h1>Åpner snart for salg</h1><a href="https://trendfyr.no/">Til forsiden</a></div></div>'
export const soonCSS=`
body.soon #landing{padding:0;min-height:0;background:#0b0d22}
#soon{position:relative;height:max(560px,calc(100svh - 190px));overflow:hidden;background:linear-gradient(#11132c,#1b1f45 62%,#2a2c57 86%,#0d0f26)}
#soon canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#soon .soonCopy{position:relative;padding:clamp(36px,7vh,84px) 4% 0;pointer-events:none}
#landing #soon h1{font:800 clamp(52px,8.2vw,132px)/1.02 Manrope,Inter,sans-serif;letter-spacing:-.045em;max-width:7.2em;margin:0;color:#fff;text-wrap:balance;animation:soonIn .9s cubic-bezier(.2,.7,.2,1) both}
#soon a{pointer-events:auto;display:inline-block;margin-top:clamp(22px,3.4vh,38px);background:#ffab81;color:#221828;border-radius:99px;padding:15px 28px;font:700 16px/1 Inter,sans-serif;text-decoration:none}
#soon a:hover{background:#ffc0a0}#soon a:focus-visible{outline:3px solid #a4ecd9;outline-offset:4px}
@keyframes soonIn{from{opacity:0;transform:translateY(22px)}}
@media(max-width:700px){#soon{height:max(600px,calc(100svh - 150px))}#soon .soonCopy{padding-top:34px}}
@media(prefers-reduced-motion:reduce){#landing #soon h1{animation:none}}
`
// Selve tegningen (lightScene) ligger i index.html og deles med innloggingen.
export const soonJS=`function soonScene(){lightScene($('soon'),$('soonSky'))}`
