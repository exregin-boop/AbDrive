// Garage catalogue. Every number multiplies the stock Mustang, which drives as
// tune 1. The garage measures what it shows with the same physics as the road.
import {player,step,STEP} from './drive.js'
import {extraFleet} from './extraFleet.js'

const models={zhiguli:'zhiguli-red'}
const car=(id,name,kind,price,[power,top,grip,brake,nitro,turn,mass],payout)=>
  ({id,model:models[id]||id,name,kind,price,tune:{power,top,grip,brake,nitro,turn,mass},payout})

//                                                  power  top  grip brake nitro turn mass
export const cars=[
  car('mustang','Ford Mustang GT-R','muscle',0,     [1,   1,   1,   1,   1,   1,   1],   1),
  car('zhiguli','ВАЗ Жигули','classic',6000,        [.42, .53, .78, .76, 1.3, .9,  .9],  1.6),
  car('altezza','Toyota Altezza','street',15000,    [.66, .7,  .97, .93, 1,   1.14,.95], 1.35),
  car('escalade','Cadillac Escalade','heavy',24000, [.8,  .74, .82, .86, 1,   .86, 1.8], 1.3),
  car('supra','Toyota Supra','street',35000,        [1.04,.96, 1.03,1,   1.35,1.05,1],   1.1),
  car('gtr','BMW M3 GTR','race',46000,              [1,   .94, 1.13,1.12,1,   1.16,.95], 1.1),
  car('skyline','Nissan Skyline R34','street',58000,[1.1, .97, 1.11,1.06,1.15,1.09,1.05],1.1),
  car('m8','BMW M8 Competition','gt',74000,         [1.12,1.02,1.05,1.14,1,   1,   1.25],1.1),
  car('turbo','Porsche 911 Turbo S','sport',98000,  [1.24,1,   1.15,1.18,1,   1.1, 1],   1.15),
  car('furai','Mazda Furai','race',125000,          [1.17,1.01,1.3, 1.24,1.05,1.27,.75], 1.15),
  car('rosso','Ferrari LaFerrari','hyper',165000,   [1.32,1.06,1.17,1.2, 1.25,1.12,.95], 1.2),
  car('centenario','Lamborghini Centenario','hyper',205000,[1.36,1.08,1.19,1.2,1.15,1.1,1.05],1.2),
  car('katana','Lamborghini Aventador SVJ','hyper',240000,[1.34,1.07,1.26,1.23,1.15,1.17,1.05],1.2),
  car('veneno','Lamborghini Veneno','hyper',300000, [1.45,1.13,1.24,1.26,1.3, 1.14,1.05],1.25)
]
export const carById=id=>cars.find(c=>c.id===id)||cars[0]
export const paints=[0xb8110c,0xe77219,0xe2b22b,0x1f7a4d,0x20459c,0x6b3fa0,0xd9dbe0,0x8b9099,0x15161a]

const known={mustang:{l:4.79,w:2.01,h:1.38},altezza:{l:4.7,w:1.92,h:1.38}}
export const sizeOf=id=>known[id]||(({l,w,h})=>({l,w,h}))(extraFleet.find(c=>c.name===carById(id).model))

export function equip(p,id){
  const {tune}=carById(id)
  p.tune=tune;p.size=sizeOf(id)
  return p
}

const measured=new Map()
export function measure(id){
  if(measured.has(id))return measured.get(id)
  const gas={throttle:1,brake:0,steer:0,hand:0,nitro:0},stop={...gas,throttle:0,brake:1}
  const p=equip(player(),id)
  let sprint=0
  for(let i=0;i<120*75;i++){
    step(p,gas,null,0,STEP)
    if(!sprint&&p.speed>=100/3.6)sprint=p.time
  }
  const top=Math.round(p.speed*3.6),q=equip(player(),id)
  q.speed=100/3.6
  while(q.speed>.05)step(q,stop,null,0,STEP)
  const result={top,sprint:Math.round(sprint*10)/10,brake:Math.round(q.s)}
  measured.set(id,result)
  return result
}
// Bars from 0 to 1 for the garage.
const span=(v,a,b)=>Math.max(.05,Math.min(1,(v-a)/(b-a)))
export function bars(id){
  const {tune}=carById(id),m=measure(id)
  return {speed:span(m.top,100,410),accel:span(1/m.sprint,.08,.47),grip:span(tune.grip*.7+tune.turn*.3,.55,1.32),
    brakes:span(1/m.brake,.018,.0435),nitro:span(tune.nitro,.55,1.38),mass:span(tune.mass,.35,1.85)}
}
