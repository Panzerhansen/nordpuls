import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {siteFooter} from '../info-pages.mjs'
const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'))
const publicRoutes={
 '/om-trendfyr':'om', '/metode':'slik-beregnes-trendfyr-score', '/ordliste':'ordliste',
 '/sporsmal':'sporsmal-og-svar', '/risiko':'risiko', '/e-bok':'e-bok',
 '/personvern':'personvern', '/vilkar':'vilkar', '/kontakt':'kontakt'
}
test('all nine legacy public routes permanently redirect to their WordPress canonical and footer links directly',()=>{
 for(const [source,slug] of Object.entries(publicRoutes)){
  const destination='https://trendfyr.no/index.php/'+slug+'/'
  const redirect=config.redirects.find(r=>r.source===source)
  assert.deepEqual(redirect,{source,destination,statusCode:301})
  assert.ok(siteFooter.includes('href="'+destination+'"'))
 }
 const template=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 assert.ok(template.includes('href="https://trendfyr.no/index.php/e-bok/"'))
})
test('checkout, download and analysis paths are not redirected',()=>{
 assert.equal(config.redirects.length,Object.keys(publicRoutes).length)
 for(const source of ['/','/api/member','/api/ebook-order','/api/ebook-config','/api/ebook-confirm','/api/ebook-download','/e-bok/takk','/ebook-cover.webp','/ebook-smakebit.pdf']){
  assert.ok(!config.redirects.some(r=>r.source===source))
 }
})
