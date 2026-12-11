// Pure campaign audience logic; no network requests or side effects.
const SEGMENTS = [
  {
    "id": "all",
    "label": "Todos los contactos"
  },
  {
    "id": "walk",
    "label": "Caminata canina"
  },
  {
    "id": "pets",
    "label": "Con mascotas registradas"
  },
  {
    "id": "withoutPets",
    "label": "Caminata sin mascota registrada"
  },
  {
    "id": "companions",
    "label": "Acompañantes adultos"
  },
  {
    "id": "stands",
    "label": "Expositores y stands"
  },
  {
    "id": "companies",
    "label": "Empresas y marcas"
  },
  {
    "id": "sponsors",
    "label": "Patrocinadores"
  },
  {
    "id": "sports",
    "label": "Deportes (capitanes y jugadores adultos)"
  },
  {
    "id": "toldos",
    "label": "Reservas de toldos"
  },
  {
    "id": "entry",
    "label": "Registro de ingreso"
  },
  {
    "id": "foodtruck",
    "label": "Food trucks"
  }
];
const LEGACY_VARS = {"{{fecha_evento}}":"26 de julio de 2026","{{lugar_evento}}":"Llanogrande, Antioquia"};
function normalizeEmail(value){return String(value??"").trim().toLowerCase()}

function emailIsValid(value){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)}

function requiredVariables(template){return [...new Set((template.subject+" "+template.body_html).match(/\{\{[a-zA-Z0-9_]+\}\}/g)||[])]}

function defaultSegments(category){return { "5k":["walk"],stand:["stands"],foodtruck:["foodtruck"],toldo:["toldos"],deporte:["sports"],sponsor:["sponsors"] }[category]||[]}

function matchesStatus(row,status){return status==="all"||(status==="confirmed"&&["paid","approved","confirmed"].includes(row.status))||(status==="pending"&&/^(pending|reserved|awaiting)/.test(row.status))||(status==="attended"&&row.checkedIn)}

function isAdultPlayer(row){if(row.birthdate){const date=new Date(row.birthdate+"T00:00:00Z");if(!Number.isFinite(date.getTime()))return false;const today=new Date();const limit=new Date(Date.UTC(today.getUTCFullYear()-18,today.getUTCMonth(),today.getUTCDate()));return date<=limit}return row.age!=null&&Number(row.age)>=18}

