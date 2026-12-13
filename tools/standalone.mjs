// Package the production build as a single double-clickable document. Leave
// the WebGL data maps compressed until that specimen is requested.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const file=path=>readFileSync('dist/'+path)
const mimes={'.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'}
const data=path=>'data:'+mimes[extname(path)]+';base64,'+file(path).toString('base64')
let page=file('index.html').toString()
page=page.replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/,(_,path)=>{
  const css=file(path).toString().replace(/url\((\/assets\/[^)]+)\)/g,(_,font)=>'url('+data(font)+')')
  return '<style>'+css+'</style>'
}).replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,path)=>{
  const js=file(path).toString().replaceAll('</script>', '<\\/script>')
  return '<script type="module">'+js+'</script>'
}).replaceAll('/mark.svg',data('mark.svg'))

const maps=['path.webp',...['ice','variety'].flatMap(folder =>
  readdirSync('dist/'+folder).filter(path=>mimes[extname(path)]).map(path=>folder+'/'+path))]
const assets=maps.map(path=>'<script type="application/octet-stream" id="/'+path+'">'+data(path)+'</script>').join('\n')
const credits=[file('credits.txt'), ...['@fontsource/instrument-serif','@fontsource-variable/inter']
  .map(name=>readFileSync('node_modules/'+name+'/LICENSE'))].join('\n')
if(/(?:src|href)="\//.test(page)) throw Error('External dependency in the built HTML')
page=page.replace('</body>',()=>assets+'\n<!--\n'+credits+'\n-->\n</body>')
mkdirSync('output',{recursive:true})
writeFileSync('output/Snowlight.html',page)
console.log('output/Snowlight.html, '+(Buffer.byteLength(page)/1048576).toFixed(1)+' MiB')
