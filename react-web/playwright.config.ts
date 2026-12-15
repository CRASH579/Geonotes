import {defineConfig} from '@playwright/test'

const production=process.env.GEONOTES_TEST_ORIGIN==='https://geonotes.in'
const local='http://127.0.0.1:4180'
export default defineConfig({
  testDir:'tests',testMatch:'*.spec.ts',workers:2,retries:0,timeout:55000,expect:{timeout:12000},
  reporter:'line',
  use:{baseURL:production?'https://geonotes.in':local,browserName:'chromium',channel:'chrome',reducedMotion:'reduce',
    launchOptions:{args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']}},
  webServer:production?undefined:{command:'npm run preview -- --host 127.0.0.1',url:local,reuseExistingServer:true},
  projects:[
    {name:'desktop',use:{viewport:{width:1360,height:840}}},
    {name:'phone',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}
  ]
})
