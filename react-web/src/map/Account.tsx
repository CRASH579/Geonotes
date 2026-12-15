import {useState} from 'react'
import { Archive, ArrowUpRight, Bookmark, Check, Download, KeyRound, LogOut, MapPin, Palette, Pencil, ShieldCheck, SunMoon, Trash2 } from 'lucide-react'
import {Modal,Rail} from '../shared/ui'
import {links} from '../shared/urls'
import {asCsv, colors,distance,palette,type Me,type Scope,type Theme,type Units} from './domain'
import {auth, myNotes,rpc,type Profile} from './remote'
import {Avatar,Field,Problem,useJob,type ConfirmAction} from './parts'

export function EditProfile({me,close,complete,onboarding=false}:{me:Me,close:()=>void,complete:()=>void,onboarding?:boolean}){
  const [label,setLabel]=useState(me.ready?me.label:''),[handle,setHandle]=useState(me.ready?me.handle:''),[color,setColor]=useState(me.color)
  const job=useJob()
  return <Modal title={onboarding?'Choose your map name':'Edit profile'} onClose={close}>
    <form className="stack" onSubmit={e=>{e.preventDefault();job.run(async()=>{
      await rpc('update_profile',{handle,label,color,units:me.units,radius:me.radius,theme:me.theme});complete()
    })}}>
      <div className="row preview-avatar"><Avatar person={{...me,label:label||'G',color}} size={61}/>
        <div className="grow"><strong>{label||'Your name'}</strong><small>@{handle||'username'}</small></div></div>
      <p className="hint">People can find you by name and username. Your email stays private.</p>
      <Field title="Display name"><input autoComplete="nickname" maxLength={54} required value={label} onChange={e=>setLabel(e.target.value)}/></Field>
      <Field title="Username" hint="3–24 letters, digits or underscores. Start with a letter.">
        <input autoCapitalize="none" spellCheck={false} autoComplete="off" required minLength={3} maxLength={24} pattern="[a-z][a-z0-9_]{2,23}" value={handle} onChange={e=>setHandle(e.target.value.toLowerCase().replace(/^@/,''))}/>
      </Field>
      <fieldset className="choices"><legend>Profile colour</legend><div className="row swatches">{colors.map(c=><button type="button" aria-label={c} aria-pressed={color===c} key={c} style={{backgroundColor:palette[c]}} onClick={()=>setColor(c)}>{color===c&&<Check size={17}/>}</button>)}</div></fieldset>
      <Problem error={job.error}/>
      <button className="action" disabled={job.busy}>{job.busy?'Saving…':'Save profile'}<Check/></button>
      {onboarding&&<button type="button" className="text-link" disabled={job.busy} onClick={()=>job.run(async()=>{
        const {error}=await auth.signOut({scope:'local'});if(error)throw error;close()
      })}><LogOut/> Sign out</button>}
    </form>
  </Modal>
}
export function AccountPanel({profile,email,theme,radius,complete,view,admin,edit,password,confirm,logout,loc}:{
  profile:Profile,email:string,theme:Theme,radius:number,complete:(s:string)=>void,view:(s:Scope)=>void,
  admin:()=>void,edit:()=>void,password:()=>void,confirm:(a:ConfirmAction)=>void,logout:()=>void,loc:{lat:number,lng:number}
}){
  const {person:p,counts,archive}=profile
  const job=useJob()
  const prefs=(next:Partial<Pick<Me,'units'|'radius'|'theme'>>)=>job.run(async()=>{
    await rpc('update_profile',{handle:p.handle,label:p.label,color:p.color,units:p.units,radius,theme,...next})
    complete('Map settings saved')
  })
  async function download(){
    const all=await myNotes(loc)
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\uFEFF',asCsv(all)],{type:'text/csv;charset=utf-8'}))
    a.href=url;a.download='GeoNotes-'+new Date().toISOString().slice(0,10)+'.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),8000)
  }
  return <div className="stack account-panel">
    <div className="row profile-head"><Avatar person={p} size={58}/><div className="grow">
      <h3>{p.label}</h3><span>@{p.handle}</span><small>{email}</small></div>
      <button className="icon-btn" aria-label="Edit profile" onClick={edit}><Pencil/></button>
    </div>
    <div className="row my-stats">
      <button onClick={()=>view('mine')}><MapPin/><span>{counts.notes}</span>Notes</button>
      <button onClick={()=>view('saved')}><Bookmark/><span>{counts.saved}</span>Saved</button>
      <button onClick={()=>view('trash')}><Trash2/><span>{counts.trash}</span>Trash</button>
    </div>
    {archive&&!archive.linked&&<div className="import-box stack"><h3><Archive size={18}/> Earlier GeoNotes</h3>
      <p className="hint">We found {archive.count} {archive.count===1?'pin':'pins'} from your earlier account. Restored pins start private.</p>
      <button className="action ghost" onClick={()=>confirm({title:'Restore your library?',info:'Only you will see your restored pins. Earlier connections can be added again from People.',button:'Restore library',go:async()=>{
        const count=await rpc<number>('restore_library');complete('Restored '+count+' private '+(count===1?'pin':'pins'))
      }})}>Restore library</button></div>}
    {p.admin&&<button onClick={admin} className="action ghost"><ShieldCheck/>Admin controls{counts.reports>0&&<b className="count">{counts.reports}</b>}</button>}
    <Problem error={job.error}/>
    <section className="account-config stack">
      <div className="row between"><h3><SunMoon size={17}/>Map</h3><Rail<Theme> value={theme} onChange={theme=>prefs({theme})} label="Map theme" options={[{id:'night',text:'Night'},{id:'day',text:'Day'}]}/></div>
      <div className="row between"><h3><Palette size={17}/>Distance</h3><Rail<Units> value={p.units} onChange={units=>prefs({units})} label="Distance units" options={[{id:'km',text:'km'},{id:'mi',text:'mi'}]}/></div>
      <label className="row between"><span>Default radius</span>
        <select aria-label="Default radius" disabled={job.busy} value={radius} onChange={e=>prefs({radius:Number(e.target.value)})}>
          {[...new Set([1,5,15,30,75,150,500,radius])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{distance(n*1000,p.units)}</option>)}
        </select></label>
    </section>
    <div className="menu-links">
      <button onClick={password}><KeyRound/>Set or change password</button>
      <button disabled={job.busy} onClick={()=>job.run(download)}><Download/>Download my notes as CSV</button>
      <a href={links.privacy} target="_blank" rel="noreferrer">Privacy <ArrowUpRight/></a>
      <a href={links.terms} target="_blank" rel="noreferrer">Terms <ArrowUpRight/></a>
      <button className="danger-link" onClick={()=>job.run(async()=>{const {error}=await auth.signOut({scope:'local'});if(error)throw error;logout()})}><LogOut/>Sign out</button>
    </div>
  </div>
}
