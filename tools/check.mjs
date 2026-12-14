// Exercise the actual production bundle. Inspect WebGL's uploaded particle
// buffer so a tap is checked against the flake that was on screen.
import { preview } from 'vite'
import { chromium, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const wk=process.env.BROWSER==='webkit'
const browser=await (wk ? webkit : chromium).launch(wk ? {} : {channel:process.env.CHANNEL||'chrome',args:['--enable-gpu']})
const server=process.env.PREVIEW_URL ? null : await preview({preview:{host:'127.0.0.1',port:0}})
const base=process.env.PREVIEW_URL || server.resolvedUrls.local[0]
const dir=resolve('.tmp','check',browser.browserType().name())
mkdirSync(dir,{recursive:true})
const errors=[]
const viewport=wk ? {width:390,height:844} : {width:1344,height:868}
const page=await browser.newPage({viewport,hasTouch:wk,isMobile:wk,reducedMotion:'reduce',deviceScaleFactor:wk?2:1})
page.setDefaultTimeout(15000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())})
await page.addInitScript(()=>{
  // Capture the copy action without changing the machine's clipboard.
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copied=s}}})
  const proto=WebGL2RenderingContext.prototype
  const upload=proto.bufferData
  proto.bufferData=function(...args){
    if(args[1] instanceof Float32Array && args[2]===this.DYNAMIC_DRAW) window.particles=args[1].slice()
    return upload.apply(this,args)
  }
})
const shot=name=>page.screenshot({path:resolve(dir,name+'.png')})
const zoom=z=>page.waitForFunction(z=>+document.getElementById('lens').value===z,z)
const settled=async ()=>{
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await page.waitForSelector('[data-sample="24"]')
  assert.equal(await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError()),0)
}
const copy=async ()=>{
  await page.evaluate(()=>window.copied='')
  await page.click('#link')
  await page.waitForFunction(()=>window.copied)
  return new URL(await page.evaluate(()=>window.copied))
}
const set=(id,value)=>page.locator(id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value)
try {
  // Inspect the film's stellar plate face-on. Each terminal hexagon should
  // reach farther down its own axis than 4° to either side, even on a short arm.
  await page.goto(new URL('?id=sector&seed=831655&z=.7&rot=0,0,0&mode=3&paused',base).href)
  await settled()
  // Use the app shortcut so production CSP cannot block an injected style
  // and leave the toolbar in the pixels measured below.
  await page.keyboard.press('h')
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#hud')).opacity==='0')
  const plate=await page.screenshot({path:resolve(dir,'plate.png')})
  const corners=await page.evaluate(async png=>{
    const image=new Image()
    image.src='data:image/png;base64,'+png
    await image.decode()
    const {width:w,height:h}=image
    const ctx=new OffscreenCanvas(w,h).getContext('2d')
    ctx.drawImage(image,0,0)
    const pixels=ctx.getImageData(0,0,w,h).data
    const radius=degrees=>{
      const a=degrees*Math.PI/180
      for(let r=Math.floor(Math.min(w,h)/2)-1;r>0;r--){
        const x=Math.floor(w/2+r*Math.cos(a)), y=Math.floor(h/2+r*Math.sin(a))
        // The normal pass shows blue ice on a nearly black background.
        if(pixels[4*(y*w+x)+2]>80) return r
      }
      return 0
    }
    return Array.from({length:6},(_,i)=>[-4,0,4].map(offset=>radius(i*60+offset)))
  },plate.toString('base64'))
  for(const [left,tip,right] of corners)
    assert.ok(tip>Math.max(left,right),`Clipped stellar plate tip: radii ${left}, ${tip}, ${right}`)

  await page.goto(new URL('?z=0&paused',base).href)
  await page.waitForFunction(()=>window.particles?.length>0)
  await shot('snowfall')
  const choices=await page.evaluate(()=>{
    const all=[]
    for(let i=0;i<window.particles.length;i+=6){
      const [u,v,d,,f,seed]=window.particles.slice(i,i+6)
      const x=innerWidth*.5+innerHeight*u,y=innerHeight*(.5-v)
      if(x>10 && x<innerWidth-10 && y>80 && y<innerHeight-165) all.push({x,y,d,f,seed})
    }
    return all.sort((a,b)=>b.d-a.d).filter((a,i,arr)=>arr.every(b=>a===b||Math.hypot(b.x-a.x,b.y-a.y)>3))
  })
  assert.ok(choices.length>2,'Insufficient on-screen particles')
  const specimens=new Set()
  for(const [i,p] of choices.slice(0,5).entries()){
    if(wk) await page.touchscreen.tap(p.x,p.y)
    else await page.mouse.click(p.x,p.y)
    await zoom(700)
    await settled()
    const link=await copy()
    assert.equal(+link.searchParams.get('seed'),p.seed)
    const id=link.searchParams.get('id')
    assert.equal(id,['dendrite','lace','stellar','fern','sector'][p.f]??'form-'+(p.f-4))
    assert.equal(parseInt(await page.locator('#meta').innerText()),p.f+1)
    specimens.add(id+':'+p.seed)
    await shot('tap-'+i)
    await page.click('#far')
    await zoom(0)
  }
  console.log('Selected',specimens.size,'matching form/seed pairs',...specimens)
  assert.equal(specimens.size,Math.min(choices.length,5))
  await page.goto(new URL('?id=form-5&seed=30&z=.7&paused',base).href)
  await settled()
  await page.click('#grow')
  await set('#age',620)
  await settled()
  assert.equal(await page.textContent('#percent'),'62%')
  await shot('growth')
  await page.click('#history [data-close]')
  await page.click('#near')
  await zoom(970)
  // This specimen has the longest name. At maximum zoom Pan joins the
  // toolbar, so this is also the tightest fit for the controls.
  const fonts=await page.evaluate(async()=>{
    await document.fonts.ready
    return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.style)
  })
  for(const face of ['Piazzolla normal','Piazzolla italic','Ysabeau Office normal'])
    assert.ok(fonts.includes(face),'Missing typeface '+face)
  for(const [width,height] of [[320,568],[375,812],[480,320],[568,320],[768,1024]]){
    await page.setViewportSize({width,height})
    const fits=await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const specimen=box('#specimen'), zoom=box('#zoom'), tools=box('#tools')
      return box('h1').right<=box('header .row').left && tools.right<=innerWidth &&
        specimen.right<=tools.left && box('#far').right<=box('#whole').left &&
        box('#whole').right<=box('#near').left && (zoom.top>=specimen.bottom ||
          (specimen.right<=zoom.left && zoom.right<=tools.left))
    })
    assert.ok(fits,'Overlapping controls at '+width+'x'+height)
    if(height===320){
      await page.click('#tune')
      await shot('optics-'+width)
      await page.click('#tune')
    }
  }
  await page.setViewportSize(viewport)
  await page.click('[data-tool=pan]')
  await page.mouse.move(viewport.width*.46,viewport.height*.45)
  await page.mouse.down()
  await page.mouse.move(viewport.width*.62,viewport.height*.55,{steps:5})
  await page.mouse.up()
  await page.click('#tune')
  await set('#power',165)
  await set('#haze',220)
  await set('#color',74)
  for(const v of ['1','2','4','3']){
    await page.selectOption('#pass',v)
    await settled()
    await shot('pass-'+v)
  }
  await page.click('#tune')
  await settled()
  const saved=await copy()
  for(const [k,v] of Object.entries({id:'form-5',seed:'30',power:'1.65',frost:'2.2',color:'74',mode:'3',z:'0.97'}))
    assert.equal(saved.searchParams.get(k),v,k)
  assert.ok(saved.searchParams.has('pan'))
  await shot('before')
  await page.goto(saved.href)
  await settled()
  assert.equal((await copy()).href,saved.href)
  await shot('reopened')
  await page.click('#tune')
  await page.click('#reset')
  await page.click('#tune')
  await zoom(700)
  await settled()
  const file=page.waitForEvent('download')
  await page.click('#capture')
  const photo=await file
  assert.equal(photo.suggestedFilename(),'snowlight-form-5-30.png')
  await photo.saveAs(resolve(dir,'photograph.png'))
  await page.click('#next')
  await page.waitForFunction(()=>document.getElementById('meta').textContent.startsWith('11'))
  await page.click('#prev')
  await page.waitForFunction(()=>document.getElementById('meta').textContent.startsWith('10'))
  await settled()
  assert.equal((await copy()).searchParams.get('seed'),'30')
  await page.click('#tune')
  await shot('variation-controls')
  await page.click('#vary')
  await page.waitForFunction(()=>!document.getElementById('vary').disabled)
  await page.click('#tune')
  await settled()
  const changed=await copy()
  assert.equal(changed.searchParams.get('id'),'form-5')
  assert.notEqual(changed.searchParams.get('seed'),'30')
  assert.equal(changed.searchParams.get('rot'),'0.24,-0.21,0.32')
  await shot('variation')
  await page.click('#far')
  await zoom(0)
  await page.reload()
  await settled()
  assert.equal((await copy()).href,saved.href)
  assert.deepEqual(errors,[])
  console.log('Verified growth, pan, optical passes, copied URL, saved PNG, gallery and reload.')
} finally {
  await browser.close()
  if(server) await server.close()
}
