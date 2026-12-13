// Run inside the recording tab. Sample the moving camera at a few points
// over a fraction of a frame, then combine the samples in linear light.
export function prepareShutter(){
  const source=document.querySelector('canvas')
  const {width,height}=source
  const sheet=document.createElement('canvas')
  sheet.width=width
  sheet.height=height
  const ctx=sheet.getContext('2d',{alpha:false,willReadFrequently:true})
  const total=new Float32Array(width*height*4)
  const linear=Float32Array.from({length:256},(_,i)=>{
    const x=i/255
    return x<.04045?x/12.92:((x+.055)/1.055)**2.4
  })
  const srgb=Uint8ClampedArray.from({length:65536},(_,i)=>{
    const x=i/65535
    return 255*(x<.0031308?12.92*x:1.055*x**(1/2.4)-.055)
  })
  let carry=0
  window.advance=({dt,half,taps})=>{
    const first=dt-carry-half
    carry=half
    window.draw(first,Math.max(1,Math.ceil(first/.055)))
    window.exposure=null
    if(!half) return
    total.fill(0)
    let frame,z
    for(let i=0;i<taps;i++){
      if(i) window.draw(2*half/(taps-1))
      window.draw(0,Math.ceil(24/taps)-1)
      if(i===(taps-1)/2) z=+document.getElementById('lens').value
      ctx.drawImage(source,0,0)
      frame=ctx.getImageData(0,0,width,height)
      const src=frame.data
      for(let j=0;j<src.length;j+=4){
        total[j]+=linear[src[j]]
        total[j+1]+=linear[src[j+1]]
        total[j+2]+=linear[src[j+2]]
      }
    }
    const scale=65535/taps
    for(let j=0;j<total.length;j++) frame.data[j]=j%4===3?255:srgb[Math.round(total[j]*scale)]
    ctx.putImageData(frame,0,0)
    window.exposure={sheet,z}
  }
}
