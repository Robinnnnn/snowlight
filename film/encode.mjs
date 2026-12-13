import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,renameSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {catches,duration,fps,length} from './take.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const work=resolve(root,'.tmp/social')
const clean=process.argv.includes('--clean')
const frames=resolve(work,clean?'full-clean':'full-edit')
const name=clean?'Snowlight-X-clean':'Snowlight-X'
const out=resolve(root,'output')
const pending=resolve(work,name+'.mp4')
const mix=resolve(work,'sound/mix.wav')
const video=resolve(out,name+'.mp4')
mkdirSync(out,{recursive:true})
const run=(args)=>execFileSync('ffmpeg',['-hide_banner','-y','-v','error','-xerror',...args],{stdio:'inherit'})
const probe=(path,...args)=>JSON.parse(execFileSync('ffprobe',
  ['-v','error','-of','json',...args,path],{encoding:'utf8'}))
for(let i=0;i<length;i++) assert.ok(statSync(resolve(frames,i+'.png')).size>0)
const sound=probe(mix,'-show_streams').streams[0]
assert.equal(+sound.sample_rate,48000)
assert.equal(sound.channels,2)
assert.equal(sound.duration_ts,48000*duration)
run([
  '-framerate',String(fps),'-start_number','0','-i',resolve(frames,'%d.png'),'-i',mix,
  '-map','0:v:0','-map','1:a:0','-t',String(duration),
  '-vf',[
    'scale=out_color_matrix=bt709:in_range=full:out_range=tv:flags=accurate_rnd+full_chroma_int',
    'format=yuv420p,setsar=1',
    'setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  ].join(','),
  '-c:v','libx264','-preset','slow','-crf','15','-profile:v','high','-level:v','4.1',
  '-maxrate','16M','-bufsize','5M','-g',String(fps*2),'-refs','4','-fps_mode','cfr',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
  '-c:a','aac','-b:a','224k','-ar','48000','-ac','2',
  '-metadata','title=Snowlight','-movflags','+faststart',pending,
])
// Decode both tracks in full. Probe the presentation clock separately to
// catch a missing, doubled or trailing frame before publishing the file.
run(['-i',pending,'-map','0:v','-map','0:a','-f','null','-'])
const {streams:[v,a],format}=probe(pending,'-show_streams','-show_format','-count_frames')
assert.deepEqual([v.width,v.height,v.codec_name,v.pix_fmt,v.color_space],[1080,1350,'h264','yuv420p','bt709'])
assert.deepEqual([v.color_range,v.color_primaries,v.color_transfer],['tv','bt709','bt709'])
assert.deepEqual([a.codec_name,+a.sample_rate,a.channels],['aac',48000,2])
assert.equal(+v.nb_read_frames,length)
assert.equal(v.avg_frame_rate,fps+'/1')
for(const track of [v,a,format]) assert.equal(+track.duration,duration)
const packets=probe(pending,'-select_streams','v:0','-show_packets','-show_entries','packet=pts_time,size').packets
const times=packets.map(p=>+p.pts_time).sort((a,b)=>a-b)
times.forEach((t,i)=>assert.ok(Math.abs(t-i/fps)<.000001))
const bytes=packets.map(p=>+p.size)
const peak=Math.max(...bytes.map((_,i)=>bytes.slice(i,i+fps).reduce((a,b)=>a+b,0)))*8
assert.ok(peak<25000000)
const data=readFileSync(pending)
assert.ok(data.indexOf('moov')>0 && data.indexOf('moov')<data.indexOf('mdat'))
if(!clean){
  // The last catch has settled and the branch tap has yet to appear.
  const cover=catches.at(-1)[1]+2
  run(['-i',resolve(frames,cover+'.png'),'-frames:v','1','-pix_fmt','yuvj444p','-q:v','2',
    '-update','1',resolve(out,name+'.jpg')])
}
renameSync(pending,video)
console.log(video,format.size,'bytes,',length,'frames,',peak,'peak bits over one second')
