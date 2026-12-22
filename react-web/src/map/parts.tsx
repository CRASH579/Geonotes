import {useEffect,useRef,useState,type ReactNode} from 'react'
import {AlertCircle,Bookmark, Check, ChevronRight, Compass, Earth, EyeOff, FolderOpen, LockKeyhole, MapPin, RefreshCw, Search, Users, UsersRound} from 'lucide-react'
import {audienceNames,coords,date,distance,palette,pinColor,type Audience,type Person,type Note,type Units} from './domain'
import {message} from './remote'
import {Modal} from '../shared/ui'

export function useLoad<T>(fetcher:(s:AbortSignal)=>Promise<T>,key:string){
  const fn=useRef(fetcher);fn.current=fetcher
  const [value,set]=useState<{key:string,data?:T,error?:string}>({key:''})
  const [count,refresh]=useState(0)
  useEffect(()=>{
    const control=new AbortController()
    set({key})
    fn.current(control.signal).then(data=>{if(!control.signal.aborted)set({data,key})})
      .catch(e=>{if(!control.signal.aborted)set({error:message(e),key})})
    return ()=>control.abort()
  },[count,key])
  return {...(value.key===key?value:{}),refresh:()=>refresh(i=>i+1)}
}
export function useJob(){
  const [busy,set]=useState(false),lock=useRef(false)
  const [error,show]=useState('')
  async function run(job:()=>Promise<unknown>){
    if(lock.current)return
    lock.current=true;set(true);show('')
    try{await job()}catch(e){show(message(e))}finally{set(false);lock.current=false}
  }
  return {busy,error,run,clear:()=>show('')}
}
export function Problem({error,retry}:{error?:string,retry?:()=>void}){
  return error?<div role="alert" className="problem"><AlertCircle size={17}/><span className="grow">{error}</span>
    {retry&&<button aria-label="Retry" onClick={retry}><RefreshCw size={17}/></button>}
  </div>:null
}
export function Empty({title,children,icon=<FolderOpen/>}:{title:string,children?:ReactNode,icon?:ReactNode}){
  return <div className="empty"><div>{icon}</div><h3>{title}</h3>{children}</div>
}
export function Wait({label='Loading…'}:{label?:string}){
  return <div className="wait" role="status"><RefreshCw size={16}/>{label}</div>
}
export function Avatar({person,size=38}:{person:Person,size?:number}){
  const color=palette[person.color]||palette.mint
  return <span aria-hidden="true" className="avatar" style={{background:color,width:size,height:size,fontSize:size*.43}}>
    {Array.from(person.label)[0]?.toUpperCase()}
  </span>
}
export function Who({person,children,detail}:{person:Person,children?:ReactNode,detail?:ReactNode}){
  return <div className="who row">
    <Avatar person={person}/><div className="grow">
      <strong>{person.label}</strong>
      <small>@{person.handle} {detail}</small>
    </div>
    {children}
  </div>
}
export function Field({title,children,hint}:{title:string,children:ReactNode,hint?:ReactNode}){
  return <label className="field"><span>{title}</span>{children}{hint&&<small>{hint}</small>}</label>
}
export const audienceIcons:Record<Audience,typeof LockKeyhole>={private:LockKeyhole,public:Earth,group:UsersRound,friends:Users}
export function Badge({n}:{n:Note}){
  const Icon=audienceIcons[n.audience]
  return <span className="badge"><Icon size={14}/>{n.group_name||audienceNames[n.audience]}</span>
}
export function NoteTile({n,open,me,unit}:{n:Note,open:()=>void,me?:string,unit:Units}){
  return <button type="button" className="note-tile" onClick={open}>
    <span className="row between">
      <span className="dot" style={{backgroundColor:palette[pinColor(n,me)]}}/>
      <b className="grow">{n.title}</b>
      {n.saved&&<Bookmark size={16} color="var(--mint)" fill="var(--mint)"/>}
      {n.hidden&&<EyeOff size={15}/>}<ChevronRight size={16}/>
    </span>
    {n.body&&<span className="excerpt">{n.body}</span>}
    <span className="note-meta"><MapPin size={13}/>{n.place||coords(n)} · {distance(n.distance,unit)}</span>
    <span className="row between note-by"><Badge n={n}/><span>{me===n.author.id?date(n.updated_at):'@'+n.author.handle}</span></span>
  </button>
}
export function SearchBox({initial='',hint,onSearch,live=false}:{initial?:string,hint:string,onSearch:(s:string)=>void,live?:boolean}){
  const [text,set]=useState(initial)
  useEffect(()=>set(initial),[initial])
  return <form className="filter-search row" role="search" aria-label={hint} onSubmit={e=>{e.preventDefault();onSearch(text)}}>
    <input type="search" aria-label={hint} value={text} placeholder={hint} maxLength={100} onChange={e=>{
      set(e.target.value)
      if(live||!e.target.value)onSearch(e.target.value)
    }}/><button type="submit" aria-label={hint}><Search size={18}/></button>
  </form>
}
export type ConfirmAction={title:string,info:string,button:string,go:()=>Promise<void>,danger?:boolean}
export function Confirm({action,close}:{action:ConfirmAction,close:()=>void}){
  const job=useJob()
  return <Modal title={action.title} onClose={close}><div className="stack">
    <p>{action.info}</p><Problem error={job.error}/>
    <div className="row end"><button className="action ghost" onClick={close} disabled={job.busy}>Cancel</button>
      <button className={'action '+(action.danger?'danger':'')} disabled={job.busy} onClick={()=>job.run(async()=>{await action.go();close()})}>{job.busy?'Saving…':action.button}</button></div>
  </div></Modal>
}
export function Toast({text}:{text:string}){
  return <div className="toast" role="status"><Check size={18}/>{text}</div>
}
export function CompassMark(){return <span className="orbit-icon"><Compass size={24}/></span>}
