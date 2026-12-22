import {test,expect,type Page} from '@playwright/test'

const production=process.env.GEONOTES_TEST_ORIGIN==='https://geonotes.in'
const map=production?'https://web.geonotes.in/':'/web/'
const portfolio=production?'https://utkarsh.geonotes.in/':'/utkarsh/'
const press=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).click()
const errors=new WeakMap<Page,string[]>()
test.beforeEach(async({page})=>{
  const found:string[]=[]
  errors.set(page,found)
  page.on('pageerror',e=>found.push(e.message.slice(0,165)))
  page.on('console',m=>{if(/Hydration failed|Content Security Policy|Minified React error/i.test(m.text()))found.push(m.text().slice(0,160))})
})
test.afterEach(async({page})=>expect(errors.get(page)).toEqual([]))
async function noOverlap(page:Page,selector:string){
  await page.evaluate(()=>document.fonts.ready)
  // Sample both elements in the same frame after a viewport resize.
  const bounds=await page.evaluate(async target=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const rect=document.querySelector(target)!.getBoundingClientRect()
    const nav=document.querySelector('.section-nav')!.getBoundingClientRect()
    return {width:window.innerWidth,scroll:Math.max(document.body.scrollWidth,document.documentElement.scrollWidth),
      gap:Math.max(nav.top-rect.bottom,rect.top-nav.bottom)}
  },selector)
  expect(bounds.gap,'space between the nav and actions at '+bounds.width).toBeGreaterThanOrEqual(0)
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.width)
}
test('broken links offer valid destinations and preserve the error status',async({page})=>{
  const hosts=['https://geonotes.in/','https://web.geonotes.in/','https://utkarsh.geonotes.in/']
  for(const url of production?hosts.map(site=>site+'unknown-station'):['/404.html']){
    const response=await page.goto(url)
    expect(response?.status()).toBe(production?404:200)
    await expect(page.getByRole('heading',{name:'No stop here.'})).toBeVisible()
    const targets=await page.getByRole('navigation',{name:'Destinations'}).getByRole('link')
      .evaluateAll(links=>links.map(link=>link.getAttribute('href')).sort())
    expect(targets).toEqual([...hosts,hosts[2]+'Utkarsh-Jain.pdf'].sort())
    expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true)
  }
})

