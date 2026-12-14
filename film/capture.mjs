import { chromium } from 'playwright'
import { preview } from 'vite'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import timing from './timing.json' with {type:'json'}
import { back,catches,detail,entropy,exposure,growth,heroPose,lamp,length,overlap,seedAge,smooth,subjects,tick } from './take.mjs'
import {prepareShutter} from './exposure.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const draft=process.argv.includes('--draft')
const width=draft?648:1080,height=width*5/4
const work=resolve(root,'.tmp/social',draft?'draft':'full')
const folder=resolve(work,'frames')
const samples=draft?1:24
const ext=draft?'jpg':'png'
mkdirSync(folder,{recursive:true})
const server=await preview({root,preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--force-color-profile=srgb']})
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'no-preference'})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('response',r=>{if(!r.ok() && r.status()!==304) errors.push(r.status()+' '+r.url())})
const frames=[]
const click=sel=>page.evaluate(s=>document.querySelector(s).click(),sel)
const tool=name=>click('[data-tool="'+name+'"]')
const glCheck=async()=>assert.equal(await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError()),0)
const getSpecimen=async()=>page.evaluate(()=>({
  name:document.getElementById('name').textContent,
  meta:document.getElementById('meta').textContent
}))
let lastLight=null
const logs=[]
try{
  const base=server.resolvedUrls.local[0]
  await page.addInitScript(({base,subjects,generate})=>{
    if(location.origin!==base) return
    // This isolated, loopback-only recording tab gets the same snowfall on
    // every take. Never install the deterministic RNG in the shipped app.
    const make=Function('return ('+generate+')')()
    const sky=make(84721), seeds=make(951232), windows=subjects.map(s=>make(s.rolls))
    let roll=0, seed=0
    Math.random=()=>{
      const index=Math.floor(roll++/6)-1
      return (windows[index]||sky)()/4294967296
    }
    const crypt=crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues=arr=>{
      if(!(arr instanceof Uint32Array) || arr.length!==1) return crypt(arr)
      const specimen=subjects[seed++-1]
      arr[0]=specimen?specimen.seed-1:seeds()
      return arr
    }
    // Track the actual vertex buffer uploaded for the selectable foreground.
    const proto=WebGL2RenderingContext.prototype, upload=proto.bufferData
    proto.bufferData=function(...args){
      if(args[1] instanceof Float32Array && args[2]===this.DYNAMIC_DRAW) window.particles=args[1].slice()
      return upload.apply(this,args)
    }
    const context=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,opts){
      return context.call(this,type,type==='webgl2'?{...opts,preserveDrawingBuffer:true}:opts)
    }
    window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1}
  },{base:new URL(base).origin,subjects,generate:entropy.toString()})
  const first=lamp(0)
  const q=new URLSearchParams({id:subjects[2].id,seed:subjects[2].seed,z:.7,rot:heroPose().join(','),
    power:1.55,color:10,light:[first.angle,first.elevation].join(',')})
  await page.goto(base+'?'+q)
  await page.waitForFunction(()=>window.nextFrame && document.getElementById('loading').hidden,null,{polling:25,timeout:12000})
  await page.keyboard.press('h')
  await tool('light')
  await page.evaluate(()=>{
    window.now=performance.now()
    window.draw=(dt=0,count=1)=>{
      for(let i=0;i<count;i++)window.nextFrame(window.now+=dt*1000/count)
    }
    window.draw(0,12)
  })
  await page.evaluate(prepareShutter)
  await glCheck()
  const start=Date.now()
  for(let f=0;f<length+overlap;f++){
    const dt=f===0?0:tick(f)
    const light=lamp(f)
    const atCatch=catches.findIndex(([n])=>n===f)
    const atDetail=f===detail[0]||f===detail[2]
    if(catches.some(([,n])=>n-2===f)) await tool('light')
    if(!light && lastLight) await page.mouse.up()
    let pointer=null
    if(light){
      if(!lastLight) await tool('light')
      const r=width*(light.elevation+1.55)/2.85
      const x=width*.5+r*Math.cos(light.angle),y=height*.5-r*Math.sin(light.angle)
      assert.ok(x>0&&x<width&&y>0&&y<height)
      await page.mouse.move(x,y)
      if(!lastLight)await page.mouse.down()
      pointer={x:x/width,y:y/height,mode:'light'}
    }
    lastLight=light
    const [rewind,seed,play,full]=growth
    if(f===rewind) await click('#grow')
    if(f>=rewind && f<=seed){
      const age=1-(1-seedAge)*smooth((f-rewind)/(seed-rewind))
      await page.evaluate(value=>{
        const control=document.getElementById('age')
        control.value=String(value)
        control.dispatchEvent(new Event('input',{bubbles:true}))
      },Math.round(age*1000))
    }
    await page.evaluate(step=>window.advance(step),draft?{dt,half:0}:exposure(f,dt))
    if(f===play) await click('#replay')
    if(f===full+1) await click('#history [data-close]')
    if(back.some(([n])=>n===f)) await click('#far')
    if(atCatch>=0){
      // Listen for the app's own confirmation that both data maps loaded.
      const [u,v,d,phase,family,seed]=await page.evaluate(i=>{
        window.applied=false
        const observer=new MutationObserver(()=>{window.applied=true;observer.disconnect()})
        observer.observe(document.getElementById('meta'),{childList:true})
        return [...window.particles.slice(6*i,6*i+6)]
      },atCatch+1)
      const actual={u,v,d,phase,family,seed}
      console.log('Contact',f,actual)
      assert.equal(family,subjects[atCatch].family)
      assert.equal(seed,subjects[atCatch].seed)
      const x=width/2+height*u,y=height/2-height*v
      await page.mouse.click(x,y)
      await page.waitForFunction(()=>window.applied,null,{polling:10,timeout:6000})
      pointer={x:x/width,y:y/height,mode:'tap'}
      logs.push({frame:f,...actual})
    }
    if(atDetail){
      await tool('rotate')
      const x=width*(f===detail[0]?.555:.5),y=height*(f===detail[0]?.463:.5)
      await page.mouse.click(x,y)
      pointer={x:x/width,y:y/height,mode:f===detail[0]?'detail':'return'}
    }
    const capture=await page.evaluate(({draft,samples})=>{
      if(window.exposure){
        const {z,sheet}=window.exposure
        return {z,targets:[],image:sheet.toDataURL().split(',')[1]}
      }
      const z=+document.getElementById('lens').value
      if(z>0 && samples>1)window.draw(0,samples-1)
      const targets=[]
      if(z===0 && window.particles){
        for(let i=1;i<=3;i++){
          const [x,y]=window.particles.slice(i*6,i*6+2)
          targets.push([.5+x*innerHeight/innerWidth,.5-y])
        }
      }
      const age=+document.getElementById('age').value/1000
      return {z,targets,age,image:document.querySelector('canvas').toDataURL(draft?'image/jpeg':'image/png',.965).split(',')[1]}
    },{draft,samples})
    const {image,...rest}=capture
    writeFileSync(resolve(folder,f+'.'+ext),Buffer.from(image,'base64'))
    if(f>=rewind && f<=full){
      assert.equal(rest.z,700)
      if(f===rewind || f===full) assert.equal(rest.age,1)
      if(f>=seed && f<=play) assert.equal(rest.age,seedAge)
      if(f>play) assert.ok(rest.age>frames.at(-1).age)
    }
    frames.push({...rest,pointer})
    if(back.some(([,n])=>n===f)) assert.equal(rest.z,0)
    if(f===detail[1]) assert.equal(rest.z,940)
    if(f===detail[3]) assert.equal(rest.z,700)
    const arrived=catches.findIndex(([,n])=>n===f)
    if(arrived>=0){
      const info=await getSpecimen()
      console.log('Arrived',f,info)
      assert.equal(parseInt(info.meta),subjects[arrived].family+1)
      assert.equal(info.name,timing.catches[arrived].name)
      assert.equal(rest.z,700)
      Object.assign(logs[arrived],info)
    }
    if(f%60===0||f===length+overlap-1){
      await glCheck()
      console.log('Frame',f,'lens',rest.z,'elapsed',((Date.now()-start)/1000).toFixed(1)+'s')
      assert.deepEqual(errors,[])
    }
  }
  writeFileSync(resolve(work,'take.json'),JSON.stringify({width,height,frames,logs,ext}))
  console.log('Capture saved to',work)
}finally{
  await browser.close()
  await server.close()
}
