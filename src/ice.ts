import { loadTexture, program, target, type GL } from './gl'
import iceSource from './glsl/ice.glsl?raw'

export const crystals = [
  {id: 'stellar', name:'Stellar dendrite', mm:3.8},
  {id: 'fern', name:'Fernlike dendrite', mm:5.2},
  {id: 'sector', name:'Stellar plate', mm:2.6},
]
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
  diagnostic: number
  offset: Vec2
  field: number
}

export function makeIce(gl: GL, panorama: WebGLTexture, initial: WebGLTexture, dim: number) {
  const ice = program(gl, iceSource)
  const buffers = [target(gl, dim, dim), target(gl, dim, dim)]
  let solid = initial
  let previous = ''
  let active = 0
  let count = 0
  let request = 0, solidVersion = 0
  return {
    async change(index: number) {
      const id = ++request
      const replacement = await loadTexture(gl, '/ice/' + crystals[index].id + '.webp')
      if (id !== request) {
        gl.deleteTexture(replacement)
        return false
      }
      gl.deleteTexture(solid)
      solid = replacement
      solidVersion++
      previous = ''
      return true
    },
    get version() { return solidVersion },
    get samples() { return count },
    render(view: View) {
      const key = JSON.stringify(view)
      if (key !== previous) count = 0
      previous = key
      if (count < 24) {
        const dst = buffers[1-active]
        dst.bind()
        ice.use()
        const u = ice.u
        ice.samplers(solid, buffers[active].tex, panorama)
        gl.uniform1i(u.solid,0)
        gl.uniform1i(u.history,1)
        gl.uniform1i(u.panorama,2)
        gl.uniform3fv(u.light,view.light)
        gl.uniform3fv(u.tint,view.tint)
        gl.uniform1f(u.power,view.strength)
        gl.uniform1i(u.diagnostic,view.diagnostic)
        gl.uniformMatrix3fv(u.basis,false,orientation(view.angles))
        gl.uniform1f(u.field,view.field)
        gl.uniform1f(u.weight,1/(count+1))
        gl.uniform1i(u.spectral,count>0 ? 1 : 0)
        gl.uniform2fv(u.offset,view.offset)
        gl.uniform2f(u.jitter,(radical(count+1,2)-.5)/dim,(radical(count+1,3)-.5)/dim)
        gl.drawArrays(gl.TRIANGLES,0,3)
        dst.finish()
        count++
        active=1-active
      }
      return buffers[active].tex
    }
  }
}
