import * as T from 'three'
import {box,group,round,ball,combine,shade,tube,painted,type Parent,type SceneModel,type P} from './model'
import { pigments,trial } from './tiles'

const cream='#e8ddd2',paper='#fff2df',plum='#343347',light='#b6b3d7',shadow='#827f9b'
const mint='#00e7a1', coral='#ff8986', toffee='#f4bf95',lilac='#ad9bf4'
function keyboard(base:Parent){
  const keys=group(base,.03,.15,1.62)
  keys.rotation.y=-.04
  keys.rotation.x=.077
  box(keys,shadow,4.32,.162,1.419,0,-.064,0,.075)
  box(keys,cream,4.353,.217,1.43,0,.042,0,.092)
  box(keys,plum,4.09,.05,1.236,0,.147,0,.055)
  for(let row=0;row<5;row++){
    const widths=[ [1,1,1,1,1,1,1,1,1,1,1,1,1,2], [1.48,1,1,1,1,1,1,1,1,1,1,1,1,1.52], [1.82,1,1,1,1,1,1,1,1,1,1,1,2.18], [2.19,1,1,1,1,1,1,1,1,1,1,2.81], [1.45,1.2,1.35,6.4,1.59,1,1,1] ][row]
    let x=-2.01
    widths.forEach((width,k)=>{
      const w=width*.268
      const c=k===0&&row===0?coral:row===2&&k===widths.length-1||width>5?mint:width>1||row===4?light:paper
      const pos=x+w/2,z=(row-2)*.237
      box(keys,c,w-.025,.138,.211,pos,.224,z,.033)
      if(width<4)box(keys,c===paper?'#9c90a2':'#655a80',.047,.008,.011,pos-.034,.294,z-.025,.003)
      x+=w
    })
  }
  shade(base,0,.01,1.67,5.4,2.22,.55)
  const trail:P[]=[[-1.39,.178,1.106],[-1.712,.067,.793],[-2.371,.091,.62]]
  for(let i=0;i<75;i++)trail.push([-2.471-i*.006+Math.sin(i*.745)*.052,.11+Math.cos(i*.745)*.08,.541-i*.012])
  trail.push([-2.98,.079,-.683],[-2.63,.089,-1.545],[-1.284,.548,-1.769])
  tube(base,light,.041,trail)
}
function mouse(base:Parent){
  const m=group(base,2.842,0,1.462)
  m.rotation.y=-.16
  shade(m,0,.01,0,1.33,1.47,.62)
  box(m,shadow,.609,.135,.933,0,.088,0,.064)
  box(m,cream,.629,.264,.96,0,.195,0,.11)
  box(m,lilac,.492,.091,.272,0,.319,-.23,.045)
  box(m,plum,.029,.043,.241,0,.358,-.246,.009)
  tube(base,light,.038,[[2.84,.153,1.194],[3,.077,.834],[3.456,.082,.644],[3.744,.081,-.358],[3.591,.083,-1.311],[2.248,.087,-2.106],[1.39,.28,-1.7]],true)
}
function plant(base:Parent){
  const pot=group(base,2.917,0,-.49)
  shade(pot,0,.013,0,1.8,1.55)
  round(pot,lilac,.441,.708,0,.391,0,.562,32)
  round(pot,light,.587,.129,0,.701,0,.585)
  round(pot,plum,.509,.026,0,.764,0)
  round(pot,light,.469,.08,0,.054,0)
  for(const side of [-1,1])ball(pot,plum,.045,side*.147,.446,.518,1.5)
  tube(pot,plum,.019,[[-.06,.38,.524],[0,.341,.529],[.068,.385,.523]])
  const colors=['#05cd97','#75d993','#189f82','#0cbb7c']
  for(let i=0;i<13;i++){
    const leaf=group(pot,0,.782,0)
    leaf.rotation.y=i*2.37
    leaf.rotation.z=.16+(i%6)*.191
    const length=(.667+Math.cos(i*9.2)*.125)-(i%5)*.05
    ball(leaf,colors[i%4],.201,0,length*.879,0,length*4.88,.578)
    round(leaf,'#94ecab',.013,length*1.26,0,length*.742,.105,.004,5)
  }
}
function books(p:Parent){
  const stack=group(p,-3.028,0,-.899)
  shade(stack,0,.018,0,2.3,2.49,.57)
  for(let i=0;i<3;i++){
    const book=group(stack,.018*i,.098+i*.222,0)
    book.rotation.y=[-.09,.072,-.127][i]
    box(book,paper,1.44,.16,1.039,0,0,0,.025)
    const color=[lilac,coral,mint][i]
    box(book,color,1.516,.219,.109,0,0,.502,.042)
    for(const s of [1,-1]){
      box(book,color,1.522,.036,1.123,0,s*.089,0,.015)
      box(book,plum,.024,.154,.008,s*.538,0,.559)
    }
    for(let j=0;j<4;j++)box(book,paper,.15-(j%2)*.07,.019,.01,-.326+j*.191,0,.56)
  }
  const mug=group(p,-3.159,.664,-.865)
  round(mug,toffee,.298,.617,0,.319,0,.353,32)
  round(mug,paper,.357,.051,0,.626,0,.36,32)
  round(mug,'#56373c',.298,.029,0,.644,0)
  tube(mug,toffee,.066,[[-.26,.491,0],[-.546,.488,0],[-.552,.25,0],[-.294,.166,0]],true)
  for(let j=0;j<3;j++)box(mug,plum,.095,.039,.014,(j-1)*.087,.322+((j===1)?.04:0),.333)
}
function monitor(b:Parent){
  const tv=group(b,0,0,-.672)
  shade(tv,0,.012,0,5.27,3.54,.74)
  for(const s of [-1,1])box(tv,plum,1.01,.145,1.712,s*1.229,.073,.084,.062)
  box(tv,shadow,3.835,.368,2.107,0,.298,.09,.094)
  box(tv,cream,3.996,.341,2.394,0,.367,.11,.075)
  for(let i=0;i<20;i++)box(tv,plum,.052,.11,.038,-1.717+i*.099,.369,1.303,.014)
  box(tv,plum,.612,.092,.046,1.324,.399,1.294,.02)
  box(tv,mint,.126,.12,.082,1.401,.4,1.316,.027)
  box(tv,light,3.431,2.948,1.626,0,2.098,-.787,.25)
  box(tv,shadow,3.858,3.231,1.784,0,2.13,-.358,.292)
  box(tv,cream,4.045,3.312,1.348,0,2.149,.442,.259)
  box(tv,paper,4.058,3.332,1.315,0,2.153,.614,.219)
  box(tv,cream,3.768,2.627,.18,0,2.365,1.231,.077)
  box(tv,'#8f8694',3.646,2.536,.271,0,2.368,1.235,.128)
  box(tv,'#1f1e35',3.508,2.398,.294,0,2.37,1.265,.137)
  box(tv,'#111527',3.362,2.264,.218,0,2.37,1.341,.098)
  for(const s of [1,-1]){
    for(let i=0;i<10;i++)box(tv,plum,.031,.283,.046,s*1.932,3.227,-.839+i*.093,.009)
    for(let i=0;i<13;i++)box(tv,shadow,.059,.025,.546,s*.983+(i-6)*.111,3.824,.395,.009)
  }
  for(let i=0;i<15;i++)box(tv,plum,.044,.177,.026,-.618+i*.088,.817,1.267,.016)
  for(const [x,c] of [[1.648,lilac],[1.24,'#7cd4bc']] as const){
    round(tv,shadow,.169,.116,x,.814,1.313).rotation.x=Math.PI/2
    round(tv,c,.151,.137,x,.814,1.344).rotation.x=Math.PI/2
    box(tv,plum,.018,.097,.012,x,.867,1.417).rotation.z=-.32
  }
  box(tv,plum,.713,.237,.042,-1.368,.81,1.276,.034)
  const badge=painted(tv,.62,.193,-1.368,.81,1.303,264,84)
  badge.ctx.fillStyle=mint;badge.ctx.font='bold 55px monospace';badge.ctx.textAlign='center'
  badge.ctx.fillText('UJ-579',132,61)
  return painted(tv,3.234,2.123,0,2.37,1.457,820,540)
}
function draw(screen:ReturnType<typeof painted>,step:number,blink:boolean){
  const c=screen.ctx
  c.fillStyle='#101329'
  c.fillRect(0,0,820,540)
  c.fillStyle='#7878a5';c.font='bold 27px monospace'
  c.fillText('UJ / REASONING LAB',32,58)
  c.fillStyle='#00feb5';c.fillText('●',746,56)
  if(step===0){
    const cat=['00010000000001000','00011000000011000','00012100000121000','00012211111221000','00011111111111000','00111441114411100','00111441114411100','00111111211111100','00011111111111000','10001111111110000','01001111111110000','00111111111111000','00011111111111000']
    cat.forEach((row,y)=>[...row].forEach((color,x)=>{
      if(!Number(color))return
      c.fillStyle=color==='4'?(blink&&y===5?'#00feb5':'#101329'):pigments[+color]
      c.fillRect(195+x*25,87+y*25,26,26)
    }))
    c.fillStyle='#101329'
    for(const i of [-1,1]){
      c.fillRect(404+i*14-9,284,18,7)
      c.fillRect(404+i*25-4,278,8,10)
      c.fillStyle='#eff1ff'
      if(!blink)c.fillRect(406+i*62,218,9,9)
      c.fillStyle='#101329'
      for(let j=0;j<2;j++)c.fillRect(404+i*159-28,258+j*23,56,6)
    }
    c.font='bold 33px monospace';c.fillStyle='#b4befe'
    c.fillText('> hello, world'+(blink?'':'_'),254,483)
  }else{
    const task=trial((step-1)%3)
    for(const [i,grid] of [task.sample,task.result].entries()){
      grid.forEach((row,y)=>row.forEach((v,x)=>{
        c.fillStyle=pigments[v]
        c.fillRect(61+i*428+x*55,132+y*55,51,51)
      }))
    }
    c.fillStyle='#fff2df';c.font='bold 64px monospace';c.fillText('→',388,289)
    c.font='bold 30px monospace';c.fillStyle='#b4befe'
    c.fillText('> trial 0'+(((step-1)%3)+1)+(blink?'':'_'),295,483)
  }
  c.fillStyle='#05031c1c'
  for(let y=0;y<540;y+=5)c.fillRect(0,y,820,2)
  screen.update()
}
export function desk():SceneModel{
  const root=new T.Group(),b=group(root)
  box(b,'#393951',8.54,.265,5.028,0,-.331,.039,.131)
  box(b,'#9992dc',8.613,.095,5.141,0,-.243,.043,.047)
  box(b,'#66659a',8.678,.225,5.209,0,-.12,.034,.108)
  box(b,'#55567e',8.541,.047,5.072,0,-.019,.034,.023)
  for(let j=0;j<5;j++)box(b,'#afa4e2',.069,.061,.013,3.549+j*.117,-.116,2.643)
  keyboard(b);mouse(b);books(b);plant(b)
  const screen=monitor(b)
  combine(b)
  let previous=false
  return {root,width:10.43,height:7.28,lookAt:1.56,camera:[-6.61,7.91,14.9],
    setStep(n){draw(screen,n,false)},
    animate(t,step){
      const blink=t%4.8>4.57
      if(blink!==previous){draw(screen,step,blink);previous=blink}
    }}
}
