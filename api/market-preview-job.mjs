import {timingSafeEqual,createHash} from 'node:crypto'
import {isolatedConfig,pgStore,setupStore,readStatus,runDaily} from '../market-store.mjs'
const digest=x=>createHash('sha256').update(x).digest()
let pool
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8')
 const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data))}
 const config=isolatedConfig(process.env)
 if(config.reason==='not_preview')return send(404,{error:'not_found'})
 if(!config.enabled)return send(503,{state:config.reason,commercialActivation:false})
 const secret=process.env.TRENDFYR_PREVIEW_JOB_SECRET
 if(!secret||!timingSafeEqual(digest(req.headers.authorization||''),digest('Bearer '+secret)))return send(403,{error:'forbidden'})
 if(!['GET','POST'].includes(req.method))return send(405,{error:'method_not_allowed'})
 try{
  if(!pool){const {Pool}=await import('pg');pool=new Pool({connectionString:config.url,max:2,connectionTimeoutMillis:5000})}
  const db=pgStore(pool)
  await setupStore(db)
  if(req.method==='GET')return send(200,await readStatus(db))
  const result=await runDaily(db,{mode:config.mode,keys:{EODHD:process.env.EODHD_API_KEY,'Twelve Data':process.env.TWELVE_DATA_API_KEY}})
  return send(result.state==='failed'?503:200,result)
 }catch{return send(503,{error:'isolated_storage_unavailable',commercialActivation:false})}
}
