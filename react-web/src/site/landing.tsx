import { useState } from 'react'
import { showPage } from './mount'
import { ArrowUpRight, ArrowRight, LockKeyhole, Globe2, Users, MapPin, Send, MoveRight, Plus, Check, UserRound, QrCode } from 'lucide-react'
import { Brand, Rail, SectionNav, Modal } from '../shared/ui'
import { PhoneCode } from '../shared/phoneCode'
import { links } from '../shared/urls'
import { Illustration } from './illustration'
import { picnic, locationLink } from '../map/domain'
import './site.css'

const nav=[{id:'overview',text:'Overview'},{id:'how',text:'How it works'},{id:'faq',text:'FAQ'}]
const examples=[
  {note:'Meet by the arch at six?',place:'India Gate',type:'Friends',icon:Users,c:'var(--mint)'},
  {note:'Ask for the ginger chai.',place:'Tea stall',type:'Public',icon:Globe2,c:'var(--peach)'},
  {note:'Best spot for sunset.',place:'Footbridge',type:'Only me',icon:LockKeyhole,c:'var(--lavender)'}
]
function City(){
  const [step,set]=useState(0)
  const pin=examples[step]
  return <div className="visual" data-example={step}>
    <Illustration kind="city" step={step} label="A miniature Delhi with India Gate, a chai stall and a little bridge over a canal.">
      {examples.map((e,i)=><button className="city-target" type="button" key={e.place} data-marker={i}
        aria-label={'Preview '+e.place+' pin'} aria-pressed={step===i} onClick={()=>set(i)}/>)}
      <button data-bubble="" className="map-bubble" onClick={()=>set((step+1)%examples.length)} aria-label={pin.note+' Show next example'}>
        <span className="pin-audience" style={{color:pin.c}}><pin.icon size={14}/>{pin.type}</span>
        <span className="pin-caption" aria-live="polite" key={step}>{pin.note}</span>
      </button>
    </Illustration>
    <div className="examples" role="group" aria-label="Example notes">
      {examples.map((e,i)=><button key={e.place} aria-label={e.place+' · '+e.type} aria-pressed={i===step} onClick={()=>set(i)}>
        <span style={{backgroundColor:e.c}}/>{e.place}
      </button>)}
    </div>
  </div>
}
const choices=[
  {id:'me',text:'Only me',icon:<LockKeyhole/>},
  {id:'friends',text:'Friends',icon:<Users/>},
  {id:'group',text:'Group',icon:<UserRound/>},
  {id:'public',text:'Public',icon:<Globe2/>}
]
const messages:Record<string,string>={
  me:'Only you can see this note. A good home for the spot where you parked.',
  friends:'Anyone you’ve accepted as a friend can see the pin and its exact location.',
  group:'Only members of the group you choose can see it. Handy for weekend plans.',
  public:'Anyone browsing the map can read the note and see where you dropped it.'
}
function Audience(){
  const [who,set]=useState('me')
  return <section className="slice frame" id="how">
    <div className="two-col">
      <div className="intro">
        <h2>Who can see<br/>your note?</h2>
        <ol className="steps">
          <li>Search for a place or tap the map.</li>
          <li>Write the thing you want to remember.</li>
          <li>Choose who can read it and drop the pin.</li>
        </ol>
        <a className="text-link" href={locationLink(links.map,picnic)}>Open Lodhi Garden on the map <MoveRight/></a>
      </div>
      <div className="try">
        <div className="row sample-place"><MapPin size={18}/> {picnic.name}, New Delhi</div>
        <h3>Sunday picnic</h3>
        <p>Under the big neem tree by the lake. I’ll bring the sandwiches.</p>
        <Rail label="Choose an audience for the example" options={choices} value={who} onChange={set}/>
        <p className="explain" aria-live="polite"><Check size={18}/>{messages[who]}</p>
      </div>
    </div>
  </section>
}
const faqs=[
  ['Do I have to share my location?', 'No. You can search or drop a pin by hand. Tap Locate me to allow access. The blue dot is visible only to you and updates while the map tab is open and visible.'],
  ['Can I keep my pins private?', 'Yes. Each new note starts on Only me. You can change the audience whenever you like. Anyone you share with can see the exact pin, so pick a spot you’re comfortable sharing.'],
  ['Can I use GeoNotes without an account?', 'You can browse public notes and look up places without signing in. Sign in to write notes, save favourites, make friends or start a group.'],
  ['Does it work on my phone?', 'Yes. Open the map in your phone’s browser. Use Add to Home Screen in the browser menu for a shortcut. The Android app is still in development.'],
  ['What about my old GeoNotes pins?', 'Use Google or create a new password with your original email. Once verified, go to My account and choose Restore library. Your old pins start private. Notes saved without an author stay in a restricted archive.']
]
export default function Home(){
  const [scan,show]=useState(false)
  return <>
    <header className="site-header frame">
      <Brand/>
      <div className="header-links">
        <button className="to-phone" type="button" onClick={()=>show(true)}><QrCode size={18}/>Open on phone</button>
        <a className="action clear" href={links.map+'?signin=1'}>Sign in <ArrowUpRight/></a>
      </div>
    </header>
    <main>
      <section id="overview" className="hero frame">
        <div className="hero-text">
          <h1>Leave a note<br/><span>on the map<em>.</em>
            <svg className="underline" viewBox="0 0 260 20" fill="none" aria-hidden="true"><path d="M5 16C65 4 197 -2 254 9C232 6 194 8 169 13" stroke="currentColor" strokeLinecap="round" strokeWidth="4"/></svg>
          </span></h1>
          <p>Remember a great chai stall or tell friends which gate to meet at. Pin it for yourself, your group or everyone.</p>
          <div className="row hero-actions">
            <a className="action big" href={links.map}><Send/>Open GeoNotes</a>
            <button className="action ghost big store" disabled aria-label="Google Play app in development">
              <svg viewBox="0 0 24 26" fill="none" aria-hidden="true"><path d="M2.3 2.5L15.5 15.3M2.3 23.5L15.5 10.7M2 3.9C2 2.5 3.4 1.7 4.8 2.5L21 11.5C22.3 12.2 22.3 13.8 21 14.5L4.8 23.5C3.4 24.3 2 23.5 2 22.1Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7"/></svg>
              <span>Google Play<small>In development</small></span>
            </button>
          </div>
        </div>
        <City/>
      </section>
      <SectionNav options={nav}/>
      <Audience/>
      <section className="slice frame two-col faq" id="faq">
        <h2>Good to know.</h2>
        <div>{faqs.map(([question,answer])=><details key={question} name="faq">
          <summary>{question}<Plus/></summary><p>{answer}</p>
        </details>)}</div>
      </section>
    </main>
    <footer className="frame site-foot"><Brand/>
      <div className="row wrap"><a href={links.privacy}>Privacy</a><a href={links.terms}>Terms</a><a href={links.me}>By Utkarsh Jain <ArrowUpRight/></a></div>
      <a className="text-link" href={links.map}>Open the map <ArrowRight/></a>
    </footer>
    {scan&&<Modal title="Open GeoNotes on your phone" onClose={()=>show(false)} extra="handoff">
      <PhoneCode url={links.map} label="QR code for the GeoNotes map"/>
      <p>Scan with your phone’s camera to open the map. You can browse public pins without signing in.</p>
      <a className="text-link" href={links.map}>web.geonotes.in <ArrowUpRight/></a>
    </Modal>}
  </>
}
if(!import.meta.env.SSR)showPage(<Home/>)
