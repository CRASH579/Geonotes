import {turn,type Line} from '../src/art/metro.ts'

// Independent exhaustive search. Follow every reachable exit without consulting
// the production ride, using a bit per face (N,E,S,W) and pinned previous bends.
export function solve(line:Line,board=line.initial){
  const outlets=[3,6,12,9,10,5,15,0]
  const answers:{moves:number[],tiles:number[],path:number[]}[]=[]
  const size=line.size
  function search(at:number,enter:number,tiles:number[],moves:number[],path:number[],stops:number){
    const kind=tiles[at]
    if(kind===7||kind===undefined||path.filter(x=>x===at).length>=(kind===6?2:1))return
    const order=line.stops.indexOf(at)
    if(order!==-1){
      if(order!==stops)return
      stops++
    }
    const coupled=line.gears.includes(at)&&line.gears.some(i=>path.includes(i))
    const count=kind===6||coupled?1:kind>=4?2:4
    for(let i=0;i<count;i++){
      const turned=turn(line,tiles,at,i)
      const mask=outlets[turned[at]]
      if(!(mask&1<<enter))continue
      const exit=mask===15?(enter+2)%4:Math.log2(mask^(1<<enter))
      const next=at+[-size,1,size,-1][exit]
      const more=[...moves,...Array<number>(i).fill(at)]
      const trace=path.concat(at)
      if(exit===1&&at===line.end){
        if(stops===line.stops.length)answers.push({path:trace,tiles:turned,moves:more})
        continue
      }
      if((exit===1&&at%size===size-1)||(exit===3&&at%size===0))continue
      search(next,(exit+2)%4,turned,more,trace,stops)
    }
  }
  search(line.start,3,board,[],[],0)
  return answers
}
export const ticketDigest='e4f5a5d13418ab5c7bfa88bd0a7f5aa11a9ab60cfe0a0652dfa2ea9fc0050421'
