// goal is compared with a lifetime statistic: the driver's for general
// achievements, that one car's for car achievements.
import {cars,measure} from './cars.js'

const general=[
  ['km',10,500],['km',100,3000],['km',500,12000],['km',1500,30000],
  ['passes',50,800],['passes',500,5000],['passes',2500,20000],
  ['takedowns',10,800],['takedowns',100,5000],['takedowns',500,18000],
  ['drift',3000,1000],['drift',30000,6000],['drift',150000,20000],['driftBest',1500,3000],
  ['traps',10,1000],['traps',100,8000],
  ['top',250,800],['top',320,2500],['top',400,15000],
  ['clean',1500,1500],['clean',5000,7000],
  ['streak',10,1500],['streak',25,7000],
  ['score',20000,1500],['score',75000,8000],
  ['rain',25,4000],['night',50,4000],['nitro',300,4000],
  ['earned',50000,5000],['earned',500000,25000],
  ['owned',3,3000],['owned',7,12000],['owned',14,50000]
]
// Each car gets its own set of goals. The first two have their own names.
const special={
  mustang:[['driftBest',900],['nitro',90],['km',40],['passes',150]],
  zhiguli:[['passes',60],['km',30],['takedowns',15],['rain',5]],
  altezza:[['drift',12000],['night',20],['clean',1500],['passes',120]],
  escalade:[['takedowns',75],['earned',12000],['traps',10],['km',30]],
  supra:[['nitro',150],['driftBest',1100],['streak',12],['night',20]],
  gtr:[['clean',3000],['streak',15],['traps',30],['score',40000]],
  skyline:[['night',35],['drift',25000],['rain',12],['passes',220]],
  m8:[['km',80],['earned',25000],['takedowns',40],['clean',2500]],
  turbo:[['traps',45],['rain',20],['streak',18],['km',60]],
  furai:[['clean',4500],['score',60000],['passes',300],['driftBest',1300]],
  rosso:[['score',80000],['streak',20],['nitro',180],['night',30]],
  centenario:[['passes',400],['traps',60],['drift',30000],['earned',40000]],
  katana:[['driftBest',1800],['streak',22],['clean',4000],['rain',20]],
  veneno:[['score',120000],['earned',80000],['km',150],['traps',80]]
}
const round=(v,n)=>Math.round(v/n)*n

export const achievements=[
  ...general.map(([metric,goal,reward])=>({id:metric+'-'+goal,car:null,metric,goal,reward,title:'ach_'+metric+'_'+goal})),
  ...cars.flatMap(({id,price})=>{
    // A little above the car's own limit, so this one needs nitro.
    const scale=1500+price*.03,limit=Math.floor(measure(id).top*1.02/5)*5
    return [...special[id],['top',limit]].map(([metric,goal],i)=>({
      id:id+':'+metric,car:id,metric,goal,reward:round(scale*(i<2?1.5:1),100),
      title:i<2?'ach_'+id+'_'+(i+1):'ach_car_'+metric
    }))
  })
]
export const progress=(profile,a)=>
  a.metric==='owned'?profile.state.owned.length:profile.stats(a.car)[a.metric]
export const finished=(profile,a)=>!!profile.state.done[a.id]

// Pays every goal reached since the last call exactly once.
export function award(profile){
  const fresh=achievements.filter(a=>!finished(profile,a)&&progress(profile,a)>=a.goal)
  for(const a of fresh){profile.state.done[a.id]=1;profile.reward(a.reward)}
  if(fresh.length)profile.save()
  return fresh
}
