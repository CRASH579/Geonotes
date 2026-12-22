import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Gamepad2, Pause, Play, RotateCcw } from 'lucide-react'
import { Rail } from '../shared/ui'
import { links } from '../shared/urls'
import { beat, defaultBeat, enableAudio, instruments } from '../art/sound'
import { drawScreen } from '../art/screen'

export function useLoop(){
  const [playing,setPlay]=useState(false)
  const [pattern,edit]=useState(defaultBeat)
  const [error,fail]=useState(false)
  const current=useRef(pattern),head=useRef<HTMLDivElement>(null)
  useEffect(()=>{current.current=pattern},[pattern])
  const [tempo,setTempo]=useState(84)
  const bpm=useRef(tempo)
  useEffect(()=>{bpm.current=tempo},[tempo])
  function toggle(){
    if(playing)setPlay(false)
    else if(enableAudio())setPlay(true)
    else fail(true)
  }
  useEffect(()=>{
    if(!playing)return
    const audio=enableAudio()
    if(!audio)return
    let tick=0,time=audio.currentTime+.035
    const scheduled=new Set<number>()
    function schedule(){
      if(!audio)return
      const now=audio.currentTime
      if(time<now-.025)time=now+.01
      while(time<now+.105){
        const step=tick%8,seconds=30/bpm.current
        beat(time,tick,current.current,seconds)
        const timer=window.setTimeout(()=>{
          head.current?.setAttribute('data-playing',String(step))
          scheduled.delete(timer)
        },Math.max(0,(time-now)*1000))
        scheduled.add(timer)
        tick++
        time+=seconds
      }
    }
    schedule()
    const timer=window.setInterval(schedule,25)
    const hide=()=>{if(document.hidden)setPlay(false)}
    document.addEventListener('visibilitychange',hide)
    const grid=head.current
    return ()=>{
      clearInterval(timer)
      scheduled.forEach(id=>clearTimeout(id))
      document.removeEventListener('visibilitychange',hide)
      grid?.removeAttribute('data-playing')
    }
  },[playing])
  return {playing,pattern,head,tempo,setTempo,edit,toggle,error}
}
type Loop=ReturnType<typeof useLoop>
const modes=[{id:'music',text:'Music'},{id:'video',text:'Video'},{id:'linux',text:'Linux'},{id:'games',text:'Games'}]
export function SoundButton({loop}:{loop:Loop}){
  const label=loop.error?'Audio unavailable':loop.playing?'Pause beat':'Play beat'
  return <button className="play-beat" aria-label={label} title={label} onClick={loop.toggle} disabled={loop.error} aria-pressed={loop.playing}>
    {loop.playing?<Pause size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}
    <span>{loop.error?label:<>{loop.tempo} <small>BPM</small></>}</span>
  </button>
}
function Sequencer({loop}:{loop:Loop}){
  const {playing,head,edit,pattern,toggle,error,tempo,setTempo}=loop
  return <div className="music-machine">
    <p>I produce music. Play this loop and change the tempo, or edit the beat one hit at a time.</p>
    <details>
      <summary>Edit beat</summary>
      <div className="sequencer" role="group" aria-label="Eight-step beat sequencer" ref={head}>
        {instruments.map((instrument,row)=><div className="step-track" key={instrument}>
          <span>{instrument}</span>
          {pattern[row].map((on,i)=><button key={i} aria-label={instrument+', step '+(i+1)} aria-pressed={on}
            onClick={()=>edit(prev=>prev.map((cells,r)=>r===row?cells.map((v,c)=>c===i?!v:v):cells))}/>)}
        </div>)}
      </div>
    </details>
    <div className="transport">
      <button className="icon-btn" aria-label={playing?'Pause loop':'Play loop'} onClick={toggle} disabled={error}>
        {playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}
      </button>
      <input aria-label="Tempo in beats per minute" type="range" min="62" max="136" value={tempo} onChange={e=>setTempo(Number(e.currentTarget.value))}/>
      <output>{tempo} BPM</output>
      <button className="icon-btn" aria-label="Reset beat" onClick={()=>{edit(defaultBeat);setTempo(84)}}><RotateCcw/></button>
    </div>
    {error&&<p role="status">Audio isn’t available in this browser.</p>}
  </div>
}

const cuts=['Wide shot','Close-up','Wide shot','End frame']
export function AfterHours({loop,play}:{loop:Loop,play:()=>void}){
  const [mode,select]=useState('music')
  const [cut,setCut]=useState(0)
  const [layout,change]=useState('niri')
  const [started,set]=useState(false)
  const monitor=useRef<HTMLCanvasElement>(null)
  const screen=mode==='video'?10+cut:mode==='linux'?layout==='niri'?20:21:0
  useEffect(()=>{
    const context=monitor.current?.getContext('2d')
    if(context)drawScreen(context,screen,false)
  },[screen])
  useEffect(()=>{
    if(!started)return
    const clock=window.setInterval(()=>setCut(t=>(t+1)%cuts.length),1200)
    return ()=>clearInterval(clock)
  },[started])
  return <section className="chapter after-hours" id="after-hours">
    <div className="row between wrap">
      <h2>After hours</h2>
      <Rail label="Things I do outside work" value={mode} onChange={next=>{select(next);set(false)}} options={modes}/>
    </div>
    <div className="activity">
      <div className="activity-copy">
        <div hidden={mode!=='music'}><Sequencer loop={loop}/></div>
        {mode==='linux'&&<>
          <p>I tinker with my Arch Linux desktop. My open-source config is a fork of DonArch with Catppuccin Mocha colours, DankMaterialShell and a choice of two window managers.</p>
          <div className="controls-demo">
            <Rail label="Window layout on the monitor" options={[{id:'niri',text:'Niri'},{id:'hypr',text:'Hyprland'}]} value={layout} onChange={change}/>
            <p>{layout==='niri'?'A scrolling strip of windows.':'One big pane and a stack beside it.'}</p>
          </div>
          <a className="story-link" href={links.github+'/crazyos'}>Explore my dotfiles <ArrowUpRight/></a>
        </>}
        {mode==='video'&&<>
          <p>I edit video, too. Try cutting between a wide shot and a close-up of the metro.</p>
          <div className="timeline" role="group" aria-label="Edit timeline">
            {cuts.map((name,i)=><button key={i} aria-label={'Shot '+(i+1)+', '+name} aria-pressed={i===cut} onClick={()=>{set(false);setCut(i)}}><span>{i+1}</span></button>)}
          </div>
          <div className="transport"><button className="icon-btn" aria-label={started?'Pause edit':'Play edit'} onClick={()=>set(!started)}>{started?<Pause/>:<Play/>}</button>
            <output>Shot {cut+1} / 4 · {cuts[cut]}</output></div>
        </>}
        {mode==='games'&&<>
          <p>I like games where you have to work out the rules by playing. For this site I made a puzzle out of my city’s metro lines.</p>
          <p>On the last one, turning a bend changes another track across the board. You get a little something for making it home.</p>
          <button className="story-link" onClick={play}><Gamepad2/> Play Last Metro</button>
        </>}
      </div>
      {!!screen&&<canvas ref={monitor} className="monitor" width="820" height="540" role="img"
        aria-label={mode==='video'?cuts[cut]+' of the metro edit':layout+' window layout'}/>}
    </div>
  </section>
}
