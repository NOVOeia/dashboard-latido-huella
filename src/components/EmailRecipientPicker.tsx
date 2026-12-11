import { useEffect, useMemo, useState, useId } from 'react'
import { emailIsValid, normalizeEmail, LEGACY_VARS } from '../utils/emailAudience.js'
import type { EmailRecipient } from '../utils/emailAudience.js'

export const MAX_PERSONAL_RECIPIENTS=5
export function manualRecipient(email:string):EmailRecipient {
 const value=normalizeEmail(email)
 return {email:value,name:'Contacto externo',company:'',category:'general',sources:['Correo manual'],segments:[],status:'',checkedIn:false,vars:{...LEGACY_VARS,'{{nombre}}':'Participante','{{email}}':value}}
}
const searchable=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const score=(r:EmailRecipient,category:string,required:string[])=>required.filter(k=>!!r.vars[k]).length*10+(category!=='general'&&r.category===category?100:0)
export function groupedContacts(rows:EmailRecipient[],category:string,required:string[]):EmailRecipient[] {
 const groups=new Map<string,EmailRecipient[]>()
 for(const row of rows){const email=normalizeEmail(row.email);if(!emailIsValid(email))continue;const list=groups.get(email)||[];list.push({...row,email});groups.set(email,list)}
 return [...groups.values()].map(items=>{
  const sorted=[...items].sort((a,b)=>score(b,category,required)-score(a,category,required))
  const best=sorted[0], vars={...best.vars}
  const peers=sorted.filter(r=>category==='general'||r.category===best.category)
  for(const k of required.filter(k=>!['{{nombre}}','{{email}}','{{fecha_evento}}','{{lugar_evento}}'].includes(k))){
   const values=new Set(peers.map(r=>r.vars[k]).filter(Boolean));if(values.size>1)delete vars[k]
  }
  return {...best,vars,sources:[...new Set(items.flatMap(r=>r.sources))]}
 }).sort((a,b)=>a.name.localeCompare(b.name,'es')||a.email.localeCompare(b.email))
}

export function EmailRecipientPicker({value,onChange,loadContacts,category,required,disabled=false}:{
 value:EmailRecipient[];onChange:(value:EmailRecipient[])=>void;loadContacts:()=>Promise<EmailRecipient[]>;category:string;required:string[];disabled?:boolean
}) {
 const [rows,setRows]=useState<EmailRecipient[]>([])
 const [query,setQuery]=useState('')
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [reload,setReload]=useState(0)
 const [index,setIndex]=useState(0)
 const listId=useId()
 useEffect(()=>{let active=true;setLoading(true);setError('');loadContacts().then(data=>{if(active)setRows(data)}).catch(e=>{if(active)setError(e instanceof Error?e.message:String(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[loadContacts,reload])
 const contacts=useMemo(()=>groupedContacts(rows,category,required),[rows,category,required.join('|')])
 const q=searchable(query)
 const results=q.length>=2?contacts.filter(r=>!value.some(v=>v.email===r.email)&&searchable(r.name+' '+r.email+' '+r.company+' '+r.sources.join(' ')).includes(q)).slice(0,10):[]
 const manual=normalizeEmail(query)
 const canAddManual=!loading&&emailIsValid(manual)&&!value.some(r=>r.email===manual)&&!contacts.some(r=>r.email===manual)
 const add=(r:EmailRecipient)=>{if(disabled||value.length>=MAX_PERSONAL_RECIPIENTS||value.some(v=>v.email===r.email))return;onChange([...value,r]);setQuery('');setIndex(0)}
 const atMax=value.length>=MAX_PERSONAL_RECIPIENTS
 const options=[...results,...(canAddManual?[manualRecipient(manual)]:[])]
 return <div className="w-full min-w-0 space-y-2">
  <div className="flex justify-between text-xs text-gray-300"><span>Buscar por nombre, empresa o correo</span><span className="font-bold text-cyan-300">{value.length} / 5</span></div>
  <div className="flex flex-wrap gap-2">
   {value.map(r=><div key={r.email} className="max-w-full flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1.5 text-xs text-white"><span className="break-all"><strong>{r.name}</strong><br/>{r.email}</span><button type="button" disabled={disabled} aria-label={'Quitar '+r.email} className="text-cyan-200 text-lg" onClick={()=>onChange(value.filter(v=>v.email!==r.email))}>×</button></div>)}
  </div>
  {!atMax&&<div className="relative">
   <input role="combobox" aria-label="Buscar destinatario" aria-expanded={options.length>0} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={options.length?listId+'-'+Math.min(index,options.length-1):undefined} disabled={disabled} value={query} placeholder="Escribe un nombre o email..." className="w-full rounded-xl bg-white/5 border border-white/15 px-3 py-2.5 text-sm text-white" onChange={e=>{setQuery(e.target.value);setIndex(0)}} onKeyDown={e=>{
    if(e.key==='ArrowDown'){e.preventDefault();setIndex(i=>Math.min(i+1,Math.max(0,options.length-1)))}
    if(e.key==='ArrowUp'){e.preventDefault();setIndex(i=>Math.max(0,i-1))}
    if(e.key==='Enter'&&options.length){e.preventDefault();add(options[Math.min(index,options.length-1)])}
    if(e.key==='Escape')setQuery('')
   }}/>
   {options.length>0&&<div role="listbox" id={listId} className="mt-1 max-h-52 overflow-y-auto rounded-xl border border-white/15 bg-[#202039] divide-y divide-white/10">
    {options.map((r,i)=><button id={listId+'-'+i} role="option" aria-selected={i===index} key={r.email} type="button" disabled={disabled} onClick={()=>add(r)} className={'block w-full p-2.5 text-left text-xs text-white hover:bg-cyan-500/10 '+(i===index?'bg-cyan-500/10':'')}><strong>{r.name==='Contacto externo'?'Agregar correo manualmente':r.name}</strong><span className="block break-all text-gray-200">{r.email}</span><span className="block text-cyan-300">{r.sources.join(' · ')}{r.company?' · '+r.company:''}</span></button>)}
   </div>}
   {q.length>=2&&!options.length&&!loading&&!error&&<p className="text-xs mt-1 text-gray-300">No se encontraron coincidencias. Puedes escribir un correo válido.</p>}
  </div>}
  {loading&&<p className="text-xs text-cyan-300">Cargando contactos registrados...</p>}
  {error&&<p className="text-xs text-amber-300">No se pudo cargar el directorio. Puedes agregar correos manualmente. <button type="button" disabled={disabled} onClick={()=>setReload(v=>v+1)} className="underline">Reintentar</button></p>}
  <p className="text-xs text-gray-400">{atMax?'Máximo de 5 destinatarios alcanzado.':'Selecciona hasta cinco contactos sin duplicados.'} Cada persona recibe un correo separado.</p>
 </div>
}
