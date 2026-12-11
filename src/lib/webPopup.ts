import { supabase } from './supabase'

export type WebPopupConfig = {
 id:number; campaign_name:string; enabled:boolean; image_url:string; button_label:string;
 button_type:'link'|'whatsapp'; button_url:string; whatsapp_phone:string; whatsapp_message:string;
 starts_at:string|null; ends_at:string|null; updated_at:string
}

export async function readWebPopup():Promise<WebPopupConfig> {
 const {data,error}=await supabase.from('web_popup_config').select('*').eq('id',1).single()
 if(error||!data)throw new Error(error?.message||'No se encontró el popup')
 return data as WebPopupConfig
}
export function popupDestination(config:WebPopupConfig):string {
 if(config.button_type==='whatsapp') {
  const phone=config.whatsapp_phone.replace(/\D/g,'')
  return /^[1-9][0-9]{7,14}$/.test(phone)?'https://wa.me/'+phone+'?text='+encodeURIComponent(config.whatsapp_message):''
 }
 try {const url=new URL(config.button_url);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}
}
export function popupImage(url:string):string {
 if(/^\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(url)&&!url.startsWith('//')&&!url.includes('..'))return url
 try{const parsed=new URL(url);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password?parsed.href:''}catch{return ''}
}
export function popupIsVisible(config:WebPopupConfig,now=Date.now()):boolean {
 return config.enabled&&!!popupImage(config.image_url)&&!!popupDestination(config)&&
  (!config.starts_at||Date.parse(config.starts_at)<=now)&&(!config.ends_at||now<Date.parse(config.ends_at))
}
