const BASE = Deno.env.get('SUPABASE_URL') || '';
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const BUCKET = 'web-popup-images';
const MAX = 2097152;
const headers = {apikey:SERVICE,Authorization:'Bearer '+SERVICE};
const allowedOrigin = (origin:string) => /^https:\/\/(?:[a-z0-9-]+\.)?latidoyhuella\.(?:co|com)$/.test(origin) || /^https:\/\/(?:[a-z0-9-]+--)?admin-latidoyhuella\.netlify\.app$/.test(origin);
const cors = (origin:string) => ({'Access-Control-Allow-Origin':allowedOrigin(origin)?origin:'https://admin-latidoyhuella.netlify.app','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info, x-dashboard-session','Vary':'Origin','Cache-Control':'no-store'});
const reply = (origin:string,body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...cors(origin),'Content-Type':'application/json; charset=utf-8'}});
const isHttps=(s:string)=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
const isImageUrl=(s:string)=>isHttps(s)||/^\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(s)&&!s.startsWith('//')&&!s.includes('..');
const field=(v:unknown,n:number)=>typeof v==='string'&&v.trim().length<=n?v.trim():null;
const date=(v:unknown)=>v===null||v===''?null:typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():undefined;
const signature=(b:Uint8Array,mime:string)=>mime==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:mime==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v):mime==='image/webp'?String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP':false;
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=='POST')return reply(origin,{error:'Método no permitido'},405);
 if(origin&&!allowedOrigin(origin))return reply(origin,{error:'Origen no autorizado'},403);
 if(!BASE||!SERVICE)return reply(origin,{error:'Servicio no configurado'},503);
 const token=req.headers.get('x-dashboard-session')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return reply(origin,{error:'Tu sesión ha caducado. Vuelve a ingresar al dashboard.'},401);
 try{
  const tokenHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');
  const check=await fetch(BASE+'/rest/v1/rpc/dashboard_admin_session_user',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({p_token_hash:tokenHash})});
  if(!check.ok)return reply(origin,{error:'No se pudo verificar el permiso'},503);
  const user=await check.json();
  if(!user)return reply(origin,{error:'Tu sesión ha caducado. Vuelve a ingresar al dashboard.'},401);
  if(!['admin','super_admin'].includes(user.role))return reply(origin,{error:'Tu usuario no tiene permiso para publicar'},403);
  if(Number(req.headers.get('content-length')||0)>3000000)return reply(origin,{error:'Imagen demasiado pesada'},413);
  const raw=await req.text();if(raw.length>3000000)return reply(origin,{error:'Imagen demasiado pesada'},413);
  let body;try{body=JSON.parse(raw)}catch{return reply(origin,{error:'Datos inválidos'},400)}
  const v=body.config||{};
  const name=field(v.campaign_name,120), label=field(v.button_label,80), url=field(v.button_url,2048), phone=field(v.whatsapp_phone,20), message=field(v.whatsapp_message,1000);
  let image=field(v.image_url,2048);
  const starts=date(v.starts_at),ends=date(v.ends_at),rev=date(body.expected_updated_at);
  if(!name||!label||url===null||phone===null||message===null||typeof v.enabled!=='boolean'||!['link','whatsapp'].includes(v.button_type)||!rev||starts===undefined||ends===undefined||(starts&&ends&&Date.parse(starts)>=Date.parse(ends)))return reply(origin,{error:'Revisa los datos y las fechas'},400);
  if(v.button_type==='link'&&!isHttps(url))return reply(origin,{error:'El enlace debe comenzar por https://'},400);
  if(v.button_type==='whatsapp'&&!/^[1-9][0-9]{7,14}$/.test(phone))return reply(origin,{error:'Indica el número internacional de WhatsApp sin espacios'},400);
  if(!body.upload&&(!image||!isImageUrl(image)))return reply(origin,{error:'Imagen inválida'},400);
  const current=await fetch(BASE+'/rest/v1/web_popup_config?id=eq.1&select=updated_at',{headers});
  if(!current.ok)return reply(origin,{error:'No se pudo consultar la configuración'},503);
  const old=(await current.json())[0];
  if(!old||Date.parse(old.updated_at)!==Date.parse(rev))return reply(origin,{error:'La configuración cambió. Recarga antes de publicar.'},409);
  if(body.upload){
   const mime=body.upload.mime,b64=body.upload.data;
   if(!['image/jpeg','image/png','image/webp'].includes(mime)||typeof b64!=='string'||b64.length>Math.ceil(MAX/3)*4)return reply(origin,{error:'Usa JPG, PNG o WebP de hasta 2 MB'},400);
   let bytes;try{bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))}catch{return reply(origin,{error:'Imagen inválida'},400)}
   if(bytes.length>MAX||!signature(bytes,mime))return reply(origin,{error:'Archivo de imagen inválido'},400);
   const ext=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':'webp';
   const path=crypto.randomUUID()+'.'+ext;
   const uploaded=await fetch(BASE+'/storage/v1/object/'+BUCKET+'/'+path,{method:'POST',headers:{...headers,'Content-Type':mime,'Cache-Control':'max-age=31536000','x-upsert':'false'},body:bytes});
   if(!uploaded.ok)return reply(origin,{error:'No se pudo subir la imagen'},502);
   image=BASE+'/storage/v1/object/public/'+BUCKET+'/'+path;
  }
  const payload={campaign_name:name,enabled:v.enabled,image_url:image,button_label:label,button_type:v.button_type,button_url:v.button_type==='link'?url:'',whatsapp_phone:v.button_type==='whatsapp'?phone:'',whatsapp_message:v.button_type==='whatsapp'?message:'',starts_at:starts,ends_at:ends,updated_at:new Date().toISOString()};
  const saved=await fetch(BASE+'/rest/v1/web_popup_config?id=eq.1&updated_at=eq.'+encodeURIComponent(old.updated_at),{method:'PATCH',headers:{...headers,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(payload)});
  if(!saved.ok)return reply(origin,{error:'No se pudo publicar la configuración'},502);
  const rows=await saved.json();
  if(rows.length!==1)return reply(origin,{error:'La configuración cambió. Recarga antes de publicar.'},409);
  return reply(origin,{success:true,config:rows[0]});
 }catch{return reply(origin,{error:'No se pudo completar la publicación'},500)}
});