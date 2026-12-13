import { loadTexture, type GL } from './gl'
import { crystals, orientation, makeIce, loadIce, type Vec3, type Vec2 } from './ice'
import { makeScene } from './scene'
import { magnification, smooth, clamp, newSeed } from './motion'
import { Controls } from './controls'
import { setupUI } from './ui'

async function start(gl: GL) {
  const canvas = gl.canvas as HTMLCanvasElement
  const params = new URLSearchParams(location.search)
  const view = new Controls(canvas)
  const showField=!params.has('id') && !Number(params.get('z'))
  // Open with a random compact simulation. A single sector is a few
  // hundred kilobytes and includes the freezing times for the replay.
  const opening=crystals.filter(c=>c.id.startsWith('form-'))
  const id=showField ? opening[Math.floor(Math.random()*opening.length)].id : params.get('id')
  const index = Math.max(0,crystals.findIndex(v=>v.id===id))
  const seed=showField ? newSeed() : Math.floor(clamp(Number(params.get('seed'))||0,0,16777215))
  const introStart=3.25
  view.selected={family:index,seed}
  const openingPose=view.fall.prepare(view.selected,introStart)
  if(!params.has('z')) view.angles=openingPose
  const [solid, sky, shapes, forms] = await Promise.all([
    loadIce(gl,index,seed),
    loadTexture(gl, '/path.webp', true),
    loadTexture(gl, '/ice/shapes.png', true),
    loadTexture(gl, '/variety/thumbs.png', true),
  ])
  const draw = makeScene(gl,sky,shapes,forms)
  const dim = Math.min(innerWidth,innerHeight)*devicePixelRatio
  const ice = makeIce(gl,sky,solid,dim>=970 && innerWidth>=900 ? 1280 : 1024)
  view.lens=view.goal=clamp(Number(params.get('z'))||0)
  view.paused=params.has('paused')||matchMedia('(prefers-reduced-motion: reduce)').matches
  const growth=Number(params.get('growth')??1)
  view.growth=Number.isFinite(growth)?clamp(growth):1
  view.diagnostic=Math.round(clamp(Number(params.get('mode')) || 0,0,4))
  const resize = () => {
    const dpr=Math.min(devicePixelRatio,2,Math.sqrt(3500000/(innerWidth*innerHeight)))
    canvas.width = Math.round(innerWidth*dpr)
    canvas.height = Math.round(innerHeight*dpr)
  }
  resize()
  window.onresize = resize
  let captureName=''
  const ui=setupUI(canvas,view,index,ice.change,name=>{captureName=name})
  let intro=!params.has('z')&&!view.paused
  let introTime=0
  const stopIntro=()=>{intro=false}
  for(const type of ['pointerdown','keydown','wheel']) window.addEventListener(type,stopIntro,{capture:true,once:true})
  let prev = performance.now()
  let previousFrame=''
  const render = (now:number) => {
    requestAnimationFrame(render)
    const dt=clamp((now-prev)*.001,0,.06)
    prev=now
    if(intro && !view.paused){
      introTime+=dt
      if(introTime>introStart){
        intro=false
        view.fly(.7,undefined,4.15,true)
      }
    }
    const {turn,aim,drift,reveal,diameter}=view.step(dt)
    const z=view.lens
    const focus=smooth(0,.66,z)
    const {width,height}=canvas
    const unit=view.unit*height/innerHeight
    const size=magnification(z)*unit+(diameter*height-magnification(0)*unit)*(1-smooth(.13,.42,z))
    const side=Math.min(size,Math.max(width,height))
    const center:Vec2=[drift[0]*height*(1+.62*focus),drift[1]*height*(1+.62*focus)]
    const offset:Vec2=[0,0]
    for(const i of [0,1]) {
      if(size>side) offset[i]=-view.pan[i]*4096
      else center[i]+=view.pan[i]*size
    }
    const {angle:a,elevation:e,tint,strength,diagnostic}=view
    const sun:Vec3=[Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e)]
    const {spin}=view
    const angles=view.angles.map((v,i)=>v+turn[i]) as Vec3
    angles[0]+=.12*Math.sin(spin*.33)*focus
    angles[1]+=.22*Math.sin(spin*.41)*focus
    angles[2]+=.15*Math.sin(spin*.25)*focus
    ui.update()
    const pass={angles,light:sun,tint,strength,haze:view.haze,diagnostic,field:4096*side/size,offset,growth:view.growth}
    const frame=JSON.stringify([pass,width,height,side,center,view.fall.time,ice.version])
    if(!captureName && frame===previousFrame && (ice.samples>=24 || reveal===0)) return
    previousFrame=frame
    const texture=reveal>0 ? ice.render(pass) : sky
    draw(view.fall.time,focus,aim,sun,tint,strength,texture,side,center,reveal,view.fall.dots,orientation(angles).slice(6),diagnostic)
    if(captureName) {
      const filename='snowlight-'+captureName+'.png'
      captureName=''
      canvas.toBlob(blob=>{
        if(!blob) return
        const a=document.createElement('a')
        a.href=URL.createObjectURL(blob)
        a.download=filename
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),10000)
      })
    }
    if(document.body.dataset.sample!==String(ice.samples)) document.body.dataset.sample=String(ice.samples)
  }
  requestAnimationFrame(render)
}
const gl=document.querySelector('canvas')!.getContext('webgl2',{alpha:false,antialias:false,depth:false})
const notice=document.getElementById('loading')!
if(gl) start(gl).catch(error => {
  console.error(error)
  notice.textContent='Snowlight could not load. Reload to try again.'
})
else notice.textContent='Snowlight requires WebGL 2. Enable hardware acceleration and reload.'
