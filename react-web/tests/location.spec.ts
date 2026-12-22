import {test,expect,type Page} from '@playwright/test'

const map=process.env.GEONOTES_TEST_ORIGIN==='https://geonotes.in'?'https://web.geonotes.in/':'/web/'
const gurugram={latitude:28.4595,longitude:77.0266,accuracy:12}
const dot=(page:Page)=>page.locator('.device-dot')
const click=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).click()
const x=(page:Page)=>dot(page).evaluate(el=>{
  const box=el.getBoundingClientRect()
  return Math.round(box.x+box.width/2)
})
const unobscured=(page:Page)=>dot(page).evaluate(el=>{
  const r=el.getBoundingClientRect()
  return r.width>=16&&r.height===r.width&&!!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.atlas')
})

for(const view of ['vector','raster']){
  test(view+' location moves independently, never follows a pan and recentres on demand',async({page,context})=>{
    if(view==='raster')await page.route('https://tiles.openfreemap.org/styles/**',r=>r.abort())
    const coordinates:number[]=[]
    page.on('request',req=>{
      if(req.url().endsWith('/rpc/map_notes')&&req.method()==='POST')coordinates.push(req.postDataJSON().p_lng)
    })
    await context.grantPermissions(['geolocation'])
    await context.setGeolocation(gurugram)
    await page.goto(map)
    await expect(page.locator('.atlas[data-view='+view+'][data-state=ready]')).toBeVisible({timeout:30000})
    await expect(page.locator('.place-card')).toHaveCount(0)
    await expect(dot(page)).toHaveCount(1)
    await expect.poll(()=>unobscured(page)).toBe(true)
    await click(page,'Locate me')
    const place=page.getByRole('complementary',{name:'My location'})
    await expect(place).toContainText('28.45950, 77.02660')
    await expect(place).toContainText('12 m')
    await expect(page.locator('.cursor-pin')).toHaveCount(0)
    await expect.poll(()=>coordinates.some(lng=>Math.abs(lng-gurugram.longitude)<.000001)).toBe(true)
    const initial=await x(page)
    await click(page,'Share location')
    const share=page.getByLabel('Share link')
    await expect(share).toHaveValue(/lat=28\.4595&lng=77\.0266$/)
    await context.setGeolocation({...gurugram,longitude:77.0274,accuracy:8})
    await expect.poll(async()=>await x(page)-initial).toBeGreaterThan(60)
    await expect(share).toHaveValue(/lat=28\.4595&lng=77\.0266$/)
    await click(page,'Close')
    await expect(place).toContainText('77.02740')
    await expect(place).toContainText('8 m')
    expect(coordinates.some(lng=>Math.abs(lng-77.0274)<.000001)).toBe(false)
    await click(page,'Locate me')
    await expect.poll(async()=>Math.abs(await x(page)-initial)).toBeLessThan(2)
    await click(page,'Close panel')
    const {width,height}=page.viewportSize()!
    await page.mouse.move(width/2,height/2)
    await page.mouse.down()
    await page.mouse.move(width/2-90,height/2,{steps:15})
    await page.mouse.up()
    await expect.poll(async()=>initial-await x(page)).toBeGreaterThan(55)
    await click(page,'Map layers')
    await click(page,'Day')
    await expect(dot(page)).toHaveCount(1)
    await click(page,'Back to map')
    await page.getByLabel('Search places',{exact:true}).click()
    await click(page,'My location')
    await expect.poll(async()=>Math.abs(await x(page)-initial)).toBeLessThan(2)
    await expect.poll(()=>unobscured(page)).toBe(true)
    await click(page,'Close panel')
    await click(page,'Zoom in')
    await expect(dot(page)).toHaveCount(1)
    await context.clearPermissions()
    // WebKit's test driver can leave the active document granted and continue
    // delivering fixes after reset. Verify a new document receives the reset.
    const permission=()=>page.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state)
    if(await permission()==='granted'){
      await page.reload()
      await expect(page.locator('.place-card')).toContainText('India Gate')
    }
    await expect.poll(permission).not.toBe('granted')
    await expect(dot(page)).toHaveCount(0)
    await expect(page.locator('.has-location')).toHaveCount(0)
  })
}

test('locate stays tappable in landscape and clears the sheet on a short phone',async({page,context})=>{
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation(gurugram)
  await page.goto(map)
  await expect(page.locator('.atlas[data-state=ready]')).toBeVisible({timeout:30000})
  for(const [width,height] of [[844,390],[568,320],[320,568],[390,844]]){
    await page.setViewportSize({width,height})
    await click(page,'Locate me')
    await expect(page.getByRole('complementary',{name:'My location'})).toBeVisible()
    await expect.poll(()=>unobscured(page)).toBe(true)
    if(width<=760&&height<=580){
      await click(page,'Expand panel')
      await expect(page.getByRole('button',{name:'Share location'})).toBeVisible()
      await click(page,'Collapse panel')
    }
    await click(page,'Close panel')
  }
})

