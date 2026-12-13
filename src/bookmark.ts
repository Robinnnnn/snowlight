import type { Controls } from './controls'
import { crystals,type Vec3 } from './ice'
import { clamp } from './motion'

// A shared specimen needs a form and a 24-bit seed. Everything else is
// optional and describes how the person holding the crystal was looking at it.
const compact=(v:number)=>String(+v.toFixed(5))
export function crystalLink(view:Controls,angles:Vec3,color:number){
  const url=new URL(location.pathname, location.origin)
  const q=url.searchParams
  q.set('id',crystals[view.selected.family].id)
  q.set('seed',String(view.selected.seed))
  q.set('z',compact(view.lens))
  q.set('paused','1')
  q.set('rot',angles.map(compact).join(','))
  if(view.pan.some(v=>Math.abs(v)>.00001)) q.set('pan',view.pan.map(compact).join(','))
  if(view.angle!==2.49 || view.elevation!==-.75)
    q.set('light',[view.angle,view.elevation].map(compact).join(','))
  if(color!==18) q.set('color',String(color))
  if(view.strength!==1) q.set('power',compact(view.strength))
  if(view.haze!==1) q.set('frost',compact(view.haze))
  if(view.diagnostic) q.set('mode',String(view.diagnostic))
  if(view.growth<1) q.set('growth',compact(view.growth))
  return url.href
}

export function restore(view:Controls,q:URLSearchParams){
  const list=(k:string,n:number)=>{
    const v=q.get(k)?.split(',').map(Number)
    if(v?.length===n && v.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000)) return v
  }
  const rotation=list('rot',3)
  if(rotation) view.angles=[rotation[0],rotation[1],rotation[2]]
  const pan=list('pan',2)
  if(pan) view.place([pan[0],pan[1]])
  const lamp=list('light',2)
  if(lamp){
    view.angle=lamp[0]
    view.elevation=lamp[1]
  }
  view.strength=clamp(list('power',1)?.[0]??1,0,2.5)
  view.haze=clamp(list('frost',1)?.[0]??1,0,4)
  view.growth=clamp(list('growth',1)?.[0]??1)
  view.diagnostic=Math.round(clamp(list('mode',1)?.[0]??0,0,4))
  return clamp(list('color',1)?.[0]??18,0,100)
}
