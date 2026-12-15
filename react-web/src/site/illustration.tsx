import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RotateCcw, RotateCw } from 'lucide-react'
import type { mount } from '../art/stage'

type Props={kind:'city'|'desk', step:number, label:string, children?:ReactNode}

export function Illustration({kind,step,label,children}:Props) {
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
    start().catch(()=>{el.dataset.ready='false'})
    return ()=>{cancelled=true;control.current?.dispose();control.current=null}
  },[kind])
  useEffect(()=>{current.current=step;control.current?.setStep(step)},[step])
  return <div className={'illustration '+kind}>
    <div ref={host} className="artwork" role="img" aria-label={label}
      tabIndex={interactive?0:undefined} aria-description={interactive?'Drag or use the left and right arrow keys to turn. Press Home to reset.':undefined}
      onKeyDown={e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key==='Home'){
          e.preventDefault()
          control.current?.turn(e.key==='Home'?0:e.key==='ArrowLeft'?-.32:.32)
        }
      }}/>
    {children}
    {interactive && <div className="spin-tools" role="group" aria-label="Rotate illustration">
      <button aria-label="Turn left" onClick={()=>control.current?.turn(-.5)}><RotateCcw/></button>
      <button aria-label="Reset view" onClick={()=>control.current?.turn(0)}>3D</button>
      <button aria-label="Turn right" onClick={()=>control.current?.turn(.5)}><RotateCw/></button>
    </div>}
  </div>
}
