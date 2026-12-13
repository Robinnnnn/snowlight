import { loadTexture, type GL } from './gl'
import { crystals, makeIce, type Vec3, type Vec2 } from './ice'
import { makeScene } from './scene'
import { magnification, smooth, clamp } from './motion'
import { Controls } from './controls'

async function start(gl: GL) {
  const canvas = gl.canvas as HTMLCanvasElement
  const params = new URLSearchParams(location.search)
  const index = Math.max(0,crystals.findIndex(v=>v.id===params.get('id')))
  const [solid, sky] = await Promise.all([
    loadTexture(gl, '/ice/' + crystals[index].id + '.webp'),
    loadTexture(gl, '/path.webp', true),
  ])
  const draw = makeScene(gl,sky)
  const ice = makeIce(gl,sky,solid,1024)
  const view = new Controls(canvas)
  view.lens=view.goal=clamp(+(params.get('z')??0))
  view.paused=params.has('paused')
  view.diagnostic=+(params.get('mode')??0)
  const resize = () => {
    const dpr=Math.min(devicePixelRatio,2,Math.sqrt(3500000/(innerWidth*innerHeight)))
    canvas.width = Math.round(innerWidth*dpr)
    canvas.height = Math.round(innerHeight*dpr)
  }
  resize()
  window.onresize = resize
  let prev = performance.now()
  const render = (now:number) => {
    const dt=clamp((now-prev)*.001,0,.06)
    prev=now
    const {turn,aim,drift,reveal,diameter}=view.step(dt)
    const z=view.lens
    const focus=smooth(0,.66,z)
    const {width,height}=canvas
    const size=magnification(z)*Math.min(width,height)+(diameter*height-magnification(0)*Math.min(width,height))*(1-smooth(0,.27,z))
    const side=Math.min(size,Math.max(width,height))
    const center:Vec2=[drift[0]*height*(1+.62*focus),drift[1]*height*(1+.62*focus)]
    const offset:Vec2=[0,0]
    for(const i of [0,1]) {
      if(size>side) offset[i]=-view.pan[i]*4096
      else center[i]+=view.pan[i]*size
    }
    const {angle:a,elevation:e,tint,strength,diagnostic}=view
    const sun:Vec3=[Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e)]
    const angles=view.angles.map((v,i)=>v+turn[i]) as Vec3
    const texture=ice.render({angles,light:sun,tint,strength,diagnostic,field:4096*side/size,offset})
    draw(view.fall.time,focus,aim,sun,tint,strength,texture,side,center,reveal,view.fall.dots)
    document.body.dataset.sample=String(ice.samples)
    requestAnimationFrame(render)
  }
  requestAnimationFrame(render)
}
const gl=document.querySelector('canvas')!.getContext('webgl2',{alpha:false, antialias:false, depth:false})!
start(gl).catch(error => {console.error(error);document.body.innerText=String(error)})
