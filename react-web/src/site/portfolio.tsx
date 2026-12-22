import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ArrowUp, Gamepad2, Menu, X } from 'lucide-react'
import { CopyButton, useCurrentSection } from '../shared/ui'
import { links } from '../shared/urls'
import { showPage } from './mount'
import { Work, JStudio, GeoNotes, Experience } from './stories'
import { AfterHours, useLoop, SoundButton } from './afterHours'
import LastMetro from './metro'
import './portfolio.css'

const nav=[
  {id:'hello',text:'Home'},{id:'jstudio',text:'JStudio'},{id:'geonotes',text:'GeoNotes'},{id:'work',text:'Work'},
  {id:'career',text:'Experience'},{id:'after-hours',text:'After hours'},{id:'contact',text:'Contact'}
]
function Clock(){
  const [now,local]=useState('')
  useEffect(()=>{
    const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
    const tick=()=>local(format.format(new Date()))
    tick()
    const id=window.setInterval(tick,1000)
    return ()=>clearInterval(id)
  },[])
  return <div className="hometown">Gurugram, India {now&&<span>{now} IST</span>}</div>
}
function Header({loop}:{loop:ReturnType<typeof useLoop>}){
  const [open,toggle]=useState(false)
  const menu=useRef<HTMLButtonElement>(null)
  const current=useCurrentSection(nav)
  useEffect(()=>{
    if(!open)return
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){toggle(false);menu.current?.focus()}}
    const away=(e:Event)=>{if(!(e.target as Element)?.closest('#top-nav,.nav-toggle'))toggle(false)}
    document.addEventListener('keydown',escape)
    document.addEventListener('pointerdown',away)
    document.addEventListener('focusin',away)
    return ()=>{
      document.removeEventListener('keydown',escape)
      document.removeEventListener('pointerdown',away)
      document.removeEventListener('focusin',away)
    }
  },[open])
  return <header className="site-header"><div className="frame bar">
    <div className="top-actions">
      <SoundButton loop={loop}/>
      <a href="/Utkarsh-Jain.pdf" className="action clear" target="_blank" rel="noreferrer">Résumé <ArrowUpRight/></a>
      <button className="nav-toggle" ref={menu} aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="top-nav" onClick={()=>toggle(!open)}>{open?<X/>:<Menu/>}</button>
    </div>
    <nav className={open?'open':''} aria-label="Portfolio" id="top-nav">
      {nav.slice(1).map(({id,text})=><a key={id} href={'#'+id} aria-current={current===id?'location':undefined} onClick={()=>toggle(false)}>{text}</a>)}
    </nav>
  </div></header>
}
function Social(){
  return <>{[['GitHub',links.github],['LinkedIn',links.linkedin]].map(([name,href])=>
    <a className="social" key={name} href={href} target="_blank" rel="noreferrer">{name}<ArrowUpRight/></a>)}</>
}

export default function Portfolio(){
  const [playing,set]=useState(false)
  const loop=useLoop()
  const play=()=>set(true)
  return <div className="folio" id="hello">
    <a href="#jstudio" className="skip-link">Skip to projects</a>
    <Header loop={loop}/>
    <main className="frame">
      <section className="intro-copy" aria-labelledby="name">
        <h1 id="name">Utkarsh Jain</h1>
        <div className="byline row wrap between">
          <p className="intro-role">AI Research Engineer at Ethara AI</p>
          <Clock/>
        </div>
        <p className="intro-bio">I taught a bot to play Minesweeper. Now I build games to find out where AI models get stuck.</p>
        <div className="intro-actions">
          <button type="button" className="action play-metro" onClick={play} aria-haspopup="dialog"><Gamepad2/> Play Last Metro</button>
          <Social/>
        </div>
      </section>
      <JStudio/>
      <GeoNotes/>
      <Work/>
      <Experience/>
      <AfterHours loop={loop} play={play}/>
      <section id="contact" className="chapter reach">
        <h2>Get in touch</h2>
        <p>I’m in Gurugram and open to roles in AI research engineering, model evaluation and applied AI.</p>
        <div className="row wrap">
          <a href={'mailto:'+links.email}>{links.email} <ArrowUpRight/></a><CopyButton text={links.email} label="Copy email"/>
        </div>
      </section>
    </main>
    <footer className="frame end">
      <div className="row"><Social/></div>
      <a className="social" href="#hello">Back to top <ArrowUp size={16}/></a>
    </footer>
    {playing&&<LastMetro close={()=>set(false)}/>}
  </div>
}
if(!import.meta.env.SSR)showPage(<Portfolio/>)