function buildAudience(data){
  const rows=[];
  const regs=new Map(data.registrations_5k.map(r=>[r.id,r]));
  const teams=new Map(data.sports_team_registrations.map(r=>[r.id,r]));
  const petsByReg=new Map(), petsById=new Map(), linksByAttendee=new Map();
  for(const p of data.registration_pets){if(!regs.has(p.registration_id))continue;petsById.set(p.id,p);if(!petsByReg.has(p.registration_id))petsByReg.set(p.registration_id,[]);petsByReg.get(p.registration_id).push(p)}
  for(const link of data.registration_pet_responsables){const pet=petsById.get(link.pet_id);if(!pet)continue;if(!linksByAttendee.has(link.attendee_id))linksByAttendee.set(link.attendee_id,[]);linksByAttendee.get(link.attendee_id).push(pet)}
  const primaryByReg=new Map(data.registration_attendees.filter(a=>a.is_primary).map(a=>[a.registration_id,a]));
  const add=(r,category,segments,label,options={})=>{
    const email=normalizeEmail(r.email||r.captain_email),name=String(r.full_name||r.responsible_name||r.contact_name||r.captain_name||r.name||r.brand_name||r.company_name||"Participante");
    const company=String(r.brand_name||r.company_name||"");
    const vars={...LEGACY_VARS,"{{nombre}}":name,"{{email}}":email};
    const values={estado_pago:r.status,tipo_registro:r.ticket_type||r.stand_type,stand_id:r.stand_id,contract_token:r.contract_token,cantidad_toldos:r.quantity,nombre_equipo:r.team_name,deporte:r.sport,num_jugadores:r.player_count,empresa:company||undefined,plan_nombre:r.plan_name,nombre_mascota:options.petName,area_m2:r.ft_total_m2??r.area_m2};
    for(const [k,v] of Object.entries(values))if(v!==null&&v!==undefined&&String(v).trim()!=="")vars["{{"+k+"}}"]=String(v);
    if(r.amount_cents!=null||r.total_amount!=null){const amount=Number(r.amount_cents??r.total_amount);if(Number.isFinite(amount))vars["{{monto}}"]="$"+Math.round(amount/100).toLocaleString("es-CO")}
    rows.push({email,name,company,category,vars,segments,sources:[label],status:String(r.status||"").toLowerCase(),checkedIn:!!r.checked_in_at});
  };
  for(const r of data.registrations_5k){
    const primary=primaryByReg.get(r.id);if(primary?.is_minor===true)continue;
    const pets=petsByReg.get(r.id)||[];
    add(r,"5k",["walk",pets.length?"pets":"withoutPets"],"Titular caminata",{petName:pets.map(p=>p.name).filter(Boolean).join(", ")});
  }
  for(const a of data.registration_attendees){
    const r=regs.get(a.registration_id);if(!r||a.is_minor!==false)continue;
    const groupPets=petsByReg.get(r.id)||[], ownPets=(linksByAttendee.get(a.id)||[]).filter(p=>p.registration_id===r.id);
    const segments=["walk"];if(!a.is_primary)segments.push("companions");
    if(ownPets.length||(a.is_primary&&groupPets.length))segments.push("pets");
    if(!groupPets.length)segments.push("withoutPets");
    add({...a,ticket_type:r.ticket_type,status:r.status,checked_in_at:r.checked_in_at},"5k",segments,a.is_primary?"Asistente titular":"Acompañante adulto",{petName:(ownPets.length?ownPets:a.is_primary?groupPets:[]).map(p=>p.name).filter(Boolean).join(", ")});
  }
  for(const r of data.expositor_reservations){
    const food=/food.?truck/i.test(String(r.stand_type||"")+" "+String(r.category||""));
    add(r,food?"foodtruck":"stand",["stands","companies",...(food?["foodtruck"]:[])],food?"Food truck / expositor":"Expositor");
  }
  for(const r of data.foodtruck_reservations)add(r,"foodtruck",["foodtruck","companies"],"Food truck");
  for(const r of data.toldos_reservations)add(r,"toldo",["toldos","companies"],"Toldo");
  for(const r of data.sponsor_inquiries)add(r,"sponsor",["sponsors","companies"],"Patrocinador");
  for(const r of data.sports_team_registrations)add(r,"deporte",["sports"],"Capitán deportivo");
  for(const a of data.sports_team_players){
    const t=teams.get(a.team_id);if(!t||!isAdultPlayer(a))continue;
    add({...a,team_name:t.team_name,sport:t.sport,status:t.status,checked_in_at:t.checked_in_at,player_count:t.player_count},"deporte",["sports"],"Jugador adulto");
  }
  for(const r of data.taquilla_registrations)add(r,"general",["entry"],"Registro de ingreso");
  return rows;
}

function reviewAudience(rows,logs,segments,status,template){
  const sent=new Set(logs.filter(l=>!l.status||["sent","delivered","accepted"].includes(String(l.status).toLowerCase())).map(l=>normalizeEmail(l.to_email)));
  const chosen=rows.filter(r=>(segments.includes("all")||r.segments.some(s=>segments.includes(s)))&&matchesStatus(r,status));
  const records=new Map(),previous=new Set(),conflicts=new Set();let invalid=0,duplicates=0;
  const required=requiredVariables(template),specific=required.filter(k=>!["{{nombre}}","{{email}}","{{fecha_evento}}","{{lugar_evento}}"].includes(k));
  const compatible=r=>!specific.length||template.category==="general"||r.category===template.category||(template.category==="stand"&&r.category==="foodtruck");
  for(const r of chosen){
    if(!emailIsValid(r.email)){invalid++;continue}
    if(sent.has(r.email)){previous.add(r.email);continue}
    if(!compatible(r))continue;
    const old=records.get(r.email);
    if(old){
      duplicates++;
      const source=[...new Set([...old.sources,...r.sources])];
      if(specific.some(k=>old.vars[k]&&r.vars[k]&&old.vars[k]!==r.vars[k]))conflicts.add(r.email);
      const oldComplete=required.every(k=>!!old.vars[k]),newComplete=required.every(k=>!!r.vars[k]);
      records.set(r.email,{...(newComplete&&!oldComplete?r:old),sources:source});
    }else records.set(r.email,{...r,sources:[...r.sources]});
  }
  let missing=0;
  for(const [email,r] of records){if(conflicts.has(email)||required.some(k=>!r.vars[k])){records.delete(email);missing++}}
  return {records:[...records.values()].sort((a,b)=>a.name.localeCompare(b.name,"es")||a.email.localeCompare(b.email)),invalid,duplicates,previous:previous.size,missing};
}

function audienceCounts(rows,logs,status,template){
  return Object.fromEntries(SEGMENTS.map(s=>[s.id,reviewAudience(rows,logs,[s.id],status,template).records.length]));
}
export { SEGMENTS, LEGACY_VARS, normalizeEmail, emailIsValid, requiredVariables, defaultSegments, buildAudience, reviewAudience, audienceCounts };
