import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Lightbulb, Play, RotateCcw, SkipForward, Undo2, Volume2, VolumeX } from 'lucide-react'
import { CopyButton, Modal } from '../shared/ui'
import { fresh, lines, restore, ride, souvenir, turn, type Save, type Trip } from '../art/metro'
import { chime, enableAudio } from '../art/sound'
import { Yard } from './yard'
import './metro.css'

const key='uj.last-metro.v1'
let inSession:Save|undefined
function load():Save{
  if(inSession)return inSession
  try{return restore(localStorage.getItem(key))}catch{return restore(null)}
}
function remember(value:Save){
  inSession=value
  try{localStorage.setItem(key,JSON.stringify(value))}catch{/* The tab still remembers the route. */}
}

function MetroSprite(){
  return <svg viewBox="-78 0 162 46" className="metro-sprite" aria-hidden="true" shapeRendering="crispEdges">
    {[true,false].map(rear=><g key={String(rear)} transform={rear?'translate(4 0) scale(-1 1)':undefined}>
      <path fill="var(--bg)" d="M7 2H61V6H68V11H73V17H78V24H82V38H75V42H9V39H2V6H7Z"/>
      <path fill="var(--text)" d="M7 5H61V8H67V12H72V18H76V25H79V35H69V38H6Z"/>
      <path fill="var(--ink)" d="M7 8H64V12H69V18H73V25H76V31H7Z"/>
      <path fill="var(--bg)" d="M10 12H20V23H10ZM23 12H33V23H23ZM36 12H46V23H36ZM53 12H67V16H71V23H53Z"/>
      <path fill="var(--blue)" d="M12 13H19V20H12ZM25 13H32V20H25ZM38 13H45V20H38ZM55 13H62V17H55Z"/>
      <path fill="var(--mint)" d="M6 26H67V30H6Z"/><path fill={rear?'var(--rose)':'var(--butter)'} d="M71 26H79V30H71Z"/>
      <path fill="var(--surface1)" d="M13 37H24V43H13ZM51 37H62V43H51Z"/>
    </g>)}
  </svg>
}

function Ticket({ticket,again,back}:{ticket:number[][],again:()=>void,back?:()=>void}){
  const handle=souvenir(ticket)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{heading.current?.focus()},[])
  if(!handle)return null
  return <div className="souvenir">
    <div className="ticket">
      <div className="ticket-art"><MetroSprite/></div>
      <div className="ticket-paper">
        <div className="ticket-stops">{lines.map(l=><span key={l.name}><Check/>{l.name}</span>)}</div>
        <h3 tabIndex={-1} ref={heading}>You made the last metro!</h3>
        <p>Three lines, nine stops. If you say hi, tell me which bend got you.</p>
        <div className="ticket-stub">
          <span>Find me on Instagram</span>
          <a href={'https://www.instagram.com/'+handle+'/'} target="_blank" rel="noreferrer">@{handle} <ArrowUpRight/></a>
          <CopyButton label="Copy handle" text={handle}/>
        </div>
      </div>
    </div>
    {back?<button className="text-link" onClick={back}>Back to your route <ArrowRight/></button>:
      <button className="text-link" onClick={again}><RotateCcw/> Replay with shuffled tracks</button>}
  </div>
}

