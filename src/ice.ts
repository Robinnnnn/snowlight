import { loadTexture, program, target, type GL } from './gl'
import iceSource from './glsl/ice.glsl?raw'

import catalog from './catalog.json'
import { expand } from './shape'

const originals = [
  {id:'dendrite', name:'Stellar dendrite', mm:3.8, age:'age6'},
  {id:'lace', name:'Open dendrite', mm:3.2, age:'age2'},
  {id:'stellar', name:'Branching star', mm:3.6},
  {id: 'fern', name:'Fernlike dendrite', mm:5.2},
  {id: 'sector', name:'Stellar plate', mm:2.6},
]
const simulated=catalog.map((v,i)=>({...v, id:'form-'+(i+1), age:String(i)}))
export const crystals = [...originals, ...simulated]
export type Vec3 = [number, number, number]
export type Vec2 = [number, number]

export function orientation([x, y, z]: Vec3) {
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y)
  const e = Math.cos(z), f = Math.sin(z)
  return [c*e+d*b*f, a*f, c*b*f-d*e, d*b*e-c*f, a*e, c*b*e+d*f, a*d, -b, c*a]
}

function radical(i: number, base: number) {
  let r = 0
  let f = 1
  while (i > 0) {
    f /= base
    r += (i % base) * f
    i = Math.floor(i / base)
  }
  return r
}

export interface View {
  angles: Vec3
  light: Vec3
  tint: Vec3
  strength: number
  haze: number
  diagnostic: number
  offset: Vec2
  field: number
  growth: number
}

export async function loadIce(gl:GL, index:number, seed=0){
  const {id,age}=crystals[index]
  const wedge=index>=originals.length
  const folder=wedge ? '/variety/' : '/ice/'
  const load=async (name:string,clock:boolean)=>{
    const map=await loadTexture(gl,folder+name)
    return expand(gl,map,wedge,seed,clock)
  }
  const [solid,clock]=await Promise.allSettled([
    load((wedge?age:id)+'.webp',false),
    age ? load(age+'.png',true) : null
  ])
  if(solid.status==='rejected'){
    if(clock.status==='fulfilled') gl.deleteTexture(clock.value)
    throw solid.reason
  }
  if(clock.status==='rejected'){
    gl.deleteTexture(solid.value)
    throw clock.reason
  }
  return {solid:solid.value,age:clock.value,index,seed}
}

export function makeIce(gl: GL, panorama: WebGLTexture, initial: Awaited<ReturnType<typeof loadIce>>, dim: number) {
  const ice = program(gl, iceSource)
  const buffers = [target(gl, dim, dim), target(gl, dim, dim)]
  let current = initial
  const release=(pair:typeof initial)=>{
    gl.deleteTexture(pair.solid)
    gl.deleteTexture(pair.age)
  }
  let previous: View | undefined
  let sequence=0
  let active = 0
  let count = 0
  let request = 0, solidVersion = 0
  return {
    async change(index: number,seed=0) {
      const id = ++request
      if(index===current.index && seed===current.seed) return true
      const replacement = await loadIce(gl,index,seed)
      if (id !== request) {
        release(replacement)
        return false
      }
      release(current)
      current = replacement
      solidVersion++
      previous = undefined
      return true
    },
    get version() { return solidVersion },
    get samples() { return count },
    render(view: View) {
      const old=previous
      const changed=JSON.stringify(view)!==JSON.stringify(old)
      const motion=old ? Math.hypot(...view.angles.map((a,i)=>old.angles[i]-a)) : Infinity
      // Reproject only slow rotation. A new light, zoom or pan invalidates
      // the old samples so moving a highlight leaves no luminous trail.
      const reproject=old && changed && motion>0 && motion<.014 &&
        old.growth===view.growth && old.field===view.field && old.diagnostic===view.diagnostic &&
        old.haze===view.haze && old.strength===view.strength && old.tint===view.tint &&
        old.offset.every((v,i)=>v===view.offset[i]) && old.light.every((v,i)=>v===view.light[i])
      if(changed) count=0
      previous = view
      if (count < 24) {
        const dst = buffers[1-active]
        dst.bind()
        ice.use()
        const u = ice.u
        ice.samplers(current.solid, buffers[active].tex, panorama, current.age??current.solid)
        gl.uniform1i(u.solid,0)
        gl.uniform1i(u.history,1)
        gl.uniform1i(u.panorama,2)
        gl.uniform1i(u.age,3)
        gl.uniform1f(u.growth,current.age ? view.growth : 1)
        gl.uniform3fv(u.light,view.light)
        gl.uniform3fv(u.tint,view.tint)
        gl.uniform1f(u.power,view.strength)
        gl.uniform1f(u.haze,view.haze)
        gl.uniform1i(u.diagnostic,view.diagnostic)
        gl.uniformMatrix3fv(u.basis,false,orientation(view.angles))
        gl.uniform1f(u.field,view.field)
        gl.uniform1f(u.weight,reproject ? .29+motion*30 : 1/(count+1))
        gl.uniform1i(u.remap,reproject ? 1 : 0)
        gl.uniformMatrix3fv(u.lastBasis,false,orientation(old?.angles??view.angles))
        gl.uniform1i(u.spectral,count>0 ? 1 : 0)
        gl.uniform2fv(u.offset,view.offset)
        if(changed && !reproject) sequence=0
        const tap=++sequence
        gl.uniform2f(u.jitter,(radical(tap,2)-.5)/dim,(radical(tap,3)-.5)/dim)
        gl.drawArrays(gl.TRIANGLES,0,3)
        dst.finish()
        count++
        active=1-active
      }
      return buffers[active].tex
    }
  }
}
