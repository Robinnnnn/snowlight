import { clamp, damp, magnification, smooth, WHOLE, Fall, type Identity } from './motion'
import type {Vec2,Vec3} from './ice'

export type Tool = 'rotate'|'light'|'pan'
const neutral:Vec3=[.24,-.21,.32]
const distance=(a:Vec2,b:Vec2)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mid=(a:Vec2,b:Vec2):Vec2=>[(a[0]+b[0])/2,(a[1]+b[1])/2]

export class Controls {
  fall = new Fall()
  pending=false
  selected:Identity={family:0,seed:0}
  private touchTarget?:number
  onCatch?:(family:number,seed:number,roll:number)=>void
  lens = 0
  goal = 0
  pan:Vec2=[0,0]
  private dest:Vec2=[0,0]
  angles:Vec3=[...neutral]
  angle=2.49
  elevation=-.75
  strength=1
  haze=1
  tint:Vec3=[1,.55,.24]
  diagnostic=0
  paused=false
  hold=false
  growth=1
  growing=false
  spin=0
  get still(){return this.paused || (this.lens>=.39 && this.hold)}
  stopTravel(){
    this.trip=undefined
    this.goal=this.lens
    this.dest=[...this.pan]
  }
  tool:Tool='rotate'
  private trip?: {from:number,to:number,elapsed:number,duration:number,pan:Vec2}
  private pointers=new Map<number,Vec2>()
  private start:Vec2=[0,0]
  private dragged=false
  private canvas:HTMLCanvasElement
  private reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  get unit(){
    const inset=clamp((innerHeight<510 ? 70 : 132)/innerHeight-.082,.015,.18)
    return Math.min(innerWidth,innerHeight*(1-inset))
  }
  get moving(){return this.pointers.size>0 || !!this.trip || this.lens!==this.goal}

  constructor(canvas:HTMLCanvasElement){
    this.canvas=canvas
    canvas.addEventListener('wheel',this.wheel,{passive:false})
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('lostpointercapture',e=>this.pointers.delete(e.pointerId))
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
  }

  private point(e: MouseEvent):Vec2 {
    return [(e.clientX-innerWidth*.5)/innerHeight,(innerHeight*.5-e.clientY)/innerHeight]
  }

  setLens(z:number, anchor?:Vec2, keep=false) {
    this.trip=undefined
    z=clamp(z)
    if(this.lens<=.012 && this.goal<=.012 && z>0){
      const flake=this.fall.pick(anchor??[0,.08],keep?this.selected:undefined,anchor?this.touchTarget:undefined)
      if(!keep) this.onCatch?.(flake.family,flake.seed,flake.phase)
    }
    if(z>WHOLE && anchor) {
      const delta=innerHeight/this.unit*(1/magnification(z)-1/magnification(Math.max(WHOLE,this.goal)))
      this.dest=[this.dest[0]+anchor[0]*delta,this.dest[1]+anchor[1]*delta]
    }
    this.goal=z
    this.limitPan()
  }

  place(position:Vec2){
    this.dest=position
    this.limitPan()
    this.pan=[...this.dest]
  }

  private limitPan(){
    const limit=.47*smooth(WHOLE,1,this.goal)
    const length=Math.hypot(...this.dest)
    if(length>limit) this.dest=[this.dest[0]*limit/length,this.dest[1]*limit/length]
  }

  fly(z:number,anchor?:Vec2,duration=1.95,keep=false){
    this.setLens(z,anchor,keep)
    if(z>WHOLE && anchor){
      // A tap centers the selected feature. Wheel and pinch retain the
      // point under the cursor instead.
      const unit=innerHeight/this.unit/magnification(this.lens)
      this.dest=[this.pan[0]-anchor[0]*unit,this.pan[1]-anchor[1]*unit]
      this.limitPan()
    }
    if(!this.reduce) {
      this.trip={from:this.lens,to:this.goal,elapsed:0,pan:[...this.pan],duration:duration*Math.min(1,.32+Math.abs(this.lens-z))}
    }
  }

  finishGrowth(){
    this.growing=false
    this.growth=1
  }
  reset() {
    this.finishGrowth()
    this.spin=0
    this.angles=[...neutral]
    this.pan=[0,0]
    this.dest=[0,0]
    this.angle=2.49
    this.elevation=-.75
    this.strength=1
    this.haze=1
    this.tint=[1,.55,.24]
    this.diagnostic=0
    this.tool='rotate'
    this.fly(WHOLE,undefined,1.95,true)
  }

