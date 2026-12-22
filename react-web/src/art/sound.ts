/** A little synth. Nothing downloads, records or plays until a visitor presses play. */
let context:AudioContext|undefined
export function enableAudio(){
  try{
    context??=new AudioContext()
    if(context.state==='suspended')void context.resume().catch(()=>{})
    return context
  }catch{return null}
}

const hz=(note:number)=>440*2**((note-69)/12)
function voice(when:number,from:number,to:number,length:number,level:number,wave:OscillatorType='sine',attack=.005){
  const c=context!
  const osc=c.createOscillator(),amp=c.createGain()
  osc.type=wave
  osc.frequency.setValueAtTime(from,when)
  osc.frequency.exponentialRampToValueAtTime(to,when+Math.min(length,.09))
  amp.gain.setValueAtTime(0,when)
  amp.gain.linearRampToValueAtTime(level,when+attack)
  amp.gain.exponentialRampToValueAtTime(.0001,when+length)
  osc.connect(amp).connect(c.destination)
  osc.start(when)
  osc.stop(when+length+.02)
}
let noise:AudioBuffer|undefined
function hiss(when:number,length:number,frequency:number,level:number){
  const c=context!
  if(!noise){
    noise=c.createBuffer(1,Math.ceil(c.sampleRate*.25),c.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  const sound=c.createBufferSource(),amp=c.createGain(),filter=c.createBiquadFilter()
  sound.buffer=noise
  filter.type='highpass'
  filter.frequency.value=frequency
  sound.connect(filter).connect(amp).connect(c.destination)
  amp.gain.setValueAtTime(level,when)
  amp.gain.exponentialRampToValueAtTime(.0001,when+length)
  sound.start(when)
  sound.stop(when+length+.01)
}

export const instruments=['Kick','Snare','Hat','Keys']
export const defaultBeat=['10000100','00100010','11011011','10010010'].map(row=>[...row].map(n=>n==='1'))
const chords=[[57,60,64,71],[53,60,64,69],[55,59,62,69],[52,59,62,67]]
export function beat(time:number,count:number,pattern:boolean[][],stepSeconds:number){
  const step=count%8,bar=Math.floor(count/8)%4
  const when=time+(step%2?.055*stepSeconds:0)
  if(pattern[0][step])voice(when,152,48,.34,.25)
  if(pattern[1][step]){
    hiss(when,.19,1640,.103)
    voice(when,208,152,.12,.086,'triangle')
  }
  if(pattern[2][step])hiss(when,step===7?.14:.065,7200,step%2?.045:.062)
  if(pattern[3][step]){
    chords[bar].forEach((n,i)=>{
      const pitch=hz(n)
      voice(when+.011*i,pitch,pitch,stepSeconds*4,.045,'triangle',.025)
      voice(when+.008*i,pitch*2.002,pitch*2,stepSeconds*1.5,.016)
    })
    const bass=hz(chords[bar][0]-12)
    voice(when,bass,bass,stepSeconds*3,.115,'sine',.05)
  }
}

const sounds={
  tile:[69], depart:[64,71],stop:[60,55],success:[64,69,71,76],ticket:[64,69,71,76,83,81],on:[69,76]
}
export function chime(action:keyof typeof sounds){
  if(!context)return
  const start=context.currentTime
  sounds[action].forEach((note,i)=>{
    const freq=hz(note)
    voice(start+i*.105,freq,freq,action==='tile'?.08:.41,.056,'triangle')
  })
}
