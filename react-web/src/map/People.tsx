import {useState} from 'react'
import {ArrowLeft, Ban, BookOpen, Check, ChevronRight, DoorOpen, Pencil, Plus, Shield, Trash2, UserMinus, UserPlus, Users, UsersRound, X} from 'lucide-react'
import {Modal,Rail} from '../shared/ui'
import {accessNames,type Access,type Circle,type Person,type Member,type Relation} from './domain'
import {rpc,type Profile} from './remote'
import {Empty,Field,Problem,SearchBox,useJob,useLoad,Wait,Who,type ConfirmAction} from './parts'

type Props={account:Profile,complete:(msg:string)=>void,confirm:(a:ConfirmAction)=>void,
  seeNotes:(g:Circle)=>void,compose:(g:Circle)=>void}
const permissions:Access[]=['invite','friends','public']
function Friends({account,complete,confirm}:Props){
  const job=useJob()
  const [query,set]=useState('')
  const [search,find]=useState<Person[]>([])
  const [showBlock,openBlocked]=useState(false)
  const [inspecting,inspect]=useState('')
  const {relations,blocked,archive}=account
  const byId=(id:string)=>relations.find(p=>p.id===id)
  const act=async(action:string,person:Person)=>{
    await rpc('friend_action',{action,user:person.id})
    const copy:Record<string,string>={request:'Request sent',accept:'Friend added',remove:'Connection removed',block:'Account blocked',unblock:'Unblocked'}
    inspect('');set('');find([]);complete(copy[action])
  }
  const friend=(p:Person)=>{
    const state=byId(p.id)?.state
    const toggle=()=>inspect(inspecting===p.id?'':p.id)
    return <div key={p.id} className="person-row"><Who person={p}>
      {state==='friend'?<button className="chip" onClick={toggle} aria-expanded={inspecting===p.id}>Manage</button>:
        state==='inbound'?<>
          <button className="mini yes" disabled={job.busy} aria-label={'Accept '+p.label} onClick={()=>job.run(()=>act('accept',p))}><Check/></button>
          <button className="mini" disabled={job.busy} aria-label={'Decline '+p.label} onClick={()=>job.run(()=>act('remove',p))}><X/></button>
        </>:state==='outbound'?<button className="chip" disabled={job.busy} onClick={()=>job.run(()=>act('remove',p))}>Cancel request</button>:
          <button className="mini yes" aria-label={'Add '+p.label} disabled={job.busy} onClick={()=>job.run(()=>act('request',p))}><UserPlus/></button>}
      {state!=='friend'&&<button className="mini" aria-label={'Manage '+p.label} aria-expanded={inspecting===p.id} onClick={toggle}><ChevronRight/></button>}
    </Who>{inspecting===p.id&&<div className="row wrap options-line">
      {state==='friend'&&<button className="text-link" onClick={()=>confirm({title:'Remove friend?',info:'You and '+p.label+' will lose access to each other’s friends-only notes.',button:'Remove friend',go:()=>act('remove',p)})}><UserMinus/>Remove</button>}
      <button className="text-link danger-link" onClick={()=>confirm({title:'Block this person?',info:'This removes your connection and hides your notes from each other while signed in. Public notes remain visible when signed out.',button:'Block',danger:true,go:()=>act('block',p)})}><Ban/>Block</button>
    </div>}</div>
  }
  function section(state:Relation['state'],title:string){
    const items=relations.filter(r=>r.state===state)
    return !!items.length&&<section className="contacts"><h3>{title} <span>{items.length}</span></h3>{items.map(friend)}</section>
  }
  const prior=archive?.contacts.filter(p=>!byId(p.id))
  return <div className="stack">
    <SearchBox hint="Find by name or @username" initial={query} onSearch={s=>{
      const q=s.trim();set(q);find([]);inspect('')
      if(q.length>1)job.run(async()=>find(await rpc<Person[]>('search_people',{query:q})))
    }}/>
    <Problem error={job.error}/>
    {query?<section className="contacts"><h3>People</h3>{job.busy?<Wait/>:search.length?search.map(friend):<p className="hint">{query.length<2?'Enter at least two letters.':'No matching profiles.'}</p>}</section>:<>
      {section('inbound','Requests')}
      {!!prior?.length&&<section className="contacts"><h3>Earlier connections</h3>{prior.map(friend)}</section>}
      {section('friend','Friends')}
      {section('outbound','Sent requests')}
      {!relations.length&&!prior?.length&&<Empty icon={<Users/>} title="Find your people"><p>Search by name to send a request. You’ll share friends-only notes once they accept.</p></Empty>}
      {!!blocked.length&&<section className="contacts"><button className="text-link" onClick={()=>openBlocked(!showBlock)}>{showBlock?'Hide blocked accounts':'Blocked accounts ('+blocked.length+')'}</button>
        {showBlock&&blocked.map(p=><Who person={p} key={p.id}><button className="chip" onClick={()=>job.run(()=>act('unblock',p))}>Unblock</button></Who>)}</section>}
    </>}
  </div>
}
function EditGroup({group,close,saved}:{group?:Circle,close:()=>void,saved:(id:string)=>void}){
  const job=useJob()
  const [name,set]=useState(group?.name??''),[access,choose]=useState<Access>(group?.access??'invite')
  return <Modal title={group?'Edit group':'Create group'} onClose={close}>
    <form className="stack" onSubmit={e=>{e.preventDefault();job.run(async()=>{
      saved(await rpc<string>('group_action',{action:group?'edit':'create',group:group?.id,name,access}))
    })}}>
      <Field title="Group name"><input required minLength={2} maxLength={60} placeholder="Sunday walks" value={name} onChange={e=>set(e.target.value)}/></Field>
      <Field title="Who can join?"><select value={access} onChange={e=>choose(e.target.value as Access)}>
        {permissions.map(a=><option key={a} value={a}>{accessNames[a]}</option>)}</select></Field>
      <p className="hint">{access==='public'?'Anyone who signs in can find the group, join and read its shared pins.':access==='friends'?'The owner’s friends can join. Others need an invitation.':'Only people invited by an owner or admin can join.'} {group?'Existing members keep access.':''}</p>
      <Problem error={job.error}/>
      <button className="action" disabled={job.busy||name.trim().length<2}>{group?'Save changes':'Create group'}</button>
    </form>
  </Modal>
}
type GroupProps=Props&{group:Circle,back:()=>void,edit:()=>void}
function Group({group:g,account,complete,confirm,seeNotes,compose,back,edit}:GroupProps){
  const members=useLoad(s=>rpc<Member[]>('group_roster',{group:g.id},s),g.id)
  const job=useJob()
  const [manage,open]=useState('')
  const owner=g.role==='owner',admin=owner||g.role==='admin'
  const invite=account.relations.filter(r=>r.state==='friend'&&!members.data?.some(p=>p.id===r.id))
  const act=async(action:string,user?:string)=>{
    await rpc('group_action',{group:g.id,action,user})
    const labels:Record<string,string>={leave:'Left group',delete:'Group removed',remove:'Removed from group',invite:'Invitation sent',promote:'Admin added',demote:'Role updated'}
    if(['leave','delete'].includes(action))back()
    else {open('');members.refresh()}
    complete(labels[action])
  }
  return <div className="stack group-info">
    <div className="row between">
      <button className="text-link" onClick={back}><ArrowLeft/>All groups</button>
      {owner&&<button className="text-link" onClick={edit}><Pencil/>Edit group</button>}
    </div>
    <div><h2>{g.name}</h2><p className="hint">{accessNames[g.access]} · {g.count} {g.count===1?'member':'members'}</p></div>
    <div className="row"><button className="action ghost grow" onClick={()=>seeNotes(g)}><BookOpen/>Notes</button>
      <button className="action grow" onClick={()=>compose(g)}><Plus/>Add note</button></div>
    <Problem error={job.error}/><Problem error={members.error} retry={members.refresh}/>
    {members.data?<><section className="contacts"><h3>Members</h3>
      {members.data.map(m=>{
        const can=admin&&m.id!==account.person.id&&m.role!=='owner'&&(owner||m.role!=='admin')
        return <div key={m.id}>
          <Who person={m} detail={' · '+m.role}>
            {can&&<button className="chip" onClick={()=>open(m.id===manage?'':m.id)}>{m.id===manage?'Close':'Manage'}</button>}
          </Who>
          {can&&m.id===manage&&<div className="row wrap options-line">
            {owner&&m.role!=='invited'&&<button className="text-link" onClick={()=>confirm({
              title:m.role==='admin'?'Remove admin role?':'Make group admin?',info:m.role==='admin'?m.label+' will stay a member.':m.label+' will be able to invite friends and remove members.',
              button:'Change role',go:()=>act(m.role==='admin'?'demote':'promote',m.id)})}><Shield/>{m.role==='admin'?'Remove admin':'Make admin'}</button>}
            <button className="text-link danger-link" onClick={()=>confirm({title:'Remove from group?',info:'This removes access to group pins. Their own group pins become private.',button:'Remove',danger:true,go:()=>act('remove',m.id)})}><UserMinus/>Remove</button>
          </div>}
        </div>
      })}
    </section>
    {admin&&<section className="contacts"><h3>Invite friends</h3>{invite.length?invite.map(p=><Who key={p.id} person={p}>
      <button className="chip" disabled={job.busy} onClick={()=>job.run(()=>act('invite',p.id))}>Invite</button>
    </Who>):<p className="hint">New friends who aren’t in the group will appear here.</p>}</section>}
    </>:!members.error&&<Wait/>}
    <button className="text-link danger-link" onClick={()=>confirm({title:owner?'Delete group?':'Leave group?',info:owner?'The group will close for everyone. Each person’s notes return to their private collection.':'You’ll lose access to shared pins. Your own group pins become private.',button:owner?'Delete group':'Leave group',danger:true,go:()=>act(owner?'delete':'leave')})}>
      {owner?<Trash2/>:<DoorOpen/>}{owner?'Delete group':'Leave group'}
    </button>
  </div>
}
function Groups(props:Props){
  const {account,complete}=props
  const [chosen,select]=useState(''),[edit,open]=useState(false),[query,search]=useState('')
  const job=useJob()
  const curr=account.groups.find(g=>g.id===chosen)
  const invited=account.groups.filter(g=>g.role==='invited'),joined=account.groups.filter(g=>g.role!=='invited')
  const found=useLoad(s=>rpc<Circle[]>('search_groups',{query},s),query+':'+account.groups.map(g=>g.id).join())
  function enter(g:Circle,decline=false){
    job.run(async()=>{
      await rpc('group_action',{group:g.id,action:decline?'leave':'join'})
      complete(decline?'Invitation declined':'Joined '+g.name)
      if(!decline)select(g.id)
    })
  }
  function item(g:Circle){
    const aside=<><span className="group-mark"><UsersRound size={19}/></span><span className="grow"><strong>{g.name}</strong><small>{g.count} {g.count===1?'member':'members'} · {g.role==='invited'?'From @'+g.owner.handle:accessNames[g.access]}</small></span></>
    return g.role&&g.role!=='invited'?<button className="group-line row" key={g.id} onClick={()=>select(g.id)}>{aside}<ChevronRight size={18}/></button>:
      <div key={g.id} className="row group-line">{aside}<button className="chip" onClick={()=>enter(g)} disabled={job.busy}>Join</button>
        {g.role==='invited'&&<button className="mini" onClick={()=>enter(g,true)} aria-label="Decline invitation"><X/></button>}</div>
  }
  return <>{curr&&curr.role!=='invited'?<Group {...props} group={curr} back={()=>select('')} edit={()=>open(true)}/>:<div className="stack">
    <button className="action ghost" onClick={()=>open(true)}><Plus/>Create a group</button>
    <Problem error={job.error}/>
    {!!invited.length&&<section className="contacts"><h3>Invitations</h3>{invited.map(item)}</section>}
    {!!joined.length&&<section className="contacts"><h3>My groups</h3>{joined.map(item)}</section>}
    <section className="contacts">
      <h3>Discover</h3><SearchBox hint="Search groups" initial={query} onSearch={search}/>
      <Problem error={found.error} retry={found.refresh}/>
      {found.data?found.data.length?found.data.map(item):<Empty icon={<UsersRound/>} title={query?'No matching groups':'No other groups to join'}><p>Create one and invite friends to share pins.</p></Empty>:!found.error&&<Wait/>}
    </section>
  </div>}
  {edit&&<EditGroup group={curr} close={()=>open(false)} saved={id=>{open(false);select(id);complete(curr?'Group updated':'Group created')}}/>}
  </>
}
export function People(props:Props){
  const [tab,set]=useState<'friends'|'groups'>('friends')
  return <div className="people stack">
    <Rail<'friends'|'groups'> label="Connections" value={tab} onChange={set} options={[
      {id:'friends',text:'Friends',icon:<Users/>,count:props.account.relations.filter(p=>p.state==='inbound').length},
      {id:'groups',text:'Groups',icon:<UsersRound/>,count:props.account.groups.filter(g=>g.role==='invited').length}
    ]}/>
    {tab==='friends'?<Friends {...props}/>:<Groups {...props}/>}
  </div>
}
