import { useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, Flag, LockKeyhole, Maximize2, RotateCcw } from 'lucide-react'
import { Rail } from '../shared/ui'
import { links } from '../shared/urls'
import { defaultPlace, locationLink } from '../map/domain'
import { FLAG, HIDDEN, infer, positions } from '../art/mines'

function Solver(){
  const [step,set]=useState(0)
  const board=positions[step],move=infer(board)
  const n=move?board[move.at]:0,count=move?.hidden.length||0
  const message=!move?'Every mine is flagged. This board needed just two rules.':
    move.mark?`${n} ${n===1?'mine':'mines'}, ${move.flags} flagged. ${count===1?'Flag the last covered tile.':'Flag '+(count===2?'both': 'all '+count)+' covered neighbours.'}`:
    `${n===1?'The mine is':'All '+n+' mines are'} flagged here. Open ${count===1?'the last neighbour':count+' safe neighbours'}.`
  return <figure className="solver">
    <figcaption><span><Flag size={16} fill="currentColor"/> Minesweeper</span><small>Move {step} / {positions.length-1}</small></figcaption>
    <div className="minefield" role="img" aria-label={'Example Minesweeper board, '+board.filter(v=>v===FLAG).length+' mines flagged. '+message}>
      {board.map((v,i)=><span key={i} className={`cell value-${v}${v<0?' covered':''}${move?.at===i?' clue':''}${move?.hidden.includes(i)?' neighbour':''}`}>
        {v===FLAG?<Flag size={18} fill="currentColor"/>:v===HIDDEN||!v?'':v}
      </span>)}
    </div>
    <p role="status">{message}</p>
    <div className="row between">
      <button type="button" aria-label="Previous move" className="icon-btn" disabled={!step} onClick={()=>set(step-1)}><ArrowLeft/></button>
      <button type="button" className="story-link" onClick={()=>set(move?step+1:0)}>{move?<>Step through <ArrowRight/></>:<>Replay <RotateCcw/></>}</button>
    </div>
  </figure>
}
function Requests(){
  const [mode,set]=useState('before')
  const original=mode==='before'
  return <figure className="traffic">
    <Rail label="Compare assessment requests" options={[{id:'before',text:'Before'},{id:'now',text:'After'}]} value={mode} onChange={set}/>
    <figcaption aria-live="polite"><strong>{original?'300+':'2'}</strong> API requests per candidate</figcaption>
    <p>{original?'Every click hit the backend.':'One request to load the paper. One to hand it in.'}</p>
  </figure>
}
export function Work(){
  return <section className="chapter stories" id="work">
    <h2>Selected work</h2>
    <article>
      <div className="row between wrap">
        <h3>Minesweeper and model evaluation</h3>
        <a className="story-link" href={links.github+'/minesweeper-basic-AI'}>Read the 2022 solver <ArrowUpRight/></a>
      </div>
      <p>In 2022 I wrote a Minesweeper solver in Processing. At Ethara AI I got to design the games. I built 2D puzzles in Python for ARC-AGI-3 and worked on the harness that ran Claude, Gemini and Kimi through them.</p>
      <p>I’m interested in what happens between the first move and the final score. Did the model test a new idea? Did it keep making the same move?</p>
      <details>
        <summary>Try the solver</summary>
        <Solver/>
      </details>
    </article>
    <article>
      <h3>The exam that stalled</h3>
      <p>During a live assessment at Ethara AI, Odoo ran out of database connections. Moving between questions triggered over 300 API calls per candidate. I moved navigation into the browser so the server could send the paper once and receive a single submission.</p>
      <Requests/>
    </article>
  </section>
}

