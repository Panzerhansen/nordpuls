// Ruter nettbutikk.trendfyr.no (/, /sv/, /da/, /fi/) til butikken og sender app-adressen dit med 301.
// Ruter nettbutikk.vestlien.no (/) til /butikk-vestlien/ (samme motor, egen katalog og Stripe-konto).
export const config={matcher:['/','/sv','/sv/','/da','/da/','/fi','/fi/','/nettbutikk','/nettbutikk/','/nettbutikk/index.html','/butikk-vestlien','/butikk-vestlien/','/butikk-vestlien/index.html']}
const LANG=/^\/(sv|da|fi)\/?$/
export default function middleware(req){
 const url=new URL(req.url),host=(req.headers.get('host')||'').toLowerCase(),p=url.pathname
 if(host==='nettbutikk.vestlien.no'){
  if(p==='/')return new Response(null,{headers:{'x-middleware-rewrite':new URL('/butikk-vestlien/',url).toString()}})
  return Response.redirect('https://nettbutikk.vestlien.no/',301)
 }
 if(p.startsWith('/butikk-vestlien'))return
 if(host==='nettbutikk.trendfyr.no'){
  if(p==='/'||LANG.test(p)){
   if(LANG.test(p)&&!p.endsWith('/'))return Response.redirect('https://nettbutikk.trendfyr.no'+p+'/',308)
   return new Response(null,{headers:{'x-middleware-rewrite':new URL('/nettbutikk/',url).toString()}})
  }
  if(p.startsWith('/nettbutikk'))return Response.redirect('https://nettbutikk.trendfyr.no/',301)
  return
 }
 if(p.startsWith('/nettbutikk'))return Response.redirect('https://nettbutikk.trendfyr.no/',301)
}
