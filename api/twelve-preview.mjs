import {createPilotCache,pilotAllowed} from '../twelve-data.mjs'
import {evaluateProviders} from '../provider-engine.mjs'
const inspect=createPilotCache({ttl:86400000,inspect:({key,now})=>evaluateProviders({keys:key,now})})
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(!pilotAllowed(process.env)){res.statusCode=404;return res.end('Not found')}
 if(req.method!=='GET'){res.statusCode=405;return res.end('Method not allowed')}
 if(new URL(req.url,'https://preview.invalid').searchParams.get('view')==='1'){
  res.setHeader('Content-Type','text/html; charset=utf-8')
  return res.end(`<!doctype html><html lang="no"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Trendfyr · Kurskildepilot</title><style>body{font:16px system-ui,sans-serif;max-width:720px;margin:3rem auto;padding:0 1rem;color:#163c38}pre{background:#f1f5f4;padding:1rem;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}button{font:inherit;padding:.5rem 1rem}</style><h1>Trendfyr · Kurskildepilot</h1><p>Privat evaluering av EODHD og Twelve Data i Norge, Sverige, Danmark, Finland og USA. Dagsdata, ikke sanntid. Ingen kursverdier eller nøkler vises.</p><button id="refresh">Sjekk status</button><p id="status" role="status">Sjekker datakilden …</p><pre id="report"></pre><script>let busy=false;async function refresh(){if(busy||document.hidden)return;busy=true;try{document.getElementById('status').textContent='Sjekker datakilden …';const r=await fetch('/api/twelve-preview',{cache:'no-store'});if(!r.ok)throw Error();document.getElementById('report').textContent=JSON.stringify(await r.json(),null,2);document.getElementById('status').textContent='Status oppdatert.'}catch{document.getElementById('status').textContent='Kunne ikke hente status. Prøv igjen senere.'}finally{busy=false}}document.getElementById('refresh').onclick=refresh;refresh();setInterval(refresh,86400000);document.addEventListener('visibilitychange',refresh)</script></html>`)
 }
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
  // No database, no raw quote output, no client-provided symbol or key.
  const report=await inspect({'Twelve Data':process.env.TWELVE_DATA_API_KEY,EODHD:process.env.EODHD_API_KEY})
  res.statusCode=200;return res.end(JSON.stringify(report))
 }catch{res.statusCode=503;return res.end(JSON.stringify({error:'evaluation_unavailable'}))}
}
