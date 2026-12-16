// Canonical maths used by the server ingestion job. Parity with the in-browser model is tested.
export const MODEL_VERSION="1.1";
export function modelAt(b){
 const horizons=[analyse(b.slice(-120),40),analyse(b.slice(-378),120),analyse(b.slice(-756),250)]
 const h=horizons.map(o=>o.c)
 return {horizons,total:h.every(Number.isFinite)?Math.round((h[0]+2*h[1]+h[2])/4):null}
}

export function analyse(b,windowSize=120){
 const n=b.length, c=b.map(r=>r[3]),p=c[n-1],prev=c[n-2],mean=a=>a.reduce((v,w)=>v+w,0)/a.length,clip=x=>Math.max(-1,Math.min(1,x));
 const out={p,d:n>1?100*(p/prev-1):null,day:b[n-1]?.[0],c:null,sig:'Kort historikk',trend:'—',sup:null,res:null,rs:null};
 if(n<21)return out;
 function atr(end){return mean(b.slice(end-14,end).map(([,h,l],i)=>Math.max(h-l,Math.abs(h-c[end-15+i]),Math.abs(l-c[end-15+i]))))}
 const a=atr(n),tol=Math.max(atr(n-1),.02*prev),cand=[];
 for(const k of [5,15])for(let i=Math.max(k,n-501);i+k<n-1;i++){
 let v=b[i][4],vm=mean(b.slice(Math.max(0,i-49),i+1).map(x=>x[4])),weight=(k===5?1:1.6)*(.6+.4*Math.max(.5,Math.min(3,vm?v/vm:1)))*Math.exp(-(n-2-i)/300);
 for(let j of [1,2]){
 let value=b[i][j],ok=true;
 for(let z=i-k;z<=i+k;z++)if((j===1?b[z][j]>value:b[z][j]<value)||(z<i&&b[z][j]===value)){ok=false;break}
 if(ok)cand.push({value,weight,i})
 }}
 const groups=[];
 for(let {value,weight,i} of cand.sort((a,b)=>a.value-b.value)){
 let g=groups.at(-1);
 if(!g||value-g.v>tol)groups.push({v:value,w:weight,dates:new Set([i])});
 else{g.v=(g.v*g.w+value*weight)/(g.w+weight);g.w+=weight;g.dates.add(i)}
 }
 let levels=groups.filter(g=>g.w>=2.5&&g.dates.size>=2).map(g=>g.v);
 let below=x=>levels.filter(v=>v<x).at(-1)??null,above=x=>levels.find(v=>v>x)??null;
 let s=below(prev),r=above(prev),sig='Ingen treff',level=null;
 const locked=(a/p<.006&&(Math.max(...c.slice(-20))-Math.min(...c.slice(-20)))/p<.03)||mean(b.slice(-5).map(x=>x[1]-x[2]))/p<.007;
 if(locked||!b.at(-1)[4])sig=locked?'Låst kurs':'Uten volum';
 else if(r&&p>r+.25*a){sig='Brudd opp';level=r}
 else if(s&&p<s-.25*a){sig='Brudd ned';level=s}
 else if(s&&b.at(-1)[2]<=s+.35*a&&b.at(-2)[2]>s+.35*a&&p>=s){sig='Test av støtte';level=s}
 else if(r&&b.at(-1)[1]>=r-.35*a&&b.at(-2)[1]<r-.35*a&&p<=r){sig='Test av motstand';level=r}
 let up=0,dn=0,vu=0,vd=0;
 for(let i=1;i<n;i++){let delta=c[i]-c[i-1];up=(20*up+Math.max(0,delta))/21;dn=(20*dn+Math.max(0,-delta))/21;if(i>=n-60){if(delta>0)vu+=b[i][4];if(delta<0)vd+=b[i][4]}}
 let rs=up+dn?100*up/(up+dn):50;
 Object.assign(out,{sup:below(p),res:above(p),a,sig,level,rs});
 if(n<windowSize)return out;
 let y=c.slice(-windowSize).map(Math.log),m=mean(y),xx=0,xy=0,yy=0;
 y.forEach((v,i)=>{let x=i-((windowSize-1)/2);xx+=x*x;xy+=x*(v-m);yy+=(v-m)**2});
 let slope=xy/xx,r2=yy?xy*xy/xx/yy:0,ann=Math.expm1(slope*252);
 out.trend=r2>.25&&ann>.1?'Stigende':r2>.25&&ann<-.1?'Fallende':'Sideveis';
 out.fit=[Math.exp(m-((windowSize-1)/2)*slope),Math.exp(m+((windowSize-1)/2)*slope)];
 out.r2=r2;
 if(!locked&&a>0&&b.at(-1)[4]){out.parts=[45*Math.tanh(ann/.35)*r2,15*clip((rs-50)/25),15*Math.tanh(2*Math.log((vu+1)/(vd+1))),15*clip(((out.res?out.res-p:4*a)-(out.sup?p-out.sup:4*a))/(4*a)),({'Brudd opp':10,'Brudd ned':-10,'Test av støtte':5,'Test av motstand':-5}[sig]||0)];out.c=Math.round(out.parts.reduce((sum,v)=>sum+v,0))}
 return out
}
