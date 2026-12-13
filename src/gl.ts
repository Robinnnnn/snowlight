import quad from './glsl/quad.vert?raw'

export type GL = WebGL2RenderingContext
export function program(gl: GL, fragment: string, vertex = quad) {
  const shader = (kind: number, source: string) => {
    const s = gl.createShader(kind)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)!)
    return s
  }
  const p = gl.createProgram()!
  for (const s of [shader(gl.VERTEX_SHADER, vertex), shader(gl.FRAGMENT_SHADER, fragment)]) {
    gl.attachShader(p, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)!)
  const u: Record<string, WebGLUniformLocation> = {}
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(p, i)!
    u[name] = gl.getUniformLocation(p, name)!
  }
  return {
    u,
    use: () => gl.useProgram(p),
    samplers(...textures: WebGLTexture[]) {
      for (let i = 0; i < textures.length; i++) {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, textures[i])
      }
    }
  }
}

export function texture(gl: GL, mips: boolean, repeat = false) {
  const t = gl.createTexture()!
  const target = gl.TEXTURE_2D
  gl.bindTexture(target, t)
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE)
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  return t
}

export async function loadTexture(gl: GL, url: string, panorama = false) {
  const response = await fetch(document.getElementById(url)?.textContent || url)
  if (!response.ok) throw new Error('Could not load ' + url)
  const image = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const t = texture(gl, panorama, panorama)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  image.close()
  if (panorama) gl.generateMipmap(gl.TEXTURE_2D)
  return t
}

export function target(gl: GL, width: number, height: number) {
  const tex = texture(gl, true)
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
  gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, width, height, 0,
    gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
  gl.generateMipmap(gl.TEXTURE_2D)
  const frame = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer unavailable')
  return {
    tex,
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.viewport(0, 0, width, height)
    },
    finish() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    dispose() { gl.deleteTexture(tex); gl.deleteFramebuffer(frame) }
  }
}
