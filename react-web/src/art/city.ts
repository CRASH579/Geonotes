import * as T from 'three'
import { box,group,round,ball,combine,shade,extrude,painted,type Parent,type SceneModel } from './model'

const sand='#efac73', cap='#ffd09a', trim='#ba6547', hedge='#278069', bark='#805049'
const grass='#6fbe92',tarmac='#565775',cream='#ffe9c5',stone='#e5dac4'
const treeColors=['#1f9a7f','#36bf89','#80cc83','#0c826f','#4eb577','#68c3a3']
function tree(p:Parent,x:number,z:number,r:number,i:number){
  const f=group(p,x,0,z)
  round(f,bark,r*.13,r*1.5,0,r*.8,0,r*.08,8)
  const c=treeColors[i%treeColors.length]
  if(i%3===0){
    round(f,c,r,r*1.96,0,r*1.92,0,.04,9)
    round(f,c,r*.72,r*1.57,0,r*2.71,0,.035,9)
  }else{
    ball(f,c,r,0,r*1.95,0,i%3===1?1.4:1)
    if(i%3===2)ball(f,c,r*.72,-r*.57,r*1.67,r*.14,1.15)
  }
  shade(p,x,.021,z,r*3,r*2.4,.39)
}
function apartment(p:Parent,x:number,z:number,b:number,h:number,d:number,c:string){
  const block=group(p,x,0,z)
  box(block,c,b,h,d,0,h/2,0,.03)
  box(block,'#e5e4f3',b+.06,.069,d+.06,0,h+.018,0,.026)
  box(block,'#b2aeca',b*.65,.045,d*.65,0,h+.05,0,.015)
  box(block,c,b*.33,.19,d*.52,-b*.18,h+.12,-.05,.018)
  for(let k=0;k<Math.floor(h/.31);k++) {
    const y=h-.16-.31*k
    for(let j=0;j<3;j++){
      box(block,(j+2*k)%5===1?'#ffdfa9':'#666b9f',b*.184,.139,.017,(j-1)*b*.29,y,d/2)
      if(j!==2)box(block,'#5c5a83',.016,.14,d*.24,b/2,y,(j-.5)*d*.41)
    }
  }
}
function gate(p:Parent){
  const b=group(p,-.74,0,-.95)
  const arch=new T.Shape()
  arch.moveTo(-.98,.17)
  arch.lineTo(-.98,1.94);arch.lineTo(.98,1.94);arch.lineTo(.98,.17)
  arch.lineTo(.452,.17);arch.lineTo(.452,1.065)
  arch.bezierCurveTo(.452,1.68,-.452,1.68,-.452,1.065)
  arch.lineTo(-.452,.17);arch.closePath()
  extrude(b,sand,arch,.66,.024,0,0,0)
  for(let i=0;i<3;i++)box(b,stone,2.66-.19*i,.061,1.25-.11*i,0,.03+i*.058,0,.021)
  for(const s of [-1,1]){
    box(b,sand,.39,1.58,.875,s*.825,.905,0,.029)
    for(const side of [1,-1]){
      box(b,'#db845e',.23,1.02,.042,.825*s,.87,.439*side,.012)
      box(b,'#fabe89',.166,.951,.042,.825*s,.87,.46*side,.014)
      for(let j=0;j<3;j++)box(b,trim,.037,.135,.025,(.74+.083*j)*s,1.589,side*.45)
    }
    box(b,trim,.665,.16,.958,.773*s,.241,0,.017)
    box(b,cap,.68,.059,.99,.773*s,.342,0,.014)
    box(b,trim,.591,.08,.961,.773*s,1.422,0,.01)
    box(b,cap,.605,.067,1,.773*s,1.487,0,.019)
    box(b,cap,.5,.12,.92,.847*s,1.76,0,.02)
    for(let j=-1;j<=1;j++)box(b,trim,.065,.11,.05,.796*s+j*.114,1.895,.343)
  }
  for(let i=0;i<15;i++){
    const a=(i+.5)*Math.PI/15
    const tile=box(b,cap,.095,i===7?.2:.109,.11,.529*Math.cos(a),1.056+.529*Math.sin(a),.34,.009)
    tile.rotation.z=a-Math.PI/2
  }
  box(b,trim,2.15,.09,.89,0,1.983,0,.022)
  box(b,cap,2.28,.105,.97,0,2.07,0,.023)
  box(b,sand,1.82,.175,.793,0,2.19,0,.025)
  box(b,cap,1.91,.076,.84,0,2.307,0,.023)
  box(b,sand,1.435,.088,.69,0,2.387,0,.022)
  round(b,trim,.251,.07,0,2.462,0)
  round(b,cap,.218,.07,0,2.51,0,.248)
  const {ctx,panel}=painted(b,.845,.231,0,1.82,.369,400,112)
  ctx.font='bold 81px Georgia';ctx.textAlign='center';ctx.fillStyle='#89432f'
  ctx.fillText('I N D I A',198,84)
  panel.renderOrder=2
}
function van(p:Parent,x:number,z:number,small:boolean,angle:number){
  const v=group(p,x,.035,z)
  v.rotation.y=angle
  if(small)v.scale.set(.76,.79,.76)
  box(v,small?'#ff736e':'#ffbf59',.74,.185,.33,0,.147,0,.057)
  box(v,'#424b75',.508,.19,.284,-.032,.276,0,.05)
  box(v,small?'#ff736e':'#ffdf8c',.49,.041,.305,-.033,.374,0,.016)
  box(v,'#d9def2',.043,.145,.311,-.06,.285,0,.009)
  for(const side of [1,-1]){
    for(const end of [-1,1]){
      const wheel=round(v,'#242239',.072,.051,end*.219,.084,side*.154)
      wheel.rotation.x=Math.PI/2
      round(v,'#cdd6f4',.034,.052,end*.219,.084,side*.16).rotation.x=Math.PI/2
    }
    box(v,'#fff7d5',.022,.052,.066,.367,.164,side*.083,.01)
  }
}
function market(p:Parent,x:number,z:number){
  const b=group(p,x,.018,z)
  box(b,cream,.936,.53,.62,0,.27,0,.04)
  box(b,'#784f56',.805,.297,.016,0,.326,.315)
  for(let i=0;i<7;i++){
    const c=i%2?'#fff4d2':'#ed775d'
    box(b,c,.15,.05,.565,(i-3)*.149,.648,.173,.01).rotation.x=.46
    box(b,c,.148,.134,.069,(i-3)*.149,.466,.43,.025)
    box(b,c,.15,.05,.36,(i-3)*.149,.679,-.218,.01).rotation.x=-.464
  }
  box(b,'#be6b41',.96,.06,.239,0,.225,.354,.024)
  for(let i=0;i<7;i++)round(b,'#8e5135',.03,.093,-.326+i*.105,.294,.371,.042)
}
function road(p:Parent,x:number,z:number,w:number,depth:number){
  box(p,'#ddd8cb',w+.155,.03,depth+.155,x,.013,z,.017)
  box(p,tarmac,w,.033,depth,x,.016,z,.008)
  const cross=w>depth
  for(let i=0;i<Math.floor(Math.max(w,depth)/.43);i++){
    const a=i*.43-(Math.max(w,depth)-.46)/2
    if(cross && Math.abs(a-2.14)<.56)continue
    if(!cross && Math.abs(a-.377)<.55)continue
    box(p,cream,cross?.209:.038,.012,cross?.038:.209,cross?a:x,.038,cross?z:a)
  }
}
function park(p:Parent){
  // The lawns and reflecting pool run south from the arch.
  box(p,'#eed3aa',2.096,.056,2.304,-.74,.03,1.927,.018)
  box(p,'#ffffff',.95,.08,2.032,-.74,.061,1.946,.038)
  box(p,'#45aed9',.824,.084,1.92,-.74,.068,1.946,.04)
  for(let i=0;i<4;i++){
    const z=1.33+i*.389
    round(p,'#a2edff',.087,.03,-.74,.115,z)
    round(p,'#bfffea',.032,.195,-.74,.175,z,.017,10)
    ball(p,'#e3faff',.049,-.74,.29,z)
  }
  for(const s of [1,-1]) {
    for(let j=0;j<4;j++){
      const x=-.74+s*1.26,z=1.18+j*.544
      tree(p,x,z,.19,j+1)
      box(p,hedge,.23,.145,.444,x+s*.31,.083,z,.044)
    }
    box(p,sand,.116,.027,1.9,-.74+s*.782,.063,1.916)
  }
  for (let j=0;j<9;j++) box(p,'#fff3e5',.069,.015,.598,-1.221+.12*j,.047,.36)
  // Water at the edge and a pedestrian bridge.
  box(p,'#bdd6dc',1.18,.07,5.86,3.383,.04,-.026,.027)
  box(p,'#68b9e2',1.041,.072,5.781,3.372,.047,-.025,.025)
  for(let i=0;i<20;i++)box(p,'#a9dfef',.094+Math.sin(i*13)*.056,.008,.019,3.372+Math.cos(i*17)*.371,.085,-2.65+i*.275,.004)
  box(p,'#fba676',1.41,.14,.72,3.326,.162,.328,.024)
  for(let k=0;k<10;k++){
    box(p,'#fed3a4',.118,.071,.677,2.71+k*.135,.241,.328,.017)
    for(const s of [-1,1])box(p,'#eb8451',.046,.266,.046,2.71+k*.135,.328,.328+s*.336)
  }
  for(const s of [-1,1])box(p,cream,1.379,.04,.059,3.325,.475,.328+s*.336,.014)
  const boat=group(p,3.4,.12,1.754)
  boat.rotation.y=.23
  box(boat,'#fffbf7',.27,.135,.637,0,.032,0,.061)
  box(boat,'#be5560',.27,.048,.611,0,.103,0,.023)
  box(boat,'#f1f0f3',.19,.164,.255,0,.19,-.09,.027)
  box(boat,'#637194',.146,.067,.018,0,.203,.038)
}
function marker(p:Parent,x:number,y:number,z:number,c:string,size:number){
  const g=group(p,x,y,z)
  const shape=new T.Shape()
  shape.moveTo(0,0)
  shape.bezierCurveTo(-.13,.17,-.61,.679,-.61,1.067)
  shape.bezierCurveTo(-.61,1.879,.61,1.879,.61,1.067)
  shape.bezierCurveTo(.61,.679,.13,.17,0,0)
  const hole=new T.Path()
  hole.absarc(0,1.069,.233,0,Math.PI*2,true)
  shape.holes.push(hole)
  extrude(g,c,shape,.179,.052,0,0,0)
  g.rotation.y=.58
  g.scale.setScalar(size)
  return g
}
export function city():SceneModel{
  const root=new T.Group()
  const b=group(root)
  box(b,'#323353',8.36,.383,6.65,0,-.586,0,.175)
  box(b,'#857dbc',8.436,.118,6.688,0,-.427,0,.053)
  box(b,'#525981',8.499,.39,6.736,0,-.258,0,.14)
  box(b,'#a7ddae',8.443,.132,6.684,0,-.071,0,.063)
  box(b,grass,8.338,.095,6.58,0,-.036,0,.046)
  for(let i=0;i<9;i++) {
    box(b,'#dddcb9',.037,.015,5.94,-3.832+.92*i,.012,0)
  }
  for(let i=0;i<7;i++)box(b,'#dddcb9',7.91,.013,.037,0,.013,-2.897+i*.951)
  road(b,-.679,.36,6.551,.733)
  road(b,2.112,0,.708,6.038)
  box(b,'#f6d497',1.498,.05,2.731,-.74,.025,-1.62,.015)
  for(let j=0;j<10;j++) {
    const x=-3.777+j*.573
    box(b,hedge,.521,.21,.248,x,.123,-2.972,.064)
  }
  for(const [x,z,r,i] of [[1.064,-1.63,.344,3],[.58,-.45,.283,4],[-2.063,-2.71,.283,3],[-2.819,-.43,.323,1],[-3.735,-1.84,.347,4],
    [1.217,-.462,.217,1],[-3.734,1.223,.317,4],[-2.455,2.733,.322,5],[.932,1.278,.324,1],[1.213,2.68,.299,0],[.845,2.783,.238,5],
    [3.864,-2.813,.228,2],[3.893,-.587,.215,3],[3.779,2.672,.236,1],[-3.723,-2.71,.307,0],[-2.102,-.467,.254,2]]){
    tree(b,x,z,r,i)
  }
  apartment(b,-3.106,-2.325,.7,1.683,.841,'#e5bad1')
  apartment(b,-2.357,-2.192,.594,1.149,.644,'#fcbd79')
  apartment(b,-3.333,-1.185,.704,.833,.756,'#c7ccff')
  apartment(b,.65,-2.455,.724,1.45,.755,'#aaa6ed')
  apartment(b,1.38,-2.5,.564,1.95,.633,'#98b9e9')
  apartment(b,1.361,-1.557,.491,.873,.786,'#ffc39f')
  apartment(b,-3.606,2.59,.626,.88,.708,'#b092dc')
  box(b,'#f4d29d',1.48,.043,1.12,-3.029,.016,1.613,.018)
  park(b)
  gate(b)
  market(b,-2.926,1.42)
  van(b,.637,.518,false,0)
  van(b,-2.67,.2,true,Math.PI)
  van(b,2.085,-1.19,false,-Math.PI/2)
  for(const x of [-3.74,1.468])for(const z of [-.171,.889]){
    round(b,'#434968',.029,.641,x,.324,z)
    box(b,'#383e5a',.126,.05,.126,x,.619,z,.022)
    ball(b,'#ffda98',.085,x,.721,z,1.3)
    box(b,'#434968',.139,.043,.138,x,.825,z,.012)
  }
  for(let i=0;i<19;i++){
    const x=3.738-i*.41
    box(b,'#9ca3cd',.023,i%4?.055:.098,.01,x,-.223,3.37)
  }
  combine(b)
  const marks=[marker(root,-.735,2.715,-.91,'#00f6b1',.963),marker(root,-2.926,1.037,1.42,'#ffc16f',.581),marker(root,3.324,.802,.312,'#a997fb',.663)]
  const anchors=marks.map((m)=>group(m,0,1.84,0))
  const bases=marks.map(m=>m.position.y)
  const sizes=marks.map(m=>m.scale.x)
  return {root,width:10.94,height:9,lookAt:1.01,camera:[7.2,9.6,13.4],anchors,
    animate(time,step){
      marks.forEach((m,i)=>{
        m.position.y=bases[i]+.067*Math.sin(time*1.85+i*2.03)
        const scale=sizes[i]*(step===i?1.045:.844)
        m.scale.setScalar(m.scale.x+(scale-m.scale.x)*.13)
      })
    }}
}
