import {useEffect, useState} from 'react'
import {
  AbsoluteFill, Composition, Img, cancelRender, continueRender, delayRender,
  registerRoot, staticFile, useCurrentFrame,
} from 'remotion'
import {back, catches, clamp, detail, fps, length, overlap, smooth, sweeps} from './take.mjs'

const width=1080, height=1350
type Point = {x:number, y:number}
type Frame = {
  z:number
  pointer:(Point & {mode:'tap'|'light'|'detail'|'return'}) | null
  targets:[number,number][]
}
type Take = {
  frames:Frame[]
  logs:{name:string,meta:string}[]
  ext:string
  clean:boolean
}

function Fonts(){
  const [handle]=useState(()=>delayRender('Snowlight fonts'))
  useEffect(()=>{
    Promise.all([
      new FontFace('Piazzolla','url("'+staticFile('piazzolla.woff2')+'")',{weight:'100 900'}).load(),
      new FontFace('Piazzolla','url("'+staticFile('piazzolla-italic.woff2')+'")',{style:'italic',weight:'100 900'}).load(),
      new FontFace('Ysabeau Office','url("'+staticFile('ysabeau.woff2')+'")',{weight:'100 900'}).load(),
    ]).then(faces=>{
      faces.forEach(face=>document.fonts.add(face))
      continueRender(handle)
    }).catch(cancelRender)
  },[handle])
  return null
}

const up=(t:number,a:number,b:number)=>smooth((t-a)/(b-a))
const windowed=(f:number,a:number,b:number,span=9)=>up(f,a,a+span)*(1-up(f,b-span,b))

// A ring follows the actual selected particle, closes around it on contact,
// then expands from the original touch location as the camera takes over.
function Touch({frames,f}:{frames:Frame[],f:number}){
  const times=[...catches.map(([tap])=>tap),detail[0]]
  const n=times.findIndex(t=>f>=t-18 && f<=t+13)
  if(n<0) return null
  const hit=times[n], elapsed=f-hit
  const contact=frames[hit].pointer!
  const [x,y]=elapsed<0 && n<catches.length
    ? frames[f].targets[n] : [contact.x,contact.y]
  const press=up(elapsed,-18,0), release=clamp(elapsed/13)
  const size=82-46*press+68*(1-(1-release)**2)
  const opacity=up(elapsed,-18,-10)*(1-up(elapsed,1,13))
  const flash=windowed(elapsed,-3,7,3)
  return <svg width={width} height={height} style={{position:'absolute',opacity,filter:'drop-shadow(0 2px 5px #061224bc)'}}>
    <g transform={'translate('+x*width+' '+y*height+')'}>
      <circle r={size} fill="none" stroke="white" strokeWidth={4.5-release*2}/>
      <circle r={26-7*flash} fill="white" opacity={flash*.8}/>
    </g>
  </svg>
}

function Sun({size=56}:{size?:number}){
  return <svg width={size} height={size} viewBox="-32 -32 64 64" fill="none" style={{display:'block'}}>
    <circle r="12.5" fill="currentColor"/>
    {Array.from({length:8},(_,i)=>
      <path key={i} transform={'rotate('+45*i+')'} d="M0 -20V-27"
        stroke="currentColor" strokeWidth="3.6" strokeLinecap="round"/>)}
  </svg>
}

function Light({f,frames}:{f:number,frames:Frame[]}){
  const t=f<overlap?length+f:f
  const sweep=sweeps.find(([a,b])=>t>=a && t<=b)
  if(!sweep) return null
  const [a,b]=sweep
  const opacity=windowed(t,a,b,6)
  const {x,y}=frames[t].pointer!
  return <div style={{
    position:'absolute',left:x*width-42,top:y*height-42,opacity,
    transform:'scale('+(0.76+0.24*opacity)+')',color:'#ffdf9e',display:'grid',placeItems:'center',
    width:84,height:84,borderRadius:'50%',border:'2.5px solid #ffdc9ce6',
    backgroundColor:'rgba(31,23,19,0.7)',boxShadow:'0 2px 12px #06101d66,0 0 38px #ff9d4948',
  }}><Sun size={61}/></div>
}

