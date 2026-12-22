import { useEffect, useState } from 'react'
import { ArrowRight, Bookmark, Check, Copy, ChevronLeft, ChevronRight, Crosshair, EyeOff, Flag, Globe2, MapPin, Navigation, Pencil, Plus, RotateCcw, Share2, Trash2, QrCode } from 'lucide-react'
import { links } from '../shared/urls'
import { CopyButton,Modal } from '../shared/ui'
import { PhoneCode } from '../shared/phoneCode'
import { asDraft, audienceNames,coords,date,distance,names,pinColor,locationLink, type Note, type Composer, type Audience, type Scope,type Account,type Coord,type Place } from './domain'
import { audienceIcons, Avatar, Badge, Empty, Field, NoteTile, Problem, SearchBox, useJob, Wait,type ConfirmAction } from './parts'
import { rpc,saveNote } from './remote'
const audiences:Audience[]=['private','friends','group','public']
const disclosure:Record<Audience,string>={
  private:'Only you can see this pin.',
  friends:'All current and future friends will see the exact location.',
  group:'Current and future group members will see the exact location.',
  public:'Anyone can see the exact location, even without an account.'
}
export function ComposerDialog({draft,account,change,move,close,saved}:{
  draft:Composer,account:Account,change:(d:Composer)=>void,move:()=>void,close:()=>void,saved:(id:string)=>void
}){
  const job=useJob()
  const groups=account.groups.filter(g=>g.role!=='invited')
  function patch(data:Partial<Composer>){change({...draft,...data})}
  return <Modal title={draft.id?'Edit note':'New note'} onClose={close} extra="write-note">
    <form className="stack" onSubmit={e=>{e.preventDefault();job.run(async()=>saved((await saveNote(draft)).id))}}>
      <div className="row pinned"><MapPin size={21}/><div className="grow">
        <input aria-label="Place name" maxLength={180} placeholder="Name this place" value={draft.place} onChange={e=>patch({place:e.target.value})}/>
        <small>{coords(draft)}</small>
      </div><button type="button" className="text-link" onClick={move}>Move pin</button></div>
      <Field title="Title"><input required placeholder="Give your note a title" maxLength={100} value={draft.title} onChange={e=>patch({title:e.target.value})}/></Field>
      <Field title="Note"><textarea placeholder="What do you want to remember?" maxLength={6000} rows={4} value={draft.body} onChange={e=>patch({body:e.target.value})}/></Field>
      <fieldset className="choices"><legend>Who can see it?</legend><div className="audiences">{audiences.map(a=>{
        const Icon=audienceIcons[a]
        return <button type="button" key={a} aria-pressed={draft.audience===a} onClick={()=>patch({audience:a,circle_id:a==='group'?draft.circle_id??groups[0]?.id??null:null})}>
          <Icon size={19}/>{audienceNames[a]}</button>
      })}</div></fieldset>
      {draft.audience==='group'&&(groups.length?<Field title="Share with">
        <select required value={draft.circle_id??''} onChange={e=>patch({circle_id:e.target.value})}>
          {groups.map(g=><option key={g.id} value={g.id}>{g.name} · {g.count} {g.count===1?'member':'members'}</option>)}
        </select></Field>:<p className="hint">Join or create a group in People before sharing a group pin.</p>)}
      <p className={'hint disclosure '+draft.audience}>{disclosure[draft.audience]}</p>
      <Problem error={job.error}/>
      <button type="submit" className="action" disabled={job.busy||!draft.title.trim()||draft.audience==='group'&&!groups.some(g=>g.id===draft.circle_id)}>
        {job.busy?'Saving…':draft.id?'Save changes':draft.audience==='public'?'Publish to map':'Save note'} <Check/>
      </button>
    </form>
  </Modal>
}
type LocationProps={p:Place,current:boolean,write:()=>void,share:()=>void}
export function PlaceCard({p,current,write,share}:LocationProps){
  const [copied,set]=useState(false)
  useEffect(()=>{
    if(!copied)return
    const timer=window.setTimeout(()=>set(false),1800)
    return ()=>window.clearTimeout(timer)
  },[copied])
  useEffect(()=>set(false),[p.lat,p.lng])
  return <div className={'place-card'+(current?' device-place':'')}>
    {!current&&<h2>{p.name||'Dropped pin'}</h2>}
    {p.detail&&<p>{p.detail}</p>}
    <button className="row geo-small place-coords" type="button" aria-label="Copy coordinates" onClick={async()=>{
      try{await navigator.clipboard.writeText(coords(p));set(true)}
      catch{window.prompt('Copy coordinates',coords(p))}
    }}><MapPin size={14}/>{coords(p)}{copied?<Check size={14}/>:<Copy size={14}/>}<span role="status">{copied?'Copied':''}</span></button>
    <div className="row">
      <button className="action grow" onClick={write}><Plus/> Add note here</button>
      <Directions p={p}/>
      <button className="icon-btn" aria-label="Share location" onClick={share}><Share2/></button>
    </div>
  </div>
}
function Directions({p}:{p:Coord}){
  return <a className="icon-btn" title="Get directions" aria-label="Get directions" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lng}><Navigation/></a>
}
type DetailProps={n:Note,account?:Account,edit:(d:Composer)=>void,share:()=>void,report:()=>void,askLogin:()=>void,
  finish:(msg:string,action:string)=>void,confirm:(a:ConfirmAction)=>void}