  private wheel=(e:WheelEvent)=>{
    e.preventDefault()
    const amount=-e.deltaY*(e.deltaMode===1?.027:e.ctrlKey?.006:.00083)
    if(!amount) return
    if(this.trip) this.stopTravel()
    if(this.lens>.54) this.hold=true
    this.setLens(this.goal+clamp(amount,-.18,.18),this.point(e))
  }

  private aim(p:Vec2){
    const near=smooth(.03,.49,this.lens)
    // Project the pointer onto the light dome. At high magnification
    // dragging beyond the rim brings the lamp in front of the specimen.
    const u=p[0]/.58
    const v=(Math.max(-.02,p[1])-.038)/.42
    const ring=distance(p,[0,0])*innerHeight/this.unit
    this.angle=Math.atan2(v*(1-near)+p[1]*near,u*(1-near)+p[0]*near)
    const back=-Math.acos(clamp(Math.hypot(u,v),.025,.97))
    this.elevation=back*(1-near)+clamp(ring*2.85-1.55,-1.53,1.46)*near
  }

  private down=(e:PointerEvent)=>{
    this.canvas.setPointerCapture(e.pointerId)
    if(this.lens>.48) this.hold=true
    if(this.trip) this.stopTravel()
    this.start=this.point(e)
    // Pick on contact. A flake can move a whole diameter before touch-up.
    this.touchTarget=this.lens<=.012 && !this.pointers.size ? this.fall.nearest(this.start) : undefined
    this.pointers.set(e.pointerId,this.start)
    this.dragged=this.pointers.size>1
    if(!this.dragged && (this.tool==='light'||e.shiftKey||e.button===2)) {
      this.aim(this.start)
      this.dragged=true
    }
  }

  private move=(e:PointerEvent)=>{
    const old=this.pointers.get(e.pointerId)
    if(!old) return
    const p=this.point(e)
    this.pointers.set(e.pointerId,p)
    if(!this.dragged && distance(p,this.start)*innerHeight<4) return
    this.dragged=true
    if(this.pointers.size===2) {
      const other=[...this.pointers.entries()].find(([id])=>id!==e.pointerId)![1]
      const twist=Math.atan2(p[1]-other[1],p[0]-other[0])-Math.atan2(old[1]-other[1],old[0]-other[0])
      this.angles[2]+=twist
      const delta=Math.log2(Math.max(.001,distance(p,other))/Math.max(.001,distance(old,other)))/9.7
      this.setLens(this.goal+delta,mid(p,other))
      this.translate((p[0]-old[0])*.5,(p[1]-old[1])*.5)
      return
    }
    const dx=p[0]-old[0],dy=p[1]-old[1]
    if(this.tool==='light'||e.shiftKey||e.buttons===2){
      this.aim(p)
    } else if(this.tool==='pan'||e.altKey||e.buttons===4){
      this.translate(dx,dy)
    } else {
      this.angles[0]-=dy*4.2
      this.angles[1]+=dx*4.2
    }
  }

  private translate(dx:number,dy:number) {
    const d=innerHeight/this.unit/magnification(this.goal)
    this.dest=[this.dest[0]+dx*d,this.dest[1]+dy*d]
    this.limitPan()
  }

  private up=(e:PointerEvent)=>{
    this.pointers.delete(e.pointerId)
    if(this.dragged || e.button!==0) {this.touchTarget=undefined;return}
    const p=this.point(e)
    if(this.lens<.58) this.fly(WHOLE,p,3.1)
    else if(this.lens<.81) this.fly(.94,p,1.25)
    else this.fly(WHOLE,undefined,1.25)
    this.touchTarget=undefined
  }

  step(dt:number) {
    if(this.pending && this.goal>.012){
      return this.fall.follow(this.lens,this.paused?0:dt*.28,this.angles)
    }
    if(this.trip) {
      const trip=this.trip
      trip.elapsed+=dt
      const fraction=smooth(0,trip.duration,trip.elapsed)
      this.lens=trip.from+(trip.to-trip.from)*fraction
      for(const i of [0,1]) this.pan[i]=trip.pan[i]+(this.dest[i]-trip.pan[i])*fraction
      if(trip.elapsed>=trip.duration) this.trip=undefined
    } else {
      this.lens=this.reduce ? this.goal : damp(this.lens,this.goal,13,dt)
    }
    if(!this.trip) for(const i of [0,1]) this.pan[i]=this.reduce ? this.dest[i] : damp(this.pan[i],this.dest[i],15,dt)
    if(this.growing){
      this.growth=Math.min(1,this.growth+dt/9.5)
      if(this.growth>=1) this.growing=false
    }
    if(this.lens<.38) this.hold=false
    if(!this.still && !this.moving && this.lens>=.6) this.spin+=dt
    return this.fall.follow(this.lens,this.paused ? 0 : dt,this.angles)
  }
}
