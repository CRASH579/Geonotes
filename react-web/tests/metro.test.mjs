import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lines,turn,ride,restore,fits,fresh,scramble,souvenir} from '../src/art/metro.ts'
import {infer,positions,solved,FLAG,HIDDEN,neighbours} from '../src/art/mines.ts'
import {solve,ticketDigest} from './solutions.ts'

const solutions=lines.map(line=>solve(line))
const ticket=solutions.map(paths=>paths[0].tiles)
for(const [i,line] of lines.entries()){
  test(line.name+' has one route, starts scrambled and follows the visitor’s actual rotations',()=>{
    assert.equal(solutions[i].length,1)
    const {path,moves,tiles}=solutions[i][0]
    assert.ok(moves.length>6)
    assert.ok(ride(line,line.initial).issue)
    const actual=moves.reduce((board,at)=>turn(line,board,at),line.initial)
    assert.deepEqual(actual,tiles)
    const result=ride(line,actual)
    assert.equal(result.issue,null)
    assert.deepEqual(result.path.map(x=>x.at),path)
    assert.equal(result.passed,line.stops.length)
    for(const at of new Set(path)){
      if(actual[at]>=6)continue
      assert.ok(ride(line,turn(line,actual,at)).issue)
    }
  })
}
test('the last line requires both bridges in both directions and coupled turns',()=>{
  const line=lines[2],tiles=ticket[2]
  for(const [i,t] of tiles.entries()){
    if(t===6)assert.equal(ride(line,tiles).path.filter(x=>x.at===i).length,2)
  }
  const [a,b]=line.gears
  const linked=turn(line,tiles,a)
  assert.equal(linked[b],(tiles[b]+3)%4)
  assert.deepEqual(turn(line,linked,b),tiles)
  linked[b]=tiles[b]
  assert.ok(!fits(line,linked))
  assert.equal(souvenir([...ticket.slice(0,2),linked]),'')
})
test('new scrambles retain the solution and the same souvenir across unused rotations',()=>{
  let seed=72
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<64;i++){
    const boards=lines.map(line=>{
      const setup=scramble(line,random)
      assert.ok(ride(line,setup).issue)
      assert.ok(fits(line,setup))
      const paths=solve(line,setup)
      assert.equal(paths.length,1)
      return paths[0].tiles
    })
    assert.equal(createHash('sha256').update(souvenir(boards)).digest('hex'),ticketDigest)
  }
})
test('only validated trips restore progression or unlock a ticket',()=>{
  for(const value of [null,'{','{}','{"won":true}',JSON.stringify({run:{clears:ticket.slice(1)},ticket:lines.map(l=>l.initial)})]){
    assert.deepEqual(restore(value),{run:fresh(),ticket:[]})
  }
  const partial=fresh([ticket[0]])
  partial.tiles=turn(lines[1],partial.start,1)
  assert.deepEqual(restore(JSON.stringify({run:partial})),{run:partial,ticket:[]})
  assert.equal(souvenir(ticket.slice(0,2)),'')
  assert.deepEqual(restore(JSON.stringify({run:fresh(ticket)})).ticket,ticket)
})
test('the walkthrough can justify every inference from exposed neighbours',()=>{
  assert.equal(positions[0].filter(x=>x===FLAG).length,0)
  assert.ok(positions[0].includes(HIDDEN))
  for(const [i,board] of positions.entries()){
    const move=infer(board)
    if(!move){assert.equal(i,positions.length-1);break}
    const {at,hidden,mark}=move
    const adjacent=neighbours(at)
    const remaining=board[at]-adjacent.filter(x=>board[x]===FLAG).length
    assert.equal(remaining,mark?hidden.length:0)
    for(const k of hidden){
      assert.equal(board[k],HIDDEN)
      assert.equal(positions[i+1][k],solved[k])
      assert.equal(solved[k]===FLAG,mark)
    }
  }
  assert.deepEqual(positions.at(-1),solved)
})