test('public examples, visibility, account recovery FAQ and map handoff',async({page})=>{
  await page.goto('/')
  await expect(page.locator('.artwork[data-ready=true] canvas')).toBeVisible({timeout:23000})
  await noOverlap(page,'.examples')
  await press(page,'Preview Tea stall pin')
  await expect(page.locator('.pin-audience')).toHaveText('Public')
  await press(page,'Preview India Gate pin')
  await expect(page.locator('.pin-audience')).toHaveText('Friends')
  await press(page,'Tea stall · Public')
  await expect(page.locator('.pin-caption')).toHaveText('Ask for the ginger chai.')
  await press(page,'Footbridge · Only me')
  await expect(page.locator('.pin-caption')).toHaveText('Best spot for sunset.')
  await press(page,'How it works')
  for(const [option,text] of [['Group','members of the group'],['Friends','accepted as a friend'],['Public','Anyone browsing'],['Only me','Only you']]){
    await press(page,option)
    await expect(page.locator('.explain')).toContainText(text)
  }
  await press(page,'FAQ')
  await page.getByText('What about my old GeoNotes pins?').click()
  await expect(page.locator('details[open]')).toContainText('Restore library')
  await press(page,'Overview')
  await expect(page.getByRole('button',{name:'Google Play app in development'})).toBeDisabled()
  await page.getByRole('link',{name:'Open GeoNotes',exact:true}).click()
  await expect(page.locator('.place-card h2')).toHaveText('India Gate')
  await press(page,'Add note here')
  await expect(page.getByRole('dialog')).toContainText('Sign in to keep this pin')
  await press(page,'Sign up')
  await expect(page.getByRole('heading',{name:'Create an account'})).toBeVisible()
  await page.getByRole('dialog').getByRole('button',{name:'Sign in',exact:true}).click()
  await press(page,'Forgot password?')
  await expect(page.getByRole('heading',{name:'Reset your password'})).toBeVisible()
  await press(page,'Close')
})
test('opening a shared place keeps it selected even with device access',async({page,context})=>{
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({latitude:28.4595,longitude:77.0266})
  const requests:string[]=[]
  page.on('request',r=>{if(r.url().includes('/rpc/'))requests.push(r.postData()??'')})
  await page.goto(map+'?lat=28.61293&lng=77.22949')
  await expect(page.getByRole('img',{name:'Your current location'})).toHaveCount(1)
  await expect(page.locator('.atlas[data-state=ready]')).toBeVisible({timeout:30000})
  await expect(page.locator('.place-card')).toContainText('India Gate')
  await press(page,'Share location')
  await expect(page.getByLabel('Share link')).toHaveValue(/lat=28\.61293&lng=77\.22949$/)
  await expect.poll(()=>requests.some(r=>r.includes('28.61293'))).toBe(true)
  expect(requests.some(r=>r.includes('28.4595'))).toBe(false)
  await press(page,'Close')
  await press(page,'Locate me')
  await expect(page.locator('.place-card')).toContainText('28.45950, 77.02660')
  const search=page.getByLabel('Search places',{exact:true})
  await search.fill('12.9716, 77.5946')
  await search.press('Enter')
  await expect(page.locator('.place-card')).toContainText('12.97160, 77.59460')
  await press(page,'Map layers')
  await press(page,'Day')
  await expect(page.locator('main')).toHaveClass(/theme-day/)
  await press(page,'Back to map')
  await press(page,'Notes')
  await press(page,'Public')
  await expect(page.getByRole('button',{name:'Sign in for your notes'})).toBeVisible()
  await press(page,'People')
  await expect(page.getByRole('dialog')).toContainText('Sign in to find friends')
  await press(page,'Close')
})
test('a nearby note keeps its text, location and audience readable',async({page})=>{
  const note={
    id:'07cc2000-e743-4bcc-b0de-000000000000',title:'Sunday photo walk',body:'Meet by the lawns at 7 am.',
    lat:28.61442,lng:77.22706,place:'India Gate lawns',distance:290,audience:'public',
    author:{id:'1cebe555-ad20-48e6-94a3-ac62bf8912ee',label:'Isha',handle:'isha',color:'peach'}
  }
  await page.route('**/rest/v1/rpc/map_notes',route=>route.fulfill({json:[note]}))
  await page.goto(map+'?lat=28.61293&lng=77.22949')
  await press(page,'Notes')
  const tile=page.locator('.note-tile').filter({hasText:note.title})
  await expect(tile).toContainText(note.body)
  await expect(tile).toContainText('India Gate lawns · 290 m')
  await expect(tile).toContainText('@isha')
  expect(await tile.evaluate(el=>{
    const rows=Array.from(el.children,child=>child.getBoundingClientRect())
    return rows.every((r,i)=>r.height>0&&(!i||r.top>=rows[i-1].bottom))
  })).toBe(true)
})
test('tile failure uses an interactive fallback',async({page})=>{
  await page.route('https://tiles.openfreemap.org/styles/**',route=>route.abort())
  await page.goto(map+'?lat=28.4595&lng=77.0266')
  await expect(page.locator('.atlas[data-view=raster][data-state=ready]')).toBeVisible({timeout:30000})
  await expect(page.locator('.place-card')).toContainText('28.45950, 77.02660')
  await press(page,'Close panel')
  await press(page,'Zoom in')
  await page.locator('.leaflet-container').click({position:{x:175,y:205}})
  await expect(page.locator('.place-card h2')).toHaveText('Dropped pin')
})
test('narrow phones through wide desktops retain the action and navigation without horizontal overflow',async({page},info)=>{
  const sizes=info.project.name==='phone'?[[320,568],[360,664],[375,814],[412,915],[540,790],[768,1024],[1024,820]]:[[800,640],[902,697],[1100,680],[1360,840],[1540,900]]
  for(const [path,action] of [['/','.examples'],[portfolio,'.intro-actions']]){
    await page.goto(path)
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      if(path==='/')await noOverlap(page,action)
      else{
        await page.evaluate(()=>document.fonts.ready)
        await expect(page.locator('.play-metro')).toBeVisible()
        expect(await page.evaluate(()=>document.body.scrollWidth<=window.innerWidth)).toBe(true)
      }
      const controls=await page.locator('.hero-actions a,.hero-actions button,.section-nav button,.intro-actions a,.intro-actions button,.top-actions button:visible,.top-actions a').all()
      for(const control of controls){
        const box=await control.boundingBox()
        expect(box!.x,'left edge at '+width).toBeGreaterThanOrEqual(0)
        expect(box!.x+box!.width,'right edge at '+width).toBeLessThanOrEqual(width+1)
      }
    }
  }
})

test('contact and menu fit from the first frame after rotating a phone with reduced motion',async({page})=>{
  await page.setViewportSize({width:1024,height:820})
  await page.goto(portfolio)
  await page.evaluate(()=>document.fonts.ready)
  const measured=await page.evaluateHandle(()=>{
    const first:number[]=[]
    window.addEventListener('resize',()=>{
      if(innerWidth!==320||first.length)return
      first.push(innerWidth,document.body.scrollWidth,
        document.querySelector('.nav-toggle')!.getBoundingClientRect().right,
        document.querySelector('#contact a')!.getBoundingClientRect().right)
    })
    return first
  })
  await page.setViewportSize({width:320,height:568})
  await page.waitForFunction(values=>values.length>0,measured,{timeout:5000})
  const [width,body,menu,email]=await measured.jsonValue()
  expect(width).toBe(320)
  expect(body).toBe(width)
  expect(Math.max(menu,email)).toBeLessThanOrEqual(width)
})

