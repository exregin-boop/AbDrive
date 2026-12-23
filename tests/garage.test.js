import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {cars,measure,equip,bars} from '../src/cars.js'
import {createProfile,PROFILE_KEY,START_CASH,CASH_RATE} from '../src/profile.js'
import {achievements,award} from '../src/achievements.js'
import {strings,languages} from '../src/strings.js'
import {player,step} from '../src/drive.js'

const memory=(start={})=>({data:{...start},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}})

test('the Mustang drives exactly as it did before the garage',()=>{
  const plain=player(),tuned=equip(player(),'mustang')
  for(let i=0;i<4000;i++){
    const keys={throttle:i<3000?1:0,brake:i>3300?1:0,steer:Math.sin(i/90),hand:i%900>860?1:0,nitro:i%700<200?1:0}
    step(plain,keys,null,0);step(tuned,keys,null,0)
  }
  for(const k of ['s','x','speed','yaw','rpm','nitro'])assert.equal(tuned[k],plain[k],k)
})
test('every car has its model, own characteristics and sane limits',()=>{
  const seen=new Set()
  for(const car of cars){
    const m=measure(car.id),file=car.id==='mustang'?'mustang/model.bin':'traffic/'+car.model+'.bin'
    assert.ok(existsSync(new URL('../assets/'+file,import.meta.url)),file)
    assert.ok(m.top>150&&m.top<450&&m.sprint>1&&m.sprint<12&&m.brake>10,car.id+JSON.stringify(m))
    for(const v of Object.values(bars(car.id)))assert.ok(v>0&&v<=1)
    seen.add(JSON.stringify(car.tune))
  }
  assert.equal(seen.size,cars.length)
  assert.deepEqual(cars.filter(c=>!c.price).map(c=>c.id),['mustang'])
})
test('a car costs money once and cannot be driven before that',()=>{
  const store=memory(),p=createProfile(store)
  assert.equal(p.cash,START_CASH)
  assert.equal(p.buy('zhiguli'),false);assert.equal(p.select('zhiguli'),false)
  p.reward(6000)
  assert.equal(p.buy('zhiguli'),true);assert.equal(p.cash,START_CASH);assert.equal(p.buy('zhiguli'),false)
  assert.equal(p.buy('no such car'),false);assert.equal(p.cash,START_CASH)
  const again=createProfile(store)
  assert.equal(again.car,'zhiguli');assert.equal(again.owns('zhiguli'),true);assert.equal(again.cash,START_CASH)
})
test('driving pays by the car',()=>{
  const p=createProfile(memory())
  assert.equal(p.earn(1000),1000*CASH_RATE)
  p.reward(6000);p.buy('zhiguli')
  assert.ok(Math.abs(p.earn(1000)-1000*CASH_RATE*1.6)<1e-9);assert.equal(p.earn(-50),0)
})
test('damaged or foreign saves fall back safely',()=>{
  for(const raw of ['{','null','[]','{"cash":"many","owned":["tank"],"car":"tank","total":{"km":-5}}','{"cash":-10,"owned":7}']){
    const p=createProfile(memory({[PROFILE_KEY]:raw}))
    assert.equal(p.car,'mustang');assert.deepEqual(p.state.owned,['mustang']);assert.ok(p.cash>=0);assert.equal(p.stats().km,0)
  }
  const closed={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}}
  const p=createProfile(closed);p.save();assert.equal(p.cash,START_CASH)
})
test('achievements pay once and stay with their own car',()=>{
  const p=createProfile(memory())
  p.add('km',45)
  const first=award(p).map(a=>a.id)
  assert.ok(first.includes('km-10'));assert.ok(first.includes('mustang:km'));assert.ok(!first.some(id=>id.startsWith('zhiguli')))
  const cash=p.cash
  assert.deepEqual(award(p),[]);assert.equal(p.cash,cash)
})
test('achievement ids are unique and every text exists in each language',()=>{
  assert.equal(new Set(achievements.map(a=>a.id)).size,achievements.length)
  for(const car of cars){
    const own=achievements.filter(a=>a.car===car.id)
    assert.equal(own.length,5);assert.equal(new Set(own.map(a=>a.metric)).size,5,car.id)
  }
  for(const l of languages)for(const key of [...achievements.flatMap(a=>[a.title,'goal_'+a.metric]),...cars.map(c=>'kind_'+c.kind)])
    assert.ok(strings[l][key],l+' '+key)
})
test('every top speed goal can be reached with nitro',()=>{
  for(const a of achievements.filter(a=>a.car&&a.metric==='top')){
    const p=equip(player(),a.car),keys={throttle:1,brake:0,steer:0,hand:0,nitro:0}
    for(let i=0;i<120*90;i++){keys.nitro=p.time>70?1:0;step(p,keys,null,0)}
    assert.ok(p.peak*3.6>=a.goal,a.id+' '+a.goal+' reached '+p.peak*3.6)
  }
})
