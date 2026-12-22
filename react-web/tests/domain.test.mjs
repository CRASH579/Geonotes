import test from 'node:test'
import assert from 'node:assert/strict'
import {asCsv,asDraft,newDraft,defaultPlace,distance,uuid,requestedPlace,pair,pinColor,picnic,locationLink,lookup,rememberPlace} from '../src/map/domain.ts'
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
test('location links round trip without sending arbitrary text to search or silently including a label',()=>{
  const root='https://web.geonotes.in/'
  const pos={lat:28.4595,lng:77.0266,name:'Gurugram • अर्जुन मार्ग'}
  const plain=locationLink(root,pos)
  assert.equal(plain,root+'?lat=28.4595&lng=77.0266')
  assert.deepEqual(lookup(plain,root).place,{lat:pos.lat,lng:pos.lng,name:''})
  const named=locationLink(root,pos,true)
  assert.equal(new URL(named).search,new URL(plain).search)
  assert.equal(lookup(named,root).place.name,pos.name)
  assert.equal(lookup('28.4595, 77.0266',root).place.lat,pos.lat)
  assert.deepEqual(lookup(locationLink(root,picnic),root).place,picnic)
  assert.deepEqual(lookup(locationLink(root,defaultPlace),root).place,defaultPlace)
  const equator={lat:-1e-8,lng:2.3e-7,name:''}
  assert.deepEqual(lookup(locationLink(root,equator),root).place,equator)
  for(const value of ['91,75','12,190','1e9,0','geo:19,23','mailto:test@example.com','#access_token=test','//other.test','a'.repeat(121),'geo:?lat=2','?note=2','https://other.test/?lat=23&lng=77',root+'?lat=28&lat=18&lng=81',root+'?note=7',root+'?code=token']){
    assert.ok(lookup(value,root).error,value)
  }
  assert.equal(lookup(root+'?lat=28&lng=77#place=%E2%80%AEWelcome%0AHome',root).place.name,'Welcome Home')
  assert.equal(lookup('New Delhi',root).query,'New Delhi')
})
test('recent selections refresh their position, de-duplicate and stop at five',()=>{
  const points=[1,2,3,4,5,6].map(lng=>({lat:28,lng,name:'Gurugram'}))
  const list=points.reduce(rememberPlace,[])
  assert.deepEqual(list.map(x=>x.lng),[6,5,4,3,2])
  assert.deepEqual(rememberPlace(list,points[3]).map(x=>x.lng),[4,6,5,3,2])
})
