// Render the GeoNotes artwork and capture the portfolio preview from the local sites.
import { writeFile } from 'node:fs/promises'
import { chromium, expect } from '@playwright/test'
async function captureScenes(page){
  await page.goto('http://127.0.0.1:5180/')
  await page.waitForSelector('.city .artwork[data-ready=true]')
  const files=await page.evaluate(async()=>{
    const {mount}=await import('/src/art/stage.ts')
    const result={}
    const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
    const icon=new Image()
    icon.src='/geonotes.png'
    await icon.decode()
    for (const s of [192,512]){
      const c=canvas(s,s),ctx=c.getContext('2d')
      ctx.fillStyle='#11111b'
      ctx.fillRect(0,0,s,s)
      ctx.drawImage(icon,s*.16,s*.15,s*.68,s*.70)
      result['map-'+s+'.png']=c.toDataURL()
    }
    await document.fonts.load('bold 92px Space')
    for (const name of ['city','desk']){
      const model=(await import('/src/art/'+name+'.ts'))[name]()
      const city=name==='city', host=document.createElement('div')
      host.style.cssText='position:fixed;top:0;left:0;width:1440px;height:'+(city?1190:1014)+'px;pointer-events:none'
      document.body.append(host)
      const ctl=mount(host,model,0)
      const dom=host.firstElementChild
      result[name+'.webp']=dom.toDataURL('image/webp',.94)
      if(!city){ctl.dispose();host.remove();continue}
      const social=canvas(1200,630),ctx=social.getContext('2d')
      const g=ctx.createRadialGradient(790,300,25,790,300,660)
      g.addColorStop(0,'#2e2e50');g.addColorStop(1,'#11111b')
      ctx.fillStyle=g
      ctx.fillRect(0,0,1200,630)
      ctx.drawImage(dom,518,51,664,549)
      ctx.fillStyle='#cdd6f4';ctx.font='600 29px Space'
      ctx.drawImage(icon,56,77,50,52)
      ctx.fillText('GeoNotes',116,114)
      ctx.fillStyle='#eff1ff';ctx.font='700 75px Space';ctx.letterSpacing='-4px'
      ctx.fillText('Leave a note',56,292)
      ctx.fillStyle='#00feb5'
      ctx.fillText('on the map.',56,378)
      ctx.letterSpacing='0px';ctx.font='500 29px Space';ctx.fillStyle='#b4befe'
      ctx.fillText('geonotes.in',61,526)
      result['geonotes-social.png']=social.toDataURL()
      ctl.dispose()
      host.remove()
    }
    return result
  })
  for (const [file,data] of Object.entries(files)){
    const buffer=Buffer.from(data.split(',')[1],'base64')
    if(buffer.length<2200)throw Error('Empty render for '+file)
    await writeFile(new URL('../public/'+file,import.meta.url),buffer)
    console.log(file,buffer.length)
  }
}

const browser=await chromium.launch({channel:process.env.CHROMIUM_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1300,height:920}})
  if(!process.argv.includes('--portfolio'))await captureScenes(page)
  await page.setViewportSize({width:1200,height:630})
  await page.goto('http://127.0.0.1:5180/utkarsh/')
  await page.waitForSelector('.intro-copy h1')
  await page.addStyleTag({content:[
    '.frame{width:1040px}.bar{height:112px}',
    '#top-nav,.top-actions,.hometown,.intro-actions,.chapter,.end{display:none}',
    '.site-header{position:static;background:none}.bar:after{content:"utkarsh.geonotes.in";font:22px var(--mono);color:var(--sub)}',
    '.intro-copy{padding:86px 0}.folio h1{font-size:96px}.intro-role{font-size:35px}.intro-bio{font-size:28px;margin-top:42px}'
  ].join('')})
  await page.evaluate(()=>document.fonts.ready)
  await expect(page.getByRole('heading',{name:'Utkarsh Jain'})).toBeInViewport()
  await expect(page.locator('.intro-bio')).toBeInViewport({ratio:1})
  const preview=await page.screenshot({animations:'disabled'})
  await writeFile(new URL('../public/utkarsh-social.png',import.meta.url),preview)
}finally{await browser.close()}
