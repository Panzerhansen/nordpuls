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
export const soonJS=String.raw`function soonScene(){
 const cv=$('soonSky'),g=cv.getContext?.('2d');if(!g)return
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches,box=$('soon')
 let W,H,k,lx,by,ly,bars=[],stars=[],aim=null,aimAt=-1e9,ang=.3,raf=0,seen=true
 function size(){
  const d=Math.min(2,devicePixelRatio||1);W=box.clientWidth;H=box.clientHeight
  cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0)
  let s=11;const rnd=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  const small=W<700,step=small?15:23,n=Math.ceil(W/step)+1
  k=Math.min(H*(small?.4:.62),small?270:470)/50;lx=W*(small?.8:.79);by=H*.9;ly=by-40*k
  bars=[];let p=0;const amp=small?.13:.085
  for(let i=0;i<n;i++){const o=p;p=.95*i/n+(p-.95*i/n)*.9+(rnd()-.47)*amp*2.6;const c=p;bars.push({x:i*step+step/2,o,c,h:Math.max(o,c)+rnd()*amp*.7,l:Math.min(o,c)-rnd()*amp*.7,w:step*.6})}
  const lo=Math.min(...bars.map(b=>b.l)),hi=Math.max(...bars.map(b=>b.h)),top=H*(small?.6:.5),bot=H*.88,y=v=>bot-(v-lo)/(hi-lo)*(bot-top)
  for(const b of bars){b.up=b.c>=b.o;b.o=y(b.o);b.c=y(b.c);b.h=y(b.h);b.l=y(b.l)}
  stars=Array.from({length:Math.round(W/11)},()=>({x:rnd()*W,y:rnd()*H*.58,r:.5+rnd()*.9,a:.15+rnd()*.5}))
 }
 // Vinkelen måles nedover fra vannrett mot venstre.
 const angleTo=(x,y)=>Math.atan2(y-ly,lx-x)
 function cone(a,half,len,alpha,dir){
  const x=lx-dir*Math.cos(a)*len,y=ly+Math.sin(a)*len,q=g.createLinearGradient(lx,ly,x,y)
  q.addColorStop(0,'rgba(255,205,170,'+alpha+')');q.addColorStop(.35,'rgba(255,190,150,'+alpha*.42+')');q.addColorStop(1,'rgba(255,190,150,0)')
  g.fillStyle=q;g.beginPath();g.moveTo(lx,ly)
  g.lineTo(lx-dir*Math.cos(a-half)*len,ly+Math.sin(a-half)*len);g.lineTo(lx-dir*Math.cos(a+half)*len,ly+Math.sin(a+half)*len);g.fill()
 }
 function poly(c,...q){g.fillStyle=c;g.beginPath();q.forEach((p,i)=>g[i?'lineTo':'moveTo'](lx+(p[0]-32)*k*.84,by+(p[1]-57)*k));g.fill()}
 function draw(t){
  const follow=aim!=null&&t-aimAt<2600,goal=follow?aim:.34-.52*Math.cos(t/2600)
  ang=still?.3:ang+(goal-ang)*(follow?.09:.035)
  g.clearRect(0,0,W,H)
  for(const s of stars){g.fillStyle='rgba(214,220,255,'+s.a+')';g.beginPath();g.arc(s.x,s.y,s.r,0,7);g.fill()}
  const far=Math.hypot(W,H)
  g.globalCompositeOperation='lighter';for(let i=1;i<=14;i++)cone(ang,.013*i,far,.055,1);for(let i=1;i<=7;i++)cone(-ang*.5,.017*i,W*.35,.04,-1);g.globalCompositeOperation='source-over'
  for(const b of bars){
   const d=(angleTo(b.x,(b.o+b.c)/2)-ang)/.15,lit=b.x<lx?Math.exp(-d*d):0
   g.globalAlpha=.26+.74*lit;g.fillStyle=g.strokeStyle=b.up?(lit>.4?'#a4ecd9':'#5fb7a6'):(lit>.4?'#ffab81':'#b0786a')
   if(lit>.3){g.shadowColor=g.fillStyle;g.shadowBlur=22*lit}
   g.lineWidth=1.5;g.beginPath();g.moveTo(b.x,b.h);g.lineTo(b.x,b.l);g.stroke()
   g.fillRect(b.x-b.w/2,Math.min(b.o,b.c),b.w,Math.max(3,Math.abs(b.o-b.c)));g.shadowBlur=0
  }
  g.globalAlpha=1
  g.fillStyle='#090b1e';g.beginPath();g.moveTo(lx-26*k,H);g.quadraticCurveTo(lx-15*k,by-1*k,lx-9*k,by-.5*k);g.lineTo(lx+10*k,by-.5*k);g.quadraticCurveTo(lx+17*k,by+1*k,lx+30*k,H);g.fill()
  poly('#a4ecd9',[26.5,24],[37.5,24],[41,57],[23,57])
  poly('#5fd6b6',[25.6,32],[38.4,32],[39.1,38],[24.9,38]);poly('#5fd6b6',[24.3,45],[39.7,45],[40.3,51],[23.7,51])
  poly('rgba(11,13,34,.34)',[33.5,24],[37.5,24],[41,57],[34.5,57])
  poly('#11132c',[30.7,57],[30.7,53.4],[33.3,53.4],[33.3,57])
  poly('#a4ecd9',[23.5,21.6],[40.5,21.6],[40.5,24],[23.5,24]);poly('#ffcfb4',[27.5,14],[36.5,14],[36.5,21.6],[27.5,21.6])
  poly('#11132c',[31.7,14],[32.3,14],[32.3,21.6],[31.7,21.6]);poly('#a4ecd9',[24.5,14],[32,7.4],[39.5,14])
  const q=g.createRadialGradient(lx,ly,0,lx,ly,17*k);q.addColorStop(0,'rgba(255,226,205,.6)');q.addColorStop(.2,'rgba(255,171,129,.4)');q.addColorStop(1,'rgba(255,171,129,0)')
  g.globalCompositeOperation='lighter';g.fillStyle=q;g.fillRect(lx-17*k,ly-17*k,34*k,34*k);g.globalCompositeOperation='source-over'
 }
 function loop(t){raf=0;draw(t);if(!still&&seen&&!document.hidden)raf=requestAnimationFrame(loop)}
 const go=()=>{if(!raf)raf=requestAnimationFrame(loop)}
 size();go();addEventListener('resize',()=>{size();go()});document.addEventListener('visibilitychange',go)
 new IntersectionObserver(e=>{seen=e[0].isIntersecting;go()}).observe(box)
 box.addEventListener('pointermove',e=>{const r=box.getBoundingClientRect(),x=e.clientX-r.left;if(x<lx-20){aim=Math.max(-.6,Math.min(1.25,angleTo(x,e.clientY-r.top)));aimAt=performance.now()}})
}`
