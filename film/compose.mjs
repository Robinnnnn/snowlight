import {bundle} from '@remotion/bundler'
import {renderFrames,selectComposition} from '@remotion/renderer'
import {copyFileSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {catches,detail,fps,growth,length,overlap,seedAge,subjects} from './take.mjs'

const film=fileURLToPath(new URL('./',import.meta.url))
const root=resolve(film,'..')
const draft=process.argv.includes('--draft')
const clean=process.argv.includes('--clean')
const sample=process.argv.includes('--sample')
const takePath=resolve(root,'.tmp/social',draft?'draft':'full')
const output=takePath+(clean?'-clean':'-edit')+(sample?'-proof':'')
const take=JSON.parse(readFileSync(resolve(takePath,'take.json'),'utf8'))
const {width,height,frames,logs}=take
assert.equal(frames.length,length+overlap)
assert.equal(width,draft?648:1080)
assert.equal(height,width*5/4)
assert.equal(frames[detail[1]].z,940)
for(const [i,[tap]] of catches.entries()){
  const {targets,pointer}=frames[tap]
  assert.deepEqual(targets[i],[pointer.x,pointer.y])
  assert.equal(logs[i].seed,subjects[i].seed)
  assert.equal(logs[i].frame,tap)
}
const [rewind,seed,play,full]=growth
for(let f=rewind;f<=full;f++){
  const {z,age}=frames[f]
  assert.equal(z,700)
  assert.ok(age>=seedAge && age<=1)
  if(f===rewind || f===full) assert.equal(age,1)
  if(f>rewind && f<=seed) assert.ok(age<frames[f-1].age)
  if(f>=seed && f<=play) assert.equal(age,seedAge)
  if(f>play) assert.ok(age>frames[f-1].age)
}
for(let i=0;i<overlap;i++){
  assert.deepEqual(frames[i].pointer,frames[i+length].pointer)
  assert.equal(frames[i].z,frames[i+length].z)
}
// Reserve the top-left wordmark and a little space around the 84px sun.
// Pointer positions are normalised, even for a reduced-resolution draft.
for(const [i,{pointer}] of frames.entries()){
  if(pointer?.mode!=='light') continue
  const dx=Math.max(0,pointer.x*1080-360), dy=Math.max(0,pointer.y*1350-120)
  assert.ok(Math.hypot(dx,dy)>42+16,'Light overlaps title at frame '+i)
}
const assets=[
  ['public/mark.svg','mark.svg'],
  ['node_modules/@fontsource-variable/piazzolla/files/piazzolla-latin-standard-normal.woff2','piazzolla.woff2'],
  ['node_modules/@fontsource-variable/piazzolla/files/piazzolla-latin-standard-italic.woff2','piazzolla-italic.woff2'],
  ['node_modules/@fontsource-variable/ysabeau-office/files/ysabeau-office-latin-wght-normal.woff2','ysabeau.woff2'],
]
for(const [from,to] of assets) copyFileSync(resolve(root,from),resolve(takePath,to))
mkdirSync(output,{recursive:true})
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browserExecutable=process.env.CHROME_PATH || (existsSync(chrome)?chrome:undefined)
const serveUrl=await bundle({
  entryPoint:resolve(film,'Walkthrough.tsx'),rootDir:film,publicDir:takePath,symlinkPublicDir:true,
})
const inputProps={...take,clean}
const options={serveUrl,browserExecutable,inputProps}
const proofs=[0,9,18,28,46,62,78,84,90,115,135,153,184,202,233,249,258,267,283,301,318,320,323,325,327,
  345,369,390,415,440,447,456,468,501,519,528,552,564,577,586,601,615,652,669,720,722,741,750,763,
  794,821,836,847,860,883,899]
try{
  const composition=await selectComposition({...options,id:'Snowlight'})
  assert.equal(composition.fps,fps)
  assert.equal(composition.durationInFrames,length)
  const start=Date.now()
  await renderFrames({
    ...options,composition,frames:sample?proofs:undefined,
    imageFormat:'png',outputDir:null,scale:width/composition.width,concurrency:4,
    onFrameBuffer:(buffer,f)=>writeFileSync(resolve(output,f+'.png'),buffer),
    onStart:()=>console.log('Rendering to',output),
    onFrameUpdate:(count)=>{
      if(count%60===0)console.log(count,'frames in',((Date.now()-start)/1000).toFixed(1)+'s')
    },
  })
  console.log('Rendered',sample?proofs.length:length,'frames')
}finally{
  rmSync(serveUrl,{recursive:true,force:true})
}
// All frame writes and cleanup are synchronous. Chrome's background
// updater can inherit its stderr pipe and otherwise stall the next step.
process.exit()
