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
export type Identity = {family:number, seed:number}
export function newSeed() {
  // Every nonzero 24-bit integer survives the round trip through a float
  // vertex attribute, including on the WebGL path in mobile Safari.
  return 1+crypto.getRandomValues(new Uint32Array(1))[0]%16777215
}
const identity=()=>({family:Math.floor(Math.random()*crystals.length),seed:newSeed()})
const diameter=()=>.009+.035*Math.random()**2.35
export const pose=(seed:number,roll:number):Vec3=>[
  .14*Math.cos(seed%256),.23*Math.sin(seed%256),roll
]

export class Fall {
  time=0
  private tracked=0
  private start=0
  private origin:Vec2=[0,0]
  private population=Array.from({length:156},()=>({
    x:(Math.random()-.5)*2.65,
    y:(Math.random()-.5)*1.3,
    phase:Math.random()*Math.PI*2,
    speed:.077+.183*Math.random(),
    diameter:diameter(),...identity()
  }))
  readonly dots=new Float32Array(this.population.length*6)

  // The first specimen is already downloaded when the forest appears.
  // Arrange for it to pass through the centre during the opening move.
  prepare(specimen:Identity,seconds:number){
    const first=this.population[0]
    Object.assign(first,specimen,{x:0,y:0,speed:.123,diameter:.04})
    const [x,y]=this.position(0,seconds)
    first.x=-x
    first.y=.16-y
    this.origin=this.wrapped(0)
    return pose(first.seed,first.phase)
  }

  private position(index:number, time:number):Vec2 {
    const {x,y,phase,speed}=this.population[index]
    const t=time*(.71+speed)+phase
    return [x+.033*time+.047*Math.sin(t*2)+.064*Math.sin(time*.74),
            y-time*speed+.02*Math.cos(t*1.72)]
  }

  private wrapped(index:number):Vec2 {
    const [x,y]=this.position(index,this.time)
    return [wrap(x,2.65), wrap(y,1.3)]
  }

  nearest(point:Vec2,preferred?:Identity) {
    let best=Infinity, nearest=0
    this.population.forEach(({diameter,seed,family},i)=>{
      const [x,y]=this.wrapped(i)
      if(Math.abs(y)>.51 || Math.abs(x)>.5*innerWidth/innerHeight+.01) return
      const d=Math.hypot(x-point[0],y-point[1])
      const match=preferred?.seed===seed && preferred.family===family
      const score=match ? -1 : d<=diameter*.55 ? d*.1 : d+Math.max(0,.038-diameter)*.68
      if(score<best) {
        best=score
        nearest=i
      }
    })
    return nearest
  }

  pick(point:Vec2,preferred?:Identity,hit?:number) {
    this.tracked=hit??this.nearest(point,preferred)
    this.start=this.time
    this.origin=this.wrapped(this.tracked)
    const flake=this.population[this.tracked]
    if(preferred) Object.assign(flake,preferred)
    return flake
  }

  replaceTracked(specimen:Identity){
    Object.assign(this.population[this.tracked],specimen)
  }

  follow(lens:number, dt:number, angles:Vec3) {
    const population=this.population
    this.time+=dt*(1-smooth(0,.39,lens))
    if(lens<.01) {
      this.origin=this.wrapped(this.tracked)
      this.start=this.time
    }
    const lock=smooth(0,.36,lens)
    const {phase,diameter:size,seed}=population[this.tracked]
    const [x,y]=this.position(this.tracked,this.time)
    const [x0,y0]=this.position(this.tracked,this.start)
    const position:Vec2=[this.origin[0]+.27*Math.tanh((x-x0)/.27),this.origin[1]+.37*Math.tanh((y-y0)/.37)]
    const base=pose(seed,phase)
    const roll=phase-angles[2]
    const rotation:Vec3=[
      .75*Math.sin(phase+this.time*1.4)+base[0]-angles[0],
      .72*Math.cos(phase+this.time*1.73)+base[1]-angles[1],
      .65*Math.sin(this.time*.76+phase)+Math.atan2(Math.sin(roll),Math.cos(roll)),
    ]
    const t=1-smooth(.035,.61,lens)
    const reveal=smooth(.045,.14,lens)
    // Keep the forest horizon in frame when acquiring a flake at a corner.
    const aim:Vec2=[.26*Math.tanh(position[0]*3.8)*lock,.13*Math.tanh(position[1]*7.5)*lock]
    const drift:Vec2=[position[0]*(1-lock),position[1]*(1-lock)]
    for(let i=0;i<population.length;i++){
      const [u,v]=this.wrapped(i)
      // On crossing the lower boundary, a new crystal enters from above.
      // Visible particles keep their identity even as the lens moves.
      if(v-this.dots[i*6+1]>1 && (i!==this.tracked || lens===0)){
        Object.assign(population[i],identity(),{diameter:diameter()})
      }
      this.dots[i*6]=u
      this.dots[i*6+1]=v
      this.dots[i*6+2]=population[i].diameter
      this.dots[i*6+3]=population[i].phase
      this.dots[i*6+4]=population[i].family
      this.dots[i*6+5]=population[i].seed
      if(i===this.tracked && reveal>0) {
        this.dots[i*6]=aim[0]+drift[0]
        this.dots[i*6+1]=aim[1]+drift[1]
        this.dots[i*6+2]*=1-reveal
      }
    }
    const turn:Vec3=[rotation[0]*t,rotation[1]*t,rotation[2]*t]
    return {drift,aim,turn,reveal,diameter:size}
  }
}
