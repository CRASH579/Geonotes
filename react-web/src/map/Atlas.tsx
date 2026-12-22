import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {MapPinOff,RotateCw} from 'lucide-react'
import {groupPins,type DeviceFix,type Driver,type OpenMap} from './graphics'
import type {Coord,Note,Theme} from './domain'

type Props=Pick<OpenMap,'center'|'zoom'|'pick'|'open'|'moved'>&{
  notes:Note[],me?:string,position?:DeviceFix,cursor?:Coord,selected?:string,theme:Theme,
  control:{current:Driver|null}
}
export function Atlas(props:Props){
  const container=useRef<HTMLDivElement>(null)
  const state=useRef(props)
  const [phase,setPhase]=useState<'loading'|'ready'|'offline'>('loading')
  const [reload,retry]=useState(0)
  const [raster,change]=useState(false)
  const {control,theme,notes,me,position,cursor,selected,zoom}=props
  useLayoutEffect(()=>{state.current=props})
  useEffect(()=>{
    const host=document.createElement('div')
    host.className='world'
    container.current!.appendChild(host)
    let gone=false,driver:Driver|undefined
    const o:OpenMap={
      host,theme:state.current.theme,
      // Imports and style loading can outlast the first location fix. Start at
      // the latest requested view instead of animating from the old one.
      get center(){return state.current.center},
      get zoom(){return state.current.zoom},
      pick:(p,label)=>!gone&&state.current.pick(p,label),
      open:items=>!gone&&state.current.open(items),
      moved:(p,z)=>!gone&&state.current.moved(p,z),
      loaded:()=>!gone&&setPhase('ready'),
      failed:()=>{if(gone)return;if(!raster)change(true);else setPhase('offline')}
    }
    const resize=new ResizeObserver(()=>driver?.resize())
    resize.observe(host)
    async function load(){
      setPhase('loading')
      const start=raster?(await import('./raster')).raster:(await import('./vector')).vector
      if(gone)return
      const d=await start(o)
      if(gone){d.destroy();return}
      driver=d
      control.current=d
      const t=state.current
      d.layer(t.theme)
      d.position(t.position)
      const marks=groupPins(t.notes,t.zoom,t.selected)
      if(t.cursor)marks.push({coord:t.cursor,selected:true})
      d.marks(marks,t.me)
    }
    load().catch(o.failed)
    return ()=>{gone=true;resize.disconnect();driver?.destroy();host.remove();control.current=null}
  },[raster,reload,control])
  useEffect(()=>{
    const marks=groupPins(notes,zoom,selected)
    if(cursor)marks.push({coord:cursor,selected:true})
    control.current?.marks(marks,me)
  },[control,notes,zoom,cursor,selected,me])
  useEffect(()=>control.current?.position(position),[control,position])
  useEffect(()=>control.current?.layer(theme),[control,theme])
  return <div className="atlas" data-view={raster?'raster':'vector'} data-state={phase} ref={container}>
    {phase==='loading'&&<div className="map-load" role="status">Opening map…</div>}
    {phase==='offline'&&<div className="map-load failure" role="status"><MapPinOff size={19}/> Map tiles unavailable
      <button className="icon-btn" aria-label="Reload map" onClick={()=>{change(false);retry(n=>n+1)}}><RotateCw/></button></div>}
  </div>
}
