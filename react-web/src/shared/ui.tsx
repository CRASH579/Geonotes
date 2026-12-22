import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X, Check, Copy } from 'lucide-react'
import { links } from './urls'
import './base.css'

export function Brand({personal=false}:{personal?:boolean}) {
  return <a className="brand" href={personal ? links.me : links.site} aria-label={personal ? 'Utkarsh Jain home' : 'GeoNotes home'}>
    <img src={personal ? '/monogram.svg' : '/geonotes.png'} width="37" height="37" alt=""/>
    {personal ? <span className="handle">Utkarsh Jain</span> : 'GeoNotes'}
  </a>
}

export type Choice<T extends string> = {id:T, text:string, icon?:ReactNode, count?: number}
type RailProps<T extends string> = {
  label: string, options: Choice<T>[], value: T, onChange: (id:T)=>void, extra?:string
}

export function Rail<T extends string>({label,options,value,onChange,extra=''}:RailProps<T>){
  const ref=useRef<HTMLDivElement>(null)
  const [hover,setHover]=useState<string>()
  useLayoutEffect(()=>{
    const rail=ref.current!
    function place() {
      const buttons=Array.from(rail.querySelectorAll('button'))
      for(const [kind,key] of [['active',value],['hover',hover]]){
        const button=buttons.find(b=>b.dataset.key===key)
        if(!button) continue
        rail.style.setProperty('--'+kind+'-left',button.offsetLeft+'px')
        rail.style.setProperty('--'+kind+'-width',button.offsetWidth+'px')
      }
    }
    place()
    const obs=new ResizeObserver(place)
    for(const el of rail.querySelectorAll('button'))obs.observe(el)
    obs.observe(rail)
    return ()=>obs.disconnect()
  },[value,hover,options.length])
  return <div ref={ref} className={'rail '+extra} role="group" aria-label={label} onPointerLeave={()=>setHover(undefined)} onBlur={()=>setHover(undefined)}>
    <i className="rail-hover" style={{opacity:hover && hover!==value?1:0}}/><i className="rail-active"/>
    {options.map(({id,icon,text,count})=><button type="button" key={id} data-key={id} aria-label={text} aria-description={count?`${count} pending`:undefined} aria-pressed={id===value}
      onClick={()=>onChange(id)} onPointerEnter={e=>e.pointerType==='mouse'&&setHover(id)} onFocus={()=>setHover(id)}>
      {icon}<span>{text}</span>{!!count && <b className="count">{count}</b>}
    </button>)}
  </div>
}

export function useCurrentSection(options:Choice<string>[]) {
  const [value,setValue]=useState(options[0].id)
  useLayoutEffect(()=>{
    const sections=options.map(x=>document.getElementById(x.id))
    // A client-rendered page can mount after the browser tries its fragment link.
    const target=()=>sections.find(el=>el?.id===location.hash.slice(1))
    if(!window.scrollY&&location.hash)target()?.scrollIntoView({behavior:'instant'})
    function update(){
      const bottom=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-5
      if(bottom){
        // Short sections can share the last scroll position.
        const selected=target()
        setValue(selected&&selected.getBoundingClientRect().top>=0?selected.id:options[options.length-1].id)
        return
      }
      const index=sections.findLastIndex(el=>el && el.getBoundingClientRect().top < window.innerHeight * .38)
      setValue(options[window.scrollY>0?Math.max(index,0):0].id)
    }
    update()
    window.addEventListener('scroll',update,{passive:true})
    window.addEventListener('resize',update)
    window.addEventListener('hashchange',update)
    return ()=>{
      window.removeEventListener('scroll',update)
      window.removeEventListener('resize',update)
      window.removeEventListener('hashchange',update)
    }
  },[options])
  return value
}

export function SectionNav({options}:{options:Choice<string>[]}) {
  const value=useCurrentSection(options)
  return <Rail label="Page sections" options={options} value={value} onChange={key=>{
    document.getElementById(key)?.scrollIntoView()
    history.replaceState(null,'','#'+key)
  }} extra="section-nav"/>
}

export function Modal({title,onClose,children,extra=''}:{title:string,onClose:()=>void,children:ReactNode,extra?:string}){
  const ref=useRef<HTMLDialogElement>(null),titleId=useId()
  useEffect(()=>{
    const dialog=ref.current!
    const previous=document.body.style.overflow
    document.body.style.overflow='hidden'
    dialog.showModal()
    return ()=>{dialog.close();document.body.style.overflow=previous}
  },[])
  return <dialog ref={ref} className={'sheet '+extra} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();onClose()}}
    onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div className="sheet-body"><div className="sheet-head"><h2 id={titleId}>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={19}/></button></div>
      {children}
    </div>
  </dialog>
}

export function CopyButton({text,label}:{text:string,label:string}){
  const [message,set]=useState('')
  return <button className="action ghost" type="button" aria-live="polite" onClick={async()=>{
    try{await navigator.clipboard.writeText(text);set('Copied')}catch{set('Select and copy');window.prompt('Copy this link or address',text)}
    setTimeout(()=>set(''),2100)
  }}>{message==='Copied'?<Check/>:<Copy/>}{message||label}</button>
}
