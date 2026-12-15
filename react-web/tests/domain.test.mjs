import test from 'node:test'
import assert from 'node:assert/strict'
import {trial,puzzles} from '../src/art/tiles.ts'
import {asCsv,asDraft,newDraft,defaultPlace,distance,uuid,requestedPlace,pair,pinColor} from '../src/map/domain.ts'
import {groupPins} from '../src/map/graphics.ts'

test('a pin remains private unless the author chooses its audience',()=>{
  const pin=newDraft(defaultPlace)
  assert.equal(pin.audience,'private')
  assert.equal(pin.circle_id,null)
  const groupPin=newDraft(defaultPlace,'walkers')
  assert.equal(groupPin.audience,'group')
  assert.equal(groupPin.circle_id,'walkers')
  const edit=asDraft({...groupPin,id:'pin',revision:3,author:{id:'a'},title:'Sunset'})
  assert.deepEqual(edit,{...groupPin,id:'pin',revision:3,title:'Sunset'})
})
test('parsed links reject malformed coordinates and identifiers',()=>{
  assert.deepEqual(pair(' -90.0, +180 '),{lat:-90,lng:180})
  assert.deepEqual(requestedPlace('?lat=0&lng=0'),{lat:0,lng:0,name:''})
  for(const bad of ['','?lng=0','?lat=1&lng=181','?lat=90.01&lng=1','?lat=8&lng=NaN','?lat=32&lng=2a'])assert.equal(requestedPlace(bad),null)
  const id='c404ab84-5547-4858-b822-d4502ff85edd'
  assert.equal(uuid(id),id)
  for(const bad of [null,'',id+'x',id+'/../'])assert.equal(uuid(bad),null)
})
test('coincident pins stay selectable at any zoom and retain their audiences',()=>{
  const one={id:'walk',author:{id:'Aditi'},audience:'friends',...defaultPlace}
  const two={...one,id:'festival',author:{id:'Bhavna'},audience:'public'}
  const far={...two,id:'monument',lat:18.9166,lng:72.823}
  for(const zoom of [7,14,19]){
    const marks=groupPins([one,two,far],zoom,two.id)
    assert.equal(marks.length,2)
    assert.equal(marks[0].selected,true)
    assert.deepEqual(marks[0].notes.map(n=>n.id),['walk','festival'])
    assert.equal(marks[0].note.id,'festival')
  }
  assert.equal(pinColor(one,'Aditi'),'mint')
  assert.equal(pinColor(one,'Bhavna'),'blue')
  assert.equal(pinColor(two),'pink')
  assert.equal(pinColor({...two,audience:'group'},'Charu'),'peach')
})
test('CSV escapes quotes, line breaks and spreadsheet formulas without altering negative coordinates',()=>{
  const out=asCsv([{title:'=2+2',body:'a "quote",\nnext',place:'   +1',lat:-9.5,lng:1,audience:'private',group_name:'@A'}])
  assert.equal(out.split('\r\n').length,2)
  assert.ok(out.includes("\"'=2+2\",\"a \"\"quote\"\",\nnext\",\"'   +1\",\"-9.5\",\"1\",\"private\",\"'@A\""))
  assert.equal(distance(1609.344,'mi'),'1.0 mi')
  assert.equal(distance(105,'km'),'105 m')
})
test('each desk puzzle has exactly one provable answer, derived from the same rule as its example',()=>{
  const transforms=[(m,y,x)=>m[y][4-x],(m,y,x)=>m[4-x][y],(m,y,x)=>[0,2,1,3][m[y][x]]]
  assert.equal(puzzles.length,transforms.length)
  for(const [i,rule] of transforms.entries()){
    const task=trial(i)
    const apply=m=>m.map((row,y)=>row.map((_,x)=>rule(m,y,x)))
    assert.deepEqual(task.result,apply(task.sample))
    assert.deepEqual(task.answer,apply(task.test))
    assert.equal(new Set(task.choices.map(m=>m.flat().join(','))).size,3)
    assert.equal(task.choices.filter(m=>m.flat().join()===task.answer.flat().join()).length,1)
  }
})
