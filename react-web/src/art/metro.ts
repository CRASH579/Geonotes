/** Tracks are numbered clockwise from the north-east bend. Then come
 * horizontal, vertical, an overpass (independent straight rails) and a building. */
export const ports:number[][]=[[0,1],[1,2],[2,3],[3,0],[1,3],[0,2],[0,1,2,3],[]]
export const compass=['north','east','south','west']
export type Line={
  name:string, size:number, start:number, end:number, stops:number[],
  gears:number[], initial:number[], clue:string
}
export const lines:Line[]=[
  {name:'Sikanderpur',size:4,start:8,end:7,stops:[5,14],gears:[],
    initial:[...('7252'+'3340'+'1124'+'2702')].map(Number),
    clue:'Leave the start heading up. After stop 1, find a way down to the bottom row.'},
  {name:'Cyber City',size:5,start:15,end:9,stops:[11,18,1],gears:[],
    initial:[...('72512'+'20124'+'70635'+'41132'+'22527')].map(Number),
    clue:'Cross the centre twice. Go east before stop 2 and north after it.'},
  {name:'Millennium City',size:6,start:24,end:11,stops:[19,22,32,8],gears:[13,9],
    initial:[...('725402'+'735105'+'225607'+'443632'+'404527'+'472072')].map(Number),
    clue:'Point the lower linked bend south and east. After stop 3, come up through both bridges.'}
]

export type Leg={at:number,enter:number,leave:number}
export type Trip={path:Leg[],passed:number,issue:string|null,fault:number}
export const nameOf=(line:Line,cell:number)=>String.fromCharCode(65+cell%line.size)+(Math.floor(cell/line.size)+1)

export function turn(line:Line,tiles:number[],at:number,by=1){
  if(!Number.isInteger(at)||tiles[at]===undefined||tiles[at]>=6)return tiles
  return tiles.map((n,i)=>{
    const delta=i===at?by:line.gears.includes(at)&&line.gears.includes(i)?-by:0
    return n<4?(n+4+delta%4)%4:n<6&&delta%2?9-n:n
  })
}

export function fits(line:Line,tiles:unknown):tiles is number[]{
  if(!Array.isArray(tiles)||tiles.length!==line.initial.length)return false
  const shape=(n:number)=>n<4?0:n<6?4:n
  if(!line.initial.every((n,i)=>Number.isInteger(tiles[i])&&tiles[i]>=0&&shape(tiles[i])===shape(n)))return false
  return !line.gears.length||line.gears.reduce((sum,i)=>sum+tiles[i]-line.initial[i],0)%4===0
}

// Follow the actual rails. A crossing can be visited twice from distinct directions.
export function ride(line:Line,tiles:number[]):Trip{
  const {start,end,size,stops}=line
  const path:Leg[]=[]
  const visited=new Set<number>()
  let at=start,enter=3,passed=0
  const fail=(issue:string):Trip=>({path,passed,issue,fault:at})
  for(;;){
    const key=at*4+enter, tile=tiles[at],cell=nameOf(line,at)
    if(visited.has(key))return fail('The train is circling back to '+cell+'.')
    visited.add(key)
    if(tile===7)return fail('A building blocks '+cell+'. Turn the track before it.')
    if(!ports[tile].includes(enter))return fail('The track at '+cell+' needs an opening on the '+compass[enter]+'.')
    const leave=tile===6?(enter+2)%4:ports[tile].find(n=>n!==enter)!
    path.push({at,enter,leave})
    const stop=stops.indexOf(at)
    if(stop!==-1){
      if(stop!==passed)return fail(`Stop ${passed+1} comes before stop ${stop+1}. Reroute at the previous bend.`)
      passed++
    }
    if(at===end&&leave===1){
      if(passed<stops.length)return fail(`You reached the exit before stop ${passed+1}.`)
      return {path,passed,issue:null,fault:-1}
    }
    const next=at+[-size,1,size,-1][leave]
    if(next<0||next>=tiles.length||(leave===1&&at%size===size-1)||(leave===3&&at%size===0))
      return fail('The track at '+cell+' leads off the map. Turn it back into the city.')
    at=next
    enter=(leave+2)%4
  }
}

export function scramble(line:Line,random=Math.random){
  let tiles=line.initial
  for(let i=0;i<tiles.length;i++)tiles=turn(line,tiles,i,Math.floor(random()*4))
  return ride(line,tiles).issue&&tiles.some((n,i)=>n!==line.initial[i])?tiles:[...line.initial]
}

export type Run={clears:number[][],start:number[],tiles:number[]}
export type Save={run:Run,ticket:number[][]}
export const fresh=(clears:number[][]=[],shuffle=false):Run=>{
  const next=lines[clears.length]
  const start=next?(shuffle?scramble(next):next.initial):[]
  return {clears,start,tiles:start}
}
const valid=(value:unknown):value is number[][]=>Array.isArray(value)&&value.length<=lines.length&&
  lines.slice(0,value.length).every((line,i)=>fits(line,value[i])&&!ride(line,value[i]).issue)

// Recheck the routes, including the mechanically coupled bends, on every restore.
export function restore(raw:string|null):Save{
  try{
    const {run,ticket}=JSON.parse(raw||'{}')
    const old=valid(ticket)&&ticket.length===lines.length?ticket:[]
    if(!valid(run?.clears))return {run:fresh(),ticket:old}
    const line=lines[run.clears.length]
    if(!line)return {run:fresh(run.clears),ticket:run.clears}
    if(!fits(line,run.start)||!fits(line,run.tiles)||!ride(line,run.start).issue)
      return {run:fresh(run.clears),ticket:old}
    return {run:{clears:run.clears,start:run.start,tiles:run.tiles},ticket:old}
  }catch{return {run:fresh(),ticket:[]}}
}

// A souvenir, not an access control. Unused track rotations never affect the ticket.
export function souvenir(ticket:number[][]){
  if(ticket.length!==lines.length||!valid(ticket))return ''
  const journey=lines.flatMap((line,i)=>ride(line,ticket[i]).path.map(leg=>leg.at))
  const stamp=[124,106,124,122,99,95,69,54,68,71,46,122,103,107,113]
  return stamp.map((n,i)=>String.fromCharCode(n^journey[i]^journey[i+15]^journey[i+30])).join('')
}
