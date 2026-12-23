// The game must never point at a file that is not in the repository.
import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {extraFleet} from '../src/extraFleet.js'

const root=fileURLToPath(new URL('..',import.meta.url))
const read=p=>readFileSync(join(root,p),'utf8')
const missing=list=>list.filter(p=>!existsSync(join(root,p)))
const strip=p=>p.replace(/\?.*$/,'')

test('index.html only links files that exist',()=>{
  const html=read('index.html')
  const links=[...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map(m=>strip(m[1]))
  const {imports}=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1])
  assert.deepEqual(missing([...links,...Object.values(imports)]),[])
})
test('every import resolves',()=>{
  const lost=[]
  for(const name of readdirSync(join(root,'src')).filter(f=>f.endsWith('.js')))
    for(const [,path] of read('src/'+name).matchAll(/from\s*['"](\.[^'"]+)['"]/g))
      if(!existsSync(resolve(root,'src',dirname(name),strip(path))))lost.push(name+' -> '+path)
  assert.deepEqual(lost,[])
})
test('models, textures and fonts are present',()=>{
  const traffic=['altezza.bin','altezza-far.bin','mpv.bin','suv.bin']
  for(const car of extraFleet)traffic.push(...(car.map?[car.name+'.bin',car.map]:[car.name+'.bin',car.name+'-far.bin']))
  const world=['asphalt.jpg','concrete.jpg','asphalt-n.png','wet-puddles-roughness.jpg','wet-puddles-normal.jpg','canopy.png','tree-impostors.webp','grass.webp']
  const mustang=JSON.parse(read('assets/mustang/model.json'))
  const labels=mustang.filter(part=>part.tex).map(part=>part.id+'.png')
  assert.deepEqual(missing([...traffic.map(f=>'assets/traffic/'+f),...world.map(f=>'assets/world/'+f),
    ...['model.bin',...labels].map(f=>'assets/mustang/'+f),'assets/fonts/barlow2.ttf']),[])
  const bytes=mustang.reduce((n,part)=>n+part.nv*32+part.ni*4,0)
  assert.equal(readFileSync(join(root,'assets/mustang/model.bin')).length,bytes)
})
