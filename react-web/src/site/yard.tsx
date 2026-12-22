import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { compass, nameOf, ports, type Line, type Trip } from '../art/metro'

const side=80
const point=(line:Line,at:number,port:number)=>[
  at%line.size*side+[40,80,40,0,40][port],
  Math.floor(at/line.size)*side+[0,40,80,40,40][port]
]
function route(line:Line,trip:Trip|null){
  const start=point(line,line.start,3)
  let path=`M -19 ${start[1]} L ${start}`
  if(!trip)return path
  for(const leg of trip.path){
    const dest=point(line,leg.at,leg.leave)
    path+=Math.abs(leg.leave-leg.enter)===2?' L '+dest:` Q ${point(line,leg.at,4)} ${dest}`
  }
  if(!trip.issue)path+=` h 26`
  return path
}
function Train({line,trip,running,arrive}:{line:Line,trip:Trip|null,running:boolean,arrive:()=>void}){
  const path=useRef<SVGPathElement>(null),train=useRef<SVGGElement>(null)
  const callback=useRef(arrive)
  useEffect(()=>{callback.current=arrive})
  const size=side*line.size
  useEffect(()=>{
    const rail=path.current!,cart=train.current!,length=rail.getTotalLength()
    const draw=(d:number)=>{
      const p=rail.getPointAtLength(d),a=rail.getPointAtLength(Math.max(0,d-1)),b=rail.getPointAtLength(Math.min(d+1,length))
      const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
      rail.setAttribute('stroke-dasharray',d+' '+(length+1))
      cart.setAttribute('transform',`translate(${p.x},${p.y}) rotate(${angle}) scale(.89)`)
    }
    const short=matchMedia('(prefers-reduced-motion: reduce)').matches
    if(!trip||!running||short){
      draw(trip?length:2)
      if(running)callback.current()
      return
    }
    let frame=0
    const start=performance.now(),duration=Math.min(4700,length*2.8+250)
    function move(time:number){
      const ratio=Math.min(1,Math.max(0,(time-start)/duration))
      draw(length*ratio)
      if(ratio<1)frame=requestAnimationFrame(move)
      else callback.current()
    }
    draw(0)
    frame=requestAnimationFrame(move)
    return ()=>cancelAnimationFrame(frame)
  },[line,running,trip])
  return <svg className="metro-animation" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
    <path ref={path} d={route(line,trip)} stroke="var(--mint)" strokeWidth="5" strokeLinecap="round" fill="none" opacity={trip?1:0}/>
    <g ref={train}>
      <path fill="var(--butter)" opacity=".33" d="M12 -6L36 -13V13L12 6Z"/>
      <path d="M-18 -10H12L19 -4V4L12 10H-18Z" fill="var(--ink)" stroke="var(--bg)" strokeWidth="3"/>
      <path fill="var(--blue)" d="M-16 -7H12V-4H-16ZM-16 4H12V7H-16Z"/>
      <path fill="var(--bg)" d="M8 -7H13L16 -3V3L13 7H8ZM-12 -4H-8V4H-12ZM-4 -4H1V4H-4Z"/>
      <path fill="var(--mint)" d="M10 -5H13V5H10Z"/>
      <path fill="var(--rose)" d="M-19 -7H-16V-3H-19ZM-19 3H-16V7H-19Z"/>
    </g>
  </svg>
}

function RailPiece({id,kind,rotation}:{id:number,kind:number,rotation:number}){
  if(kind===7)return <svg className="metro-sky" aria-hidden="true" viewBox="0 0 80 80">
    <path fill="var(--surface)" d="M14 67V31H24V22H35V67H40V13H59V47H67V67Z"/>
    <path fill="var(--mantle)" d="M35 22H38V67H35ZM59 13H62V47H59Z"/>
    {Array.from({length:9},(_,j)=><rect key={j} x={j%3===0?21:j%3===1?44:52} y={j%3===0?36+j*3:21+Math.floor(j/3)*12} width="4" height="6" fill={(j*5+id)%4<2?'var(--peach)':'var(--surface2)'}/>)}
  </svg>
  const segment=(d:string)=><g>
    <path fill="none" stroke="var(--bg)" strokeWidth="28" d={d}/>
    <path fill="none" stroke="var(--surface2)" strokeWidth="23" strokeDasharray="4 6" d={d}/>
    <path fill="none" stroke="var(--text)" strokeWidth="15" d={d}/>
    <path fill="none" stroke="var(--surface)" strokeWidth="8" d={d}/>
  </g>
  return <svg className="metro-rails" viewBox="0 0 80 80" aria-hidden="true" style={{transform:`rotate(${rotation*90}deg)`}}>
    {segment(kind<4?'M40 0 Q40 40 80 40':'M0 40 H80')}
    {kind===6&&segment('M40 0 V80')}
  </svg>
}

