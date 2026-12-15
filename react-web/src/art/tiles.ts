export type Grid=number[][]
const seeds:Grid[]=[
  [[0,0,0,0,0],[0,1,1,0,0],[0,1,0,2,0],[0,1,0,0,0],[0,0,0,0,0]],
  [[0,0,0,0,0],[0,0,0,1,0],[0,0,2,1,0],[0,3,0,1,0],[0,0,0,0,0]],
  [[1,0,0,0,0],[1,0,2,2,0],[0,1,0,0,0],[0,0,3,0,0],[0,0,0,0,0]]
]
const rotate=(m:Grid)=>m[0].map((_,i)=>m.map(row=>row[i]).reverse())
const mirror=(m:Grid)=>m.map(row=>[...row].reverse())
const swap=(m:Grid)=>m.map(row=>row.map(v=>v===1?2:v===2?1:v))
export const puzzles=[
  {change:mirror,explain:'Flip each row left to right.'},
  {change:rotate,explain:'Turn the grid a quarter turn clockwise.'},
  {change:swap,explain:'Trade the green and pink tiles. The blue tiles stay put.'},
]
export function trial(n:number) {
  const rule=puzzles[n]
  const sample=seeds[n],test=seeds[(n+1)%seeds.length]
  return {sample,result:rule.change(sample),test,answer:rule.change(test),
    choices:[1,2,0].map(i=>puzzles[(i+n*2)%puzzles.length].change(test)),explain:rule.explain}
}
export const pigments=['#313244','#00feb5','#f5aac7','#89b4fa']
