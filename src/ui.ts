import { crystals,type Vec3 } from './ice'
import { crystalLink } from './bookmark'
import { icon } from './icons'
import { WHOLE, newSeed, pose } from './motion'
import type { Controls, Tool } from './controls'

const byId = <T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id)! as T
const input = (id:string) => byId<HTMLInputElement>(id)
const button = (id:string) => byId<HTMLButtonElement>(id)
const all = (selector:string) => document.querySelectorAll<HTMLElement>(selector)

export function setupUI(
  canvas:HTMLCanvasElement, view:Controls, index:number,
  change:(index:number,seed?:number)=>Promise<boolean>, capture:(name:string)=>void,lampColor:number,
){
  const zoom=input('lens'), settings=byId('settings'), hud=byId('hud')
  const play=button('play'), guide=byId<HTMLDialogElement>('guide')
  const help=button('help'), screen=button('screen'), tune=button('tune')
  const haze=input('haze'), vary=button('vary')
  const color=input('color'), power=input('power'), pass=byId<HTMLSelectElement>('pass')
  const hint=byId('hint'), link=button('link')
  let renderedAngles=view.angles
  const history=byId('history'),grow=button('grow'),replay=button('replay'),age=input('age')
  let replaying=false
  const stops:[string,number][]=[['far',0],['whole',WHOLE],['near',.97]]
  let last=-1, timeout=0, first=true, busy=false, oldPaused=false,oldHold=false,still=false
  const say = (text:string,duration=3200) => {
    window.clearTimeout(timeout)
    hint.textContent=text
    hint.style.opacity='1'
    timeout=window.setTimeout(()=>{hint.style.opacity='0'},duration)
  }
  all('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon!)))
  const tag=(el:HTMLElement,title:string)=>{el.title=title;el.setAttribute('aria-label',title)}
  const syncPlay=()=>{
    still=history.hidden?view.still:!view.growing
    play.innerHTML=icon(still?'play':'pause')
    tag(play,still?'Resume motion':'Pause motion')
  }
  let catchId=0
  const seeds=crystals.map(()=>newSeed())
  seeds[index]=view.selected.seed
  const syncSpecimen=()=>{
    const wide=view.lens<=.045
    grow.hidden=!crystals[index].age
    if(wide){
      byId('name').textContent='Falling snow'
      byId('meta').textContent=crystals.length+' crystal forms'
      return
    }
    byId('name').textContent=crystals[index].name
    byId('meta').textContent=`${String(index+1).padStart(2,'0')} / ${String(crystals.length).padStart(2,'0')}    ·    ${crystals[index].mm} mm`
  }
  view.onCatch=async (family,seed,roll)=>{
    const id=++catchId
    const waiting=window.setTimeout(()=>{if(id===catchId) say('Focusing on the crystal…',12000)},450)
    closeGrowth()
    view.pending=true
    try {
      if(await change(family,seed)){
        if(id!==catchId) return
        index=family
        seeds[index]=seed
        view.selected={family,seed}
        view.spin=0
        view.angles=pose(seed,roll)
        syncSpecimen()
      }
    }catch(error){
      if(id===catchId){
        console.error(error)
        view.fly(0)
        say('Could not load that crystal. Try again.')
      }
    }finally{
      window.clearTimeout(waiting)
      if(id===catchId){
        view.pending=false
        if(hint.textContent==='Focusing on the crystal…') hint.style.opacity='0'
      }
    }
  }
  const choose=async (direction:number)=>{
    if(busy||view.pending) return
    busy=true
    closeGrowth()
    const i=(index+direction+crystals.length)%crystals.length
    // A variation changes only the seed. Keep the current framing and
    // illumination, so even a subtle difference at one tip is visible.
    const seed=direction===0 ? newSeed() : seeds[i]
    const prev=button('prev'),next=button('next')
    prev.disabled=next.disabled=vary.disabled=true
    try {
      if(await change(i,seed)){
        seeds[i]=seed
        view.selected={family:i,seed}
        index=i
        if(view.lens>.012) view.fall.replaceTracked(view.selected)
        syncSpecimen()
        if(direction) view.fly(WHOLE,undefined,1.05,true)
        else {
          view.hold=true
          vary.innerHTML=icon('done')+'New variation'
          window.setTimeout(()=>{vary.innerHTML=icon('vary')+'New variation'},850)
        }
      }
    } catch(e) {
      console.error(e)
      say('Could not load that crystal. Try again.')
    } finally {
      prev.disabled=next.disabled=vary.disabled=busy=false
    }
  }
  const closeGrowth=()=>{
    history.hidden=true
    grow.setAttribute('aria-expanded','false')
    view.finishGrowth()
  }
  const updateTime=()=>{
    if(history.hidden) return
    if(replaying!==view.growing||!replay.innerHTML){
      replay.innerHTML=icon(view.growing?'pause':'play')
      tag(replay,view.growing?'Pause growth':'Play growth')
      replaying=view.growing
    }
    const percent=Math.round(view.growth*100)+'%'
    if(byId('percent').textContent!==percent) byId('percent').textContent=percent
    age.value=String(Math.round(view.growth*1000))
  }
  replay.onclick=()=>{
    if(view.growth>=1) view.growth=0
    view.growing=!view.growing
  }
  age.oninput=()=>{
    view.growing=false
    view.growth=+age.value/1000
  }
  grow.onclick=()=>{
    if(!history.hidden) return closeGrowth()
    panel(false)
    grow.setAttribute('aria-expanded','true')
    if(view.lens<.58 || view.lens>.8) view.fly(WHOLE,undefined,1.1,true)
    history.hidden=false
    view.hold=true
    view.growth=.03
    view.growing=!matchMedia('(prefers-reduced-motion: reduce)').matches
    updateTime()
  }
  const panel=(open:boolean)=>{
    if(open) closeGrowth()
    if(open && view.lens>.39) view.hold=true
    settings.hidden=!open
    tune.setAttribute('aria-expanded',String(open))
    if(!open && settings.contains(document.activeElement)) tune.focus()
  }
  const updateTool=()=>{
    const name=view.tool
    for(const el of all('[data-tool]')) {
      el.setAttribute('aria-pressed',String(el.dataset.tool===name))
    }
    canvas.dataset.cursor=name==='light'?'light':view.lens<.48?'follow':name
  }
  const toggleMotion=()=>{
    if(!history.hidden){replay.click();return}
    const wasStill=view.still
    if(!wasStill) view.stopTravel()
    view.paused=!wasStill
    view.hold=false
    syncPlay()
  }
  const updateSettings=()=>{
    power.value=String(Math.round(100*view.strength))
    byId('powerVal').textContent=power.value+'%'
    haze.value=String(Math.round(view.haze*100))
    byId('hazeVal').textContent=haze.value+'%'
    pass.value=String(view.diagnostic)
    byId('explain').textContent=[
      'Drag with Light selected to move the warm source around the crystal.',
      'Light reflected off the first ice surface. The edges brighten at grazing angles.',
      'Light that enters the ice, bends and may reflect inside before escaping.',
      'The colors indicate which way each visible surface faces.',
      'Light redirected by tiny defects, shown at six times its contribution to the scene.'
    ][view.diagnostic]
  }
  const reset=()=>{
    closeGrowth()
    view.reset()
    updateSettings()
    color.value='18'
    updateTool()
  }
  const onZoom=()=>{
    if(last===view.lens) return
    if(!history.hidden && view.goal<.4) closeGrowth()
    if(view.lens<=.045 && last>.045 && view.tool!=='rotate') view.tool='rotate'
    if((last<=.045)!==(view.lens<=.045)) syncSpecimen()
    last=view.lens
    vary.hidden=last<.62
    link.hidden=location.protocol==='file:' || last<.62
    hint.classList.toggle('macro',last>.56)
    const pan=document.querySelector<HTMLButtonElement>('[data-tool="pan"]')!
    pan.hidden=last<=WHOLE+.015
    if(pan.hidden && view.tool==='pan') view.tool='rotate'
    zoom.value=String(Math.round(view.lens*1000))
    for(const [id,l] of stops) {
      if(Math.abs(l-last)<.085) button(id).setAttribute('aria-current','true')
      else button(id).removeAttribute('aria-current')
    }
    updateTool()
    if(first && last>.6 && last<.8) {
      first=false
      say(matchMedia('(pointer:coarse)').matches ? 'Drag to rotate  ·  Pinch to zoom' : 'Drag to rotate  ·  Scroll to zoom')
    }
  }
  zoom.oninput=()=>view.setLens(+zoom.value/1000)
  for(const [id,z] of stops) button(id).onclick=()=>{ if(z>WHOLE) view.hold=true; view.fly(z) }
  button('next').onclick=()=>choose(1)
  button('prev').onclick=()=>choose(-1)
  vary.onclick=()=>choose(0)
  button('capture').onclick=()=>{
    capture(view.lens<=.045?'snowfall':crystals[index].id+'-'+view.selected.seed)
    button('capture').innerHTML=icon('done')
    window.setTimeout(()=>{button('capture').innerHTML=icon('camera')},1300)
  }
  link.onclick=async ()=>{
    const saved=crystalLink(view,renderedAngles,+color.value)
    try{
      await navigator.clipboard.writeText(saved)
      link.innerHTML=icon('done')
      say('Crystal link copied',1800)
      window.setTimeout(()=>{link.innerHTML=icon('link')},1600)
    }catch{
      window.prompt('Copy this crystal link',saved)
    }
  }
  play.onclick=toggleMotion
  help.onclick=()=>{
    panel(false)
    oldPaused=view.paused
    oldHold=view.hold
    view.paused=true
    guide.showModal()
  }
  guide.onclose=()=>{view.paused=oldPaused;view.hold=oldHold}
  guide.onclick=e=>{
    const box=guide.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) guide.close()
  }
  screen.hidden=!document.fullscreenEnabled
  screen.onclick=async ()=>{
    try{
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{say('Full screen is unavailable in this window.')}
  }
  document.onfullscreenchange=()=>{
    const active=!!document.fullscreenElement
    screen.innerHTML=icon(active?'shrink':'expand')
    tag(screen,active?'Exit full screen':'Full screen')
  }
  for(const el of all('[data-tool]')){
    const tool=el.dataset.tool! as Tool
    el.title=({rotate:'Rotate crystal',light:'Move light',pan:'Pan across crystal'})[tool]
    el.onclick=()=>{
      view.tool=tool
      if(view.lens>.39) view.hold=true
      if(tool==='light') say('Drag to move the light',1800)
      if(tool==='rotate' && view.lens<.44) view.fly(WHOLE)
      updateTool()
    }
  }
  tune.onclick=()=>panel(!!settings.hidden)
  for(const el of all('[data-close]')) {
    el.onclick=()=>guide.open ? guide.close() : !history.hidden ? closeGrowth() : panel(false)
  }
  button('reset').onclick=reset
  power.oninput=()=>{
    view.strength=+power.value/100
    updateSettings()
  }
  haze.oninput=()=>{
    view.haze=+haze.value/100
    updateSettings()
  }
  const setColor=()=>{
    const t=+color.value/100
    view.tint=t<.5 ? [1,.30+1.4*t,.08+.92*Math.pow(2*t,1.7)] : [1-(t-.5)*1.52,1-(t-.5)*.75,1]
  }
  color.oninput=setColor
  color.value=String(lampColor)
  if(lampColor!==18) setColor()
  pass.onchange=()=>{view.diagnostic=+pass.value;updateSettings()}
  canvas.addEventListener('pointerdown',()=>{hint.style.opacity='0'})
  window.addEventListener('keydown',e=>{
    if(guide.open || e.ctrlKey || e.metaKey || e.altKey) return
    if(e.key==='Escape'){
      if(!history.hidden) closeGrowth()
      else if(!settings.hidden) panel(false)
      else if(hud.classList.contains('clean')) hud.classList.remove('clean')
      else if(view.lens>WHOLE+.01) view.fly(WHOLE)
      else view.fly(0)
      return
    }
    if(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    const k=e.key.toLowerCase()
    if(k==='h') hud.classList.toggle('clean')
    else if(k===' ' && !(e.target instanceof HTMLButtonElement)) {e.preventDefault();toggleMotion()}
    else if(k==='v'&&!vary.hidden&&!e.repeat) choose(0)
    else if(k==='r') reset()
    else if(k==='q'||k==='e') {view.angles[2]+=k==='q'?.075:-.075;view.hold=true}
    else if(k==='l'){view.tool=view.tool==='light'?'rotate':'light';updateTool()}
    else if(k==='+' || k==='=') view.setLens(view.goal+.062)
    else if(k==='-') view.setLens(view.goal-.062)
    else if(k==='0') view.fly(0)
    else if(k==='1') view.fly(WHOLE)
    else if(k==='2') view.fly(.97)
    else if(k==='[' || k===']') choose(k===']'?1:-1)
    else if(k.startsWith('arrow')){
      e.preventDefault()
      view.hold=true
      const d=k==='arrowup'||k==='arrowleft'?-.075:.075
      const vert=k==='arrowup'||k==='arrowdown'
      if(view.tool==='light'||e.shiftKey) {
        if(vert) view.elevation-=d
        else view.angle+=d
      } else view.angles[vert?0:1]+=d
    }
  })
  syncSpecimen()
  syncPlay()
  updateSettings()
  onZoom()
  hud.hidden=false
  byId('loading').hidden=true
  if(view.lens<.1) say('Choose a falling flake',5800)
  return {update(angles:Vec3){
    renderedAngles=angles
    if(still!==(history.hidden?view.still:!view.growing)) syncPlay()
    onZoom()
    if(!history.hidden){
      view.hold=true
      updateTime()
    }
  }}
}
