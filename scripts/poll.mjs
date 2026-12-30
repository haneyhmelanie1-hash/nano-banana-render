import {api} from './api.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'
export async function pollTask(task_id,get=api,sleep=wait,limit=600000){
 const start=Date.now(),left=()=>limit-(Date.now()-start)
 const log=s=>console.error('t='+Math.floor((Date.now()-start)/1000)+'s status='+s)
 let unknown=0
 while(left()>0){
 try{
 const {raw,data}=await get('tasks/'+encodeURIComponent(task_id),undefined,Math.min(30000,left()),true)
 if(left()<=0) break
 const task=data?.task,s=task?.status
 if(s==='completed'){log(s);return task}
 if(['failed','cancelled','canceled','timeout','expired','rejected','aborted'].includes(s)){log(s);return {_error:s,task_id,task}}
 if(['pending','queued','submitted','processing','running','settling'].includes(s)){unknown=0;log(s)}
 else{log('unknown');if(++unknown===3)return {_error:'unrecognized_task_status',task_id,response:raw.slice(0,1000)}}
 }catch(e){log('_error');return {_error:left()<=0?'poll_timeout':e.cause?.code||e.message,task_id}}
 if(left()>0)await sleep(Math.min(left(),5000))
 }
 log('_error');return {_error:'poll_timeout',task_id}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const id=process.argv[2]
 if(!id)throw Error('missing_task_id')
 const result=await pollTask(id)
 console.log(JSON.stringify(result).replaceAll(process.env.BANANA_SKILLS_API_KEY||'\0','[redacted]'))
 if(result._error)process.exitCode=1
}
