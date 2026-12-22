export type Coord={lat:number,lng:number}
export type Place=Coord&{name:string,detail?:string}
export type Theme='night'|'day'
export type Units='km'|'mi'
export type Scope='nearby'|'public'|'mine'|'friends'|'groups'|'saved'|'trash'
export type Audience='private'|'friends'|'group'|'public'
export type Person={id:string,handle:string,label:string,color:string}
export type Me=Person&{radius:number,units:Units,theme:Theme,admin:boolean,ready:boolean}
export type Relation=Person&{state:'friend'|'inbound'|'outbound'}
export type Membership='owner'|'admin'|'member'|'invited'
export type Member=Person&{role:Membership}
export type Access='invite'|'friends'|'public'
export type Circle={id:string,name:string,owner:Person,count:number,access:Access,role?:Membership}
export type Account={person:Me,groups:Circle[],relations:Relation[],blocked:Person[],counts:{notes:number,trash:number,saved:number,reports:number}}
export type Note=Coord&{
  id:string,title:string,body:string,place:string,audience:Audience,circle_id:string|null,group_name:string|null,
  revision:number,created_at:string,updated_at:string,hidden:boolean,trashed:boolean,saved:boolean,distance:number,author:Person
}
export type ImportStatus={linked:boolean,count:number,old_handle:string,contacts:Person[]}
export type Composer=Coord&{title:string,body:string,audience:Audience,place:string,circle_id:string|null,id?:string,revision?:number}
export type Archive={total:number,matches:number,owned:number,claimed:number,items:(Coord&{id:string,title:string|null,body:string|null,noted_at:string})[]}
export type ModNote={id:string,title:string,body:string,hidden:boolean,author:Person,updated_at:string}
export type Report=ModNote&{reporter:Person|null,reason:string,note_id:string,status:'open'|'dismissed'|'hidden',submitted_at:string}
export type AdminDesk={
  notes:ModNote[],counts:{members:number,groups:number,public:number,suspended:number},reports:Report[],
  people:(Person&{suspended:boolean,joined:string})[],log:{id:number,action:string,reason:string,actor:Person|null,created_at:string,subject:string}[]
}
export const audienceNames:Record<Audience,string>={private:'Only me',friends:'Friends',group:'Group',public:'Public'}
export const accessNames:Record<Access,string>={invite:'Invite only',friends:'Friends of the owner',public:'Anyone can join'}
export const defaultPlace:Place={lat:28.61293,lng:77.22949,name:'India Gate',detail:'New Delhi, India'}
export const picnic:Place={lat:28.5937,lng:77.2209,name:'Lodhi Garden',detail:'New Delhi, India'}
export const colors=['mint','blue','peach','violet','pink','butter']
export const names:Record<Scope,string>={nearby:'Nearby',public:'Public',mine:'My notes',saved:'Saved',friends:'From friends',groups:'Groups',trash:'Trash'}
export const palette:Record<string,string>={mint:'#00feb5',violet:'#b4befe',blue:'#89b4fa',peach:'#fab387',pink:'#f5c2e7',butter:'#f9e2af'}
export function pinColor(n:Note,uid?:string) {
  return n.author.id===uid?'mint':n.audience==='friends'?'blue':n.audience==='group'?'peach':'pink'
}
export const newDraft=(p:Place,group?:string):Composer=>({lat:p.lat,lng:p.lng,title:'',body:'',place:p.name,audience:group?'group':'private',circle_id:group??null})
export const asDraft=(n:Note):Composer=>({lat:n.lat,lng:n.lng,place:n.place,title:n.title,body:n.body,id:n.id,revision:n.revision,audience:n.audience,circle_id:n.circle_id})
export function distance(m:number,units:Units='km'){
  if(units==='mi')return m<160?Math.round(m*3.28084)+' ft':(m/1609.344).toFixed(m<16093?1:0)+' mi'
  return m<1000?Math.round(m)+' m':(m/1000).toFixed(m<10000?1:0)+' km'
}
export const coords=(p:Coord)=>p.lat.toFixed(5)+', '+p.lng.toFixed(5)
export const date=(s:string)=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(new Date(s))
export function pair(text:string):Coord|null{
  const t=text.trim().match(/^([-+]?\d+(?:\.\d+)?(?:e-?\d{1,3})?)\s*,\s*([-+]?\d+(?:\.\d+)?(?:e-?\d{1,3})?)$/i)
  if(!t)return null
  const [lat,lng]=t.slice(1).map(Number)
  return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null
}
export const uuid=(s:string|null)=>s&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s)?s:null
function placeLabel(value:string|null){
  // A URL may be sent by anyone. Show a plain, single-line label with no bidi controls.
  return value?.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,100)||''
}
export function requestedPlace(search:string,hash=''):Place|null{
  const p=new URLSearchParams(search),loc=pair(p.get('lat')+','+p.get('lng'))
  if(!loc||p.getAll('lat').length!==1||p.getAll('lng').length!==1)return null
  const landmark=[defaultPlace,picnic].find(l=>l.lat===loc.lat&&l.lng===loc.lng)
  if(landmark)return {...landmark}
  const label=placeLabel(new URLSearchParams(hash.replace(/^#/,'')).get('place'))
  return label?{...loc,name:label,detail:'Shared label'}:{...loc,name:''}
}

export function locationLink(base:string,place:Place,includeLabel=false){
  const url=new URL(base)
  url.search=new URLSearchParams({lat:String(place.lat),lng:String(place.lng)}).toString()
  const name=placeLabel(place.name)
  url.hash=includeLabel&&name?new URLSearchParams({place:name}).toString():''
  return url.href
}

export type Lookup={place:Place}|{error:string}|{query:string}
// Coordinates and GeoNotes links are local inputs, never third-party place searches.
export function lookup(value:string,base:string):Lookup{
  const q=value.trim()
  const pin=pair(q)
  if(pin)return {place:{...pin,name:'',detail:'Coordinates'}}
  if(/^[-+.,e\d\s]+$/i.test(q)&&q.includes(','))return {error:'Latitude must be between −90 and 90, longitude between −180 and 180.'}
  if(/:\/|^(?:www\.|\/\/|[a-z][\w+.-]*:)|[?&#](?:lat|lng|note|code|place|access_token|refresh_token)=/i.test(q)){
    try{
      const url=new URL(q),here=new URL(base)
      const approved=url.origin==='https://web.geonotes.in'&&url.pathname==='/'||
        url.origin===here.origin&&url.pathname===here.pathname
      if(approved&&!url.username&&!url.password&&!url.searchParams.has('note')){
        const location=requestedPlace(url.search,url.hash)
        if(location)return {place:location}
      }
    }catch{/* Malformed links stay on the device. */}
    return {error:'Paste a GeoNotes location link or a latitude and longitude. Open a shared note in its own tab.'}
  }
  if(q.length>120)return {error:'Use a place name or address up to 120 characters long.'}
  return {query:q}
}

export function rememberPlace(places:Place[],selected:Place){
  return [selected,...places.filter(p=>coords(p)!==coords(selected))].slice(0,5)
}
export function asCsv(notes:Note[]){
  const cell=(v:unknown)=>{
    const t=String(v??'')
    return '"'+(/^\s*[=+\-@\t\r]/.test(t)&&typeof v==='string'?"'":'')+t.replaceAll('"','""')+'"'
  }
  const fields=['title','body','place','lat','lng','audience','group_name','created_at','updated_at','hidden','trashed'] as const
  return [fields.join(','),...notes.map(n=>fields.map(k=>cell(n[k])).join(','))].join('\r\n')
}
