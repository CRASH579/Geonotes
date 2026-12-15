import {useEffect,useRef,useState} from 'react'
import {Archive as ArchiveIcon, ChevronLeft,ChevronRight, LocateFixed, ShieldCheck} from 'lucide-react'
import {Modal} from '../shared/ui'
import {date,coords,type AdminDesk,type Archive,type Place} from './domain'
import {rpc} from './remote'
import {Empty, Field, Problem, SearchBox, useJob, useLoad, Wait,Who} from './parts'

const sections={reports:'Reports',people:'People',notes:'Public pins',history:'History',originals:'Archive'}
type Section=keyof typeof sections
const ops={hide:'Hide note',restore:'Restore visibility',suspend:'Suspend account',reinstate:'Reinstate account',dismiss:'Dismiss report'}
type Task={id:string,action:keyof typeof ops,subject:string}

export function Admin({me,complete,show}:{me:string,complete:(s:string)=>void,show:(p?:Place)=>void}){
  const [view,choose]=useState<Section>('reports'),[query,search]=useState(''),[start,move]=useState(0),[task,set]=useState<Task>(),[reason,write]=useState('')
  const job=useJob()
  const root=useRef<HTMLDivElement>(null)
  const [chosen,pick]=useState<string>()
  useEffect(()=>{
    root.current?.closest('.info-scroll')?.scrollTo(0,0)
    pick(undefined);show()
  },[start,view,query])
  const {data,error,refresh}=useLoad(s=>rpc<AdminDesk|Archive>(view==='originals'?'original_library':'admin_desk',{query,offset:start},s),[view,query,start].join('/'))
  const original=data&&'items'in data?data:undefined
  const admin=data&&'counts'in data?data:undefined
  function button(action:Task['action'],id:string,subject:string){
    return <button className="chip" onClick={()=>{job.clear();write('');set({id,action,subject})}}>{ops[action]}</button>
  }
  const rows=original?.items??(view==='reports'?admin?.reports:view==='history'?admin?.log:view==='notes'?admin?.notes:admin?.people)
  const more=original?start+original.items.length<original.matches:rows?.length===50
  const paginate=(start>0||more)&&<div className="row between page-actions">
    <button className="text-link" disabled={start===0||!rows} onClick={()=>move(Math.max(0,start-50))}><ChevronLeft/>Previous</button>
    {original&&!!rows?.length&&<small role="status">{start+1}–{start+rows.length} of {original.matches}</small>}
    <button className="text-link" disabled={!more} onClick={()=>move(start+50)}>Next<ChevronRight/></button>
  </div>
  return <div className="stack admin" ref={root}>
    {admin&&<div className="row metrics">
      <span><strong>{admin.counts.members}</strong>Users</span>
      <span><strong>{admin.counts.groups}</strong>Groups</span>
      <span><strong>{admin.counts.public}</strong>Public pins</span>
      <span><strong>{admin.counts.suspended}</strong>Suspended</span>
    </div>}
    <div className="scope-list" role="group" aria-label="Admin views">
      {(Object.keys(sections) as Section[]).map(k=><button key={k} aria-pressed={k===view} onClick={()=>{move(0);choose(k);search('')}}>{sections[k]}</button>)}
    </div>
    {view!=='reports'&&view!=='history'&&<SearchBox key={view} hint={view==='people'?'Find account':'Find note'} onSearch={q=>{search(q);move(0)}}/>}
    <Problem error={error} retry={refresh}/>
    {!data&&!error&&<Wait/>}
    {original&&<><h3 className="row"><ArchiveIcon size={19}/>{original.total} original notes</h3>
      <p className="hint">These pins have no recorded author. Only admins can view them. Owners have restored {original.claimed} of {original.owned} other pins.</p>
      {paginate}
      {original.items.map(n=><article key={n.id} className={chosen===n.id?'in-focus':undefined}>
        {n.title&&<strong>{n.title}</strong>}<p>{n.body}</p><small>{date(n.noted_at)}</small>
        <button className="text-link" aria-pressed={chosen===n.id} onClick={()=>{
          pick(n.id);show({lat:n.lat,lng:n.lng,name:'Archive · '+date(n.noted_at)})
        }}><LocateFixed/>{chosen===n.id?'On map':'View on map'}<small>{coords(n)}</small></button>
      </article>)}</>}
    {admin&&view==='people'&&admin.people.map(p=><Who key={p.id} person={p}>
      {p.id===me?<small>You</small>:button(p.suspended?'reinstate':'suspend',p.id,'@'+p.handle)}
    </Who>)}
    {admin&&view==='reports'&&admin.reports.map(r=><article key={r.id}>
      <div className="row between"><strong>{r.status==='open'?'Needs review':r.status==='hidden'?'Hidden':'Dismissed'}</strong><small>{date(r.submitted_at)}</small></div>
      <p>{r.reason}</p><small>Reported by {r.reporter?'@'+r.reporter.handle:'a former member'}</small>
      <blockquote><strong>{r.title}</strong><p>{r.body}</p><small>@{r.author.handle}</small></blockquote>
      <div className="row wrap">{r.status==='open'&&button('dismiss',r.id,r.title)}
        {button(r.hidden?'restore':'hide',r.note_id,r.title)}
      </div>
    </article>)}
    {admin&&view==='notes'&&admin.notes.map(n=><article key={n.id}>
      <strong>{n.title}</strong><p>{n.body}</p><small>@{n.author.handle} · {date(n.updated_at)}</small>
      <div>{button(n.hidden?'restore':'hide',n.id,n.title)}</div>
    </article>)}
    {admin&&view==='history'&&admin.log.map(l=><article key={l.id}>
      <div className="row between"><strong>{ops[l.action as Task['action']]??l.action}</strong><small>{date(l.created_at)}</small></div>
      <p>{l.reason}</p><small>{l.actor?'@'+l.actor.handle:'Former moderator'} · {l.subject.slice(0,8)}</small>
    </article>)}
    {rows&&!rows.length&&<Empty icon={<ShieldCheck/>} title={view==='reports'?'No reports':'No results'}/>}
    {!original&&paginate}
    {original&&original.items.length>10&&paginate}
    {task&&<Modal title={ops[task.action]} onClose={()=>set(undefined)}>
      <form className="stack" onSubmit={e=>{e.preventDefault();job.run(async()=>{
        await rpc('moderate',{id:task.id,action:task.action,reason});set(undefined);refresh();complete('Review saved')
      })}}>
        <p className="wrap-subject">{task.subject}</p>
        <Field title="Reason for the moderation log"><textarea rows={3} value={reason} minLength={3} maxLength={500} required onChange={e=>write(e.target.value)}/></Field>
        <Problem error={job.error}/>
        <button disabled={job.busy||reason.trim().length<3} className="action">{ops[task.action]}</button>
      </form>
    </Modal>}
  </div>
}
