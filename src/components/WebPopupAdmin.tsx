import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { readWebPopup, popupDestination, popupImage } from '../lib/webPopup'
import type { WebPopupConfig } from '../lib/webPopup'

const MAX=2*1024*1024
const MIMES=['image/jpeg','image/png','image/webp']
const localDate=(value:string|null)=>value?new Date(Date.parse(value)-5*3600000).toISOString().slice(0,16):''
const fromLocal=(value:string)=>value?value+':00-05:00':null
const asBase64=(file:File)=>new Promise<string>((resolve,reject)=>{
 const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('No se pudo leer la imagen'));reader.readAsDataURL(file)
})

export function WebPopupAdmin({br,tp,ts,card}:{br:string;tp:string;ts:string;card:string}) {
 const [form,setForm]=useState<WebPopupConfig|null>(null)
 const [file,setFile]=useState<File|null>(null)
 const [objectUrl,setObjectUrl]=useState('')
 const [dimensions,setDimensions]=useState('')
 const [key,setKey]=useState('')
 const [loading,setLoading]=useState(true)
 const [saving,setSaving]=useState(false)
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 const [preview,setPreview]=useState<'desktop'|'mobile'>('desktop')
 const lock=useRef(false)
 const load=async()=>{
  setLoading(true);setError('');setNotice('')
  try{setForm(await readWebPopup());setFile(null);setDimensions('')}catch(e){setError(e instanceof Error?e.message:String(e))}
  finally{setLoading(false)}
 }
 useEffect(()=>{void load()},[])
 useEffect(()=>{
  if(!file){setObjectUrl('');return}
  const url=URL.createObjectURL(file);setObjectUrl(url)
  const image=new Image();image.onload=()=>setDimensions(image.naturalWidth+' × '+image.naturalHeight+' px'+(Math.abs(image.naturalWidth/image.naturalHeight-9/16)>.045?' · Se recomienda proporción vertical 9:16':''));image.onerror=()=>{setError('La imagen no se pudo abrir. Elige otro archivo.');setFile(null)};image.src=url
  return ()=>{image.onload=null;image.onerror=null;URL.revokeObjectURL(url)}
 },[file])
 const patch=(value:Partial<WebPopupConfig>)=>{setForm(old=>old?{...old,...value}:old);setNotice('')}
 const selectFile=(value:File|undefined)=>{
  if(!value)return
  setError('');setNotice('')
  if(!MIMES.includes(value.type)||value.size>MAX){setError('La imagen debe ser JPG, PNG o WebP y pesar máximo 2 MB.');return}
  setFile(value)
 }
 const save=async()=>{
  if(!form||saving||lock.current)return
  setError('');setNotice('')
  if(!key.trim()){setError('Ingresa la clave privada de publicación.');return}
  if(!form.campaign_name.trim()||!form.button_label.trim()||!popupDestination(form)||(!file&&!popupImage(form.image_url))){setError('Completa la campaña, imagen, texto y destino del botón.');return}
  if(form.starts_at&&form.ends_at&&Date.parse(form.starts_at)>=Date.parse(form.ends_at)){setError('La fecha final debe ser posterior a la inicial.');return}
  if(!window.confirm('¿Guardar y publicar esta configuración en la página principal?'))return
  lock.current=true;setSaving(true)
  try{
   const upload=file?{mime:file.type,data:await asBase64(file)}:null
   const {data,error:invokeError}=await supabase.functions.invoke('web-popup-publish',{headers:{'x-popup-key':key.trim()},body:{config:form,expected_updated_at:form.updated_at,upload}})
   if(invokeError){let message=invokeError.message;try{const result=await (invokeError as any).context?.json();if(result?.error)message=result.error}catch{/* use original error */}throw new Error(message)}
   if(!data?.success||!data?.config)throw new Error(data?.error||'No se confirmó la publicación.')
   setForm(data.config);setFile(null);setDimensions('');setNotice('Cambios guardados. La web leerá esta configuración al volver a cargar.')
  }catch(e){setError(e instanceof Error?e.message:String(e))}
  finally{lock.current=false;setSaving(false)}
 }
 const control={background:card,border:'1px solid '+br,color:tp}
 const inputClass='w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none'
 if(loading)return <p style={{color:ts}}>Cargando configuración de la web...</p>
 if(!form)return <div><p className="text-red-400">{error}</p><button className="mt-3 underline" onClick={load}>Reintentar</button></div>
 return <div>
  <div className="mb-6"><h1 className="text-2xl font-black" style={{color:tp}}>🌐 Administración Web</h1><p className="text-sm mt-1" style={{color:ts}}>Popup publicitario · Configura la invitación de la página principal sin cambiar código.</p></div>
  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
   <fieldset disabled={saving} className="space-y-4 rounded-2xl p-5 min-w-0" style={{background:card,border:'1px solid '+br}}>
    <div className="flex items-center justify-between"><h2 className="font-black" style={{color:tp}}>Configuración de campaña</h2><label className="flex items-center gap-2 text-sm" style={{color:tp}}><input type="checkbox" checked={form.enabled} onChange={e=>patch({enabled:e.target.checked})}/>Activo</label></div>
    <label className="block text-xs font-bold" style={{color:ts}}>Nombre interno y descripción de imagen<input className={inputClass+' mt-1'} style={control} maxLength={120} value={form.campaign_name} onChange={e=>patch({campaign_name:e.target.value})}/></label>
    <div className="rounded-xl p-3 space-y-2" style={{border:'1px solid '+br}}>
     <p className="text-sm font-bold" style={{color:tp}}>Imagen publicitaria</p>
     <p className="text-xs leading-relaxed" style={{color:ts}}>Recomendado: 1080 × 1920 px, vertical 9:16. JPG, PNG o WebP. Máximo 2 MB. La imagen se muestra completa, sin recortar. Deja espacio libre en la esquina superior derecha para el cierre.</p>
     <label className="block text-xs font-bold text-cyan-500">Subir nueva imagen<input type="file" accept="image/jpeg,image/png,image/webp" className="block w-full mt-2 text-xs" style={{color:tp}} onChange={e=>{selectFile(e.target.files?.[0]);e.target.value=''}}/></label>
     {file&&<div className="flex justify-between gap-2 text-xs" style={{color:ts}}><span>{file.name} · {Math.round(file.size/1024)} KB · {dimensions}</span><button type="button" className="underline text-cyan-500" onClick={()=>{setFile(null);setDimensions('')}}>Quitar</button></div>}
     <label className="block text-xs" style={{color:ts}}>O usa una URL HTTPS pública<input disabled={!!file} className={inputClass+' mt-1'} style={control} value={form.image_url} onChange={e=>patch({image_url:e.target.value})}/></label>
    </div>
    <label className="block text-xs font-bold" style={{color:ts}}>Texto del botón<input maxLength={80} className={inputClass+' mt-1'} style={control} value={form.button_label} onChange={e=>patch({button_label:e.target.value})}/></label>
    <div className="space-y-2"><p className="text-xs font-bold" style={{color:ts}}>Destino del botón</p><div className="flex flex-wrap gap-4 text-sm" style={{color:tp}}>{(['whatsapp','link'] as const).map(type=><label key={type} className="flex items-center gap-2"><input type="radio" checked={form.button_type===type} onChange={()=>patch({button_type:type})}/>{type==='whatsapp'?'WhatsApp':'Enlace web'}</label>)}</div></div>
    {form.button_type==='whatsapp'?<><label className="block text-xs font-bold" style={{color:ts}}>Número internacional (sin + ni espacios)<input className={inputClass+' mt-1'} style={control} inputMode="tel" maxLength={15} placeholder="573052216538" value={form.whatsapp_phone} onChange={e=>patch({whatsapp_phone:e.target.value.replace(/\D/g,'')})}/></label><label className="block text-xs font-bold" style={{color:ts}}>Mensaje predeterminado<textarea className={inputClass+' mt-1'} style={control} rows={3} maxLength={1000} value={form.whatsapp_message} onChange={e=>patch({whatsapp_message:e.target.value})}/></label></>:<label className="block text-xs font-bold" style={{color:ts}}>URL de destino<input className={inputClass+' mt-1'} style={control} type="url" placeholder="https://..." value={form.button_url} onChange={e=>patch({button_url:e.target.value})}/></label>}
    <div><p className="text-xs font-bold mb-2" style={{color:ts}}>Vigencia · Hora de Colombia (UTC−5). Deja vacío para no limitar.</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{(['starts_at','ends_at'] as const).map((k,i)=><label key={k} className="text-xs" style={{color:ts}}>{i?'Finalización':'Inicio'}<input type="datetime-local" className={inputClass+' mt-1'} style={control} value={localDate(form[k])} onChange={e=>patch({[k]:fromLocal(e.target.value)})}/></label>)}</div></div>
    <label className="block text-xs font-bold" style={{color:ts}}>Clave privada de publicación<input type="password" autoComplete="off" className={inputClass+' mt-1'} style={control} value={key} onChange={e=>setKey(e.target.value)} placeholder="Solo administradores autorizados"/><span className="block mt-1 font-normal">No se guarda en el navegador ni en el repositorio.</span></label>
    {error&&<p role="alert" className="text-xs rounded-xl bg-red-500/10 text-red-400 p-3">{error}</p>}
    {notice&&<p role="status" className="text-xs rounded-xl bg-emerald-500/10 text-emerald-500 p-3">{notice}</p>}
    <div className="flex gap-2"><button type="button" onClick={save} disabled={saving} className="flex-1 rounded-xl px-4 py-3 bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">{saving?'Publicando...':'Guardar y publicar cambios'}</button><button type="button" onClick={load} className="px-3 rounded-xl border text-sm" style={{borderColor:br,color:ts}}>Recargar</button></div>
   </fieldset>
   <div className="rounded-2xl p-5 space-y-4 self-start" style={{background:card,border:'1px solid '+br}}>
    <div className="flex items-center justify-between gap-2"><h2 className="font-black" style={{color:tp}}>Vista previa</h2><div className="flex gap-2">{(['desktop','mobile'] as const).map(v=><button key={v} type="button" onClick={()=>setPreview(v)} className={'px-2 py-1 rounded-lg text-xs '+(preview===v?'bg-cyan-500 text-white':'border')} style={preview===v?{}:{color:ts,borderColor:br}}>{v==='desktop'?'Computador':'Móvil'}</button>)}</div></div>
    <div className="rounded-xl bg-black/70 p-3 flex justify-center"><div className="relative rounded-2xl overflow-hidden bg-white" style={{width:preview==='desktop'?440:300,maxWidth:'100%'}}>
     <span className="absolute right-2 top-2 rounded-full bg-white px-2 text-[#0D1B6E] text-lg">×</span>
     {objectUrl||popupImage(form.image_url)?<img src={objectUrl||popupImage(form.image_url)} alt={form.campaign_name} className="w-full h-auto object-contain" style={{maxHeight:preview==='desktop'?560:470}}/>:<div className="p-12 text-center text-slate-500">Selecciona una imagen</div>}
     <div className="p-2.5"><div className="rounded-xl px-3 py-3 text-white text-center text-sm font-bold" style={{background:form.button_type==='whatsapp'?'#128C4A':'#0D1B6E'}}>{form.button_label||'Texto del botón'}</div></div>
    </div></div>
    <p className="text-xs" style={{color:ts}}>Vista previa local, todavía no publicada. La página muestra el popup una vez por sesión y solo dentro de las fechas configuradas.</p>
    {!!popupDestination(form)&&<a href={popupDestination(form)} target="_blank" rel="noopener noreferrer" className="text-sm text-cyan-500 underline">Probar destino del botón ↗</a>}
   </div>
  </div>
 </div>
}
