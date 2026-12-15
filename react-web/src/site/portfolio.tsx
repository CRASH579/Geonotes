import { useState } from 'react'
import { showPage } from './mount'
import { ArrowUpRight, ArrowRight, ArrowUp, Check, Download, Gamepad2, Plus, Mail, Grid3X3, Boxes, MapPinned, Activity, ChevronRight, MapPin } from 'lucide-react'
import { Brand, SectionNav, Modal, CopyButton, Rail } from '../shared/ui'
import { links } from '../shared/urls'
import { Illustration } from './illustration'
import { trial, pigments, puzzles, type Grid } from '../art/tiles'
import './site.css'
import './portfolio.css'

const nav=[{id:'hello',text:'Hello'},{id:'work',text:'Work'},{id:'career',text:'Experience'},{id:'contact',text:'Contact'}]
function Tiles({values}:{values:Grid}){
  const names=['empty','green','pink','blue']
  const alt=values.map(r=>r.map(n=>names[n]).join(', ')).join('. ')
  return <span role="img" className="tiles" aria-label={alt}>{values.flat().map((n,i)=><i key={i} style={{background:pigments[n]}}/>)}</span>
}
function Puzzle({step,onStep,close}:{step:number,onStep:(i:number)=>void,close:()=>void}){
  const [guess,choose]=useState(-1)
  const task=trial(step)
  const success=guess>=0 && task.answer.flat().every((cell,i)=>task.choices[guess].flat()[i]===cell)
  return <Modal title={'Puzzle '+(step+1)+' of '+puzzles.length} onClose={close} extra="puzzle">
    <p>What changed between the first two grids? Apply the same rule to the third.</p>
    <div className="question">
      <Tiles values={task.sample}/><ArrowRight/><Tiles values={task.result}/><i/><Tiles values={task.test}/><ArrowRight/><div>{success?<Tiles values={task.answer}/>:<b>?</b>}</div>
    </div>
    <div className="row options">{task.choices.map((grid,i)=>
      <button key={i} aria-label={'Choose '+String.fromCharCode(65+i)} aria-pressed={guess===i} className={guess===i?(success?'right':'wrong'):''} onClick={()=>!success&&choose(i)}>
        <Tiles values={grid}/>{String.fromCharCode(65+i)}
      </button>)}</div>
    <div className="solution" aria-live="polite">{guess!==-1 && (success?<span><Check size={17}/> {task.explain}</span>:<span>Take another look at the green tiles. Try again.</span>)}</div>
    {success&&<button className="action" onClick={()=>{
      if(step===puzzles.length-1)close()
      else {onStep(step+1);choose(-1)}
    }}>{step===puzzles.length-1?'Back to the desk':'Next puzzle'} <ArrowRight/></button>}
  </Modal>
}
function RequestCount(){
  const [mode,set]=useState('now')
  return <div className="requests">
    <Rail label="Compare assessment requests" value={mode} options={[{id:'before',text:'Before'},{id:'now',text:'After'}]} onChange={set}/>
    <div className="request-bars" aria-hidden="true" key={mode}>
      {Array.from({length:300},(_,i)=><span className={mode==='before'||i===0||i===299?'active':''} key={i}/>)}
    </div>
    <p aria-live="polite"><strong>{mode==='before'?'300+':'2'} API requests per candidate.</strong> {mode==='before'?'Every move between questions triggered more work on the server.':'Fetch the whole test once. Send the answers together at the end.'}</p>
  </div>
}
function Work({play}:{play:()=>void}){
  const pieces=[
    {name:'Games for reasoning models',what:'ARC-AGI-3',icon:Grid3X3,tone:'mint',body:<>
      <p>I started by writing hard 2D games in Python. Then I moved to the other side of the benchmark, building the harness and running trajectories for Claude, Gemini and Kimi.</p>
      <p>A score tells you the agent got stuck. A sequence of moves shows you whether it tried a new rule or repeated the same mistake.</p>
      <button className="text-link" onClick={play}>Try my three grid puzzles <ChevronRight/></button>
    </>},
    {name:'A coding agent across languages',what:'Aider & Harbor',icon:Boxes,tone:'lavender',body:<>
      <p>Could an agent rebuild the behaviour of a software package in another language? I worked on a harness that put that question to the test, starting with Python and expanding to JavaScript, TypeScript, Rust, C++, Ruby, Java and Go.</p>
      <p>The tricky part is deciding what counts as equivalent when the package manager, build steps and test runner all change.</p>
    </>},
    {name:'The exam that stalled',what:'Backend engineering',icon:Activity,tone:'peach',body:<>
      <p>Our assessment platform passed rehearsals. A live cohort still exhausted the database connections in Odoo. Clicking through a test was generating hundreds of requests per candidate.</p>
      <p>I moved navigation into the browser. Now the server hands out the paper and collects the submission. Flip the switch to compare the traffic.</p><RequestCount/>
    </>},
    {name:'GeoNotes',what:'Personal project',icon:MapPinned,tone:'pink',body:<>
      <p>My first version was a Flutter app for leaving notes at a location. I rebuilt it for browsers so a friend can open a pin on a phone without installing anything.</p>
      <p>The map uses PostGIS to find nearby notes. Each pin has an audience, from a private reminder to a tip for anyone walking by.</p>
      <a className="text-link" href={links.site}>Explore GeoNotes <ArrowUpRight/></a>
    </>}
  ]
  return <section className="frame slice work" id="work">
    <div className="row between work-title"><h2>Things I’ve built<span>.</span></h2><a className="text-link" href={links.github}>More on GitHub <ArrowUpRight/></a></div>
    {pieces.map(item=><details key={item.name} name="projects">
      <summary><span className="piece-icon" style={{color:'var(--'+item.tone+')'}}><item.icon/></span><span>{item.name}</span><small>{item.what}</small><Plus/></summary>
      <div className="work-copy">{item.body}</div>
    </details>)}
  </section>
}
const jobs=[
  {name:'Ethara AI',city:'Gurugram',date:'Mar 2026 — Now',role:'AI Research Engineer',description:'I build evaluation harnesses and research prototypes. I’ve also built tools for running proctored assessments and led a Hindi-to-English transcription project.'},
  {name:'Fastcurve Services',city:'Noida',date:'Aug 2025 — Mar 2026',role:'Software Engineer',description:'Built backend services and Vue interfaces for freight teams, working directly with a US client on a multi-tenant product.'},
  {name:'NielsenIQ',city:'Pune',date:'Oct 2022 — Mar 2025',role:'Software Engineer I',description:'Wrote Python pipelines that delivered data to AWS, Google Cloud and Azure. I worked on access controls and automated deployments.'}
]
function Experience(){
  return <section id="career" className="frame slice experience">
    <div><h2>Where I’ve<br/>worked<span>.</span></h2><a className="text-link" href="/Utkarsh-Jain.pdf" download><Download/> Download résumé</a></div>
    <ol>{jobs.map(job=><li key={job.name}>
      <div className="row between wrap"><h3>{job.name}</h3><time>{job.date}</time></div>
      <div className="job-role">{job.role} <i>·</i> {job.city}</div>
      <p>{job.description}</p>
    </li>)}</ol>
  </section>
}
export default function Portfolio(){
  const [step,choose]=useState<number|null>(null)
  const play=()=>choose(0)
  return <div className="folio">
    <header className="site-header frame">
      <Brand personal/>
      <a href="/Utkarsh-Jain.pdf" className="action clear" target="_blank" rel="noreferrer">Résumé <ArrowUpRight/></a>
    </header>
    <main>
      <section id="hello" className="hero frame">
        <div className="hero-text">
          <div className="row hometown"><MapPin size={16}/> Gurugram, India</div>
          <h1>Utkarsh<br/><span>Jain.</span></h1>
          <p>I’m an <strong>AI Research Engineer</strong> at Ethara AI. I build games to test how models reason and tools to see where they get stuck.</p>
          <div className="row hero-actions">
            <a className="action big" href={'mailto:'+links.email}><Mail/> Say hello</a>
            <a href={links.github} className="social">GitHub <ArrowUpRight/></a>
            <a href={links.linkedin} className="social">LinkedIn <ArrowUpRight/></a>
          </div>
        </div>
        <div className="visual">
          <Illustration kind="desk" step={step===null?0:step+1} label="My miniature desk with a mechanical keyboard, a plant and a retro computer displaying a mint pixel cat."/>
          <div className="row arcade"><button className="action ghost" onClick={play}><Gamepad2/>Play a puzzle <ChevronRight/></button></div>
        </div>
      </section>
      <SectionNav options={nav}/>
      <Work play={play}/>
      <Experience/>
      <section id="contact" className="frame slice contact">
        <h2>Let’s talk<span>.</span></h2>
        <p>I’m interested in research engineering, evaluations and applied AI roles.</p>
        <div className="row wrap">
          <a href={'mailto:'+links.email}>{links.email} <ArrowUpRight/></a><CopyButton text={links.email} label="Copy email"/>
        </div>
      </section>
    </main>
    <footer className="site-foot frame">
      <Brand personal/>
      <div className="row"><a href={links.linkedin}>LinkedIn <ArrowUpRight/></a><a href={links.github}>GitHub <ArrowUpRight/></a><a href={links.site}>GeoNotes <ArrowUpRight/></a></div>
      <button className="text-link" onClick={()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}>Back up <ArrowUp/></button>
    </footer>
    {step!==null&&<Puzzle step={step} onStep={choose} close={()=>choose(null)}/>}
  </div>
}
if(!import.meta.env.SSR)showPage(<Portfolio/>)
