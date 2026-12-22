import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import type {User} from '@supabase/supabase-js'
import {ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Crosshair, Layers, LocateFixed, MapIcon, MapPin, Minus, Moon, NotebookText, Plus, RotateCw, Search, Sun, UsersRound, X} from 'lucide-react'
import {Brand, Rail} from '../shared/ui'
import {links} from '../shared/urls'
import {coords,defaultPlace,distance,newDraft,requestedPlace,uuid,lookup,rememberPlace,type Circle,type Composer,type Coord,type Note,type Place,type Scope,type Theme} from './domain'
import {auth,authFragment,authQuery,findPlace,listNotes,message,profile,type Profile} from './remote'
import {Atlas} from './Atlas'
import {useDeviceLocation} from './useDeviceLocation'
import type {Driver} from './graphics'
import {Auth,type Gate} from './Auth'
import {Avatar,Confirm,Empty,NoteTile,Problem,Toast,useLoad,Wait,type ConfirmAction} from './parts'
import {baseView,ComposerDialog,Detail,Library,PlaceCard,ReportDialog,Share,type NoteView} from './Notes'
import {People} from './People'
import {AccountPanel,EditProfile} from './Account'
import {Admin} from './Admin'
import './map.css'

type Area='map'|'notes'|'people'|'account'|'admin'|'search'|'stack'|'layers'
type Intent='write'|'people'|'notes'|'open'|'account'
type Popup='profile'|'compose'|'share'|'report'|{share:Place}
type Selection=Place|'device'|undefined
const initialPlace=requestedPlace(location.search,location.hash)
const deepLink=uuid(authQuery.get('note'))
const authMessage=authQuery.get('error')||authFragment.get('error')
const scopes={notes:'Notes',people:'People',account:'Account',admin:'Admin controls',layers:'Map style',search:'Places',stack:'At this pin',map:'Map'}
const stored='geonotes:next'
const compactMap=matchMedia('(max-width:760px) and (max-height:580px)')
function continuation():{what:Intent,point?:Place,id?:string}|null{
  try{
    const item=JSON.parse(sessionStorage.getItem(stored)??'null')
    sessionStorage.removeItem(stored)
    if(!item||Date.now()-item.time>900000||!['write','account','people','notes','open'].includes(item.what))return null
    return item
  }catch{return null}
}
const pending=continuation()
const origin=pending?.point||initialPlace||defaultPlace

