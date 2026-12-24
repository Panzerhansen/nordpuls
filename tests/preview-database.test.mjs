import assert from 'node:assert/strict'
import {test} from 'node:test'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// A closed local port stands in for the database: a blocked environment must fail before any connection attempt.
const code=`import net from 'node:net'
let tried=0
const original=net.Socket.prototype.connect
net.Socket.prototype.connect=function(...a){tried++;return original.apply(this,a)}
const {default:handler}=await import('./server.mjs')
let status
await handler({url:'/api/demo',method:'GET',headers:{}},{setHeader(){},writeHead(n){status=n},end(){}})
console.log(JSON.stringify({status,tried}))
process.exit(0)`
const run=env=>JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{PATH:process.env.PATH,VERCEL:'1',ORIGIN:'https://app.trendfyr.no',DATABASE_URL:'postgres://u:p@127.0.0.1:1/db',TRENDFYR_DATABASE_URL:'postgres://u:p@127.0.0.1:1/db',...env},encoding:'utf8',stdio:['ignore','pipe','ignore']}))

test('only production deployments connect to the database',()=>{
 for(const env of ['preview','development'])assert.deepEqual(run({VERCEL_ENV:env}),{status:503,tried:0})
 const live=run({VERCEL_ENV:'production'})
 assert.equal(live.status,503);assert.ok(live.tried>0)
})
