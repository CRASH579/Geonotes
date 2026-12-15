// Capture the original Three.js meshes for link previews and browsers without WebGL.
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
const browser=await chromium.launch({channel:process.env.CHROMIUM_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1300,height:920}})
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
      const social=canvas(1200,630),ctx=social.getContext('2d')
      const g=ctx.createRadialGradient(790,300,25,790,300,660)
      g.addColorStop(0,'#2e2e50');g.addColorStop(1,'#11111b')
      ctx.fillStyle=g
      ctx.fillRect(0,0,1200,630)
      ctx.drawImage(dom,518,city?51:74,664,city?549:468)
      ctx.fillStyle='#cdd6f4';ctx.font='600 29px Space'
      if(city)ctx.drawImage(icon,56,77,50,52)
      ctx.fillText(city?'GeoNotes':'utkarsh.geonotes.in',city?116:61,114)
      ctx.fillStyle='#eff1ff';ctx.font=city?'700 75px Space':'700 104px Space';ctx.letterSpacing='-4px'
      ctx.fillText(city?'Leave a note':'Utkarsh',56,292)
      ctx.fillStyle='#00feb5'
      ctx.fillText(city?'on the map.':'Jain.',56,city?378:392)
      ctx.letterSpacing='0px';ctx.font='500 29px Space';ctx.fillStyle='#b4befe'
      ctx.fillText(city?'geonotes.in':'AI Research Engineer',61,526)
      result[(city?'geonotes':'utkarsh')+'-social.png']=social.toDataURL()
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
}finally{await browser.close()}