function App(){
  const driver=useRef<Driver|null>(null)
  const [center,setCenter]=useState<Coord>(origin),[zoom,setZoom]=useState(14)
  const [theme,setTheme]=useState<Theme>('night'),[radius,setRadius]=useState(15)
  const [area,panel]=useState<Area>('map')
  const [selection,mark]=useState<Selection>(deepLink?undefined:origin)
  const [noteId,selectId]=useState<string|null>(deepLink||uuid(pending?.id??null))
  const [previous,back]=useState<Area>('map')
  const [user,setUser]=useState<User|null>()
  const [who,setWho]=useState<Profile>()
  const account=user?.id===who?.person.id?who:undefined
  const [accountError,failAccount]=useState('')
  const [attempt,reloadAccount]=useState(0),[revision,reloadMap]=useState(0)
  const [view,change]=useState<NoteView>(baseView)
  const [stack,showStack]=useState<string[]>([])
  const [gate,authMode]=useState<Gate|undefined>(authQuery.has('signin')?'login':authQuery.has('signup')?'signup':undefined)
  const [intent,ask]=useState<Intent|undefined>(pending?.what)
  const [popup,dialog]=useState<Popup>()
  const [draft,setDraft]=useState<Composer>()
  const [moving,move]=useState(false)
  const [confirmation,confirm]=useState<ConfirmAction>()
  const [toast,notify]=useState(''),[warning,warn]=useState(authMessage?'Sign-in didn’t finish. Try again in this browser.':'')
  const [term,type]=useState(''),[places,results]=useState<Place[]>([]),[searching,searchState]=useState(false),[findError,failed]=useState('')
  const [recent,remember]=useState<Place[]>([])
  const priorSpot=useRef<Selection>(undefined)
  const input=lookup(term,links.map)
  const searchController=useRef<AbortController|null>(null)
  const {fix,locating,locate,cancel}=useDeviceLocation()
  const initialFocus=useRef(!pending&&!initialPlace&&!deepLink&&!location.search&&!location.hash)
  const searchField=useRef<HTMLInputElement>(null)
  const restored=useRef(false)
  const started=useRef('')
  const viewer=useRef<string|undefined>(undefined)
  const toastTimer=useRef<number|undefined>(undefined)
  const [dim,setDim]=useState(false)
  const [legend,showLegend]=useState(true)
  function toastBox(copy:string){
    notify(copy);clearTimeout(toastTimer.current)
    toastTimer.current=window.setTimeout(()=>notify(''),3300)
  }
  function refresh(copy?:string){
    failAccount('');reloadAccount(i=>i+1);reloadMap(i=>i+1)
    if(copy)toastBox(copy)
  }
  useEffect(()=>{
    const {data:{subscription}}=auth.onAuthStateChange((ev,session)=>{
      const next=session?.user??null
      if(ev==='INITIAL_SESSION'){
        if(authQuery.has('code')&&!next)warn('The sign-in link couldn’t be verified. Try again in this browser.')
        if(authQuery.has('code')||authMessage||authQuery.has('signin')||authQuery.has('signup')||authFragment.has('access_token')){
          history.replaceState(null,'',location.pathname+(deepLink?'?note='+deepLink:''))
        }
      }
      if(viewer.current!==next?.id){
        remember([]);priorSpot.current=undefined
        setWho(undefined);failAccount('');started.current='';setDraft(undefined);move(false);dialog(undefined);confirm(undefined)
        if(viewer.current){history.replaceState(null,'',location.pathname);panel('map');selectId(null);mark(undefined);setCenter(defaultPlace);driver.current?.go(defaultPlace,14);change(baseView);setRadius(15);setTheme('night');type('');results([])}
        viewer.current=next?.id
      }
      setUser(next)
      if(ev==='PASSWORD_RECOVERY'){authMode('reset');ask(undefined)}
      else if(next)authMode(prev=>prev==='reset'?prev:undefined)
      if(ev==='SIGNED_OUT'){ask(undefined);authMode(undefined)}
    })
    return ()=>subscription.unsubscribe()
  },[])
  useEffect(()=>{
    if(!user?.id)return
    let cancelled=false
    profile().then(data=>{
      if(cancelled||data.person.id!==user.id)return
      setWho(data);failAccount('')
      if(started.current!==user.id){
        started.current=user.id
        setTheme(data.person.theme);setRadius(data.person.radius)
        if(!data.person.ready)dialog('profile')
        else if(!pending&&!deepLink&&data.archive&&!data.archive.linked)panel('account')
      }else if(!who||data.person.theme!==who.person.theme||data.person.radius!==who.person.radius){
        setTheme(data.person.theme);setRadius(data.person.radius)
      }
    }).catch(e=>{if(!cancelled){failAccount(message(e));setWho(undefined)}})
    return ()=>{cancelled=true}
  },[user?.id,attempt])
  useEffect(()=>{
    const resume=()=>{if(!document.hidden)refresh()}
    const timer=window.setInterval(resume,60000)
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('online',resume)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume)}
  },[])
  useEffect(()=>{
    if(!account?.person.ready||gate||!intent)return
    ask(undefined)
    if(intent==='write')compose()
    else if(intent!=='open')navigate(intent)
  },[account?.person.ready,gate,intent])
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open]'))return
      if(moving)cancelMove()
      else if(noteId)closeNote()
      else if(area==='search')leaveSearch()
      else dismiss()
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  })
  const locationKey=view.scope==='nearby'||view.scope==='public'?coords(center):''
  const list=useLoad(s=>user===undefined?Promise.resolve([]):listNotes(center,view.scope,radius,view.query,view.offset,view.group,undefined,s),
    JSON.stringify([user===undefined?'boot':user?.id,locationKey,radius,view,revision]))
  const detail=useLoad(s=>noteId&&user!==undefined?listNotes(center,'one',radius,'',0,undefined,noteId,s):Promise.resolve([]),
    JSON.stringify([noteId,user===undefined?'boot':user?.id,revision]))
  const note=detail.data?.[0]
  const items=list.data??[]
  const pins=note&&!items.some(n=>n.id===note.id)?[...items,note]:items
  const units=account?.person.units??'km'
  const spot:Place|undefined=selection==='device'?
    fix&&{lat:fix.lat,lng:fix.lng,name:'',detail:fix.accuracy>0?'Estimated accuracy '+distance(fix.accuracy,units):undefined}:selection
  const openArea=!!noteId||area!=='map'||!!spot&&!moving
  const atCenter=():Place=>({...center,name:''})
  function fly(p:Coord,z:number=zoom){setCenter({lat:p.lat,lng:p.lng});setZoom(z);driver.current?.go(p,z)}
  function takeControl(){
    initialFocus.current=false
    cancel()
  }
  useEffect(()=>{
    if(!fix||!initialFocus.current)return
    initialFocus.current=false
    if(area!=='map'||gate||popup||noteId||moving)return
    mark(undefined)
    fly(fix,15)
  },[fix])
  function onMove(p:Coord,z:number){
    setCenter(cur=>coords(cur)===coords(p)?cur:p)
    setZoom(z)
    if(moving)mark({...p,name:''})
  }
  useEffect(()=>{
    if(note&&!restored.current){
      restored.current=true;fly(note,Math.max(zoom,15))
    }
  },[note?.id])
  useEffect(()=>{
    if(area==='search')searchField.current?.focus()
    if(openArea)document.querySelector('.info-scroll')?.scrollTo(0,0)
  },[area,noteId,view.scope,view.offset,area==='map'?spot?.name:undefined])
  function clearLink(){if(location.search||location.hash)history.replaceState(null,'',location.pathname)}
  function dismiss(){
    panel('map');selectId(null);mark(undefined);warn('');clearLink();setDim(false)
    searchController.current?.abort();searchState(false)
  }
  function navigate(next:Area){
    if(moving)cancelMove()
    if(area==='search'&&next!=='search'){
      searchController.current?.abort()
      searchState(false);type('');results([]);failed('')
    }
    if(next==='people'||next==='account'){
      if(!ready(next))return
    }
    if(next==='notes'&&!user)change(baseView)
    selectId(null);clearLink();mark(undefined);setDim(false);warn('');panel(next)
    if(next==='people'||next==='account'||next==='admin')reloadAccount(v=>v+1)
  }
  function ready(what:Intent){
    if(!user){ask(what);authMode('login');return false}
    if(!account){warn(accountError||'Your account is loading. Try again in a moment.');return false}
    if(!account.person.ready){ask(what);dialog('profile');return false}
    return true
  }
  function compose(group?:Circle){
    if(!ready('write'))return
    const p=spot??atCenter()
    const next=newDraft(p,group?.id)
    setDraft(next);dialog('compose')
  }
  function startEditing(next:Composer){setDraft(next);dialog('compose')}
  function cancelMove(){
    move(false)
    if(draft){fly(draft);mark({...draft,name:draft.place});dialog('compose')}
  }
  function pick(p:Coord,name=''){
    const point={lat:Math.max(-90,Math.min(90,p.lat)),lng:Math.max(-180,Math.min(180,p.lng)),name}
    if(moving){fly(point);mark(point);return}
    dismiss();mark(point);fly(point)
  }
  function showNote(n:Note){
    back(area);selectId(n.id);mark(undefined);setDim(false);restored.current=true;fly(n,Math.max(zoom,14))
    history.replaceState(null,'','?note='+n.id)
  }
  function closeNote(){selectId(null);clearLink();panel(previous);setDim(false)}
  function showNotes(scope:Scope,g?:Circle){change({...baseView,scope,group:g?.id});navigate('notes')}
  // Leave room for the dot above the bottom sheet on short or rotated phones.
  useEffect(()=>{
    if(selection!=='device')return
    const fit=()=>setDim(compactMap.matches)
    compactMap.addEventListener('change',fit)
    return ()=>compactMap.removeEventListener('change',fit)
  },[selection])
  function findMe(){
    initialFocus.current=false
    warn('')
    locate(point=>{
      dismiss();type('');results([]);failed('');priorSpot.current=undefined
      searchField.current?.blur()
      setDim(compactMap.matches)
      mark('device')
      fly(point,Math.max(zoom,16))
    },warn)
  }
  function enterSearch(){
    if(area==='search'||moving)return
    priorSpot.current=area==='map'&&!noteId?selection:undefined
    navigate('search')
    failed('')
  }
  function leaveSearch(){
    dismiss();type('');results([]);failed('')
    if(priorSpot.current==='device')setDim(compactMap.matches)
    mark(priorSpot.current);priorSpot.current=undefined
    searchField.current?.blur()
  }
  function choosePlace(p:Place,fromSearch=true){
    if(fromSearch)remember(current=>rememberPlace(current,p))
    dismiss();type('');results([]);failed('');mark(p);fly(p,15)
    searchField.current?.blur()
  }
  function moveResult(delta:number){
    const options=Array.from(document.querySelectorAll<HTMLButtonElement>('.search-hits button.result'))
    const current=options.findIndex(el=>el===document.activeElement)
    const next=current+delta
    if(next<0)searchField.current?.focus()
    else options[next]?.focus()
  }
  async function search(){
    searchController.current?.abort()
    if('place' in input){choosePlace(input.place);return}
    if('error' in input||!input.query)return
    const c=new AbortController();searchController.current=c
    enterSearch();searchState(true);failed('');results([])
    try{
      const places=await findPlace(term,c.signal)
      if(!c.signal.aborted){results(places);if(!places.length)failed('No matches. Try a different name or use coordinates.')}
    }catch(e){if(!c.signal.aborted)failed(message(e))}
    finally{if(!c.signal.aborted)searchState(false)}
  }
  function showArchive(point?:Place){
    mark(point)
    if(!point)return
    fly(point,16)
    if(window.matchMedia('(max-width:760px)').matches)setDim(true)
  }
  function saveIntent(){try{sessionStorage.setItem(stored,JSON.stringify({what:intent??(noteId?'open':'account'),point:spot??atCenter(),id:noteId,time:Date.now()}))}catch{/* Private browsing may discard an in-progress selection. */}}
  function afterProfile(){
    dialog(undefined)
    if(!intent&&!account?.person.ready){panel('account');mark(undefined)}
    refresh('Profile saved')
  }
  const selected=area==='people'?'people':area==='notes'?'notes':'map'
  const badges=account?account.relations.filter(p=>p.state==='inbound').length+account.groups.filter(g=>g.role==='invited').length:0
  const searchBox=<form onSubmit={e=>{e.preventDefault();search()}} className="place-search row" role="search" aria-label="Map places">
    <button type="submit" aria-label="Find a place" disabled={!term.trim()}><Search size={20}/></button>
    <input ref={searchField} type="text" aria-label="Search places" autoComplete="off" placeholder="Places, coordinates or links" maxLength={2048} value={term}
      enterKeyHint="search" onFocus={enterSearch}
      onKeyDown={e=>{if(e.key==='ArrowDown'&&area==='search'){e.preventDefault();moveResult(1)}}}
      onChange={e=>{searchController.current?.abort();searchState(false);type(e.target.value);failed('');results([])}}/>
    {(term||area==='search')&&<button type="button" aria-label="Clear place search" onClick={()=>{if(!term)return leaveSearch()
        searchController.current?.abort();searchState(false);type('');results([]);failed('');searchField.current?.focus()}}><X size={18}/></button>}
  </form>
  function placeResult(p:Place,i:number){
    return <button key={p.name+i} className="row result" onClick={()=>choosePlace(p)}>
      <span className="mini"><MapPin/></span><span className="grow"><strong>{p.name||coords(p)}</strong><small>{p.detail||coords(p)}</small></span><ChevronRight size={16}/>
    </button>
  }
  const hidePopup=()=>dialog(undefined)
  const waiting=!list.error&&!list.data||user===undefined
  const onDevice=selection==='device'&&area==='map'&&!noteId
  const panelTitle=onDevice?'My location':noteId?(previous==='notes'?'Back to notes':previous==='stack'?'Back to pin':'Note'):spot&&area==='map'?'Selected place':scopes[area]
  const showBack=noteId&&(previous==='notes'||previous==='stack')||area==='admin'
  const popupOpen=gate||popup||confirmation
  return <main onPointerDownCapture={takeControl} onWheelCapture={takeControl} onKeyDownCapture={takeControl}
    className={'geo-app theme-'+theme+(openArea?' panel-open':'')+(dim?' minimised':'')+(moving?' repositioning':'')+(area==='search'?' looking':'')}>
    <h1 className="sr-only">GeoNotes map</h1>
    <Atlas control={driver} center={center} zoom={zoom} theme={theme} notes={pins} selected={noteId??undefined} me={user?.id} cursor={selection==='device'?undefined:spot} position={fix} moved={onMove} pick={pick}
      open={all=>{
        if(moving)return
        if(all.length===1)showNote(all[0])
        else{dismiss();showStack(all.map(n=>n.id));panel('stack')}
      }}/>
    <div className="map-bar">
      <div className="map-brand row"><Brand/>{searchBox}</div>
      <Rail<'map'|'notes'|'people'> label="GeoNotes sections" extra="main-nav" value={selected} onChange={next=>navigate(next)}
        options={[{id:'map',text:'Map',icon:<MapIcon/>},{id:'notes',text:'Notes',icon:<NotebookText/>},{id:'people',text:'People',icon:<UsersRound/>,count:badges}]}/>
      <div className="session">
        {user===undefined?<span className="loading-dot"/>:account?<button className="account-button row" aria-label="My account" onClick={()=>navigate('account')}>
          <Avatar person={account.person} size={36}/><span className="account-name">{account.person.label}</span>
          {!!account.counts.reports&&<b className="count">{account.counts.reports}</b>}
        </button>:user?<button className="action ghost" onClick={()=>accountError?auth.signOut({scope:'local'}):refresh()}>{accountError?'Sign out':'Loading…'}</button>:
          <button className="action sign-in" onClick={()=>{authMode('login');ask(undefined)}}>Sign in <ArrowRight/></button>}
      </div>
    </div>
    <nav className="map-tools" aria-label="Map controls">
      <div className="zoom-block">
        <button type="button" className="map-tool" aria-label="Zoom in" onClick={()=>driver.current?.zoomBy(1)}><Plus/></button>
        <button type="button" className="map-tool" aria-label="Zoom out" onClick={()=>driver.current?.zoomBy(-1)}><Minus/></button>
      </div>
      <button className="map-tool" aria-label="Map layers" onClick={()=>area==='layers'?dismiss():navigate('layers')}><Layers/></button>
      <button className={'map-tool'+(fix?' has-location':'')} aria-label="Locate me" title="My location" aria-busy={locating} onClick={findMe} disabled={locating}>
        {locating?<RotateCw className="spinning"/>:<LocateFixed/>}
      </button>
    </nav>
    {!moving&&(!openArea||area==='notes'&&!noteId)&&<div className="map-main">
      <button className="action add" onClick={()=>compose(area==='notes'&&view.group?account?.groups.find(g=>g.id===view.group):undefined)} aria-label="New note">
        <Plus/><span>New note</span>
      </button>
    </div>}
    {!openArea&&!moving&&<div className="map-status row">
      <button className="sight" onClick={()=>showNotes(view.scope)}><span className="pulse"/>
        {waiting?'Finding pins…':list.error?'Reload notes':items.length?items.length+(items.length===1?' note':' notes'):'No notes'}
        {view.scope==='nearby'||view.scope==='public'?' within '+distance(1000*radius,units):' in view'}<ChevronRight size={15}/></button>
    </div>}
    {!openArea&&!moving&&legend&&<div className="legend row" aria-label="Pin colours">
      {[['mint','You'],['blue','Friends'],['peach','Groups'],['pink','Public']].map(([c,label])=><span key={c}><i style={{backgroundColor:'var(--'+c+')'}}/>{label}</span>)}
      <button aria-label="Hide legend" onClick={()=>showLegend(false)}><X size={14}/></button>
    </div>}
    {openArea&&!moving&&<aside className={'map-panel panel-'+(noteId?'note':area)+(onDevice?' device-panel':'')} aria-label={panelTitle}>
      <div className="panel-head row">
        {showBack&&<button className="mini" aria-label="Back" onClick={()=>noteId?closeNote():navigate('account')}><ChevronLeft/></button>}
        <button className="minimise grow" type="button" onClick={()=>setDim(!dim)} aria-expanded={!dim} aria-label={dim?'Expand panel':'Collapse panel'}><i/><span>{dim?(note?.title||spot?.name||panelTitle):panelTitle}</span></button>
        <button className="mini" aria-label="Close panel" onClick={area==='search'?leaveSearch:dismiss}><X/></button>
      </div>
      <div className="info-scroll" hidden={dim}>
        {!note&&!(area==='map'&&spot)&&<h2 className="sr-only">{panelTitle}</h2>}
        {noteId?(detail.error?<Problem error={detail.error} retry={detail.refresh}/>:!detail.data||user===undefined?<Wait/>:note?
          <Detail n={note} account={account} edit={startEditing} share={()=>dialog('share')} report={()=>dialog('report')} confirm={confirm} askLogin={()=>ready('open')}
            finish={(msg,action)=>{if(action==='trash'||action==='restore')closeNote();refresh(msg)}}/>:
          <Empty title="Note unavailable"><p>{user?'The owner may have changed access or removed it.':'If this pin was shared with you, sign in to see it.'}</p>
            {!user&&<button className="action" onClick={()=>ready('open')}>Sign in</button>}</Empty>):
          area==='map'&&spot?<PlaceCard p={spot} current={selection==='device'} write={()=>compose()} share={()=>dialog({share:spot})}/>:
          area==='search'?<div className="stack search-hits" onKeyDown={e=>{
            if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();moveResult(e.key==='ArrowDown'?1:-1)}
          }}>
            {searching?<Wait label="Searching places…"/>:findError?<Problem error={findError} retry={search}/>:
              'error' in input?<p className="lookup-warning" role="status">{input.error}</p>:
              'place' in input?placeResult(input.place,0):
              places.length?places.map(placeResult):
              input.query?<button className="row result" onClick={search}><Search size={19}/><strong>Search for “{term}”</strong></button>:
              <>
                <button className="row result" onClick={findMe} disabled={locating}>{locating?<RotateCw className="spinning" size={19}/>:<LocateFixed size={19}/>}My location</button>
                <button className="row result" onClick={()=>choosePlace(atCenter(),false)}><Crosshair size={19}/><span className="grow">Map centre<small>{coords(center)}</small></span></button>
                {recent.length>0&&<>
                  <div className="recent-row row between"><strong>Recent in this tab</strong><button className="text-link" onClick={()=>remember([])}>Clear recent</button></div>
                  {recent.map(placeResult)}
                </>}
              </>}
          </div>:
          area==='layers'?<div className="stack layer-select">
            <Rail<Theme> value={theme} label="Map style" options={[{id:'night',text:'Night',icon:<Moon/>},{id:'day',text:'Day',icon:<Sun/>}]} onChange={setTheme}/>
            <label className="row between">Pin legend<input type="checkbox" checked={legend} onChange={e=>showLegend(e.target.checked)}/></label>
            <button className="text-link" onClick={dismiss}>Back to map <ArrowRight/></button>
          </div>:
          area==='stack'?<div className="note-cards">{items.filter(n=>stack.includes(n.id)).map(n=><NoteTile key={n.id} n={n} open={()=>showNote(n)} me={account?.person.id} unit={units}/>)}</div>:
          area==='notes'?<Library view={view} set={change} notes={list.data} loading={waiting} error={list.error} retry={list.refresh} select={showNote} write={()=>compose(view.group?account?.groups.find(g=>g.id===view.group):undefined)}
            profile={account} units={units} radius={radius} changeRadius={n=>{setRadius(n);change({...view,offset:0})}} login={()=>ready('notes')} locate={findMe}/>:
          account&&area==='people'?<People account={account} complete={refresh} confirm={confirm} seeNotes={g=>showNotes('groups',g)} compose={g=>{dismiss();compose(g)}}/>:
          account&&area==='account'?<AccountPanel profile={account} email={user?.email??''} theme={theme} radius={radius} complete={refresh} loc={center} logout={()=>{dismiss();toastBox('Signed out')}}
            view={showNotes} admin={()=>navigate('admin')} edit={()=>dialog('profile')} password={()=>authMode('reset')} confirm={confirm}/>:
          account?.person.admin&&area==='admin'?<Admin me={account.person.id} complete={refresh} show={showArchive}/>:accountError?<Problem error={accountError} retry={()=>refresh()}/>:<Wait/>}
      </div>
    </aside>}
    {moving&&draft&&<div className="move-sheet row">
      <button className="mini" aria-label="Cancel move" onClick={cancelMove}><ArrowLeft/></button>
      <div className="grow"><strong>Tap the map or pan</strong><small>{coords(spot??center)}</small></div>
      <button className="action" onClick={()=>{const p=spot??atCenter();setDraft({...draft,place:p.name,lat:p.lat,lng:p.lng});move(false);dialog('compose')}}>Use pin</button>
    </div>}
    {(warning||accountError)&&!popupOpen&&<div className="app-warning row">
      <Problem error={warning||accountError} retry={accountError?()=>refresh():undefined}/>
      <button className="mini" aria-label="Dismiss" onClick={()=>{warn('');failAccount('')}}><X/></button></div>}
    {toast&&!popupOpen&&<Toast key={toast} text={toast}/>}
    {gate&&<Auth initial={gate} close={()=>{authMode(undefined);ask(undefined)}} onSuccess={()=>{authMode(undefined);refresh(gate==='reset'?'Password updated':'Signed in')}} beforeGoogle={saveIntent}
      reason={intent==='write'?'Sign in to keep this pin and choose who sees it.':intent==='people'?'Sign in to find friends and share a group map.':undefined}/>}
    {!gate&&account&&popup==='profile'&&<EditProfile me={account.person} close={()=>{hidePopup();ask(undefined)}} complete={afterProfile} onboarding={!account.person.ready}/>}
    {account&&popup==='compose'&&draft&&<ComposerDialog draft={draft} account={account} change={setDraft}
      close={()=>{
        if(!draft.title&&!draft.body&&!draft.id){hidePopup();setDraft(undefined);return}
        confirm({title:'Discard changes?',info:'Your unsaved changes will be lost.',button:'Discard',danger:true,go:async()=>{hidePopup();setDraft(undefined)}})
      }} move={()=>{hidePopup();move(true);mark({...draft,name:draft.place});fly(draft)}} saved={id=>{
        setDraft(undefined);hidePopup();mark(undefined);back('notes');panel('map');change({...baseView,scope:'mine'})
        restored.current=false;selectId(id);history.replaceState(null,'','?note='+id);refresh('Note saved')
      }}/>}
    {popup==='report'&&note&&<ReportDialog n={note} close={hidePopup} submitted={()=>{hidePopup();refresh('Report sent')}}/>}
    {popup==='share'&&note&&<Share note={note} close={hidePopup}/>}
    {typeof popup==='object'&&<Share place={popup.share} close={hidePopup}/>}
    {confirmation&&<Confirm action={confirmation} close={()=>confirm(undefined)}/>}
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
