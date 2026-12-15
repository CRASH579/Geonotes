import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdtempSync,rmSync,readFileSync,writeFileSync,statSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'

const hash=text=>createHash('sha256').update(text).digest('hex')
const iso='2024-04-07T07:15:32.000Z'
const str=stringValue=>({stringValue})
const doc=(collection,id,fields)=>({name:'projects/geonotes-fixture/databases/(default)/documents/'+collection+'/'+id,
  fields,createTime:iso,updateTime:iso})
function sample(t){
  const root=mkdtempSync(join(tmpdir(),'geonotes-fixture-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const person={uid:str('aditi-auth'),email:str('Aditi@EXAMPLE.invalid'),username:str('Aditi'),createdAt:{timestampValue:iso}}
  const people=[doc('users','aditi',person)]
  const entry=doc('notes','museum',{text:str("Meet at the café’s north door."),location:{geoPointValue:{latitude:28.61,longitude:77.23}},timestamp:{timestampValue:iso}})
  const notes=[entry]
  const output=join(root,'check.sql')
  const run=(proof='')=>{
    for(const [collection,items] of Object.entries({users:people,notes,'test-notes':[]})){
      writeFileSync(join(root,collection+'.json'),JSON.stringify(items))
    }
    return spawnSync(process.execPath,[join(import.meta.dirname,'../../supabase/scripts/restore-firestore.mjs'),root,output],
      {encoding:'utf8',env:{FIREBASE_PROJECT_ID:'geonotes-fixture',GEO_OWNER:'aditi@example.invalid',VERIFIED_PAIRS:proof}})
  }
  const decode=table=>{
    const sql=readFileSync(output,'utf8').split('\n').find(l=>l.startsWith('create temporary table incoming_'+table+' '))
    return JSON.parse(Buffer.from(sql.match(/decode\('([A-Za-z0-9+/=]+)'/)[1],'base64').toString())
  }
  return {people,notes,person,run,decode,output}
}

test('an editable profile using the admin address cannot claim the original library',t=>{
  const {run,decode,output}=sample(t)
  assert.equal(run().status,0)
  assert.equal(decode('early_identities')[0].verified_source,false)
  assert.equal(decode('early_notes')[0].firebase_uid,null)
  assert.equal(decode('early_notes')[0].body,"Meet at the café’s north door.")
  assert.equal(statSync(output).mode&0o777,0o600)
  assert.equal(readFileSync(output,'utf8').includes('aditi@example.invalid'),false)
  assert.notEqual(run().status,0,'the importer must refuse to overwrite a private export')
})
test('an independent UID and email match combines duplicate profiles without losing either document',t=>{
  const {run,decode,person,people}=sample(t)
  people.push(doc('users','second',person))
  const pair=hash('aditi-auth|'+hash('aditi@example.invalid'))
  assert.equal(run(pair).status,0)
  assert.equal(decode('early_profiles').length,2)
  assert.equal(decode('early_identities').length,1)
  assert.equal(decode('early_identities')[0].verified_source,true)
})
test('refuse a collection from a different project before writing any rows',t=>{
  const {run,notes}=sample(t)
  notes[0].name=notes[0].name.replace('/geonotes-fixture/','/different-project/')
  const result=run()
  assert.notEqual(result.status,0)
  assert.match(result.stderr,/Wrong Firestore project/)
})
test('reject ambiguous identities, malformed proofs and unexpected Firestore fields',t=>{
  const {run,person,people,notes}=sample(t)
  assert.notEqual(run('aditi-auth').status,0)
  people.push(doc('users','two',{...person,uid:str('unrelated')}))
  assert.notEqual(run().status,0)
  people.pop()
  notes[0].fields.unexpected=str('pause to review')
  assert.notEqual(run().status,0)
})
