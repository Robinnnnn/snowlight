import { program, target, type GL } from './gl'
import type { Vec2, Vec3 } from './ice'
import forestSource from './glsl/forest.glsl?raw'
import snowSource from './glsl/snow.glsl?raw'
import vertexSource from './glsl/snow.vert?raw'
import particleSource from './glsl/near.glsl?raw'
import nearSource from './glsl/near.vert?raw'
import composeSource from './glsl/compose.glsl?raw'

import variation from './glsl/variation.glsl?raw'

export function makeScene(gl: GL, panorama: WebGLTexture, shapes: WebGLTexture, forms: WebGLTexture) {
  const forest = program(gl,forestSource)
  const snow = program(gl,snowSource,vertexSource)
  const near = program(gl,particleSource.replace('/*variation*/',variation),nearSource)
  const flakes = gl.createBuffer()
  const compose = program(gl,composeSource)
  let width = 0, height = 0
  let sky: ReturnType<typeof target>
  return (
    time:number, focus:number, aim:Vec2, light:Vec3, tint:Vec3, strength:number,
    texture:WebGLTexture, side:number, center:Vec2, opacity:number, dots:Float32Array, plane:number[], diagnostic:number
  ) => {
    if (width!==gl.drawingBufferWidth || height!==gl.drawingBufferHeight) {
      width=gl.drawingBufferWidth
      height=gl.drawingBufferHeight
      sky?.dispose()
      sky=target(gl,width,height)
    }
    sky.bind()
    for (const pass of [forest,snow,near]) {
      pass.use()
      const u=pass.u
      gl.uniform2f(u.resolution,width,height)
      gl.uniform1f(u.time,time)
      gl.uniform2fv(u.aim,aim)
      gl.uniform1f(u.focus,focus)
      gl.uniform3fv(u.light,light)
      gl.uniform3fv(u.tint,tint)
      gl.uniform1f(u.strength,strength)
      if(pass===forest) {
        pass.samplers(panorama)
        gl.uniform1i(u.panorama,0)
        gl.drawArrays(gl.TRIANGLES,0,3)
      } else {
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE,gl.ONE)
        if(pass===snow) {
          gl.drawArrays(gl.POINTS,0,12000)
        } else if (focus<.42) {
          pass.samplers(shapes,forms)
          gl.uniform1i(u.forms,1)
          gl.uniform1i(u.shapes,0)
          gl.bindBuffer(gl.ARRAY_BUFFER,flakes)
          gl.bufferData(gl.ARRAY_BUFFER,dots,gl.DYNAMIC_DRAW)
          gl.enableVertexAttribArray(0)
          gl.enableVertexAttribArray(1)
          gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0)
          gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,16)
          gl.drawArrays(gl.POINTS,0,dots.length/6)
          gl.disableVertexAttribArray(1)
          gl.disableVertexAttribArray(0)
        }
        gl.disable(gl.BLEND)
      }
    }
    sky.finish()
    compose.use()
    compose.samplers(texture,sky.tex)
    const u=compose.u
    gl.uniform1i(u.ice,0)
    gl.uniform1i(u.scene,1)
    gl.uniform2f(u.resolution,width,height)
    gl.uniform2fv(u.center,center)
    gl.uniform1f(u.side,side)
    gl.uniform1f(u.focus,focus)
    gl.uniform1f(u.opacity,opacity)
    gl.uniform3fv(u.plane,plane)
    gl.uniform1i(u.isolate,diagnostic>0 ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}