export function Detail({n,account,edit,share,report,askLogin,finish,confirm}:DetailProps){
  const mine=account?.person.id===n.author.id
  const job=useJob()
  async function act(action:string){
    await rpc('note_action',{action,id:n.id,revision:n.revision})
    finish(({save:'Note saved',unsave:'Removed from saved',trash:'Moved to Trash',restore:'Restored to My notes · Only me'} as Record<string,string>)[action],action)
  }
  return <article className={'detail tone-'+pinColor(n,account?.person.id)}>
    <div className="row author-line"><Avatar person={n.author}/><div className="grow">
      <strong>{mine?'You':n.author.label}</strong><small>{mine?date(n.created_at):'@'+n.author.handle}</small>
    </div><Badge n={n}/></div>
    {n.hidden&&<p className="hint row"><EyeOff size={16}/> A moderator has hidden this note from others.</p>}
    <h2>{n.title}</h2>
    {n.body&&<p className="note-text">{n.body}</p>}
    <div className="row note-location"><MapPin size={18}/><div className="grow"><strong>{n.place||'Dropped pin'}</strong>
      <small>{coords(n)}</small></div><Directions p={n}/></div>
    <div className="row between fine"><span>{date(n.updated_at)}</span><span>{distance(n.distance,account?.person.units)} from map centre</span></div>
    <Problem error={job.error}/>
    <div className="row note-tools">
      {n.trashed?<button className="action grow" disabled={job.busy} onClick={()=>job.run(()=>act('restore'))}><RotateCcw/> {n.audience==='private'?'Restore note':'Restore privately'}</button>:<>
        {mine&&<button className="action grow" onClick={()=>edit(asDraft(n))}><Pencil/> Edit</button>}
        <button aria-label={n.saved?'Unsave':'Save to favourites'} aria-pressed={n.saved} disabled={job.busy} className={mine?'icon-btn':'action grow ghost'} onClick={()=>account?job.run(()=>act(n.saved?'unsave':'save')):askLogin()}>
          <Bookmark fill={n.saved?'currentColor':'none'}/>{!mine&&(n.saved?'Saved':'Save')}
        </button>
        <button className="icon-btn" aria-label="Share note" onClick={share}><Share2/></button>
        {mine?<button className="icon-btn remove" aria-label="Move to Trash" onClick={()=>confirm({title:'Move to Trash?',info:'This pin will disappear from the map. If you restore it, only you will see it.',button:'Move to Trash',danger:true,go:()=>act('trash')})}>
          <Trash2/></button>
          :<button className="icon-btn" aria-label="Report note" onClick={()=>account?report():askLogin()}><Flag/></button>}
      </>}
    </div>
  </article>
}
export function ReportDialog({n,close,submitted}:{n:Note,close:()=>void,submitted:()=>void}){
  const [reason,set]=useState('')
  const job=useJob()
  return <Modal title="Report note" onClose={close}>
    <form className="stack" onSubmit={e=>{e.preventDefault();job.run(async()=>{await rpc('note_action',{id:n.id,action:'report',reason});submitted()})}}>
      <p>Moderators will see the note text, your profile and your reason. Your report stays between you and the moderation team.</p>
      <Field title="What happened?"><textarea required minLength={4} maxLength={500} value={reason} onChange={e=>set(e.target.value)} rows={4}/></Field>
      <Problem error={job.error}/>
      <button className="action danger" disabled={job.busy||reason.trim().length<4}>Send report</button>
    </form>
  </Modal>
}
export function Share({note,place,close}:{note?:Note,place?:Place,close:()=>void}){
  const [label,include]=useState(false)
  const [scan,toggle]=useState(false)
  const url=note?links.map+'?note='+note.id:locationLink(links.map,place!,label)
  const title=note?'GeoNotes note':label&&place?.name||'Pinned place'
  const job=useJob()
  return <Modal title={note?'Share note':'Share location'} onClose={close} extra="share-dialog"><div className="stack">
    <p>{note?(note.audience==='private'?'This note is private. The link opens only for you.':'The link keeps the current audience. It won’t grant access to anyone else.'):'This link shares the exact coordinates of the selected place.'}</p>
    {!note&&place?.name&&<label className="name-share">
      <input type="checkbox" checked={label} onChange={e=>include(e.target.checked)}/>
      <span>Include place name <strong>{place.name}</strong></span>
    </label>}
    <input readOnly aria-label="Share link" value={url} onFocus={e=>e.target.select()}/>
    <div className="row wrap"><CopyButton key={url} text={url} label="Copy link"/>
      {typeof navigator.share==='function'&&<button className="action" onClick={()=>job.run(async()=>{
        try{await navigator.share({title,url})}catch(e){if((e as Error).name!=='AbortError')throw e}
      })}><Share2/> Share</button>}
      <button className="action ghost" aria-expanded={scan} onClick={()=>toggle(!scan)}><QrCode/>{scan?'Hide QR':'QR code'}</button>
    </div>
    {scan&&<PhoneCode url={url} label={note?'Note link QR code':'Location link QR code'}/>}
    <Problem error={job.error}/>
  </div></Modal>
}
export type NoteView={scope:Scope,query:string,offset:number,group?:string}
export const baseView:NoteView={scope:'nearby',query:'',offset:0}
type ListProps={
  profile?:Account,view:NoteView,set:(v:NoteView)=>void,notes?:Note[],loading:boolean,error?:string,retry:()=>void,
  select:(n:Note)=>void,write:()=>void,login:()=>void,locate:()=>void,radius:number,units:'mi'|'km',changeRadius:(n:number)=>void
}
export function Library({profile,view,set,notes,loading,error,retry,select,write,login,locate,radius,units,changeRadius}:ListProps){
  const {scope,query,offset}=view
  const [active,update]=useState(scope)
  useEffect(()=>update(scope),[scope])
  const local=scope==='public'||scope==='nearby'
  const groups=profile?.groups.filter(g=>g.role!=='invited')??[]
  return <div className="library stack">
    <div className="scope-list" role="group" aria-label="Filter notes">
      {(Object.keys(names) as Scope[]).filter(s=>profile||s==='nearby'||s==='public').map(s=><button key={s} aria-pressed={active===s} onClick={()=>set({...baseView,scope:s})}>
        {names[s]}
      </button>)}
    </div>
    {scope==='groups'&&!!groups.length&&<select aria-label="Show group" value={view.group??''} onChange={e=>set({...view,group:e.target.value||undefined,offset:0})}>
      <option value="">All groups</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>}
    <SearchBox key={scope} hint="Search notes" initial={query} onSearch={q=>set({...view,query:q,offset:0})}/>
    {local&&<div className="row radius"><button onClick={locate} className="text-link"><Crosshair/>My location</button>
      <label className="row grow">Radius <select aria-label="Search radius" value={radius} onChange={e=>changeRadius(Number(e.target.value))}>
        {[...new Set([1,5,15,30,75,150,500,radius])].sort((a,b)=>a-b).map(i=><option key={i} value={i}>{distance(i*1000,units)}</option>)}
      </select></label></div>}
    {loading?<Wait label="Finding notes…"/>:error?<Problem error={error} retry={retry}/>:notes?.length?
      <div className="note-cards">{notes.map(n=><NoteTile unit={units} key={n.id} me={profile?.person.id} n={n} open={()=>select(n)}/>)}</div>:
      <Empty icon={local?<Globe2/>:<Bookmark/>} title={query?'No matching notes':local?'No notes in this area':scope==='trash'?'Trash is empty':scope==='saved'?'No saved notes':'No notes here yet'}>
        {query?<button className="text-link" onClick={()=>set({...view,query:'',offset:0})}>Clear search</button>:local?<p>Move the map or choose a larger radius.</p>:scope==='saved'?<p>Use the bookmark on a note to keep it here.</p>:null}
        {!query&&scope!=='trash'&&<button className="text-link" onClick={write}><Plus/>Add a note</button>}
      </Empty>}
    {(offset>0||notes?.length===100)&&<div className="row between">
      <button className="text-link" disabled={offset===0} onClick={()=>set({...view,offset:offset-100})}><ChevronLeft/>Previous</button>
      <button className="text-link" disabled={notes?.length!==100} onClick={()=>set({...view,offset:offset+100})}>Next<ChevronRight/></button>
    </div>}
    {!profile&&<button className="action ghost" onClick={login}>Sign in for your notes <ArrowRight/></button>}
  </div>
}
