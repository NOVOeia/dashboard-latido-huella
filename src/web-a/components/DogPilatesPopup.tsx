import { useEffect, useRef } from 'react'
import { X, MessageCircle } from 'lucide-react'

const FLYER = '/campanas/dog-pilates-2026/flyer.jpg'
const END = Date.parse('2026-12-20T13:00:00-05:00')
const SESSION_KEY = 'lyh-dog-pilates-2026-dismissed'
const WHATSAPP = 'https://wa.me/573052216538?text=' + encodeURIComponent('¡Hola! Quiero inscribirme a Dog Pilates o Dog Yoga de Latido y Huella × AURA el 20 de diciembre. ¿Me comparten la información para reservar mi cupo?')

export function DogPilatesPopup() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const close = () => {
    try { sessionStorage.setItem(SESSION_KEY, '1') } catch { /* Browsers may disable storage. */ }
    dialogRef.current?.close()
  }
  useEffect(() => {
    if (Date.now() >= END) return
    try { if (sessionStorage.getItem(SESSION_KEY) === '1') return } catch { /* Continue without storage. */ }
    let active = true
    const dialog = dialogRef.current
    const image = new Image()
    let timer: number | undefined
    image.onload = () => {
      timer = window.setTimeout(() => {
        if (active && Date.now() < END && dialog?.isConnected && !dialog.open && typeof dialog.showModal === 'function') dialog.showModal()
      }, 450)
    }
    image.onerror = () => { /* Never show an empty popup if the image is unavailable. */ }
    image.src = FLYER
    const expiry = window.setTimeout(() => dialog?.close(), Math.max(0, END - Date.now()))
    return () => {
      active = false
      if (timer !== undefined) window.clearTimeout(timer)
      window.clearTimeout(expiry)
      image.onload = null
      image.onerror = null
      dialog?.close()
    }
  }, [])
  return (
    <dialog ref={dialogRef} aria-label="Dog Pilates y Dog Yoga — 20 de diciembre"
      onCancel={event => { event.preventDefault(); close() }}
      onClick={event => { if (event.target === event.currentTarget) close() }}
      className="m-auto border-0 rounded-2xl bg-white p-0 shadow-2xl overflow-hidden backdrop:bg-black/75"
      style={{ width: 'max-content', maxWidth: 'calc(100vw - 24px)', maxHeight: 'calc(100dvh - 24px)' }}>
      <div className="relative flex flex-col items-stretch bg-white">
        <button type="button" autoFocus aria-label="Cerrar invitación" onClick={close}
          className="absolute top-2 right-2 z-10 rounded-full bg-white/95 p-2 text-[#0D1B6E] shadow-md hover:bg-white focus:outline-none focus:ring-2 focus:ring-cyan-400">
          <X size={22} />
        </button>
        <img src={FLYER} alt="Dog Pilates y Dog Yoga, 20 de diciembre, Parque del Bienestar Comfama, Rionegro. $90.000 por persona. Clases a las 9:00, 10:30 y 12:00."
          style={{ display:'block', width:'auto', maxWidth:'min(92vw, 440px)', maxHeight:'calc(100dvh - 98px)', objectFit:'contain', margin:'0 auto' }} />
        <div className="p-2.5 bg-white">
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" onClick={close}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#128C4A] px-4 py-3 text-center text-sm font-extrabold text-white hover:bg-[#0D713B] focus:outline-none focus:ring-2 focus:ring-cyan-400">
            <MessageCircle size={20}/> Inscríbete por WhatsApp
          </a>
        </div>
      </div>
    </dialog>
  )
}
