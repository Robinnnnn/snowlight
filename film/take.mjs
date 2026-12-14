// The edit clock is in frames. Ease the browser clock during a flight to
// keep the small, accelerating part of the real zoom legible in a short cut.
import timing from './timing.json' with {type:'json'}

export const {fps,duration}=timing
export const frame=s=>Math.round(s*fps)
export const length=frame(duration)
export const back=timing.pullbacks.map(pair=>pair.map(frame))
export const catches=timing.catches.map(({tap,reveal})=>[frame(tap),frame(reveal)])
export const sweeps=timing.light.map(pair=>pair.map(frame))
export const detail=Object.values(timing.detail).map(frame)
export const growth=Object.values(timing.growth).map(frame)
export const seedAge=.08
export const overlap=back[0][0]
export const clamp=x=>Math.min(1,Math.max(0,x))
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const flights=[
  // Let Play advance the app's own 9.5-second clock. With the lens
  // locked, retiming this span leaves the falling particles untouched.
  [growth[2],growth[3],9.5*(1-seedAge)+.0001,0],
  ...back.map(([a,b])=>[a,b,1.9501,-1.65]),
  ...catches.map(([a,b])=>[a,b,3.1001,2.05]),
  [detail[0],detail[1],.7001,.64],
  [detail[2],detail[3],.7001,-.64],
]

export function tick(f){
  const leg=flights.find(([a,b])=>f>a && f<=b)
  if(!leg) return 1/fps
  const [a,b,seconds,ease]=leg
  const warp=x=>x+ease*x*x*(1-x)*(1-x)
  return seconds*(warp((f-a)/(b-a))-warp((f-1-a)/(b-a)))
}

export function entropy(start){
  let i=start
  return ()=>{
    let v=i++|0
    v=Math.imul(v^(v>>>16),0x7feb352d)
    v=Math.imul(v^(v>>>15),0x846ca68b)
    return (v^(v>>>16))>>>0
  }
}

// Three windows into the falling-particle RNG. Chosen for trajectories
// that cross different parts of the frame and catch the sun at contact.
// The application still handles picking, tumbling and crystallization.
export const subjects=[
  {rolls:58960272, family:40, seed:492106, id:'form-36'},
  {rolls:112165880, family:4, seed:831655, id:'sector'},
  {rolls:456590456, family:9, seed:8, id:'form-5'}
]
export function heroPose(){
  const {seed,rolls}=subjects[2]
  const phase=entropy(rolls+2)()/4294967296*2*Math.PI
  return [.14*Math.cos(seed%256),.23*Math.sin(seed%256),phase]
}

// Angles on the app's light dome. The first sweep continues through frame
// zero. Each new gesture begins exactly where the preceding one ended.
const left=[2.40,-.84], right=[.57,-.89]
const tracks=[
  [left,[1.87,-.41],[1.54,.025],[.84,-.18],right],
  [right,[.92,-.27],[1.54,.032],[2.13,-.52],left],
  [left,[2.01,-.51],[1.55,.03],[.82,-.20],right],
  [right,[1.04,-.42],[1.58,-.22],[2.05,-.49],left]
]
const spline=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
export function lamp(f){
  const seq=f<overlap ? f+length : f
  const k=sweeps.findIndex(([start,end])=>seq>=start && seq<=end)
  if(k<0) return null
  const [start,end]=sweeps[k], track=tracks[k]
  const u=smooth((seq-start)/(end-start))*(track.length-1)
  const j=Math.min(track.length-2,Math.floor(u))
  const coord=i=>spline(track[Math.max(0,j-1)][i],track[j][i],track[j+1][i],track[Math.min(track.length-1,j+2)][i],u-j)
  const a=coord(0),e=coord(1)
  return {angle:a,elevation:e,index:k,start,end}
}

// Keep the foreground simulation on its original clock. Only integrate the
// near part of a flight where the camera is already locked to the specimen.
export function exposure(f,dt){
  const macro=(f>detail[0]&&f<detail[1])||(f>detail[2]&&f<detail[3])
  const retreat=back.find(([a,b])=>f>a&&f<b)
  const approach=catches.find(([a,b])=>f>a&&f<b)
  let width=0
  if(macro) width=.30
  for(const shot of [retreat,approach]) if(shot){
    const [a,b]=shot
    const u=(f-a)/(b-a)
    width=.28*smooth(((shot===approach?u:1-u)-.52)/.15)
  }
  return {dt,half:.5*width*Math.min(dt,tick(f+1)),taps:macro?23:9}
}
