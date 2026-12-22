import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RotateCcw, RotateCw } from 'lucide-react'
import type { mount } from '../art/stage'
import { drawScreen } from '../art/screen'

type Props={kind:'city'|'desk', step:number, label:string, children?:ReactNode}

export function Illustration({kind,step,label,children}:Props) {
  const flat=useRef<HTMLCanvasElement>(null)
  const host=useRef<HTMLDivElement>(null)
  const control=useRef<ReturnType<typeof mount>|null>(null)
  const current=useRef(step)
  const [interactive,setInteractive]=useState(false)
  useEffect(()=>{
    let cancelled=false
    const el=host.current!
    async function start(){
      if(!window.WebGL2RenderingContext)return
      const [stage,create]=await Promise.all([import('../art/stage'),kind==='city'?import('../art/city').then(m=>m.city):import('../art/desk').then(m=>m.desk)])
      if(cancelled)return
      control.current=stage.mount(el,create(),current.current)
      setInteractive(true)
    }
    const load=()=>start().catch(()=>{el.dataset.ready='false'})
    // Wait to load the renderer until the scene is close to the viewport.
    const nearby=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){nearby.disconnect();void load()}
    },{rootMargin:'460px'})
    nearby.observe(el)
    return ()=>{cancelled=true;nearby.disconnect();control.current?.dispose();control.current=null}
  },[kind])
  useEffect(()=>{current.current=step;control.current?.setStep(step)},[step])
  useEffect(()=>{
    const context=flat.current?.getContext('2d')
    if(context)drawScreen(context,step,false)
  },[step,interactive])
  return <div className={'illustration '+kind}>
    <div ref={host} className="artwork" role="img" aria-label={label}
      tabIndex={interactive?0:undefined} aria-description={interactive?'Drag or use the left and right arrow keys to turn. Press Home to reset.':undefined}
      onKeyDown={e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'){
          e.preventDefault()
          control.current?.turn(e.key==='Home'?0:e.key==='ArrowLeft'?-.32:.32)
        }
      }}/>
    {kind==='desk'&&!interactive&&step!==0&&<canvas ref={flat} className="screen-flat" width="820" height="540" aria-hidden="true"/>}
    {children}
    {interactive && <div className="spin-tools" role="group" aria-label="Rotate illustration">
      <button aria-label="Turn left" onClick={()=>control.current?.turn(-.5)}><RotateCcw/></button>
      <button aria-label="Reset view" onClick={()=>control.current?.turn(0)}>3D</button>
      <button aria-label="Turn right" onClick={()=>control.current?.turn(.5)}><RotateCw/></button>
    </div>}
  </div>
}
