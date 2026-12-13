import { program, texture, type GL } from './gl'
import unfoldSource from './glsl/unfold.glsl?raw'
import variation from './glsl/variation.glsl?raw'

const shaders = new WeakMap<GL,ReturnType<typeof program>>()

// Reconstruct a static field in ice coordinates, so shadows, grazing rays,
// internal reflections and the growth replay all follow the modified edges.
export function expand(gl:GL, atlas:WebGLTexture, wedge:boolean, seed:number, timeMap:boolean) {
  if (!wedge && !seed) return atlas
  let pass=shaders.get(gl)
  if (!pass) {
    pass=program(gl,unfoldSource.replace('/*variation*/',variation))
    shaders.set(gl,pass)
  }
  const dim=timeMap ? 2048 : 4096
  const out=texture(gl,false)
  gl.texStorage2D(gl.TEXTURE_2D,1,timeMap ? gl.R8 : gl.RGBA8,dim,dim)
  const frame=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,out,0)
  try {
    if(!frame || gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
      throw Error('Could not expand the crystal atlas')
    pass.use()
    pass.samplers(atlas)
    gl.uniform1i(pass.u.atlas,0)
    gl.uniform1i(pass.u.wedge,+wedge)
    gl.uniform1i(pass.u.timeMap,+timeMap)
    gl.uniform1f(pass.u.seed,seed)
    gl.viewport(0,0,dim,dim)
    gl.disable(gl.DITHER)
    gl.drawArrays(gl.TRIANGLES,0,3)
    return out
  } catch(error) {
    gl.deleteTexture(out)
    throw error
  } finally {
    gl.enable(gl.DITHER)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.deleteFramebuffer(frame)
    gl.deleteTexture(atlas)
  }
}
