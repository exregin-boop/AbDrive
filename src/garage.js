// Garage and achievements screens. They only show the profile and report taps.
import {cars,carById,bars,measure,paints} from './cars.js'
import {achievements,progress,finished} from './achievements.js'

const $=id=>document.getElementById(id)
const money=n=>Math.floor(n).toLocaleString('ru-RU')+' $'
const make=(tag,cls,html)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(html!==undefined)el.innerHTML=html;return el}
const rows=['speed','accel','grip','brakes','nitro','mass']

export function createGarage({profile,T,speedText,onPreview,onDrive,onPaint,onSpend}){
  const strip=$('garageStrip'),stats=$('garageStats'),action=$('garageAction'),swatches=$('garagePaint')
  let view=profile.car,armed=0,status='',tab='general',opener=null
  const cards=new Map(cars.map(car=>{
    const b=make('button','car-card','<b></b><span></span><i></i>');b.type='button'
    b.onclick=()=>preview(car.id)
    strip.append(b)
    return [car.id,b]
  }))
  const lines=new Map(rows.map(k=>{
    const el=make('div','stat','<span></span><b></b><div><i></i><u></u></div>')
    stats.append(el)
    return [k,el]
  }))
  for(const c of paints){
    const b=make('button','swatch');b.type='button';b.style.background='#'+c.toString(16).padStart(6,'0')
    b.onclick=()=>{profile.paint(view,c);onPaint(view,c);refresh()}
    b.dataset.colour=c;swatches.append(b)
  }
  const values=id=>{
    const m=measure(id),{tune}=carById(id)
    return {speed:speedText(m.top),accel:m.sprint.toFixed(1)+' '+T('unitSec'),grip:Math.round((tune.grip*.7+tune.turn*.3)*100)+'%',
      brakes:m.brake+' '+T('unitM').toLowerCase(),nitro:Math.round(tune.nitro*100)+'%',mass:Math.round(tune.mass*100)+'%'}
  }
  const count=id=>{
    const own=achievements.filter(a=>a.car===id)
    return own.filter(a=>finished(profile,a)).length+' / '+own.length
  }
  function wallet(){
    document.querySelectorAll('[data-cash]').forEach(el=>{const t=money(profile.cash);if(el.textContent!==t)el.textContent=t})
    $('carBtnName').textContent=carById(profile.car).name
    $('name').textContent=carById(profile.car).name.toUpperCase()
    $('carBtn').querySelector('.car-badge').textContent=profile.state.owned.length+' / '+cars.length
    $('achCount').textContent=achievements.filter(a=>finished(profile,a)).length+' / '+achievements.length
  }
  function refresh(){
    const car=carById(view),mine=bars(profile.car),now=bars(view),text=values(view),own=profile.owns(view)
    $('garageName').textContent=car.name
    $('garageKind').textContent=T('kind_'+car.kind)
    for(const [k,el] of lines){
      el.children[0].textContent=T('st_'+k);el.children[1].textContent=text[k]
      el.querySelector('i').style.transform=`scaleX(${now[k]})`
      el.querySelector('u').style.left=mine[k]*100+'%'
      el.querySelector('u').hidden=view===profile.car
      el.dataset.better=view===profile.car||Math.abs(now[k]-mine[k])<.004?'':now[k]>mine[k]?'yes':'no'
    }
    $('garagePayout').textContent='×'+car.payout.toLocaleString('ru-RU')
    $('garageAch').textContent=count(view)
    for(const [id,b] of cards){
      const c=carById(id),has=profile.owns(id)
      b.children[0].textContent=c.name;b.children[1].textContent=has?T('owned'):money(c.price)
      b.classList.toggle('active',id===view);b.classList.toggle('own',has)
      b.classList.toggle('driving',id===profile.car);b.setAttribute('aria-pressed',id===view)
    }
    const short=car.price-profile.cash
    action.disabled=status==='load'||!own&&short>0
    action.classList.toggle('sure',!!armed)
    action.firstElementChild.textContent=status==='load'?T('loadingCar'):own?T('drive'):short>0?T('need')+' '+money(short):armed?T('buySure'):T('buy')
    action.lastElementChild.textContent=status==='load'?'':own?'→':short>0?'':money(car.price)
    $('garageError').hidden=status!=='fail'
    swatches.hidden=!onPaint.available(view)||!own
    const colour=profile.colour(view)
    for(const b of swatches.children){const on=Number(b.dataset.colour)===colour;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}
    wallet()
  }
  function disarm(){clearTimeout(armed);armed=0}
  async function preview(id){
    disarm();view=id;status='load';refresh()
    const card=cards.get(id)
    strip.scrollTo({left:card.offsetLeft-(strip.clientWidth-card.offsetWidth)/2,behavior:'smooth'})
    let ok=true
    try{await onPreview(id,profile.colour(id))}catch(e){console.warn(e);ok=false}
    if(view!==id)return
    status=ok?'':'fail';refresh()
  }
  function press(){
    if(status==='load')return
    if(status==='fail'){preview(view);return}
    if(profile.owns(view)){disarm();profile.select(view);onDrive();return}
    if(profile.cash<carById(view).price)return
    // The second tap confirms, so one stray touch never spends the money.
    if(!armed){armed=setTimeout(()=>{armed=0;refresh()},4000);refresh();return}
    disarm();profile.buy(view);onSpend();refresh()
  }
  function move(by){
    const i=cars.findIndex(c=>c.id===view)
    preview(cars[(i+by+cars.length)%cars.length].id)
  }
  action.onclick=press;$('garagePrev').onclick=()=>move(-1);$('garageNext').onclick=()=>move(1)
  strip.addEventListener('wheel',e=>{strip.scrollLeft+=e.deltaY+e.deltaX;e.preventDefault()},{passive:false})

  // ===== Achievements =====
  function list(){
    const id=$('garage').hidden?profile.car:view
    $('achTabCar').textContent=carById(id).name
    for(const [name,b] of [['general',$('achTabGeneral')],['car',$('achTabCar')]]){
      b.classList.toggle('active',tab===name);b.setAttribute('aria-selected',tab===name)
    }
    const items=achievements.filter(a=>a.car===(tab==='car'?id:null))
      .map(a=>({a,done:finished(profile,a),part:Math.min(1,progress(profile,a)/a.goal)}))
      .sort((x,y)=>x.done-y.done||y.part-x.part)
    $('achList').replaceChildren(...items.map(({a,done,part})=>{
      const el=make('li',done?'done':'')
      const now=Math.min(a.goal,progress(profile,a)),n=v=>Math.floor(v).toLocaleString('ru-RU')
      el.innerHTML=`<div><b>${T(a.title)}</b><span>${T('goal_'+a.metric).replace('{n}',n(a.goal))}</span></div>`+
        `<em>+${money(a.reward)}</em><div class="ach-bar"><i style="transform:scaleX(${part})"></i></div><small>${done?'✓':n(now)+' / '+n(a.goal)}</small>`
      return el
    }))
    $('achList').scrollTop=0
  }
  const pick=name=>{tab=name;list()}
  $('achTabGeneral').onclick=()=>pick('general');$('achTabCar').onclick=()=>pick('car')
  const awardsOpen=()=>!$('achModal').hidden
  function openAwards(name){opener=document.activeElement;tab=name;$('achModal').hidden=false;list();$('achClose').focus({preventScroll:true})}
  function closeAwards(){$('achModal').hidden=true;opener?.focus?.({preventScroll:true})}
  $('achBtn').onclick=()=>openAwards('general')
  $('garageAchBtn').onclick=()=>openAwards('car')
  $('achClose').onclick=$('achOk').onclick=closeAwards

  // ===== Unlock messages, one at a time =====
  const queue=[],toast=$('toast');let busy=false
  function next(){
    const a=queue.shift()
    if(!a){busy=false;return}
    busy=true
    toast.innerHTML=`<i>★</i><div><small>${T('achNew')}${a.car?' · '+carById(a.car).name:''}</small><b>${T(a.title)}</b></div><em>+${money(a.reward)}</em>`
    toast.classList.add('show')
    setTimeout(()=>{toast.classList.remove('show');setTimeout(next,360)},2600)
  }
  return {
    wallet,move,press,openAwards,closeAwards,awardsOpen,
    refresh(){refresh();if(awardsOpen())list()},
    open(){preview(profile.car)},
    close(){disarm();status=''},
    celebrate(fresh){queue.push(...fresh);if(!busy)next()}
  }
}
