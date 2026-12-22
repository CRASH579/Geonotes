import {createServer} from 'vite'
import {readFile,writeFile} from 'node:fs/promises'
import {createElement} from 'react'
import {renderToString} from 'react-dom/server'
import {resolve} from 'node:path'

const root=resolve(import.meta.dirname,'..')
// Production SSR must never invalidate the running developer server's optimized modules.
const vite=await createServer({root,appType:'custom',mode:'production',cacheDir:'node_modules/.vite-prerender',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}})
try {
  // Render only the public pages. Map state, accounts and pins never enter these files.
  for(const [path,view] of [['','landing'],['utkarsh/','portfolio'],['privacy/','legal'],['terms/','legal']]){
    const page=resolve(root,'dist',path,'index.html')
    const html=await readFile(page,'utf8')
    const {default:Page}=await vite.ssrLoadModule('/src/site/'+view+'.tsx')
    const markup=renderToString(createElement(Page,view==='legal'?{privacy:path==='privacy/'}:{}))
    if(!markup.includes('<h1')||!html.includes('<div id="root"></div>'))throw Error('Missing public markup for '+page)
    const ready=html.replace('<div id="root"></div>',()=>'<div id="root">'+markup+'</div>').replace(/<noscript>.*?<\/noscript>/s,'')
    await writeFile(page,ready)
  }
}finally{await vite.close()}
