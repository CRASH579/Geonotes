import * as T from 'three'
import type { SceneModel } from './model'

export function mount(host:HTMLElement,model:SceneModel,initial:number){
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-6,6,6,-6,.1,100)
  const modest=matchMedia('(max-width:760px)').matches || navigator.hardwareConcurrency<=4
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setClearColor(0,0)
  renderer.setPixelRatio(Math.min(devicePixelRatio,modest?1.6:2))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.domElement.setAttribute('aria-hidden','true')
  host.appendChild(renderer.domElement)
  scene.add(model.root)
  camera.position.set(...model.camera)
  camera.lookAt(0,model.lookAt,0)
  scene.add(new T.HemisphereLight(0xfffaff,0xd7cdff,1.8))
  const main=new T.DirectionalLight(0xffecd4,2.25)
  main.position.set(-5,11,6)
  main.castShadow=true
  main.shadow.mapSize.setScalar(modest?1024:2048)
  Object.assign(main.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:36})
  main.shadow.normalBias=.014
  main.shadow.bias=-.00019
  main.shadow.radius=4
  scene.add(main)
  const rim=new T.DirectionalLight(0xb1bfff,2.1)
  rim.position.set(4,4,-6)
  scene.add(rim)
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  const clock=performance.now()
  const base=model.root.rotation.clone()
  let mouseX=0,mouseY=0,yaw=0,roll=0,step=initial,spin=0,drag=false,start=0,previous=0
  let raf=0,active=true,last=-200
  const indicator=host.parentElement!.querySelector<HTMLElement>('[data-bubble]')
  const dir=new T.Vector3()
  const measure=()=>{
    const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1)
    const size=Math.max(model.height,model.width*h/w)
    camera.top=size/2
    camera.bottom=-size/2
    camera.left=-size*w/h/2
    camera.right=-camera.left
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
  }
  function paint(time:number) {
    const motion=!reduced.matches
    const t=(time-clock)*.001
    const y=spin+(motion ? mouseX*.125 : 0)
    const x=motion?mouseY*.055:0
    yaw+= (y-yaw)*(motion?(drag?.4:.12):1)
    roll+=(x-roll)*(motion?.095:1)
    model.root.rotation.set(base.x+roll,base.y+yaw,base.z)
    model.animate?.(motion?t:0,step)
    renderer.render(scene,camera)
    const anchor=model.anchors?.[step]
    if(anchor && indicator){
      anchor.getWorldPosition(dir).project(camera)
      indicator.style.left=((dir.x+1)*50)+'%'
      indicator.style.top=((1-dir.y)*50)+'%'
    }
    host.dataset.ready='true'
  }
  function frame(t:number){
    raf=0
    if(!active||document.hidden)return
    if(t-last>=1000/(drag?59:modest?27:36)){paint(t);last=t}
    if(!reduced.matches && (model.animate || drag || Math.abs(spin+mouseX*.125-yaw)>.00015 || Math.abs(mouseY*.055-roll)>.00015))raf=requestAnimationFrame(frame)
  }
  function request(){
    last=-200
    if(!raf)raf=requestAnimationFrame(frame)
  }
  const down=(e:PointerEvent)=>{
    if(e.button!==0)return
    host.setPointerCapture(e.pointerId)
    start=e.clientX
    previous=spin
    drag=true
  }
  const move=(e:PointerEvent)=>{
    if(drag){
      spin=previous+Math.max(-1,Math.min(1,(e.clientX-start)/host.clientWidth))*3.8
    }else if(e.pointerType==='mouse'){
      const b=host.getBoundingClientRect()
      mouseX=((e.clientX-b.left)/b.width-.5)*2
      mouseY=((e.clientY-b.top)/b.height-.5)*2
    }
    request()
  }
  const leave=()=>{mouseX=mouseY=0;request()}
  const up=()=>{drag=false;leave()}
  const resize=new ResizeObserver(()=>{measure();request()})
  const watch=new IntersectionObserver(entries=>{active=entries[0].isIntersecting;request()})
  watch.observe(host);resize.observe(host)
  host.addEventListener('pointerdown',down)
  host.addEventListener('pointermove',move)
  host.addEventListener('pointerleave',leave)
  host.addEventListener('lostpointercapture',up)
  document.addEventListener('visibilitychange',request)
  reduced.addEventListener('change',request)
  measure()
  model.setStep?.(step)
  paint(clock)
  request()
  return {
    setStep(n:number){step=n;model.setStep?.(step);request()},
    turn(n:number){spin=n===0?0:spin+n;request()},
    dispose(){
      cancelAnimationFrame(raf)
      watch.disconnect();resize.disconnect()
      host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move)
      host.removeEventListener('pointerleave',leave);host.removeEventListener('lostpointercapture',up)
      document.removeEventListener('visibilitychange',request)
      reduced.removeEventListener('change',request)
      scene.traverse(obj=>{
        if(!(obj instanceof T.Mesh))return
        obj.geometry.dispose()
        for(const mat of [obj.material].flat()){mat.map?.dispose();mat.dispose()}
      })
      main.shadow.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
