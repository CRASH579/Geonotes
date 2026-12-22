import { palette, pinColor, type Coord, type Note, type Theme } from './domain.ts'

export type DeviceFix=Coord&{accuracy:number}
export type Mark={coord:Coord,note?:Note,notes?:Note[],selected?:boolean}
export type OpenMap={
  host:HTMLDivElement, center:Coord,zoom:number,theme:Theme,
  moved:(p:Coord,z:number)=>void, pick:(p:Coord, label?:string)=>void, open:(notes:Note[])=>void, failed:()=>void,
  loaded:()=>void
}
export type Driver={
  go:(p:Coord,z?:number)=>void, zoomBy:(d:number)=>void, layer:(theme:Theme)=>void,
  position:(p?:DeviceFix)=>void,
  marks:(marks:Mark[],me?:string)=>void, resize:()=>void, destroy:()=>void
}
export function deviceNode(){
  const el=document.createElement('div')
  el.className='device-dot'
  el.setAttribute('role','img')
  el.setAttribute('aria-label','Your current location')
  return el
}
export function markerNode(m:Mark,me:string|undefined,open:OpenMap['open']){
  const btn=document.createElement('button')
  btn.type='button'
  btn.className='geo-marker'+(m.selected?' selected':'')+(m.note?'':' cursor-pin')
  const all=m.notes??(m.note?[m.note]:[])
  btn.style.setProperty('--pin',palette[m.note?pinColor(m.note,me):'mint'])
  const surface=document.createElement('span')
  if(all.length>1){
    surface.textContent=String(all.length)
    btn.classList.add('cluster')
  }
  btn.append(surface)
  if(m.note){
    btn.setAttribute('aria-label',all.length>1?'Show '+all.length+' notes':m.note.title)
    btn.title=all.length>1?all.length+' notes':m.note.title
    btn.onclick=e=>{e.stopPropagation();open(all)}
    btn.ondblclick=e=>e.stopPropagation()
  }else{
    btn.tabIndex=-1
    btn.setAttribute('aria-hidden','true')
    btn.style.pointerEvents='none'
  }
  return btn
}
export function groupPins(notes:Note[],z:number,selected?:string){
  const buckets=new Map<string,Mark>()
  // Merge pins that occupy the same map pixels. Selecting a stack lists every pin.
  const scale=512*2**z/33
  for (const n of notes){
    const y=Math.asinh(Math.tan(Math.min(85,Math.max(-85,n.lat))*Math.PI/180))
    const k=Math.floor((.5+n.lng/360)*scale)+','+Math.floor((.5-y/(2*Math.PI))*scale)
    const m=buckets.get(k)
    if(!m)buckets.set(k,{coord:n,note:n,notes:[n],selected:selected===n.id})
    else{
      m.notes!.push(n)
      if(selected===n.id)Object.assign(m,{selected:true,note:n,coord:n})
    }
  }
  return Array.from(buckets.values())
}
