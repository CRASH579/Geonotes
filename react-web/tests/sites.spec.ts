import {test,expect,type Page} from '@playwright/test'
import {trial,puzzles} from '../src/art/tiles'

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
  const rect=await page.locator(selector).boundingBox()
  const nav=await page.locator('.section-nav').boundingBox()
  expect(rect).toBeTruthy()
  expect(nav).toBeTruthy()
  expect(nav!.y>=rect!.y+rect!.height||nav!.y+nav!.height<=rect!.y).toBeTruthy()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
}
test('public examples, visibility, account recovery FAQ and map handoff',async({page})=>{
  await page.goto('/')
  await expect(page.locator('.artwork[data-ready=true] canvas')).toBeVisible({timeout:23000})
  await noOverlap(page,'.examples')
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
test('desk, keyboard, retryable puzzles, assessment requests and one-page PDF link',async({page})=>{
  await page.goto(portfolio)
  await expect(page.locator('.artwork[data-ready=true] canvas')).toBeVisible({timeout:23000})
  await noOverlap(page,'.arcade')
  const art=page.locator('.artwork')
  await art.press('ArrowRight')
  await art.press('Home')
  await press(page,'Play a puzzle')
  for(const i of puzzles.keys()){
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Puzzle '+(i+1)+' of 3')
    const data=trial(i)
    const index=data.choices.findIndex(x=>x.flat().join()===data.answer.flat().join())
    await press(page,'Choose '+'ABC'[(index+1)%3])
    await expect(page.locator('.solution')).toContainText('Try again')
    await press(page,'Choose '+'ABC'[index])
    await expect(page.locator('.solution')).toContainText(data.explain)
    await press(page,i===2?'Back to the desk':'Next puzzle')
  }
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await press(page,'Work')
  await page.locator('summary').filter({hasText:'The exam that stalled'}).click()
  await press(page,'Before')
  await expect(page.locator('.request-bars .active')).toHaveCount(300)
  await press(page,'After')
  await expect(page.locator('.request-bars .active')).toHaveCount(2)
  await press(page,'Experience')
  for(const name of ['Ethara AI','Fastcurve Services','NielsenIQ'])await expect(page.locator('#career')).toContainText(name)
  const link=await page.getByRole('link',{name:'Download résumé'}).getAttribute('href')
  const pdf=await page.request.get(new URL(link!,page.url()).toString())
  expect(pdf.status()).toBe(200)
  expect((await pdf.body()).subarray(0,5).toString()).toBe('%PDF-')
  await press(page,'Contact')
  await expect(page.locator('#contact a[href^="mailto:"]')).toBeVisible()
})
test('anonymous map permits location sharing without silently sending GPS or a note',async({page,context})=>{
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({latitude:28.4595,longitude:77.0266})
  await page.goto(map)
  await expect(page.locator('.atlas[data-state=ready]')).toBeVisible({timeout:30000})
  await expect(page.locator('.place-card')).toContainText('India Gate')
  await press(page,'Share location')
  await expect(page.getByLabel('Share link')).toHaveValue(/lat=28\.61293&lng=77\.22949$/)
  await press(page,'Close')
  await press(page,'Locate me')
  await expect(page.locator('.place-card')).toContainText('28.45950, 77.02660')
  const search=page.getByLabel('Search places',{exact:true})
  await search.fill('12.9716, 77.5946')
  await search.press('Enter')
  await page.locator('.search-hits .result').first().click()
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
  for(const [path,action] of [['/','.examples'],[portfolio,'.arcade']]){
    await page.goto(path)
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await noOverlap(page,action)
      const controls=await page.locator('.hero-actions a,.hero-actions button,.section-nav button').all()
      for(const control of controls){
        const box=await control.boundingBox()
        expect(box!.x,'left edge at '+width).toBeGreaterThanOrEqual(0)
        expect(box!.x+box!.width,'right edge at '+width).toBeLessThanOrEqual(width+1)
      }
    }
  }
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
