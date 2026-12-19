// Ruter nettbutikk.trendfyr.no til butikken og sender app-adressen dit med 301.
export const config={matcher:['/','/nettbutikk','/nettbutikk/','/nettbutikk/index.html']}
export default function middleware(req){
 const url=new URL(req.url),host=(req.headers.get('host')||'').toLowerCase()
 if(host==='nettbutikk.trendfyr.no'){
  if(url.pathname==='/')return new Response(null,{headers:{'x-middleware-rewrite':new URL('/nettbutikk/',url).toString()}})
  return Response.redirect('https://nettbutikk.trendfyr.no/',301)
 }
 if(url.pathname.startsWith('/nettbutikk'))return Response.redirect('https://nettbutikk.trendfyr.no/',301)
}