test('email codes fit a narrow screen and allow a retry without resending',async({page})=>{
  await page.setViewportSize({width:320,height:700})
  // This is an isolated form-state test. A separate integration check verifies real Supabase codes.
  const profile='geo-mail-layout@example.invalid'
  const deliveries:string[]=[]
  await page.route('**/auth/v1/signup**',async route=>{
    expect(route.request().postDataJSON().email).toBe(profile)
    deliveries.push('signup')
    await route.fulfill({json:{email:profile,identities:[]}})
  })
  await page.route('**/auth/v1/recover**',async route=>{
    expect(route.request().postDataJSON().email).toBe(profile)
    deliveries.push('recover')
    await route.fulfill({json:{}})
  })
  await page.route('**/auth/v1/verify**',async route=>{
    const body=route.request().postDataJSON()
    expect(body.email).toBe(profile)
    expect(body.type).toBe(deliveries.length===1?'email':'recovery')
    expect(body.token).toBe('12345678')
    await route.fulfill({status:403,json:{code:403,error_code:'otp_expired',msg:'Expired'}})
  })
  await page.goto(map+'?signup=1')
  const dialog=page.getByRole('dialog')
  await dialog.locator('input[type=email]').fill(profile)
  await dialog.locator('input[type=password]').fill('Example-only7')
  await press(page,'Create account')
  for(const step of ['Confirm email','Verify code']){
    if(step==='Verify code'){
      await press(page,'Back to sign in')
      await press(page,'Forgot password?')
      await press(page,'Email a reset link')
    }
    const code=dialog.getByLabel('Email code')
    await expect(code).toBeVisible()
    await expect(dialog.getByRole('button',{name:step,exact:true})).toBeDisabled()
    await code.fill('1234 5678')
    await press(page,step)
    await expect(dialog.getByRole('alert')).toContainText('incorrect or expired')
    await expect(dialog.getByRole('button',{name:/Resend in/})).toBeDisabled()
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
    await code.fill('87654321')
    await expect(dialog.getByRole('button',{name:step,exact:true})).toBeEnabled()
  }
  expect(deliveries).toEqual(['signup','recover'])
})
test('a rotated landmark, the picnic example and the named link open the right place',async({page})=>{
  await page.goto('/')
  await expect(page.locator('.artwork[data-ready=true] canvas')).toBeVisible({timeout:23000})
  await press(page,'Turn right')
  await press(page,'Preview Footbridge pin')
  await expect(page.locator('.pin-audience')).toHaveText('Only me')
  await expect(page.locator('.pin-caption')).toHaveText('Best spot for sunset.')
  const box=await page.locator('.map-bubble').boundingBox()
  expect(box!.x).toBeGreaterThan(0)
  expect(box!.x+box!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  await press(page,'Reset view')
  await press(page,'How it works')
  await page.getByRole('link',{name:'Open Lodhi Garden on the map'}).click()
  await expect(page.locator('.place-card h2')).toHaveText('Lodhi Garden')
  await expect(page.locator('.place-card')).toContainText('28.59370, 77.22090')
  await press(page,'Share location')
  await expect(page.getByLabel('Share link')).toHaveValue(/lat=28\.5937&lng=77\.2209$/)
  await page.getByRole('checkbox',{name:/Include place name/}).check()
  await expect(page.getByLabel('Share link')).toHaveValue(/#place=Lodhi\+Garden$/)
})
test('local links, coordinates, clear recent, keyboard navigation and name search',async({page})=>{
  const requests:string[]=[]
  await page.route('https://photon.komoot.io/**',route=>{
    requests.push(new URL(route.request().url()).searchParams.get('q')||'')
    return route.fulfill({json:{features:[{properties:{name:'Cyber Hub',city:'Gurugram',country:'India'},geometry:{coordinates:[77.088,28.495]}}]}})
  })
  await page.goto(map)
  const input=page.getByLabel('Search places',{exact:true}),card=page.locator('.place-card h2')
  await input.fill('91, 10')
  await input.press('Enter')
  await expect(page.locator('.lookup-warning')).toContainText('Latitude')
  await input.fill('https://web.geonotes.in/?lat=28.4595&lng=77.0266#place=Gurugram')
  await input.press('Enter')
  await expect(card).toHaveText('Gurugram')
  await input.focus()
  await expect(page.getByText('Recent in this tab')).toBeVisible()
  await input.press('Escape')
  await expect(card).toHaveText('Gurugram')
  await input.fill('12.9716, 77.5946')
  await input.press('ArrowDown')
  await expect(page.locator('.search-hits .result')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.place-card')).toContainText('12.97160')
  await input.focus()
  await press(page,'Clear recent')
  await expect(page.getByText('Recent in this tab')).toHaveCount(0)
  expect(requests).toEqual([])
  await input.fill('Cyber Hub')
  await input.press('Enter')
  await page.getByRole('button',{name:/Cyber Hub.*Gurugram/}).click()
  expect(requests).toEqual(['Cyber Hub'])
  await expect(card).toHaveText('Cyber Hub')
  await press(page,'Share location')
  const address=page.getByLabel('Share link')
  await expect(address).toHaveValue(/lng=77\.088$/)
  await page.getByRole('checkbox',{name:/Include place name/}).check()
  await page.goto(await address.inputValue())
  await expect(card).toHaveText('Cyber Hub')
  await expect(page.locator('.place-card')).toContainText('Shared label')
  await input.focus()
  await expect(page.getByText('Recent in this tab')).toHaveCount(0)
})
