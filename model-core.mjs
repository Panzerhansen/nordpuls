// Canonical maths used by the server ingestion job. Parity with the in-browser model is tested.
export const MODEL_VERSION="2.0";
// Trendfyr-modell v2.0: port av den backtestede modellen (model.py, okt 2026). Samme regler og vekter.
// b = [[dato, høy, lav, slutt, volum, åpning?], ...] stigende. med63 = Map(dato -> markedets median 63-dagers avkastning) eller null.
export function modelAt(b,med63=(typeof tfMed63==="undefined"?null:tfMed63)){
 const o=trendfyrModel(b,med63)
 return {horizons:[o,o,o],total:o.c,model:o}
}
export function trendfyrModel(b,med63){
 const n=b.length,H=b.map(r=>r[1]),L=b.map(r=>r[2]),C=b.map(r=>r[3]),V=b.map(r=>r[4]),t=n-1
 const out={p:C[t],d:n>1?100*(C[t]/C[t-1]-1):null,day:b[t]?.[0],c:null,sig:'Kort historikk',trend:'—',sup:null,res:null,rs:null,windowSize:120,version:'2.0'}
 if(n<300)return out
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
 // ATR14: snitt av true range, første rad bruker høy-lav
 const tr=C.map((c,i)=>i?Math.max(H[i]-L[i],Math.abs(H[i]-C[i-1]),Math.abs(L[i]-C[i-1])):H[i]-L[i])
 const atr=i=>i>=13?mean(tr.slice(i-13,i+1)):NaN
 // RSI14 med Wilder-glatting (ewm alpha 1/14, adjust=False)
 let up=0,dn=0
 for(let i=1;i<n;i++){const d=C[i]-C[i-1],u=Math.max(0,d),w=Math.max(0,-d);if(i===1){up=u;dn=w}else{up+=(u-up)/14;dn+=(w-dn)/14}}
 const rsi=dn?100-100/(1+up/dn):NaN
 // Log-lineær trend over 120 dager
 const y=C.slice(-120).map(Math.log),my=mean(y);let sxx=0,sxy=0,syy=0
 y.forEach((v,i)=>{const x=i-59.5;sxx+=x*x;sxy+=x*(v-my);syy+=(v-my)**2})
 const slope=sxy/sxx,r2=syy?clip(sxy*sxy/(sxx*syy),0,1):0,ann=Math.exp(slope*252)-1
 const trend=ann>.1&&r2>.25?'Stigende':ann<-.1&&r2>.25?'Fallende':'Sideveis'
 // Volumbalanse 60 dager
 let upv=0,dnv=0
 for(let i=Math.max(1,n-60);i<n;i++){if(C[i]>C[i-1])upv+=V[i];else if(C[i]<C[i-1])dnv+=V[i]}
 const volbal=Math.log((upv+1)/(dnv+1))
 // Relativ styrke: 63-dagers avkastning mot markedets median samme dag
 const ret63=C[t]/C[t-63]-1,m=med63?.get?.(b[t][0]),rs63=Number.isFinite(m)?ret63-m:0
 // Støtte og motstand med data t.o.m. i går
 const volma=i=>i>=49?mean(V.slice(i-49,i+1)):NaN
 function levels(T,a){
  const start=Math.max(0,T-500),cand=[]
  for(const [k,base] of [[5,1],[15,1.6]]){
   const end=T-k+1
   if(end<=start)continue
   for(const [src,peak] of [[H,true],[L,false]])for(let i=Math.max(start,k);i<end;i++){
    if(i+k>n-1)continue
    let ok=true
    for(let z=i-k;z<=i+k;z++)if(peak?src[z]>src[i]:src[z]<src[i]){ok=false;break}
    if(!ok)continue
    const vm=volma(i),vf=clip(vm>0?V[i]/vm:1,.5,3)
    cand.push([src[i],base*(.6+.4*vf)*Math.exp(-(T-i)/300),1])
   }
  }
  const s=Math.max(0,T-250),tp=[],tv=[]
  for(let i=s;i<=T;i++){tp.push((H[i]+L[i]+C[i])/3);tv.push(V[i])}
  const lo=Math.min(...tp),hi=Math.max(...tp)
  if(tp.length>50&&hi>lo){
   const bins=new Array(50).fill(0),width=(hi-lo)/50
   tp.forEach((p,i)=>{bins[Math.min(49,Math.floor((p-lo)/width))]+=tv[i]})
   const sm=bins.map((v,j)=>.25*(bins[j-1]||0)+.5*v+.25*(bins[j+1]||0)),avg=mean(sm)
   for(let j=1;j<49;j++)if(sm[j]>1.6*avg&&sm[j]>=sm[j-1]&&sm[j]>=sm[j+1])cand.push([lo+(j+.5)*width,.5*Math.min(sm[j]/avg,4),0])
  }
  cand.sort((x,z)=>x[0]-z[0])
  const tol=Math.max(a,.02*C[T]),cl=[]
  for(const [p,w,isp] of cand){
   const g=cl.at(-1)
   if(g&&Math.abs(p-g.p)<=tol){g.p=(g.p*g.w+p*w)/(g.w+w);g.w+=w;g.n+=isp}
   else cl.push({p,w,n:isp})
  }
  return cl.filter(g=>g.w>=2.5&&g.n>=2)
 }
 const nearest=(lv,c)=>{let s=null,r=null;for(const g of lv){if(g.p<c&&(!s||g.p>s.p))s=g;if(g.p>c&&(!r||g.p<r.p))r=g}return [s,r]}
 const a=atr(t),lv=levels(t-1,atr(t-1))
 // Dagens signal mot nærmeste støtte/motstand rundt gårsdagens slutt. Brudd før test.
 const [ps,pr]=nearest(lv,C[t-1]);let sig='Ingen treff',lvl=null
 if(pr&&C[t]>pr.p+.25*a){sig='Brudd opp';lvl=pr}
 else if(ps&&C[t]<ps.p-.25*a){sig='Brudd ned';lvl=ps}
 else if(ps&&L[t]<=ps.p+.35*a&&L[t-1]>ps.p+.35*a){sig='Test av støtte';lvl=ps}
 else if(pr&&H[t]>=pr.p-.35*a&&H[t-1]<pr.p-.35*a){sig='Test av motstand';lvl=pr}
 const [s,r]=nearest(lv,C[t]),dSup=s?(C[t]-s.p)/a:null,dRes=r?(r.p-C[t])/a:null
 // Låst kurs (typisk oppkjøp)
 const c20=C.slice(-20),hl5=mean(b.slice(-5).map(x=>x[1]-x[2]))/C[t]
 const locked=(a/C[t]<.006&&(Math.max(...c20)-Math.min(...c20))/C[t]<.03)||hl5<.007
 // Score -100 til +100
 const strf=Math.min(1,(lvl?.w||0)/3)
 const parts=[
  35*clip((rsi-50)/25,-1,1),
  20*(dRes==null?1:clip((dRes-1)/3,-1,1)),
  15*Math.tanh(ann/.35)*(.5+.5*r2),
  10*Math.tanh(rs63/.15),
  10*Math.tanh(2*volbal),
  ({'Brudd opp':10,'Test av støtte':5,'Test av motstand':-5,'Brudd ned':-10}[sig]||0)*strf
 ]
 const total=parts.reduce((x,v)=>x+v,0)
 Object.assign(out,{
  c:Number.isFinite(total)?Math.round(clip(total,-100,100)):null,parts,sig,level:lvl?.p??null,levelW:lvl?.w??null,
  sup:s?.p??null,res:r?.p??null,supW:s?.w??null,resW:r?.w??null,dSup,dRes,a,rs:rsi,rsi,ann,r2,trend,volbal,rs63,ret63,
  mom:rsi>70&&(dRes==null||dRes>4)&&!locked,rebound:rsi<30&&trend==='Stigende',locked,
  levels:lv.map(g=>g.p),fit:[Math.exp(my-59.5*slope),Math.exp(my+59.5*slope)]
 })
 return out
}
// Markedets median 63-dagers avkastning per dato, for relativ styrke.
export function marketMedian63(list){
 const by=new Map()
 for(const bars of list)for(let i=63;i<bars.length;i++){const d=bars[i][0];if(!by.has(d))by.set(d,[]);by.get(d).push(bars[i][3]/bars[i-63][3]-1)}
 const out=new Map()
 for(const [d,v] of by){v.sort((x,y)=>x-y);const k=v.length>>1;out.set(d,v.length%2?v[k]:(v[k-1]+v[k])/2)}
 return out
}
