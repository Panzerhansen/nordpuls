// Start on a private Preview-only worker with explicit environment and separate DB.
// No secrets on the command line, no purchases, no customer publishing.
import {isolatedConfig,pgStore,setupStore,runDaily} from '../market-store.mjs'
import {scheduledWindow} from '../market-schedule.mjs'
const config=isolatedConfig(process.env)
if(!config.enabled){console.error('Worker disabled: '+config.reason);process.exit(1)}
const {Pool}=await import('pg')
const pool=new Pool({connectionString:config.url,max:2,connectionTimeoutMillis:5000})
const db=pgStore(pool)
let busy=false
async function tick(){
 if(busy)return
 busy=true
 try{
  const now=new Date()
  if(!process.argv.includes('--once')&&!scheduledWindow(now))return
  // Never log provider content, connection strings, prices, or scores.
  const report=await runDaily(db,{mode:config.mode,keys:{EODHD:process.env.EODHD_API_KEY,'Twelve Data':process.env.TWELVE_DATA_API_KEY},now})
  console.log('Trendfyr Preview job: '+report.state)
 }catch{console.error('Trendfyr Preview job unavailable')}finally{busy=false}
}
try{await setupStore(db)}catch{console.error('Isolated database setup failed');await pool.end().catch(()=>{});process.exit(1)}
await tick()
if(process.argv.includes('--once'))await pool.end()
else{
 const timer=setInterval(tick,60000)
 const stop=async()=>{clearInterval(timer);await pool.end();process.exit(0)}
 process.on('SIGTERM',stop);process.on('SIGINT',stop)
}