// A deterministic provider exercises OS callbacks that Chrome's permission
// override cannot deliver on demand, including a fix arriving after clearWatch.
async function device(page:Page,queryAvailable=true){
  await page.addInitScript(({queryAvailable,point})=>{
    let hidden=false
    const status=Object.assign(new EventTarget(),{state:'prompt' as PermissionState})
    Object.defineProperty(navigator,'permissions',{value:queryAvailable?{query:async()=>status}:undefined})
    const calls:{ok:PositionCallback,bad:PositionErrorCallback}[]=[]
    const cleared=new Set<number>()
    Object.defineProperty(navigator,'geolocation',{value:{
      watchPosition(ok:PositionCallback,bad:PositionErrorCallback){calls.push({ok,bad});return calls.length-1},
      clearWatch(id:number){cleared.add(id)}
    }})
    Object.defineProperty(document,'hidden',{get:()=>hidden})
    const emulate=(action:string)=>{
      if(action==='grant'||action==='deny'){
        status.state=action==='grant'?'granted':'denied'
        status.dispatchEvent(new Event('change'))
      }
      if(action==='hide'||action==='show'){
        hidden=action==='hide'
        document.dispatchEvent(new Event('visibilitychange'))
      }
      if(action==='timeout')calls.at(-1)!.bad({code:3} as GeolocationPositionError)
      if(action==='gap')calls.at(-1)!.bad({code:2} as GeolocationPositionError)
      if(action==='late'||action==='fix'){
        const cb=action==='late'?calls[0]:calls.at(-1)!
        cb.ok({coords:{...point,latitude:action==='late'?12.9716:point.latitude}} as GeolocationPosition)
      }
      return {started:calls.length,stopped:Array.from(cleared)}
    }
    Object.assign(window,{emulate})
  },{queryAvailable,point:gurugram})
  await page.goto(map)
  await expect(page.locator('.atlas[data-state=ready]')).toBeVisible({timeout:30000})
  return (action:string)=>page.evaluate(action=>(window as unknown as {
    emulate:(a:string)=>{started:number,stopped:number[]}
  }).emulate(action),action)
}

test('location waits for permission, pauses in the background and drops revoked fixes',async({page})=>{
  const event=await device(page)
  const button=page.getByRole('button',{name:'Locate me'})
  expect(await event('status')).toEqual({started:0,stopped:[]})
  await button.click()
  await expect(button).toHaveAttribute('aria-busy','true')
  expect(await event('grant')).toEqual({started:1,stopped:[]})
  await event('fix')
  await expect(dot(page)).toHaveCount(1)
  await expect(page.locator('.place-card')).toContainText('28.45950')
  const marker=await dot(page).elementHandle()
  await event('gap')
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await event('fix')
  expect(await marker!.evaluate(el=>el.isConnected)).toBe(true)
  expect(await event('hide')).toEqual({started:1,stopped:[0]})
  await expect(dot(page)).toHaveCount(0)
  await event('late')
  expect(await event('show')).toEqual({started:2,stopped:[0]})
  expect(await event('show')).toEqual({started:2,stopped:[0]})
  await event('fix')
  await event('late')
  await expect(page.locator('.place-card')).toContainText('28.45950')
  await event('gap')
  expect(await event('deny')).toEqual({started:2,stopped:[0,1]})
  await expect(dot(page)).toHaveCount(0)
  await expect(page.locator('.device-panel')).toHaveCount(0)
  await button.click()
  await expect(page.getByRole('alert')).toContainText('Allow location')
  await expect(button).toBeEnabled()
  await click(page,'Dismiss')
  expect(await event('grant')).toEqual({started:3,stopped:[0,1]})
  await event('fix')
  await expect(dot(page)).toHaveCount(1)
  await event('gap')
  await expect(dot(page)).toHaveCount(0,{timeout:15000})
  await event('fix')
  await expect(dot(page)).toHaveCount(1)
})

test('without Permissions API the button handles a timeout, retry and a newer selection',async({page})=>{
  const event=await device(page,false)
  expect(await event('status')).toEqual({started:0,stopped:[]})
  await click(page,'Locate me')
  await event('timeout')
  await expect(page.getByRole('alert')).toContainText('timed out')
  await click(page,'Locate me')
  expect(await event('status')).toEqual({started:2,stopped:[0]})
  const input=page.getByLabel('Search places',{exact:true})
  await input.fill('28.61293, 77.22949')
  await input.press('Enter')
  await event('fix')
  await expect(dot(page)).toHaveCount(1)
  await expect(page.locator('.place-card')).toContainText('28.61293')
  await click(page,'Locate me')
  await expect(page.locator('.place-card')).toContainText('28.45950')
  expect(await event('status')).toEqual({started:2,stopped:[0]})
})

test('animation and the first layout pass keep the granted position on screen',async({page,context})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({...gurugram,latitude:28.4948,longitude:77.0884})
  // Force the first GPS reading to arrive before the asynchronous map style.
  await page.route('https://tiles.openfreemap.org/styles/**',async route=>{
    await page.locator('.has-location').waitFor()
    await route.continue()
  })
  await page.goto(map)
  await dot(page).waitFor()
  const {width,height}=page.viewportSize()!
  await page.setViewportSize({width,height:height-2})
  await expect(page.locator('.atlas[data-view=vector][data-state=ready]')).toBeVisible({timeout:30000})
  await expect.poll(()=>unobscured(page)).toBe(true)
  const focus=await x(page)
  await page.mouse.move(width/2,height/2)
  await page.mouse.down()
  await page.mouse.move(width/2-105,height/2+90,{steps:16})
  await page.mouse.up()
  await expect.poll(async()=>focus-await x(page)).toBeGreaterThan(60)
  await click(page,'Locate me')
  await expect.poll(async()=>Math.abs(await x(page)-focus)).toBeLessThan(2)
  await expect(page.locator('.place-card')).toContainText('28.49480, 77.08840')
})
