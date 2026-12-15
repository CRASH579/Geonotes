/**
 * Build a transaction from a private export of GeoNotes' three Firestore collections.
 * Run with node restore-firestore.mjs <protected dir> <new SQL path>.
 * The export is never served to browsers. The destination file is private and exclusive.
 * Authenticated Firebase UID/email matches can be supplied as checked SHA-256 digests.
 */
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [, , folder, file]=process.argv
assert.ok(folder&&file,'Pass a source directory and an output filename outside the source tree.')
const hash=v=>createHash('sha256').update(v).digest('hex')
const mailHash=v=>hash(v.trim().toLowerCase())
const verified=new Set((process.env.VERIFIED_PAIRS||'').split(',').filter(Boolean))
assert.ok([...verified].every(d=>/^[a-f0-9]{64}$/.test(d)),'Only verified Firebase Authentication pair hashes are accepted')
const project=process.env.FIREBASE_PROJECT_ID
assert.ok(project && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project),'Set FIREBASE_PROJECT_ID to the verified source project')
const userEmail=process.env.GEO_OWNER
assert.ok(userEmail?.includes('@'),'Missing GEO_OWNER')
const adminHash=mailHash(userEmail)
const decode=v=>{
  if(v.arrayValue)return (v.arrayValue.values||[]).map(decode)
  if(v.mapValue)return object(v.mapValue.fields)
  const [k,val]=Object.entries(v)[0]
  assert.ok(['booleanValue','timestampValue','geoPointValue','stringValue','doubleValue','integerValue','nullValue'].includes(k),'New field type')
  return val
}
function object(record){return Object.fromEntries(Object.entries(record).map(([k,v])=>[k,decode(v)]))}
function docs(source,allowed){
  const prefix='projects/'+project+'/databases/(default)/documents/'+source+'/'
  const rows=JSON.parse(fs.readFileSync(path.join(folder,source+'.json'),'utf8'))
  assert.ok(Array.isArray(rows),'Expected a complete document array for '+source)
  const unique=new Set()
  return rows.map(doc=>{
    assert.ok(doc.name.startsWith(prefix),'Wrong Firestore project')
    assert.ok(doc.name.slice(prefix.length)&&!doc.name.slice(prefix.length).includes('/'),'Unexpected subcollection or missing document ID')
    assert.ok(!unique.has(doc.name),'Duplicate document ID')
    unique.add(doc.name)
    const fields=object(doc.fields)
    assert.ok(Object.keys(fields).every(k=>allowed.includes(k)),'Unexpected field in '+source+'. Check the source before importing.')
    return {fields,source_id:doc.name.slice(prefix.length),created_at:doc.createTime,updated_at:doc.updateTime,fingerprint:hash(JSON.stringify(doc))}
  })
}
const people=new Map(),profiles=[],connections=[],notes=[]
for(const {fields:f,...id} of docs('users',['email','uid','createdAt','username','friends','pendingFriends'])){
  assert.ok(f.uid&&f.email&&f.username,'Incomplete profile')
  const digest=mailHash(f.email)
  assert.ok(!people.has(f.uid)||people.get(f.uid).email_digest==='\\x'+digest,'Conflicting ownership')
  // Even the administrator must independently match the original Firebase Auth record.
  const trusted=verified.has(hash(f.uid+'|'+digest))
  people.set(f.uid,{firebase_uid:f.uid,email_digest:'\\x'+digest,verified_source:trusted})
  profiles.push({...id,firebase_uid:f.uid,original_handle:f.username,joined_at:f.createdAt})
  for(const kind of ['friends','pendingFriends'])for(const [ordinal,row] of (f[kind]||[]).entries()){
    const isText=typeof row==='string'
    if(!isText)assert.ok(Object.keys(row).every(k=>['uid','username','status','requestId'].includes(k)),'Unexpected connection format')
    connections.push({source_id:id.source_id,ordinal,kind,target_uid:isText?row:row.uid,handle:row.username??null,agreed:row.status??null,
      request_id:row.requestId??null,representation:isText?'uid':'entry'})
  }
}
assert.equal(new Set([...people.values()].map(v=>v.email_digest)).size,people.size,'More than one UID for the same verified email')
for(const source of ['notes','test-notes']){
  for(const {fields:f,...id} of docs(source,['title','location','text','content','timestamp','createdAt','uid','creator','visibility','visibility ','username','image'])){
    const p=f.location
    const lat=p.latitude??p.lat??p._lat, lng=p.longitude??p.lng??p._long
    assert.ok(Number.isFinite(lat)&&Number.isFinite(lng),'No coordinates')
    const owner_field=f.uid?'uid':f.creator?'creator':null
    const firebase_uid=owner_field?f[owner_field]:null
    assert.ok(firebase_uid===null||people.has(firebase_uid),'Missing original profile')
    const timestamp_field=f.timestamp?'timestamp':'createdAt'
    const original_access_field=Object.keys(f).find(k=>k.trim()==='visibility')??null
    notes.push({...id,source,owner_field,firebase_uid,original_handle:f.username??null,title:f.title??null,body:f.text??f.content??null,
      body_field:'text' in f?'text':'content' in f?'content':null,photo:f.image??null,lat,lng,
      coordinate_type:'latitude'in p?'geopoint':'lat'in p?'latlng':'legacy',
      original_access:original_access_field?f[original_access_field]:null,original_access_field,timestamp_field,noted_at:f[timestamp_field]})
  }
}
let sql='begin;\n'
sql+="insert into geo.admin_emails(digest) values(decode('"+adminHash+"','hex')) on conflict do nothing;\n"
for(const [table,rows] of Object.entries({early_identities:[...people.values()],early_profiles:profiles,early_connections:connections,early_notes:notes})){
  if(!rows.length)continue
  const cols=Object.keys(rows[0]).join(',')
  const b64=Buffer.from(JSON.stringify(rows)).toString('base64')
  sql+='create temporary table incoming_'+table+' on commit drop as select '+cols+
    " from jsonb_populate_recordset(null::geo."+table+", convert_from(decode('"+b64+"','base64'),'UTF8')::jsonb);\n"
  sql+='insert into geo.'+table+'('+cols+') select '+cols+' from incoming_'+table+' on conflict do nothing;\n'
  if(table==='early_identities'){
    sql+="do $$ begin if exists(select 1 from geo.early_identities x join incoming_early_identities i on i.email_digest=x.email_digest where i.firebase_uid<>x.firebase_uid) then raise exception 'Conflicting Firebase identities. Import rolled back.'; end if; end $$;\n"
    sql+='update geo.early_identities x set verified_source=true from incoming_early_identities i where x.firebase_uid=i.firebase_uid and x.email_digest=i.email_digest and i.verified_source;\n'
  }
  const checkCols=table==='early_identities'?'firebase_uid,email_digest':cols
  sql+='do $$ begin if exists(select '+checkCols+' from incoming_'+table+' except select '+checkCols+' from geo.'+table+
    ") then raise exception 'Conflicting "+table+" record. Import rolled back.'; end if; end $$;\n"
}
sql+='commit;\n'
fs.writeFileSync(file,sql,{flag:'wx',mode:0o600})
console.log({identities:people.size,trusted:[...people.values()].filter(p=>p.verified_source).length,profiles:profiles.length,connections:connections.length,
  total:notes.length,ownerless:notes.filter(n=>!n.firebase_uid).length,withAuthor:notes.filter(n=>n.firebase_uid).length})
