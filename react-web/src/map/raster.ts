import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { deviceNode,markerNode,type Driver,type OpenMap } from './graphics'

export async function raster(o:OpenMap):Promise<Driver>{
  const m=L.map(o.host,{zoomControl:false,attributionControl:false,minZoom:2,maxZoom:19,zoomSnap:.25})
  let device:L.Marker|undefined
  const layers=L.layerGroup().addTo(m)
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,
    attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>'})
  let ready=false,errors=0
  tiles.once('tileload',()=>{ready=true;o.loaded()})
  tiles.on('tileerror',()=>{if(!ready&&++errors===5)o.failed()})
  L.control.attribution({position:'bottomright',prefix:false}).addTo(m)
  tiles.addTo(m)
  m.setView([o.center.lat,o.center.lng],o.zoom+1)
  const layer=(t:OpenMap['theme'])=>o.host.classList.toggle('night-raster',t==='night')
  layer(o.theme)
  m.on('moveend',()=>{const c=m.getCenter().wrap();o.moved({lat:c.lat,lng:c.lng},m.getZoom()-1)})
  m.on('click',e=>{const p=e.latlng.wrap();o.pick({lat:p.lat,lng:p.lng})})
  return {
    go(p,z){m.setView([p.lat,p.lng],z===undefined?m.getZoom():z+1,{animate:!matchMedia('(prefers-reduced-motion:reduce)').matches})},
    zoomBy(d){m.setZoom(m.getZoom()+d)},layer,resize(){m.invalidateSize()},
    position(p){
      if(!p){device?.remove();device=undefined;return}
      if(device){device.setLatLng([p.lat,p.lng]);return}
      const icon=L.divIcon({className:'device-holder',html:deviceNode(),iconSize:[20,20],iconAnchor:[10,10]})
      device=L.marker([p.lat,p.lng],{icon,keyboard:false,interactive:false,zIndexOffset:1000}).addTo(m)
    },
    marks(list,me){
      layers.clearLayers()
      for(const item of list){
        const node=markerNode(item,me,o.open)
        const icon=L.divIcon({className:'pin-holder',html:node,iconSize:[42,51],iconAnchor:[21,51]})
        L.marker([item.coord.lat,item.coord.lng],{icon,keyboard:false,interactive:!!item.note}).addTo(layers)
      }
    },
    destroy(){m.off();m.remove();o.host.classList.remove('night-raster')}
  }
}
