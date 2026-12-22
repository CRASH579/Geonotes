import { createClient } from '@supabase/supabase-js'
import type {Account,Coord,Note,Place,Scope,Composer,ImportStatus} from './domain'
import {lookup} from './domain'
import {links} from '../shared/urls'

const url=import.meta.env.VITE_SUPABASE_URL
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if(!url||!key)throw Error('Missing Supabase public configuration')
export const supabase=createClient(url,key,{auth:{flowType:'pkce',autoRefreshToken:true,detectSessionInUrl:true,persistSession:true}})
export const auth=supabase.auth
export const authRedirect=links.map
export const authQuery=new URLSearchParams(window.location.search)
export const authFragment=new URLSearchParams(window.location.hash.slice(1))
export function message(e:unknown):string{
  const a=e as {message?:string,code?:string,name?:string}
  const m=a?.message||''
  if(a?.name==='AbortError')return 'The request took too long. Try again.'
  if(a?.code==='email_not_confirmed')return 'Confirm your email before signing in.'
  if(a?.code==='invalid_credentials')return 'The email or password doesn’t match. Try again or reset your password.'
  if(a?.code==='user_already_exists')return 'Try signing in with that email instead.'
  if(a?.code==='same_password')return 'Choose a different password.'
  if(a?.code==='weak_password')return 'Use a stronger password with at least 8 characters.'
  if(a?.code==='over_email_send_rate_limit'||a?.code==='over_request_rate_limit')return 'Too many attempts. Wait a few minutes before trying again.'
  if(a?.code==='email_address_not_authorized'||/send.*(confirmation|recovery|email)/i.test(m))return 'Email delivery is unavailable. Use Google with the same email, or try again later.'
  if(a?.code==='otp_expired')return 'That code is incorrect or expired. Check the latest email or request another code.'
  if(/code verifier|pkce|expired/i.test(m))return 'Open the link in the browser you started with or enter the email code there.'
  if(a?.code==='P0001'||(a?.code==='42501'&&!m.includes('permission denied')))return m
  if(a?.code==='42501')return 'Sign in to use this feature.'
  if(a?.code==='23505')return 'That entry already exists. Refresh and try again.'
  if(a?.code==='23514')return 'Please check the values and try again.'
  if(a?.name==='UserError')return m
  if(!navigator.onLine||/network|fetch/i.test(m))return 'Couldn’t connect. Check your internet connection and try again.'
  return 'Couldn’t complete that action. Try again in a moment.'
}
export function issue(msg:string){const error=new Error(msg);error.name='UserError';return error}
export async function rpc<T>(op:string,params:Record<string,unknown>={},signal?:AbortSignal):Promise<T>{
  const args=Object.fromEntries(Object.entries(params).filter(([,v])=>v!==undefined).map(([k,v])=>['p_'+k,v]))
  const call=supabase.rpc(op,args)
  const {data,error}=await call.abortSignal(signal??AbortSignal.timeout(17500))
  if(error)throw error
  return data as T
}
export async function profile(){
  const [account,archive]=await Promise.all([rpc<Account>('account_overview'),rpc<ImportStatus|null>('import_status')])
  return {...account,archive}
}
export type Profile=Awaited<ReturnType<typeof profile>>
export const listNotes=(place:Coord,scope:Scope|'one',radius:number,query='',offset=0,group?:string,id?:string,signal?:AbortSignal)=>
  rpc<Note[]>('map_notes',{lat:place.lat,lng:place.lng,scope,radius,query:query.trim(),group,id,offset,limit:100},signal)
export async function saveNote(n:Composer){
  return rpc<{id:string,revision:number}>('write_note',{title:n.title,body:n.body,place:n.place,lat:n.lat,lng:n.lng,
    audience:n.audience,group:n.audience==='group'?n.circle_id:null,id:n.id,revision:n.revision})
}
export async function myNotes(center:Coord){
  const results:Note[]=[]
  for(const scope of ['mine','trash'] as const){
    for(let i=0;;i+=100){
      const batch=await listNotes(center,scope,15,'',i)
      results.push(...batch)
      if(batch.length<100)break
    }
  }
  return results
}
type Feature={properties:Record<string,string>,geometry?:{coordinates?:number[]}}
let lastQuery=0
const searchCache=new Map<string,Place[]>()
export async function findPlace(text:string,signal:AbortSignal):Promise<Place[]>{
  const input=lookup(text,links.map)
  if('error' in input)throw issue(input.error)
  if('place' in input)return [input.place]
  const q=input.query
  if(!q)return []
  if(q.length<3)throw issue('Enter at least three characters or a latitude and longitude.')
  const cached=searchCache.get(q)
  if(cached)return cached
  if(Date.now()-lastQuery<1000)throw issue('Give it a second before another search.')
  lastQuery=Date.now()
  const response=await fetch('https://photon.komoot.io/api/?'+new URLSearchParams({q,lang:'en',limit:'7'}),{signal:AbortSignal.any([signal,AbortSignal.timeout(9000)])})
  if(!response.ok)throw issue('Place search is unavailable. Pick a point on the map or search by coordinates.')
  const data:{features?:Feature[]}=await response.json()
  const places=(data.features||[]).flatMap(({properties:p,geometry:g})=>{
    const [lng,lat]=g?.coordinates||[]
    const name=p.name||p.street||p.city||''
    if(!Number.isFinite(lng)||!Number.isFinite(lat)||Math.abs(lng)>180||Math.abs(lat)>90)return []
    const detail=Array.from(new Set([p.district,p.city,p.state,p.country].filter(x=>x&&x!==name))).join(', ')
    return [{lat,lng,name:name.slice(0,180),detail}]
  })
  if(searchCache.size>35)searchCache.clear()
  searchCache.set(q,places)
  return places
}