function Titles({f,logs}:Pick<Take,'logs'> & {f:number}){
  const t=f<back[0][0]+10?f+length:f
  const index=catches.findIndex(([,reveal],i)=>{
    const end=i===2?length+back[0][0]:back[i+1][0]
    return t>=reveal-11 && t<=end+7
  })
  const tap=windowed(f,back[0][1]-10,catches[0][0]+10)
  const rising=index<0?0:up(t,catches[index][1]-11,catches[index][1]+1)
  const end=index===2?length+back[0][0]:back[index+1]?.[0]
  const title=rising*(1-up(t,end-4,end+7))
  const macro=windowed(f,detail[0]-1,detail[3]+4,12)
  return <AbsoluteFill style={{color:'#f8fbff',fontFamily:'Piazzolla',fontWeight:420,
    textShadow:'0 2px 11px #0410229e',lineHeight:1}}>
    <AbsoluteFill style={{background:'linear-gradient(180deg, #05102078, transparent 18%)'}}/>
    <AbsoluteFill style={{opacity:1-macro,background:'linear-gradient(0deg, #030e2182, transparent 21%)'}}/>
    <div style={{position:'absolute',top:53,left:54,display:'flex',gap:13,
      alignItems:'center',fontSize:57,letterSpacing:-1.35}}>
      <Img width={51} height={51} src={staticFile('mark.svg')} style={{filter:'drop-shadow(0 2px 4px #06122666)'}}/>
      Snowlight
    </div>
    {tap>0 && <div style={{position:'absolute',bottom:116,left:0,right:0,textAlign:'center',
      textShadow:'0 2px 6px #060f20b3,0 2px 24px #060f2099',
      fontSize:70,letterSpacing:-1.1,wordSpacing:2,opacity:tap}}>Tap a snowflake</div>}
    {index>=0 && <div style={{position:'absolute',left:58,bottom:110,opacity:title*(1-macro),
      transform:'translateY('+(1-rising)*14+'px)'}}>
      <div style={{fontFamily:'Ysabeau Office',fontSize:35,fontWeight:550,letterSpacing:1.6,
        fontVariantNumeric:'lining-nums tabular-nums',
        marginBottom:12,color:'#e2edf8'}}>{logs[index].meta.split('·')[1].trim()}</div>
      <div style={{fontSize:66,fontStyle:'italic',letterSpacing:-.7,wordSpacing:3}}>{logs[index].name}</div>
    </div>}
    {index===0 && <div style={{position:'absolute',bottom:119,right:62,display:'flex',gap:14,
      alignItems:'center',fontSize:38,fontFamily:'Ysabeau Office',fontWeight:535,
      opacity:windowed(f,sweeps[0][0]-9,sweeps[0][1]+1,9)}}>
      <span style={{color:'#ffda91'}}><Sun size={47}/></span>Move the light
    </div>}
  </AbsoluteFill>
}

function Walkthrough({frames,logs,ext,clean}:Take){
  const f=useCurrentFrame()
  const shot=(i:number,opacity:number)=><Img key={i} src={staticFile('frames/'+i+'.'+ext)}
    width={width} height={height} style={{position:'absolute',inset:0,opacity}}/>
  // The same seed, pose and light path run on either side of the cut. Let the
  // drifting background from the incoming flight fade into the outgoing one.
  return <AbsoluteFill style={{backgroundColor:'#071521'}}>
    {shot(f,1)}
    {f<overlap && shot(f+length,1-smooth(f/(overlap-1)))}
    {!clean && <>
      <Fonts/>
      <Titles f={f} logs={logs}/>
      <Touch f={f} frames={frames}/>
      <Light f={f} frames={frames}/>
    </>}
  </AbsoluteFill>
}

const Root=()=> <Composition id="Snowlight" component={Walkthrough}
  width={width} height={height} fps={fps} durationInFrames={length}
  defaultProps={{frames:[],logs:[],ext:'png',clean:false}}/>
registerRoot(Root)