type Screenshot={id:string,text:string,alt:string,phone?:string}
function FullSize({shot}:{shot:Screenshot}){
  const src='/'+shot.id
  const [href,setHref]=useState(src)
  return <a href={href} target="_blank" rel="noreferrer" aria-label={'Open full-size '+shot.text+' screenshot in a new tab'}>
    <picture>
      {shot.phone&&<source media="(max-width: 480px)" srcSet={'/'+shot.phone} width="904" height="1504"/>}
      <img src={src} width="2160" height="1230" loading="lazy" alt={shot.alt}
        onLoad={e=>setHref(new URL(e.currentTarget.currentSrc).pathname)}/>
    </picture>
    <Maximize2/>
  </a>
}
function Gallery({name,caption,views}:{name:string,caption:string,views:Screenshot[]}){
  const [view,select]=useState(views[0].id)
  const shot=views.find(v=>v.id===view)!
  return <figure className="gallery">
    <figcaption>
      <Rail label={name+' screenshots'} options={views} value={view} onChange={select}/>
      <span>{caption}</span>
      <span className="sr-only" aria-live="polite">{shot.alt}</span>
    </figcaption>
    <FullSize key={view} shot={shot}/>
  </figure>
}
const studioViews=[
  {id:'jstudio-code.png',text:'Code',alt:'Six Strudel tracks above a piano roll for the bass line.'},
  {id:'jstudio-session.png',text:'Session',alt:'A grid of clips for the intro, groove, break, drop and outro above the mixer.'},
  {id:'jstudio-arrangement.png',text:'Arrangement',alt:'Six tracks laid out across 64 bars with the kick drum selected in the step sequencer.'}
]
export function JStudio(){
  return <section id="jstudio" className="chapter" aria-labelledby="studio-title">
    <div className="row between wrap">
      <h2 id="studio-title">JStudio</h2>
      <a className="story-link" href={links.github+'/j-studio'} target="_blank" rel="noreferrer"><LockKeyhole/> Private GitHub repo <ArrowUpRight/></a>
    </div>
    <p>I’m building a macOS music workstation around Strudel. Moving a note in the piano roll or changing a drum pattern updates the same JavaScript I edit by hand.</p>
    <Gallery name="JStudio" caption="Night Bus · Interface prototype" views={studioViews}/>
  </section>
}

const geoViews=[
  {id:'geonotes-map.webp',phone:'geonotes-map-phone.webp',text:'Map',alt:'India Gate selected on the New Delhi map with coloured pins around Kartavya Path.'},
  {id:'geonotes-nearby.webp',phone:'geonotes-nearby-phone.webp',text:'Nearby',alt:'Nearby notes include a Sunday photo walk on the India Gate lawns and a stop for chai.'},
  {id:'geonotes-compose.webp',phone:'geonotes-compose-phone.webp',text:'Compose',alt:'Writing a meeting note at India Gate for the three members of Delhi walks.'},
  {id:'geonotes-share.webp',phone:'geonotes-share-phone.webp',text:'Share',alt:'A shareable link and QR code for the coordinates of India Gate.'}
]
export function GeoNotes(){
  return <section id="geonotes" className="chapter" aria-labelledby="geonotes-title">
    <div className="row between wrap">
      <h2 id="geonotes-title">GeoNotes</h2>
      <div className="row">
        <a className="story-link" href={locationLink(links.map,defaultPlace)}>Open map <ArrowUpRight/></a>
        <a className="story-link" href={links.repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight/></a>
      </div>
    </div>
    <p>“Which gate are you at?” I built <a href={links.site}>GeoNotes</a> so I could share the exact spot by link or QR code. Notes on a pin can be private, shared with friends or a group, or public.</p>
    <p>I rebuilt my Flutter app in React so a friend could open a pin on any phone. MapLibre draws the map, PostGIS finds nearby notes and Supabase checks who can read them.</p>
    <Gallery name="GeoNotes" caption="India Gate · Sample notes" views={geoViews}/>
    <small className="credits">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/">OpenMapTiles</a></small>
  </section>
}

const jobs=[
  {name:'Ethara AI',city:'Gurugram',date:'Mar 2026 — Present',role:'AI Research Engineer',description:<>
    <p>I develop evaluation harnesses, build research prototypes and put together datasets. One project tested whether a coding agent could reproduce a package’s behaviour in another language. We started with Python and expanded to JavaScript, TypeScript, Rust, C++, Ruby, Java and Go using Aider and Harbor.</p>
    <p>I also led a Hindi-to-English transcription project and built the platform for assigning audio and reviewing transcripts with AI.</p>
  </>},
  {name:'Fastcurve Services',city:'Noida',date:'Aug 2025 — Mar 2026',role:'Software Engineer',description:<p>I worked directly with a US client on a multi-tenant freight management platform, building services in NestJS and interfaces in Vue.</p>},
  {name:'NielsenIQ',city:'Pune',date:'Oct 2022 — Mar 2025',role:'Software Engineer I',description:<p>I wrote Python data delivery pipelines on Linux for AWS, Google Cloud and Azure. I worked on OAuth access controls and automated releases with GitHub Actions and Jenkins.</p>}
]
export function Experience(){
  return <section id="career" className="chapter career">
    <div className="row between wrap"><h2>Experience</h2><a className="story-link" href="/Utkarsh-Jain.pdf" download><Download/> Download résumé</a></div>
    <ol>{jobs.map(job=><li key={job.name}>
      <div className="row between wrap"><h3>{job.name}</h3><span>{job.date}</span></div>
      <div className="job-role">{job.role} <i>·</i> {job.city}</div>
      {job.description}
    </li>)}</ol>
  </section>
}
