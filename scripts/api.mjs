import {readFile} from 'node:fs/promises'
import {basename} from 'node:path'
const base='https://www.nananobanana.cn/api/skills/'
export async function api(path,body,ms=30000,poll=false){
 const key=process.env.BANANA_SKILLS_API_KEY?.trim()
 if(!key) throw Error('missing_key')
 const url=new URL(path,base)
 if(!url.href.startsWith(base)||url.username||url.password) throw Error('invalid_endpoint')
 const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(ms),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},method:body===undefined?'GET':'POST',body:JSON.stringify(body)})
 const raw=await r.text()
 let data
 try{data=JSON.parse(raw)}catch{}
 if(!r.ok||data?.success===false||(!poll&&!data)){
 const e=Error('HTTP_'+r.status+'_'+(/^[a-z_]{1,64}$/.test(data?.error)?data.error:'invalid_response'))
 for(const k of ['reason','mediaType','assetIndex','recovery','message']) if(data?.[k]!=null) Object.defineProperty(e,'detail_'+k,{value:data[k]})
 throw e
 }
 return poll?{data,raw}:data
}
export async function upload(file,type){
 const bytes=await readFile(file)
 const {upload:u}=await api('uploads/presign',{filename:basename(file),content_type:type,size:bytes.length,media_type:type.split('/')[0]})
 const headers=new Headers(u.headers)
 if(new URL(u.upload_url).protocol!=='https:'||headers.has('authorization')||!u.asset_url) throw Error('invalid_upload')
 const r=await fetch(u.upload_url,{method:'PUT',headers,body:bytes,redirect:'manual',signal:AbortSignal.timeout(300000)})
 if(!r.ok) throw Error('upload_http_'+r.status)
 return u.asset_url
}
export async function review(body,scheme='asset://'){
 const r=await api('videos/review',body), g=r.generation_request
 if(r.success!==true||r.status!=='ready'||!g||!r.generation_endpoint||new URL(r.generation_endpoint,base).href!==base+'videos/generate'||g.model!==body.model||g.mode!==body.mode) throw Error('review_not_ready')
 for(const k of ['images','videos','audios']){
 const src=body[k]??[], a=r.assets?.[k]??[]
 if(a.length!==src.length||(g[k]??[]).length!==src.length) throw Error('asset_count')
 src.forEach((v,i)=>{
 const x=a[i]
 if(x.source_url!==v||x.status!=='approved'||!x.asset_uri?.startsWith(scheme)||x.asset_uri.length<=scheme.length||g[k][i]!==x.asset_uri||(x.expires_at&&!(Date.parse(x.expires_at)>Date.now()))) throw Error('review_failed_'+k+'_'+i)
 })
 }
 return g
}
