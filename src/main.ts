import { loadTexture, program, type GL } from './gl'
import { crystals, makeIce, type Vec3 } from './ice'
import composeSource from './glsl/compose.glsl?raw'

async function start(gl: GL) {
  const compose = program(gl, composeSource)
  const params = new URLSearchParams(location.search)
  const index = Math.max(0,crystals.findIndex(v=>v.id===params.get('id')))
  const [solid, sky] = await Promise.all([
    loadTexture(gl, '/ice/' + crystals[index].id + '.webp'),
    loadTexture(gl, '/path.webp', true),
  ])
  const dim = +(params.get('res') ?? 1024)
  const ice = makeIce(gl,sky,solid,dim)
  const canvas = gl.canvas as HTMLCanvasElement
  const resize = () => {
    canvas.width = innerWidth * devicePixelRatio
    canvas.height = innerHeight * devicePixelRatio
  }
  resize()
  window.onresize = resize
  let scale = +(params.get('s') ?? .9)
  const angles:Vec3 = [+(params.get('x') ?? .25),+(params.get('y') ?? -.2),+(params.get('z') ?? .32)]
  let light = +(params.get('l') ?? 2.49)
  let elev = +(params.get('e') ?? -.75)
  canvas.onpointerdown = e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return
    if(e.shiftKey){
      light+=e.movementX*.007
      elev+=e.movementY*.007
    } else {
      angles[0]+=e.movementY*.007
      angles[1]+=e.movementX*.007
    }
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    scale=Math.max(.01,Math.min(6,scale*Math.exp(-e.deltaY*.002)))
  }
  const render = () => {
    const size = Math.min(canvas.width,canvas.height)*scale
    const side = Math.min(size,Math.max(canvas.width,canvas.height))
    const texture = ice.render({
      angles, light:[Math.cos(light)*Math.cos(elev),Math.sin(light)*Math.cos(elev),Math.sin(elev)],
      tint:[1,.55,.24], strength:1, diagnostic:+(params.get('mode')??0),
      field:4096*side/size, offset:[+(params.get('px')??0),+(params.get('py')??0)]
    })
    gl.viewport(0,0,canvas.width,canvas.height)
    compose.use()
    compose.samplers(texture)
    gl.uniform1i(compose.u.ice,0)
    gl.uniform2f(compose.u.resolution,canvas.width,canvas.height)
    gl.uniform1f(compose.u.side,side)
    gl.uniform2f(compose.u.center,0,0)
    gl.drawArrays(gl.TRIANGLES,0,3)
    document.body.dataset.sample = String(ice.samples)
    requestAnimationFrame(render)
  }
  render()
}

const gl=document.querySelector('canvas')!.getContext('webgl2',{alpha:false, antialias:false, depth:false})!
start(gl).catch(error => {console.error(error);document.body.innerText=String(error)})
