import assert from 'node:assert/strict'
const origin='http://127.0.0.1:8713',email=Date.now()+'@example.invalid'
let cookie='',password='test123456789',next=password+'z'
async function api(action,fields={},expected=200,o=origin){
 const r=await fetch(origin+'/api/'+action,{method:'POST',headers:{origin:o,cookie,'content-type':'application/json'},body:JSON.stringify(fields)})
 assert.equal(r.status,expected,action)
 cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie
 return r.json()
}
await api('signup',{email,password})
const old=cookie
assert.equal((await api('session')).email,email)
await api('password',{current:'wrong',password:next},400)
await api('password',{current:password,password:next})
const fresh=cookie
cookie=old
assert.equal((await api('session')).email,undefined)
cookie=fresh
await api('logout')
await api('login',{email,password},400)
await api('login',{email,password:next})
await api('checkout',{},400)
await api('password',{},403,'https://example.invalid')
console.log('Account tests passed')
let data=[['EQNR'],{EQNR:[2,910]},{EQNR:'Eksempel ⛵'}]
await api('profile',{owner:email,data,rev:0})
await api('profile',{owner:email,data,rev:0},409)
await api('profile',{owner:email,data,rev:1})
await api('profile',{owner:email,data:[[],{EQNR:['abc',2]},{}],rev:2},400)
await api('logout')
await api('signup',{email:'second'+email,password})
assert.deepEqual((await api('session')).data,[[],{},{}])
await api('profile',{owner:email,data,rev:0},400)
await api('login',{email,password:next})
assert.deepEqual((await api('session')).data,data)
console.log('Sync, conflict handling and account isolation passed')
