import {useEffect,useRef,useState} from 'react'
import type {DeviceFix} from './graphics'

type Request={ready:(point:DeviceFix)=>void,failed:(reason:string)=>void}
const maximumAge=10000
const blocked='Location is off. Allow location for GeoNotes in your browser settings, or pick a place on the map.'
const unavailable='Couldn’t find your location. Check your device’s location settings and try again.'

// A single foreground watch feeds the dot. Only a deliberate locate request moves
// the camera after startup. Cancelling that request leaves the dot running.
export function useDeviceLocation(){
  const [fix,setFix]=useState<DeviceFix>()
  const [locating,setLocating]=useState(false)
  const pending=useRef<Request|undefined>(undefined)
  const start=useRef<()=>void>(()=>{})
  function cancel(){
    if(!pending.current)return
    pending.current=undefined
    setLocating(false)
  }
  function locate(ready:Request['ready'],failed:Request['failed']){
    if(!navigator.geolocation){failed('Location isn’t available here. Search or pick a point on the map.');return}
    if(fix){ready(fix);return}
    pending.current={ready,failed}
    setLocating(true)
    start.current()
  }
  useEffect(()=>{
    const geo=navigator.geolocation
    if(!geo)return
    let permission:PermissionStatus|undefined,watch:number|undefined
    let expiry:number|undefined
    let mounted=true,epoch=0,granted=false,interrupted=false
    function cancelExpiry(){clearTimeout(expiry);expiry=undefined}
    function stop(){
      cancelExpiry()
      ++epoch
      if(watch!==undefined)geo.clearWatch(watch)
      watch=undefined
    }
    function fail(message:string){
      const request=pending.current
      cancel()
      setFix(undefined)
      request?.failed(message)
    }
    function begin(){
      if(!mounted||document.hidden||watch!==undefined)return
      if(permission?.state==='denied'){fail(blocked);return}
      interrupted=false
      const current=++epoch
      let received=false
      try{
        watch=geo.watchPosition(({coords})=>{
          if(current!==epoch||document.hidden)return
          const point={lat:coords.latitude,lng:coords.longitude,accuracy:coords.accuracy}
          cancelExpiry()
          received=true
          interrupted=false
          granted=true
          setFix(point)
          const request=pending.current
          cancel()
          request?.ready(point)
        },error=>{
          if(current!==epoch)return
          if(error.code===1){
            granted=false
            stop()
            fail(blocked)
          }else{
            // Some providers briefly report unavailable between two good fixes.
            // Never extend the grace period on repeated errors.
            interrupted=true
            const reason=error.code===3?'Location timed out. Try again or pick a place on the map.':unavailable
            if(!received){fail(reason);return}
            expiry??=window.setTimeout(()=>{
              if(current!==epoch)return
              expiry=undefined
              received=false
              fail(reason)
            },maximumAge)
          }
        },{enableHighAccuracy:true,maximumAge,timeout:12000})
      }catch{stop();fail(unavailable)}
    }
    function permissionChanged(){
      granted=permission?.state==='granted'
      if(granted){begin();return}
      stop()
      fail(blocked)
    }
    function pause(){stop();cancel();setFix(undefined)}
    function resume(){
      if(document.hidden){pause();return}
      if(permission?.state==='granted'||(!permission&&granted))begin()
    }
    start.current=()=>{if(interrupted)stop();begin()}
    // Some browsers support geolocation without supporting this permission query.
    // They still get an explicit, user-initiated request from the locate button.
    navigator.permissions?.query({name:'geolocation'}).then(status=>{
      if(!mounted)return
      permission=status
      status.addEventListener('change',permissionChanged)
      if(status.state!=='prompt')permissionChanged()
    }).catch(()=>{})
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('pagehide',pause)
    window.addEventListener('pageshow',resume)
    return ()=>{
      mounted=false
      stop()
      pending.current=undefined
      permission?.removeEventListener('change',permissionChanged)
      document.removeEventListener('visibilitychange',resume)
      window.removeEventListener('pagehide',pause)
      window.removeEventListener('pageshow',resume)
    }
  },[])
  return {fix,locate,locating,cancel}
}
