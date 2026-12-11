import { useEffect, useRef, useState } from 'react'
import { X, MessageCircle, ExternalLink } from 'lucide-react'
import { readWebPopup, popupDestination, popupImage, popupIsVisible } from '../../lib/webPopup'
import type { WebPopupConfig } from '../../lib/webPopup'

export function DogPilatesPopup() {
 const [config,setConfig]=useState<WebPopupConfig|null>(null)
 const dialogRef=useRef<HTMLDialogElement>(null)
 const sessionKey=config?'lyh-web-popup-'+config.updated_at:''
 const close=()=>{
  if(sessionKey)try{sessionStorage.setItem(sessionKey,'1')}catch{/* Continue without storage. */}
  dialogRef.current?.close()
 }
 useEffect(()=>{
  let active=true
  readWebPopup().then(value=>{if(active)setConfig(value)}).catch(()=>{/* A failed read never interrupts the website. */})
  return ()=>{active=false}
 },[])
 useEffect(()=>{
  if(!config||!popupIsVisible(config))return
  try{if(sessionStorage.getItem(sessionKey)==='1')return}catch{/* Continue without storage. */}
  let active=true
  const dialog=dialogRef.current
  const image=new Image()
  let timer:number|undefined
  image.onload=()=>{
   timer=window.setTimeout(()=>{
    if(active&&popupIsVisible(config)&&dialog?.isConnected&&!dialog.open&&typeof dialog.showModal==='function')dialog.showModal()
   },450)
  }
  image.src=popupImage(config.image_url)
  const expiry=window.setInterval(()=>{if(!popupIsVisible(config))dialog?.close()},15000)
  return ()=>{active=false;if(timer!==undefined)window.clearTimeout(timer);window.clearInterval(expiry);image.onload=null;dialog?.close()}
 },[config,sessionKey])
 if(!config||!popupIsVisible(config))return null
 return (
  <dialog ref={dialogRef} aria-label={config.campaign_name} onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===event.currentTarget)close()}}
    className="m-auto border-0 rounded-2xl bg-white p-0 shadow-2xl overflow-hidden backdrop:bg-black/75"
    style={{width:'max-content',maxWidth:'calc(100vw - 24px)',maxHeight:'calc(100dvh - 24px)'}}>
   <div className="relative flex flex-col items-stretch bg-white">
    <button type="button" autoFocus aria-label="Cerrar invitación" onClick={close} className="absolute top-2 right-2 z-10 rounded-full bg-white/95 p-2 text-[#0D1B6E] shadow-md hover:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-400"><X size={22}/></button>
    <img src={popupImage(config.image_url)} alt={config.campaign_name} style={{display:'block',width:'auto',maxWidth:'min(92vw, 440px)',maxHeight:'calc(100dvh - 98px)',objectFit:'contain',margin:'0 auto'}}/>
    <div className="p-2.5 bg-white">
     <a href={popupDestination(config)} target="_blank" rel="noopener noreferrer" onClick={close} className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-center text-sm font-extrabold text-white focus:outline-none focus:ring-2 focus:ring-cyan-400" style={{background:config.button_type==='whatsapp'?'#128C4A':'#0D1B6E'}}>
      {config.button_type==='whatsapp'?<MessageCircle size={20}/>:<ExternalLink size={20}/>} {config.button_label}
     </a>
    </div>
   </div>
  </dialog>
 )
}
