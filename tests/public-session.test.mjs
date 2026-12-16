import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,copyFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'

const root=fileURLToPath(new URL('../',import.meta.url))
const work=mkdtempSync(join(tmpdir(),'trendfyr-public-'))
let js
try{
 for(const file of ['build.mjs','index.html','info-pages.mjs'])copyFileSync(join(root,file),join(work,file))
 execFileSync(process.execPath,['build.mjs'],{cwd:work})
 const html=readFileSync(join(work,'public/index.html'),'utf8')
 js=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'))
}finally{rmSync(work,{recursive:true,force:true})}
async function open(search,session){
 const elements=new Map(),requests=[],redirects=[]
 const el=id=>{
  if(!elements.has(id))elements.set(id,{hidden:false,textContent:'',close(){}})
  return elements.get(id)
 }
 const context={
  URLSearchParams,
  document:{getElementById:el,body:{classList:{add(){}}}},
  location:{hostname:'app.trendfyr.no',search,hash:'#graf',replace:path=>redirects.push(path),assign:path=>redirects.push(path)},
  fetch:async(url,options)=>{
   requests.push({url,options,body:JSON.parse(options.body)})
   const data=await session(url,options)
   return {ok:true,headers:{get:()=> 'application/json'},json:async()=>data}
  }
 }
 vm.runInNewContext(js,context)
 await new Promise(setImmediate)
 return {elements,requests,redirects}
}
test('public member gate actually calls session once with default and selected markets',async()=>{
 for(const [query,region] of [['','no'],['?marked=se','se'],['?marked=fi','fi'],['?marked=not-a-market','no']]){
  const r=await open(query,()=>({selling:true,live:true}))
  assert.equal(r.requests.length,1)
  assert.equal(r.requests[0].url,'/api/session')
  assert.deepEqual(r.requests[0].body,{region})
  assert.equal(r.elements.get('gateMessage').textContent,'Logg inn for å åpne Trendfyr.')
  assert.equal(r.elements.get('gateAction').textContent,'Logg inn')
  assert.equal(r.elements.get('register').hidden,false)
  assert.deepEqual(r.redirects,[])
 }
})
test('active session navigates to protected member endpoint with market intact',async()=>{
 const r=await open('?marked=dk',()=>({email:'fixture@example.invalid',active:true}))
 assert.deepEqual(r.requests.map(x=>x.body),[{region:'dk'}])
 assert.deepEqual(r.redirects,['/api/member?marked=dk#graf'])
})
test('session error keeps protected member area locked and restores retry',async()=>{
 let attempts=0
 const r=await open('',()=>{if(!attempts++)throw Error('fixture backend failure');return {selling:true}})
 assert.equal(r.elements.get('gateMessage').textContent,'Kunne ikke hente kontoen din. Prøv igjen.')
 assert.equal(r.elements.get('gateAction').textContent,'Prøv igjen')
 await r.elements.get('gateAction').onclick()
 assert.equal(r.requests.length,2)
 assert.equal(r.elements.get('gateAction').textContent,'Logg inn')
})
