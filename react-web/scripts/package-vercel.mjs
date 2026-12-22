import {cpSync,existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {loadEnvFile} from 'node:process'

// Package only built website files. The database tools and private inputs are never deployment inputs.
const root=resolve(import.meta.dirname,'..')
const dest=resolve(process.argv[2]||root,'.vercel')
const output=join(dest,'output'), building=join(dest,'output-geonotes-'+process.pid)
const site=join(root,'dist')
if(existsSync(join(root,'.env.local')))loadEnvFile(join(root,'.env.local'))
const db=process.env.VITE_SUPABASE_URL
const publishable=process.env.VITE_SUPABASE_PUBLISHABLE_KEY
if(!publishable||!/^sb_publishable_[\w-]+$/.test(publishable))throw Error('Set the client-safe Supabase publishable key before packaging')
if(!db||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(db))throw Error('Set the public project URL before packaging')
if(process.argv[2]&&!existsSync(join(dest,'project.json')))throw Error('The release directory must be linked to the GeoNotes Vercel project')
if(existsSync(join(dest,'project.json'))){
  const project=JSON.parse(readFileSync(join(dest,'project.json'),'utf8'))
  // Hosted builds can provide only the project and team IDs in project.json.
  const hostedName=process.env.VERCEL==='1'&&!process.argv[2]?process.env.VERCEL_PROJECT_NAME:undefined
  if((project.projectName??hostedName)!=='geonotes-in')throw Error('Expected a personal geonotes-in project')
}
const geoShots=['map','nearby','compose','share'].flatMap(view=>['geonotes-'+view+'.webp','geonotes-'+view+'-phone.webp'])
for(const file of ['index.html','404.html','web/index.html','utkarsh/index.html','terms/index.html','privacy/index.html','Utkarsh-Jain.pdf',
  'utkarsh-social.png','jstudio-code.png','jstudio-session.png','jstudio-arrangement.png',...geoShots]){
  if(!existsSync(join(site,file)))throw Error('Missing build file '+file)
}
const files=readdirSync(site,{recursive:true,withFileTypes:true})
for(const entry of files){
  if(entry.name.startsWith('.')||entry.isSymbolicLink())throw Error('Unexpected hidden file or symlink')
  if(entry.isDirectory())continue
  if(!/\.(html|css|m?js|woff2|webp|pdf|png|svg|webmanifest|txt|xml|ico)$/.test(entry.name))throw Error('Unexpected output '+entry.name)
  if(!/\.(html|css|m?js|txt|xml|svg|webmanifest)$/.test(entry.name))continue
  const content=readFileSync(join(entry.parentPath,entry.name),'utf8')
  for(const jwt of content.matchAll(/eyJ[a-zA-Z0-9_-]{5,}\.([a-zA-Z0-9_-]{10,})\.[a-zA-Z0-9_-]{10,}/g)){
    const payload=JSON.parse(Buffer.from(jwt[1],'base64url').toString('utf8'))
    if(payload.role!=='anon')throw Error('Unexpected token in bundle')
  }
  if(/sb_secret_[a-zA-Z0-9_-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY|GOCSPX-|postgres(?:ql)?:\/\/[^/]+:[^/]+@|service_role\.[\w-]{10}|geonotes-[a-f0-9]{5}\b|firebaseio\.com|firestore\.googleapis\.com/.test(content))throw Error('Unexpected private configuration')
}
const modules=files.filter(e=>e.name.endsWith('.js')).map(e=>readFileSync(join(e.parentPath,e.name),'utf8'))
if(![db,publishable].every(value=>modules.some(code=>code.includes(value))))throw Error('Rebuild for your selected Supabase project')
for(const [page,required] of [
  ['index.html',['geonotes.in/','Open GeoNotes','India Gate']],
  ['404.html',['web.geonotes.in/','utkarsh.geonotes.in/','/Utkarsh-Jain.pdf']],
  ['utkarsh/index.html',['Utkarsh Jain','Play Last Metro','/Utkarsh-Jain.pdf','id="jstudio"','/jstudio-code.png','github.com/CRASH579/j-studio',
    'id="geonotes"','/geonotes-map.webp','/geonotes-map-phone.webp','github.com/CRASH579/Geonotes']],
  ['web/index.html',['<div id="root"','type="module"']],
]){
  const html=readFileSync(join(site,page),'utf8')
  if(!required.every(value=>html.includes(value)))throw Error('Incomplete page '+page)
  for(const [,asset] of html.matchAll(/(?:href|src)="(\/(?:assets\/[^"]+|[^"/]+\.(?:svg|png|webp|pdf)))"/g)){
    if(!existsSync(join(site,asset)))throw Error('Broken asset '+asset+' from '+page)
  }
}
const csp=[
  "default-src 'self'","base-uri 'none'","object-src 'none'","frame-ancestors 'none'","form-action 'self'",
  "script-src 'self' 'wasm-unsafe-eval'","style-src 'self' 'unsafe-inline'","font-src 'self' data:",
  "worker-src 'self' blob:","img-src 'self' data: blob: https://tile.openstreetmap.org https://tiles.openfreemap.org",
  "connect-src 'self' blob: data: "+db+" https://tiles.openfreemap.org https://photon.komoot.io https://tile.openstreetmap.org"
].join('; ')
const onHost=(value)=>[{type:'host',value}]
const redirect=(src,Location,host)=>({src,...host&&{has:onHost(host)},status:308,headers:{Location}})
const routes=[
  {src:'^/.*$',headers:{'Content-Security-Policy':csp,'Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'geolocation=(self), camera=(), microphone=(), payment=()','X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY','Cross-Origin-Opener-Policy':'same-origin-allow-popups'},continue:true},
  {src:'^/assets/.*$',headers:{'Cache-Control':'public, max-age=31536000, immutable'},continue:true},
  {src:'^/(?:index.html)?$',has:onHost('web.geonotes.in'),dest:'/web/index.html'},
  {src:'^/(?:index.html)?$',has:onHost('utkarsh.geonotes.in'),dest:'/utkarsh/index.html'},
  redirect('^/(?:map|web)/?$','https://web.geonotes.in/','geonotes.in'),
  redirect('^/utkarsh/?$','https://utkarsh.geonotes.in/','geonotes.in'),
  redirect('^/login/?$','https://web.geonotes.in/?signin=1'),
  redirect('^/signup/?$','https://web.geonotes.in/?signup=1'),
  redirect('^/about/?$','https://utkarsh.geonotes.in/'),
  redirect('^/projects/?$','https://utkarsh.geonotes.in/#work'),
  redirect('^/(?:resume|resume\\.pdf)/?$','https://utkarsh.geonotes.in/Utkarsh-Jain.pdf'),
  ...['web','utkarsh','terms','privacy'].map(name=>({src:'^/'+name+'/?$',dest:'/'+name+'/index.html'})),
  {src:'^/$',dest:'/index.html'}
]
// Vercel's Vite builder appends this error phase. Supply it for standalone prebuilt releases.
if(process.env.VERCEL!=='1')routes.push({handle:'error'},{status:404,src:'^(?!/api).*$',dest:'/404.html'})
mkdirSync(building,{recursive:true})
cpSync(site,join(building,'static'),{recursive:true})
writeFileSync(join(building,'config.json'),JSON.stringify({version:3,routes},null,2)+'\n')
if(existsSync(output)){
  if(lstatSync(output).isSymbolicLink()||!existsSync(join(output,'static','map.webmanifest')))throw Error('This output belongs to another project')
  rmSync(output,{recursive:true})
}
renameSync(building,output)
console.log('Ready for Vercel. Packaged '+files.filter(e=>e.isFile()).length+' public files.')
