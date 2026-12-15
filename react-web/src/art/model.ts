import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type P = [number,number,number]
export type Parent = T.Object3D
export type Finish = string | T.Material
export type SceneModel = {
  root:T.Group
  width:number
  height:number
  lookAt:number
  camera:P
  animate?:(elapsed:number,step:number)=>void
  setStep?:(step:number)=>void
  anchors?:T.Object3D[]
}
export function group(parent:Parent, x=0,y=0,z=0){
  const obj=new T.Group()
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
export function mesh(parent:Parent, geometry:T.BufferGeometry, finish:Finish, x=0,y=0,z=0){
  const material=typeof finish==='string' ? new T.MeshStandardMaterial({color:finish,roughness:.77}) : finish
  const piece=new T.Mesh(geometry,material)
  piece.position.set(x,y,z)
  piece.castShadow=!material.transparent
  piece.receiveShadow=!material.transparent
  parent.add(piece)
  return piece
}
export function box(parent:Parent,c:Finish,w:number,h:number,d:number,x=0,y=0,z=0,r=0){
  const shape=r>0?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
  return mesh(parent,shape,c,x,y,z)
}
export function ball(parent:Parent,c:Finish,r:number,x:number,y:number,z:number,sy=1,sz=1){
  const shape=mesh(parent,new T.SphereGeometry(r,16,10),c,x,y,z)
  shape.scale.set(1,sy,sz)
  return shape
}
export function tube(parent:Parent,c:Finish,r:number,pts:P[],smooth=false){
  const path=new T.CatmullRomCurve3(pts.map(pt=>new T.Vector3(...pt)))
  return mesh(parent,new T.TubeGeometry(path,smooth?56:Math.max(3,pts.length*3),r,8,false),c)
}
export function round(parent:Parent,c:Finish,r:number,h:number,x:number,y:number,z:number,top=r,n=24){
  return mesh(parent,new T.CylinderGeometry(top,r,h,n),c,x,y,z)
}
export function extrude(parent:Parent,c:Finish,shape:T.Shape,depth:number,r:number,x:number,y:number,z:number){
  const shape3d=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:r>0,bevelThickness:r,bevelSize:r,bevelSegments:3,curveSegments:20})
  return mesh(parent,shape3d,c,x,y,z-depth/2)
}
export function surface(canvas:HTMLCanvasElement){
  const ink=new T.CanvasTexture(canvas)
  ink.colorSpace=T.SRGBColorSpace
  ink.anisotropy=4
  return new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false})
}
export function painted(parent:Parent,width:number,height:number,x:number,y:number,z:number,w=512,h=512){
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d')!
  const mat=surface(canvas)
  const panel=mesh(parent,new T.PlaneGeometry(width,height),mat,x,y,z)
  return {ctx,panel,mat,update(){mat.map!.needsUpdate=true}}
}
export function shade(parent:Parent,x:number,y:number,z:number,w:number,d:number,opacity=.37){
  const {ctx,panel}=painted(parent,w,d,x,y,z,80,80)
  const fill=ctx.createRadialGradient(40,40,2,40,40,40)
  fill.addColorStop(0,'rgba(8,10,31,'+opacity+')')
  fill.addColorStop(.6,'rgba(12,15,36,'+opacity*.52+')')
  fill.addColorStop(1,'rgba(12,15,36,0)')
  ctx.fillStyle=fill
  ctx.fillRect(0,0,80,80)
  panel.rotation.x=-Math.PI/2
  return panel
}

// Bake the many little static pieces into one draw, keeping the screen and moving parts separate.
export function combine(parent:T.Group){
  parent.updateWorldMatrix(true,true)
  const inv=parent.matrixWorld.clone().invert()
  const pieces:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
  parent.traverse(obj=>{
    if(obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial && !obj.material.map && !obj.material.transparent)
      pieces.push(obj as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>)
  })
  if(!pieces.length)return
  const merged=mergeGeometries(pieces.map(piece=>{
    const geo=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry
    geo.deleteAttribute('uv')
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,piece.matrixWorld))
    const colors=new Float32Array(geo.attributes.position.count*3)
    const {r,g,b}=piece.material.color
    for(let i=0;i<colors.length;i+=3){colors[i]=r;colors[i+1]=g;colors[i+2]=b}
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    piece.removeFromParent()
    piece.geometry.dispose()
    piece.material.dispose()
    return geo
  }))
  mesh(parent,merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.7}))
}
