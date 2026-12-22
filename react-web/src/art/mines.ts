/** A small, fixed position for illustrating the two local rules in AI.pde.
 * The solver receives only the numbers already exposed to the player. */
export const columns=7
const height=4, mines=new Set([2,6,9,18,21,26])
export const FLAG=-2, HIDDEN=-1
export function neighbours(at:number){
  const result:number[]=[]
  for(let y=-1;y<=1;y++){
    for(let x=-1;x<=1;x++){
      const c=at%columns+x,r=Math.floor(at/columns)+y
      if(c>=0&&c<columns&&r>=0&&r<height&&(x||y))result.push(c+r*columns)
    }
  }
  return result
}
const count=(i:number)=>neighbours(i).filter(n=>mines.has(n)).length
export const solved=Array.from({length:columns*height},(_,i)=>mines.has(i)?FLAG:count(i))
const initial=solved.map((value,i)=>value===FLAG||[3,4,10,11,13,17,20,24,27].includes(i)?HIDDEN:value)
export function infer(board:number[]){
  for(let at=0;at<board.length;at++){
    const n=board[at]
    if(n<=0)continue
    const around=neighbours(at)
    const hidden=around.filter(i=>board[i]===HIDDEN)
    const flags=around.filter(i=>board[i]===FLAG).length
    if(!hidden.length)continue
    if(flags===n||flags+hidden.length===n)return {at,hidden,flags,mark:flags!==n}
  }
  return null
}
export function progress(board:number[],move:NonNullable<ReturnType<typeof infer>>){
  return board.map((v,i)=>move.hidden.includes(i)?move.mark?FLAG:count(i):v)
}
export const positions=[initial]
for(;;){
  const board=positions.at(-1)!
  const next=infer(board)
  if(!next)break
  positions.push(progress(board,next))
}
