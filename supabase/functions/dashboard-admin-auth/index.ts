const BASE=Deno.env.get('SUPABASE_URL')||'';
const SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const allowed=(origin:string)=>/^https:\/\/(?:[a-z0-9-]+\.)?latidoyhuella\.(?:co|com)$/.test(origin)||/^https:\/\/(?:[a-z0-9-]+--)?admin-latidoyhuella\.netlify\.app$/.test(origin);
const cors=(origin:string)=>({'Access-Control-Allow-Origin':allowed(origin)?origin:'https://admin-latidoyhuella.netlify.app','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info, x-dashboard-session','Vary':'Origin','Cache-Control':'no-store'});
const reply=(origin:string,data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors(origin),'Content-Type':'application/json; charset=utf-8'}});
const hex=(bytes:Uint8Array)=>Array.from(bytes).map(b=>b.toString(16).padStart(2,'0')).join('');
const hash=async(token:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
async function rpc(name:string,args:Record<string,unknown>){
 const res=await fetch(BASE+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:SERVICE,Authorization:'Bearer '+SERVICE,'Content-Type':'application/json'},body:JSON.stringify(args)});
 if(!res.ok)throw new Error('No se pudo completar la operación.');
 return res.status===204?null:await res.json();
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=='POST')return reply(origin,{error:'Método no permitido'},405);
 if(origin&&!allowed(origin))return reply(origin,{error:'Origen no autorizado'},403);
 if(!BASE||!SERVICE)return reply(origin,{error:'Servicio no configurado'},503);
 try{
  if(Number(req.headers.get('content-length')||0)>16000)return reply(origin,{error:'Solicitud demasiado grande'},413);
  const raw=await req.text();if(raw.length>16000)return reply(origin,{error:'Solicitud demasiado grande'},413);
  let body;try{body=JSON.parse(raw)}catch{return reply(origin,{error:'Solicitud inválida'},400)}
  if(body.action==='login'){
   if(typeof body.email!=='string'||typeof body.password!=='string'||body.email.length>254||!body.password||new TextEncoder().encode(body.password).length>72)return reply(origin,{error:'Credenciales incorrectas'},401);
   const token=hex(crypto.getRandomValues(new Uint8Array(32)));
   const result=await rpc('dashboard_admin_login',{p_email:body.email,p_password:body.password,p_token_hash:await hash(token)});
   if(result?.limited)return reply(origin,{error:'Demasiados intentos. Intenta nuevamente en 15 minutos.'},429);
   if(!result?.user)return reply(origin,{error:'Credenciales incorrectas o usuario inactivo'},401);
   return reply(origin,{success:true,user:result.user,token});
  }
  const token=req.headers.get('x-dashboard-session')||'';
  if(!/^[a-f0-9]{64}$/.test(token))return reply(origin,{error:'Tu sesión ha caducado. Vuelve a ingresar.'},401);
  const tokenHash=await hash(token);
  if(body.action==='logout'){await rpc('dashboard_admin_logout',{p_token_hash:tokenHash});return reply(origin,{success:true})}
  const user=await rpc('dashboard_admin_session_user',{p_token_hash:tokenHash});
  if(!user)return reply(origin,{error:'Tu sesión ha caducado. Vuelve a ingresar.'},401);
  if(body.action==='session')return reply(origin,{success:true,user});
  if(!['admin','super_admin'].includes(user.role))return reply(origin,{error:'No tienes permiso para administrar usuarios.'},403);
  if(!['list','create','update'].includes(body.action))return reply(origin,{error:'Acción no permitida'},400);
  if(body.action==='update'&&(typeof body.id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.id)))return reply(origin,{error:'Usuario inválido'},400);
  const result=await rpc('dashboard_admin_manage',{p_token_hash:tokenHash,p_action:body.action,p_id:body.id||null,p_values:body.values||{}});
  if(result?.error)return reply(origin,{error:result.error},400);
  return reply(origin,{success:true,...result});
 }catch{return reply(origin,{error:'No se pudo completar la operación. Intenta nuevamente.'},503)}
});
