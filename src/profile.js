// Money, owned cars and lifetime statistics. One versioned record in the browser.
import {cars,carById,paints} from './cars.js'

export const PROFILE_KEY='abdrive.profile'
export const START_CASH=2500
export const CASH_RATE=.12
const sums=['km','passes','takedowns','drift','traps','runs','earned','nitro','rain','night']
const peaks=['driftBest','top','clean','streak','score']
export const metrics=[...sums,...peaks]
const blank=()=>Object.fromEntries(metrics.map(k=>[k,0]))
const amount=v=>Number.isFinite(v)&&v>0?v:0

function restore(raw){
  const s={v:1,cash:START_CASH,owned:['mustang'],car:'mustang',paint:{},total:blank(),cars:{},done:{}}
  let old
  try{old=JSON.parse(raw)}catch{}
  if(!old||typeof old!=='object')return s
  const ids=new Set(cars.map(c=>c.id))
  if(Number.isFinite(old.cash))s.cash=amount(old.cash)
  if(Array.isArray(old.owned))s.owned=[...new Set(['mustang',...old.owned.filter(id=>ids.has(id))])]
  if(s.owned.includes(old.car))s.car=old.car
  for(const id of ids){
    if(paints.includes(old.paint?.[id]))s.paint[id]=old.paint[id]
    if(old.cars?.[id]){s.cars[id]=blank();for(const k of metrics)s.cars[id][k]=amount(old.cars[id][k])}
  }
  for(const k of metrics)s.total[k]=amount(old.total?.[k])
  if(old.done&&typeof old.done==='object')for(const k of Object.keys(old.done))if(old.done[k])s.done[k]=1
  return s
}

export function createProfile(storage){
  const read=()=>{try{return storage?.getItem(PROFILE_KEY)}catch{return null}}
  const s=restore(read())
  const own=id=>s.cars[id]||(s.cars[id]=blank())
  const api={
    state:s,
    get cash(){return Math.floor(s.cash)},
    get car(){return s.car},
    owns:id=>s.owned.includes(id),
    stats:id=>id?own(id):s.total,
    save(){try{storage?.setItem(PROFILE_KEY,JSON.stringify(s))}catch{}},
    // Totals grow, records only rise. Both the car and the driver keep them.
    add(metric,value){if(value>0){own(s.car)[metric]+=value;s.total[metric]+=value}},
    peak(metric,value){
      const c=own(s.car)
      if(value>c[metric])c[metric]=value
      if(value>s.total[metric])s.total[metric]=value
    },
    // Score points become money at the car's own rate.
    earn(points){
      const cash=Math.max(0,points)*CASH_RATE*carById(s.car).payout
      s.cash+=cash;api.add('earned',cash)
      return cash
    },
    reward(cash){s.cash+=Math.max(0,cash)},
    buy(id){
      const car=cars.find(c=>c.id===id)
      if(!car||api.owns(id)||s.cash<car.price)return false
      s.cash-=car.price;s.owned.push(id);s.car=id;api.save()
      return true
    },
    select(id){
      if(!api.owns(id))return false
      s.car=id;api.save()
      return true
    },
    paint(id,colour){if(paints.includes(colour)){s.paint[id]=colour;api.save()}},
    colour:id=>s.paint[id]
  }
  return api
}
