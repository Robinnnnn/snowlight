import {crystals,type Vec2,type Vec3} from './ice'

export const WHOLE = .7
export const clamp = (x:number, min=0, max=1) => Math.min(max, Math.max(min,x))
export function smooth(a:number, b:number, x:number) {
  const v=clamp((x-a)/(b-a))
  return v*v*(3-2*v)
}
export const magnification = (lens:number) => .89 * 2**((lens-WHOLE)*9.7)
export const damp = (a:number,b:number,rate:number,dt:number) =>
  Math.abs(a-b)<.0001 ? b : a+(b-a)*(1-Math.exp(-rate*dt))

// Keep a small foreground population on the CPU so a tap can acquire a
// real moving target. Positions are expressed in viewport heights, y up.
const wrap = (v:number,w:number) => v-w*Math.floor(v/w+.5)
const random = (seed:number) => {
  const v = Math.sin(24.1476*seed)*41249.32
  return v-Math.floor(v)
}
// Shuffle the foreground at page load. Position, silhouette and growth
// history stay paired while a particle tumbles and while it's being tracked.
const nonce=Math.floor(Math.random()*1000000)
const population=Array.from({length:144},(_,k)=>{
  const i=nonce+k
  return {
  x:(random(i*5+1)-.5)*2.65,
  y:(random(i*5+2)-.5)*1.3,
  phase:random(i*5+3)*Math.PI*2,
  speed:.077+.183*random(i*5+4),
  diameter:.008+.027*random(i*5+5)**1.9,
  family:Math.floor(Math.random()*crystals.length),
  seed:1+Math.floor(Math.random()*16777214)
}})

export class Fall {
  time=0
  private tracked=0
  private start=0
  private origin:Vec2=[0,0]
  readonly dots=new Float32Array(population.length*6)
  last=-1

  private position(index:number, time:number):Vec2 {
    const {x,y,phase,speed}=population[index]
    const t=time*(.71+speed)+phase
    return [x+.033*time+.047*Math.sin(t*2)+.064*Math.sin(time*.74),
            y-time*speed+.02*Math.cos(t*1.72)]
  }

  private wrapped(index:number):Vec2 {
    const [x,y]=this.position(index,this.time)
    return [wrap(x,2.65), wrap(y,1.3)]
  }

  pick(point:Vec2) {
    let best=Infinity
    population.forEach((_,i)=>{
      const [x,y]=this.wrapped(i)
      if(Math.abs(y)>.51 || Math.abs(x)>.5*innerWidth/innerHeight+.01) return
      const d=Math.hypot(x-point[0],y-point[1])
      const {diameter,family}=population[i]
      const hit=d<=diameter*.55
      const score=hit ? d*.1 : d+Math.max(0,.034-diameter)*.75+(this.last===family?.1:0)
      if(score<best) {
        best=score
        this.tracked=i
      }
    })
    this.start=this.time
    this.origin=this.wrapped(this.tracked)
    const flake=population[this.tracked]
    this.last=flake.family
    return flake
  }

  follow(lens:number, dt:number) {
    this.time+=dt*(1-smooth(0,.39,lens))
    if(lens<.01) {
      this.origin=this.wrapped(this.tracked)
      this.start=this.time
    }
    const lock=smooth(0,.36,lens)
    const {phase,diameter}=population[this.tracked]
    const [x,y]=this.position(this.tracked,this.time)
    const [x0,y0]=this.position(this.tracked,this.start)
    const position:Vec2=[this.origin[0]+.27*Math.tanh((x-x0)/.27),this.origin[1]+.37*Math.tanh((y-y0)/.37)]
    const rotation:Vec3=[
      .75*Math.sin(phase+this.time*1.4),
      .72*Math.cos(phase+this.time*1.73),
      .65*Math.sin(this.time*.76+phase),
    ]
    const t=1-smooth(.035,.61,lens)
    const reveal=smooth(.045,.14,lens)
    for(let i=0;i<population.length;i++){
      const [u,v]=this.wrapped(i)
      this.dots[i*6]=u
      this.dots[i*6+1]=v
      this.dots[i*6+2]=population[i].diameter
      this.dots[i*6+3]=population[i].phase
      this.dots[i*6+4]=population[i].family
      this.dots[i*6+5]=population[i].seed
      if(i===this.tracked && reveal>0) {
        this.dots[i*6]=position[0]
        this.dots[i*6+1]=position[1]
        this.dots[i*6+2]*=1-reveal
      }
    }
    // Keep the forest horizon in frame when acquiring a flake at a corner.
    const aim:Vec2=[.26*Math.tanh(position[0]*3.8)*lock,.13*Math.tanh(position[1]*7.5)*lock]
    const drift:Vec2=[position[0]*(1-lock),position[1]*(1-lock)]
    const turn:Vec3=[rotation[0]*t,rotation[1]*t,rotation[2]*t]
    return {drift,aim,turn,reveal,diameter}
  }
}