function Level({save,advance,audio,toggle}:{save:Save,advance:(value:Save)=>void,audio:boolean,toggle:(on:boolean)=>void}){
  const [run,setRun]=useState(save.run)
  const index=run.clears.length,line=lines[index],last=index===lines.length-1
  const [history,change]=useState<number[][]>([])
  const [hint,reveal]=useState(false)
  const [trip,setTrip]=useState<Trip|null>(null)
  const [running,setRunning]=useState(false)
  const panel=useRef<HTMLDivElement>(null)
  const [ticketOpen,showTicket]=useState(false)
  const [muted,unavailable]=useState(false)
  const [next,ready]=useState<Save>()
  const busy=running||!!next
  useEffect(()=>{
    if(index)panel.current?.focus({preventScroll:true})
  },[index])
  function update(tiles:number[],undo=false){
    if(busy||run.tiles===tiles)return
    if(audio)chime('tile')
    change(past=>undo?past.slice(0,-1):[...past.slice(-199),run.tiles])
    setTrip(null)
    const edited={...run,tiles}
    setRun(edited)
    remember({run:edited,ticket:save.ticket})
  }
  function depart(){
    if(busy)return
    if(audio)chime('depart')
    reveal(false)
    setTrip(ride(line,run.tiles))
    setRunning(true)
  }
  function arrive(){
    if(!running||!trip)return
    setRunning(false)
    if(audio)chime(trip.issue?'stop':last?'ticket':'success')
    if(trip.issue)return
    const clears=[...run.clears,run.tiles]
    const updated={run:fresh(clears,!!save.ticket.length),ticket:last?clears:save.ticket}
    remember(updated)
    if(last)advance(updated)
    else ready(updated)
  }
  function audioClick(){
    const ok=!!enableAudio()
    unavailable(!ok)
    if(!ok)return
    if(!audio)chime('on')
    toggle(!audio)
  }
  if(ticketOpen)return <Ticket ticket={save.ticket} again={()=>{}} back={()=>showTicket(false)}/>
  const issue=trip?.issue&&!running
  return <div className="metro-play" ref={panel} tabIndex={-1}>
    <div className="metro-heading">
      <div className="metro-progress" aria-label={`Line ${index+1} of 3`}>
        {lines.map((l,i)=><span key={l.name} aria-current={i===index?'step':undefined} className={i<index||next&&i===index?'done':''}>{i<index||next&&i===index?<Check size={16}/>:i+1}</span>)}
      </div>
      <h3>{line.name}</h3>
      <button type="button" className="icon-btn" aria-label={muted?'Sound unavailable':'Game sound'} aria-pressed={audio} disabled={muted} onClick={audioClick}>
        {audio?<Volume2/>:<VolumeX/>}
      </button>
    </div>
    <p className="instructions">{index===0?'Tap tracks to turn them. Take the train through 1 and 2 in order, then reach the flag.':
      index===1?'Visit 1 → 2 → 3, then the flag. The train goes straight across the bridge in either direction.':
      <>Visit 1 → 2 → 3 → 4, then the flag. The two <strong>✦</strong> bends turn together in opposite directions.</>}</p>
    <Yard line={line} tiles={run.tiles} running={running} trip={trip} rotate={(at,by)=>update(turn(line,run.tiles,at,by))} arrive={arrive}/>
    <div className="metro-handles">
      <div className="row metro-tools">
        <button onClick={()=>update(history[history.length-1],true)} disabled={busy||!history.length}><Undo2/>Undo</button>
        <button onClick={()=>update(run.start)} disabled={busy||run.tiles.every((v,i)=>v===run.start[i])}><RotateCcw/>Reset</button>
        <button aria-pressed={hint} onClick={()=>reveal(!hint)} disabled={busy}><Lightbulb/>Hint</button>
      </div>
      <div className={`conductor${next?' clear':issue&&!hint?' error':''}`} role="status">
        {next?'Line clear! All stops reached.':running?'Train in motion…':hint?line.clue:issue?trip.issue:
        index===0?'Clear all three lines to unlock a secret ticket.':index===1?'You can pass over the same bridge twice.':'Watch the other ✦ when you turn one.'}
      </div>
      <button className="action depart" onClick={next?()=>advance(next):running?arrive:depart}>
        {next?<>Next line <ArrowRight/></>:running?<><SkipForward/>Skip ride</>:<><Play fill="currentColor"/>Run train</>}
      </button>
      {save.ticket.length>0&&!running&&<button className="text-link see-ticket" onClick={()=>showTicket(true)}>View my ticket</button>}
    </div>
  </div>
}

export default function LastMetro({close}:{close:()=>void}){
  const [save,setSave]=useState(load)
  const [audio,toggle]=useState(false)
  const finished=save.run.clears.length===lines.length
  function again(){
    const next={run:fresh([],true),ticket:save.ticket}
    remember(next)
    setSave(next)
  }
  return <Modal title="Last Metro" onClose={close} extra={'metro'+(finished?' finished':'')}>
    {finished?<Ticket ticket={save.ticket} again={again}/>:<Level key={save.run.clears.length} save={save} advance={setSave} audio={audio} toggle={toggle}/>}
  </Modal>
}
