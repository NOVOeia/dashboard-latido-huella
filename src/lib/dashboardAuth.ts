import { supabase } from './supabase'

export type DashboardUser={id:string;email:string;role:string;name:string}
const SESSION='lh_dashboard_session_v2'
export function dashboardSessionToken():string {try{return sessionStorage.getItem(SESSION)||''}catch{return ''}}
function clearSession(){try{sessionStorage.removeItem(SESSION);localStorage.removeItem('lh_admin')}catch{/* storage unavailable */}}
async function call(action:string,values:Record<string,unknown>={},token=dashboardSessionToken()){
 const {data,error}=await supabase.functions.invoke('dashboard-admin-auth',{headers:token?{'x-dashboard-session':token}:{},body:{...values,action}})
 if(error){let message=error.message;try{const body=await (error as any).context?.json();if(body?.error)message=body.error}catch{/* use original error */}throw new Error(message)}
 if(!data?.success)throw new Error(data?.error||'No se pudo verificar la sesión.')
 return data
}
export async function loginDashboard(email:string,password:string):Promise<DashboardUser>{
 const data=await call('login',{email,password},'')
 if(typeof data.token!=='string'||!data.user)throw new Error('No se confirmó el inicio de sesión.')
 clearSession()
 sessionStorage.setItem(SESSION,data.token)
 return data.user
}
export async function restoreDashboard():Promise<DashboardUser|null>{
 if(!dashboardSessionToken()){clearSession();return null}
 try{return (await call('session')).user as DashboardUser}catch{clearSession();return null}
}
export async function logoutDashboard(){const token=dashboardSessionToken();clearSession();if(token)try{await call('logout',{},token)}catch{/* local session is already cleared */}}
export async function listDashboardAdmins(){try{const r=await call('list');return {data:r.users,error:null}}catch(e){return {data:null,error:{message:e instanceof Error?e.message:String(e)}}}}
export async function saveDashboardAdmin(action:'create'|'update',values:Record<string,unknown>,id?:string){
 try{await call(action,{values,id});return {error:null}}catch(e){return {error:{message:e instanceof Error?e.message:String(e)}}}
}