type YardProps={
  line:Line, tiles:number[], trip:Trip|null, running:boolean, arrive:()=>void,
  rotate:(at:number,by:number)=>void
}
export function Yard({line,tiles,trip,running,arrive,rotate}:YardProps){
  const {size,start,end,stops}=line
  const [focus,move]=useState(start)
  const board=useRef<HTMLDivElement>(null)
  const locked=running||trip?.issue===null
  // Retain the cumulative angle so a 270° to 0° turn travels one quarter-turn.
  const [angles,spin]=useState(()=>tiles.map(n=>n<4?n:n===5?1:0))
  const [previous,sync]=useState(tiles)
  if(previous!==tiles){
    sync(tiles)
    spin(angles.map((angle,i)=>{
      const before=previous[i],after=tiles[i]
      if(before===after)return angle
      if(after>=4)return angle+1
      return angle+((after-before+4)%4===3?-1:(after-before+4)%4)
    }))
  }
  function keys(e:KeyboardEvent<HTMLButtonElement>,i:number){
    if(e.altKey||e.metaKey||e.ctrlKey)return
    const step:Record<string,number>={ArrowDown:size,ArrowLeft:-1,ArrowRight:1,ArrowUp:-size,Home:-(i%size),End:size-1-i%size}
    if(!(e.key in step))return
    e.preventDefault()
    const target=i+step[e.key]
    if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&Math.floor(target/size)!==Math.floor(i/size))return
    board.current?.querySelectorAll('button')[target]?.focus()
  }
  return <div className="metro-yard">
    <div className="metro-grid" role="group" aria-label="Railway. Use the arrow keys to move, Enter or Space to turn." ref={board} style={{gridTemplateColumns:`repeat(${size},1fr)`}}>
      {tiles.map((kind,i)=>{
        const stop=stops.indexOf(i),linked=line.gears.includes(i)
        const label=[
          nameOf(line,i),i===start?'start':i===end?'exit':'',stop!==-1?'stop '+(stop+1):'',
          kind===7?'building':kind===6?'fixed overpass':(kind<4?'bend ':'straight ')+ports[kind].map(p=>compass[p]).join(' and '),
          linked?'linked switch':'',kind<6?'rotate':''
        ].filter(Boolean).join(', ')
        const fault=trip?.fault===i&&!running
        return <button type="button" key={i} aria-label={label} aria-disabled={locked||kind>=6} tabIndex={focus===i?0:-1}
          className={'track'+(fault?' fault':'')+(linked?' linked':'')+(kind>=6?' fixed':'')}
          onFocus={()=>move(i)} onKeyDown={e=>keys(e,i)} onClick={e=>!locked&&kind<6&&rotate(i,e.shiftKey?-1:1)}
          onContextMenu={e=>{e.preventDefault();if(!locked&&kind<6)rotate(i,-1)}}>
          {i<size&&<small className="column-mark">{String.fromCharCode(65+i)}</small>}
          {i%size===0&&<small className="row-mark">{Math.floor(i/size)+1}</small>}
          {i===start&&<i className="entrance"/>}
          {i===end&&<i className="destination"><span/></i>}
          <RailPiece id={i} kind={kind} rotation={angles[i]}/>
          {linked&&<span className="link-mark" aria-hidden="true">✦</span>}
          {stop>=0&&<span className={'station'+(!running&&trip&&trip.passed>stop?' reached':'')}>{stop+1}</span>}
        </button>
      })}
      <Train line={line} trip={trip} running={running} arrive={arrive}/>
    </div>
  </div>
}
