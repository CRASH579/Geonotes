import {Map as Atlas,Marker,AttributionControl,setWorkerUrl,setWorkerCount,type StyleSpecification} from 'maplibre-gl'
import worker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Theme } from './domain'
import { deviceNode,markerNode,type OpenMap,type Driver } from './graphics'

setWorkerUrl(worker)
setWorkerCount(Math.max(1,Math.min(3,Math.floor((navigator.hardwareConcurrency||4)/2))))

const host='https://tiles.openfreemap.org'
async function style(theme:Theme) {
  const res=await fetch(host+'/styles/'+(theme==='night'?'dark':'bright'),{signal:AbortSignal.timeout(9000)})
  if(!res.ok)throw Error('Map style unavailable')
  const data:StyleSpecification=await res.json()
  if(!data.layers?.length||!data.sources.openmaptiles)throw Error('Map tiles unavailable')
  if(theme==='night'){
    const colors:Record<string,string>={
      water:'#18223d',waterway:'#213556',landuse_residential:'#29293f',landcover_wood:'#204239',landuse_park:'#204738',
      building:'#373751',highway_path:'#494a62',highway_minor:'#424561',highway_major_inner:'#606382',
      highway_major_casing:'#373750',highway_major_subtle:'#535b78',highway_motorway_casing:'#43445e',
      highway_motorway_inner:'#79769b',highway_motorway_subtle:'#555677',
      railway:'#716b83',railway_transit:'#6a668b',railway_dashline:'#222338',boundary_state:'#8c819d',
      aeroway_area:'#31314c',background:'#242439'
    }
    for(const layer of data.layers){
      const id=layer.id,p=layer.paint as Record<string,unknown>|undefined
      if(!p)continue
      if(colors[id])p[layer.type+'-color']=colors[id]
      if(id==='landcover_wood'||id==='landuse_park'){
        p['fill-opacity']=.84
        delete p['fill-pattern']
      }
      if(layer.type==='symbol'&&'text-color'in p){
        p['text-color']=id.startsWith('water')?'#95bbe1':id.startsWith('place')?'#dadbf1':'#b3b8d3'
        p['text-halo-color']='#26263c'
        p['text-halo-width']=1.35
        p['text-opacity']=1
      }
      if(id==='building'){p['fill-outline-color']='#42415d';p['fill-opacity']=.8}
    }
    data.layers.push({
      id:'place-labels',type:'symbol',source:'openmaptiles','source-layer':'poi',minzoom:12.5,
      filter:['all',['has','name'],['<=',['coalesce',['get','rank'],10],['step',['zoom'],4,14,10,16,60]]],
      layout:{'text-field':['coalesce',['get','name:en'],['get','name:latin'],['get','name']],
        'text-font':['Noto Sans Regular'],'text-size':12,'text-padding':9,'text-max-width':12},
      paint:{'text-color':'#a5d5cf','text-halo-color':'#202334','text-halo-width':1.6}
    })
  }
  return data
}
export async function vector(o:OpenMap):Promise<Driver>{
  const original=await style(o.theme)
  let mode=o.theme
  const m=new Atlas({container:o.host,style:original,center:[o.center.lng,o.center.lat],zoom:o.zoom,minZoom:1.7,maxZoom:19,
    attributionControl:false,dragRotate:false,pitchWithRotate:false,maxPitch:0,renderWorldCopies:false,
    transformRequest:(url)=>{if(url.startsWith(host+'/')||url.startsWith(location.origin+'/'))return {url};throw Error('Unknown map origin')}})
  m.touchZoomRotate.disableRotation()
  m.addControl(new AttributionControl({compact:true}),'bottom-right')
  let device:Marker|undefined
  let markers:Marker[]=[],errors=0,dead=false,tiles=false
  const resize=()=>{
    const w=o.host.clientWidth,left=w>900?310:0,bottom=w<=760&&o.host.clientHeight>530?100:0
    m.resize()
    // MapLibre's setPadding interrupts an active recenter even when unchanged.
    const padding=m.getPadding()
    if(padding.left!==left||padding.bottom!==bottom)m.setPadding({left,bottom,top:0,right:0})
  }
  resize()
  let fallback=window.setTimeout(()=>{if(!dead&&!tiles)o.failed()},16500)
  m.on('sourcedata',e=>{
    if(e.sourceId==='openmaptiles' && e.sourceDataType==='content'&&e.tile&&!tiles){
      tiles=true;clearTimeout(fallback);o.loaded()
    }
  })
  m.on('load',()=>{tiles=true;clearTimeout(fallback);o.loaded()})
  m.on('error',()=>{if(!dead&&!tiles&&++errors>=6)o.failed()})
  m.on('moveend',()=>{
    const {lat,lng}=m.getCenter()
    if(!dead)o.moved({lat,lng},m.getZoom())
  })
  m.on('click',e=>{
    const hits=m.queryRenderedFeatures(e.point)
    const label=hits.find(h=>h.layer.type==='symbol'&&h.properties?.name)
    const p=label?.properties
    const name=p?.['name:en']||p?.['name:latin']||p?.name
    o.pick({lat:e.lngLat.lat,lng:e.lngLat.lng},typeof name==='string'?name.slice(0,180):'')
  })
  return {
    go(p,z){m.easeTo({center:[p.lng,p.lat],zoom:z??m.getZoom(),duration:530})},
    zoomBy(d){m.easeTo({zoom:m.getZoom()+d,duration:230})},
    layer(t){if(mode===t)return;mode=t;style(t).then(st=>{if(!dead&&mode===t)m.setStyle(st,{diff:false})}).catch(()=>{if(!dead&&mode===t)o.failed()})},
    position(p){
      if(!p){device?.remove();device=undefined;return}
      if(device)device.setLngLat([p.lng,p.lat])
      else device=new Marker({element:deviceNode(),anchor:'center',subpixelPositioning:true})
        .setLngLat([p.lng,p.lat]).addTo(m)
    },
    resize,marks(list,me){
      for(const pin of markers)pin.remove()
      markers=list.map(item=>new Marker({element:markerNode(item,me,o.open),anchor:'bottom',subpixelPositioning:true})
        .setLngLat([item.coord.lng,item.coord.lat]).addTo(m))
    },
    destroy(){dead=true;clearTimeout(fallback);device?.remove();markers=[];m.remove()}
  }
}
