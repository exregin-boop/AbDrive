import {skies} from './weather.js'
import {zone,clamp,follow} from './drive.js'
import {walker} from './depot.js'
import {mobile,bindPedals} from './touch.js'
import {strings} from './strings.js'
import {createGarage} from './garage.js'
import {createSpeedo,dialMax} from './speedo.js'
import {award} from './achievements.js'
import {carById,equip,measure} from './cars.js'

const $=id=>document.getElementById(id)
const fmt=n=>Math.floor(n).toLocaleString('en-US')

const THEME_ACCENTS = {
  obsidian: '#d4d8e0',
  glacier: '#56ccf2',
  gold: '#ffb441',
  crimson: '#ff4d5a',
  emerald: '#38e5a6',
  violet: '#a78bfa',
  light: '#d97706'
}

function hexToRgb(hex){
  const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return m?`${parseInt(m[1],16)},${parseInt(m[2],16)},${parseInt(m[3],16)}`:'255,180,65'
}

// ===== Pointer-reactive Liquid Glass specular sheen =====
function bindGlassSheen(){
  document.addEventListener('pointermove',e=>{
    const el=e.target.closest?.('.lg-sheen')
    if(!el)return
    const r=el.getBoundingClientRect()
    el.style.setProperty('--lg-mx',`${((e.clientX-r.left)/Math.max(1,r.width))*100}%`)
    el.style.setProperty('--lg-my',`${((e.clientY-r.top)/Math.max(1,r.height))*100}%`)
  },{passive:true})
}

// ===== Custom Liquid Glass Select Enhancer (replaces ugly native white popups!) =====
let activeMenu=null,activeWrapper=null
function closeCustomSelect(){
  if(activeMenu){activeMenu.remove();activeMenu=null}
  if(activeWrapper){
    activeWrapper.classList.remove('open')
    activeWrapper.querySelector('.lg-select-trigger')?.setAttribute('aria-expanded','false')
    activeWrapper=null
  }
}
document.addEventListener('pointerdown',e=>{
  if(!activeMenu)return
  if(activeMenu.contains(e.target)||activeWrapper?.contains(e.target))return
  closeCustomSelect()
})
addEventListener('resize',closeCustomSelect)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeMenu){e.stopPropagation();closeCustomSelect()}},true)

const enhancedSelects=new Map()
function syncCustomSelect(select){
  const wrap=enhancedSelects.get(select)
  if(!wrap)return
  const label=wrap.querySelector('.lg-select-label')
  const opt=select.options[select.selectedIndex]
  if(label)label.textContent=opt?opt.textContent:''
}
function enhanceSelect(select){
  if(!select||enhancedSelects.has(select))return
  select.classList.add('lg-native-hidden')
  const wrap=document.createElement('div')
  wrap.className='lg-select'
  const trigger=document.createElement('button')
  trigger.type='button'
  trigger.className='lg-select-trigger'
  trigger.setAttribute('aria-haspopup','listbox')
  trigger.setAttribute('aria-expanded','false')
  trigger.innerHTML='<span class="lg-select-label"></span><i class="lg-select-caret" aria-hidden="true"></i>'
  wrap.appendChild(trigger)
  select.parentNode.insertBefore(wrap,select.nextSibling)
  enhancedSelects.set(select,wrap)
  syncCustomSelect(select)

  const open=()=>{
    const wasOpen=activeWrapper===wrap
    closeCustomSelect()
    if(wasOpen)return
    const menu=document.createElement('div')
    menu.className='lg-select-menu'
    menu.setAttribute('role','listbox')
    Array.from(select.options).forEach((opt,idx)=>{
      const item=document.createElement('button')
      item.type='button'
      item.className='lg-select-option'
      item.setAttribute('role','option')
      item.setAttribute('aria-selected',String(idx===select.selectedIndex))
      const span=document.createElement('span')
      span.textContent=opt.textContent
      item.appendChild(span)
      if(idx===select.selectedIndex){
        const chk=document.createElement('span')
        chk.className='lg-select-check'
        chk.textContent='✓'
        item.appendChild(chk)
      }
      item.onclick=()=>{
        select.selectedIndex=idx
        select.dispatchEvent(new Event('change',{bubbles:true}))
        syncCustomSelect(select)
        closeCustomSelect()
      }
      menu.appendChild(item)
    })
    document.body.appendChild(menu)
    const rect=trigger.getBoundingClientRect()
    const width=Math.max(rect.width,190)
    menu.style.width=`${width}px`
    menu.style.left=`${clamp(rect.right-width,8,innerWidth-width-8)}px`
    const mh=Math.min(menu.scrollHeight||220,260)
    const spaceBelow=innerHeight-rect.bottom-10
    if(spaceBelow<mh&&rect.top>mh+12){
      menu.style.top=`${Math.max(8,rect.top-mh-6)}px`
    }else{
      menu.style.top=`${Math.min(innerHeight-mh-8,rect.bottom+6)}px`
    }
    wrap.classList.add('open')
    trigger.setAttribute('aria-expanded','true')
    activeMenu=menu;activeWrapper=wrap
  }
  trigger.onclick=e=>{e.preventDefault();e.stopPropagation();open()}
  select.addEventListener('change',()=>syncCustomSelect(select))
}

export function cockpit({p,car,profile,g,keys,paint,move,reset,resize,switchMode,settings,traffic,budget,audio,post,qa}){
  document.body.classList.toggle('mobile',mobile)
  bindGlassSheen()
  const touch=bindPedals($('touch'))
  if(!document.fullscreenEnabled)$('full').hidden=true
  let pads=!!navigator.getGamepads
  function pad(){
    if(!pads)return
    try{return navigator.getGamepads()[0]}catch{pads=false}
  }

  // ===== I18N helper =====
  const I18N=window.ABDRIVE_I18N||{en:{}}
  for(const l in strings)I18N[l]={...I18N[l],...strings[l]}
  let lang=localStorage.getItem('abdrive.lang')||localStorage.getItem('skyline_lang_v1')||'en'
  if(!I18N[lang])lang='en'
  const T=k=>I18N[lang]?.[k]??I18N.en?.[k]??k
  const tWeather=w=>T('weather_'+w)||(skies[w]?.[0]||T('weather_auto'))
  const tDistrict=name=>I18N[lang]?.districts?.[name]||name

  // ===== Theme / Style State =====
  let themeState={theme:'gold',btn:'liquid',accent:'',alpha:0.56}
  try{
    const savedTheme=JSON.parse(localStorage.getItem('abdrive.theme')||'{}')
    if(savedTheme.theme&&THEME_ACCENTS[savedTheme.theme])themeState.theme=savedTheme.theme
    if(['liquid','solid','outline','pill'].includes(savedTheme.btn))themeState.btn=savedTheme.btn
    if(typeof savedTheme.accent==='string')themeState.accent=savedTheme.accent
    if(Number.isFinite(savedTheme.alpha))themeState.alpha=clamp(savedTheme.alpha,0.28,0.90)
  }catch{}

  function applyTheme(){
    const root=document.documentElement
    root.dataset.theme=themeState.theme
    root.dataset.btn=themeState.btn
    const accent=themeState.accent||THEME_ACCENTS[themeState.theme]||'#ffb441'
    root.style.setProperty('--accent',accent)
    root.style.setProperty('--gold',accent)
    root.style.setProperty('--accent-rgb',hexToRgb(accent))
    root.style.setProperty('--lg-alpha',String(themeState.alpha))
    root.style.setProperty('--lg-panel-alpha',String(clamp(themeState.alpha+0.16,0.52,0.94)))
    if($('themePreset'))$('themePreset').value=themeState.theme
    if($('btnStyle'))$('btnStyle').value=themeState.btn
    if($('customAccent'))$('customAccent').value=accent
    if($('glassAlpha'))$('glassAlpha').value=themeState.alpha
    document.querySelectorAll('[data-theme-pick]').forEach(btn=>{
      btn.classList.toggle('active',btn.dataset.themePick===themeState.theme)
    })
    enhancedSelects.forEach((_,sel)=>syncCustomSelect(sel))
    speedo.refresh()
    try{if(!qa)localStorage.setItem('abdrive.theme',JSON.stringify(themeState))}catch{}
  }

  function applyLang(){
    document.documentElement.lang=lang
    try{localStorage.setItem('abdrive.lang',lang);localStorage.setItem('skyline_lang_v1',lang)}catch{}
    if($('lang'))$('lang').value=lang
    document.querySelectorAll('[data-i18n]').forEach(el=>{
      const k=el.getAttribute('data-i18n')
      if(k==='weather_night')return
      const v=T(k)
      if(typeof v==='string')el.textContent=v
    })
    if($('keyGuide'))$('keyGuide').innerHTML=T('keyGuide')
    if($('touchGuide'))$('touchGuide').innerHTML=T('touchGuide')
    if($('aboutDesc'))$('aboutDesc').textContent=T('aboutDesc')
    if($('loadText'))$('loadText').textContent=T('loadText')
    const feats=$('aboutFeatures')
    if(feats&&Array.isArray(T('aboutFeatures'))){
      feats.innerHTML=T('aboutFeatures').map(item=>`<li>${item}</li>`).join('')
    }
    // Translate select options
    const preset=$('preset')
    if(preset){
      Array.from(preset.options).forEach(opt=>{opt.textContent=tWeather(opt.value)})
    }
    const qual=$('quality')
    if(qual){
      Array.from(qual.options).forEach(opt=>{opt.textContent=T('quality_'+opt.value)||opt.value})
    }
    const cam=$('camera')
    if(cam){
      Array.from(cam.options).forEach((opt,i)=>{opt.textContent=T('cam_'+i)})
    }
    const thm=$('themePreset')
    if(thm){
      Array.from(thm.options).forEach(opt=>{opt.textContent=T('theme_'+opt.value)})
    }
    const bst=$('btnStyle')
    if(bst){
      Array.from(bst.options).forEach(opt=>{opt.textContent=T('btn_'+opt.value)})
    }
    for(const id of ['units','speedo','smooth'])Array.from($(id).options).forEach(opt=>{opt.textContent=T(id+'_'+opt.value)})
    for(const [id,key] of [['garagePrev','prevCar'],['garageNext','nextCar'],['garageBack','toMenu'],['achClose','ariaClose'],['garagePaint','paint']])$(id).setAttribute('aria-label',T(key))
    document.querySelectorAll('[data-cash]').forEach(el=>el.setAttribute('aria-label',T('cash')))
    garage.refresh()
    // Top bar tooltips & aria
    if($('changeCam'))$('changeCam').setAttribute('aria-label',T('ariaCam'))
    if($('sound')){$('sound').title=T('ariaAudio')+' · M';$('sound').setAttribute('aria-label',T('ariaAudio'))}
    if($('full')){$('full').title=T('ariaFull')+' · F11';$('full').setAttribute('aria-label',T('ariaFull'))}
    if($('options')){$('options').title=T('ariaSettings')+' · Esc';$('options').setAttribute('aria-label',T('ariaSettings'))}
    if($('close'))$('close').setAttribute('aria-label',T('ariaClose'))
    if($('aboutClose'))$('aboutClose').setAttribute('aria-label',T('ariaClose'))
    // Sync weather button & custom selects
    $('weather').querySelector('b').textContent=tWeather(settings.weather)
    enhancedSelects.forEach((_,sel)=>syncCustomSelect(sel))
    state()
  }

  const calm=matchMedia('(prefers-reduced-motion: reduce)')
  const person=walker(p),held=new Set()
  let mode='home',paused=false,hidden=false,drag=null,yaw=0,tilt=0,dist=8,muted=false
  let score=0,best=0,streak=1,drift=0,radars=0,nextGate=38,notice='',until=0
  let fps=0,count=0,elapsed=0,spent=0,prev=0,padF=false,padE=false,angle=0
  let orbit=0,spin=0,earned=0,counted=0,lastSave=0,lastCheck=0
  const kmhOf=v=>settings.units==='mph'?v*.621371:v
  const hudSpeed=v=>Math.round(kmhOf(v))+' '+T(settings.units==='mph'?'unitMph':'unitKmh')
  const speedText=v=>hudSpeed(v).toLowerCase()
  const speedo=createSpeedo($('dial'))
  const speedNow=$('speedNow'),gearNow=$('gearNow'),unitNow=$('unitNow')
  const play=$('play'),action=$('action'),help=$('help'),ui=$('ui')
  const controls=['density','volume','exposure','shake','blur']
  const options=[...Object.keys(skies),'auto']
  Object.assign(settings,{units:'kmh',speedo:'dial',smooth:'60',fps:true})

  const garage=createGarage({profile,T,speedText,
    onPreview:(id,colour)=>car.select(id,colour).then(done=>{if(done)g.cut()}),
    onPaint:Object.assign((id,colour)=>{if(car.id===id)car.paint(colour)},{available:id=>car.id===id&&car.paintable}),
    onSpend(){equip(p,profile.car);garage.celebrate(award(profile))},
    onDrive(){equip(p,profile.car);leaveGarage();park()}
  })

  try{
    best=Number(localStorage.getItem('abdrive.best')??localStorage.getItem('express.best'))||0
    const old=JSON.parse(localStorage.getItem('abdrive.options')||localStorage.getItem('express.options')||'{}')
    for(const id of controls)if(Number.isFinite(old[id]))settings[id]=clamp(old[id],+$(id).min,+$(id).max)
    if(options.includes(old.weather))settings.weather=old.weather
    if(['High','Auto','Ultra','Eco'].includes(old.quality))settings.quality=old.quality
    if([0,1,2,3].includes(old.cam))settings.cam=old.cam
    if(old.units==='mph')settings.units='mph'
    if(old.speedo==='digital')settings.speedo='digital'
    if(old.smooth==='max')settings.smooth='max'
    if(old.fps===false)settings.fps=false
  }catch{}

  function save(){
    if(!qa)profile.save()
    try{
      if(!qa){
        localStorage.setItem('abdrive.options',JSON.stringify(settings))
        localStorage.setItem('abdrive.best',Math.floor(best))
      }
    }catch{}
  }
  function text(el,t){if(el&&el.textContent!==t)el.textContent=t}
  function message(t,time=1.28){notice=t;until=p.time+time}
  function cue(k,t,guide=false){
    if(mobile&&k==='W'){t=T('cueMergeMobile');guide=true}
    if(mobile)k=''
    const html=(k?'<kbd>'+k+'</kbd>':'')+t
    if(action.innerHTML!==html)action.innerHTML=html
    action.classList.toggle('guide',guide)
    action.hidden=hidden||paused
  }
  function state(){
    const shop=mode==='garage',home=mode==='home',drive=mode==='drive'
    ui.className=home?'home':shop?'garage':''
    ui.dataset.mode=mode
    touch.clear();drag=null
    $('menu').hidden=$('brand').hidden=$('best').hidden=!home||paused
    ui.hidden=false;$('load').hidden=true
    $('best').querySelector('strong').textContent=fmt(best)
    $('hud').hidden=!drive||paused||hidden
    $('panel').hidden=!paused
    $('top').hidden=hidden&&!paused
    $('garage').hidden=!shop||paused
    $('wallet').hidden=!(home||shop)||paused
    $('toGarage').hidden=home||shop
    $('touch').hidden=!mobile||home||shop||paused||hidden
    $('changeCam').hidden=!mobile||paused||!(drive||mode==='seat')
    action.hidden=paused||home||shop||hidden||drive
    help.hidden=mobile||paused||hidden
    if(home)help.innerHTML=T('helpHome')
    if(shop)help.innerHTML=T('helpGarage')
    if(mode==='walk')help.innerHTML=T('helpWalk')
    if(mode==='seat')help.innerHTML=T('helpSeat')
    if(drive)help.innerHTML=T('helpDrive')
    $('resume').textContent=home||shop?T('resume'):T('resumeGame')
    $('restart').textContent=home||shop?T('resetSettings'):T('restart')
  }
  function updateSettings(){
    $('weather').querySelector('b').textContent=tWeather(settings.weather)
    $('weather').querySelector('span').textContent=({night:'☾',midday:'☀',storm:'ϟ',overcast:'☁',dusk:'◐',dawn:'◑',sunset:'◔',rain:'☂',auto:'↻'})[settings.weather]||'◒'
    $('preset').value=settings.weather;$('quality').value=settings.quality;$('camera').selectedIndex=settings.cam
    for(const k of controls)$(k).value=settings[k]
    $('units').value=settings.units;$('speedo').value=settings.speedo;$('smooth').value=settings.smooth;$('fpsShow').checked=settings.fps
    $('fps').hidden=!settings.fps;ui.dataset.speedo=settings.speedo
    text(unitNow,T(settings.units==='mph'?'unitMph':'unitKmh'));garage.refresh()
    $('sound').classList.toggle('muted',muted||settings.volume===0)
    audio.setVolume(muted?0:settings.volume)
    enhancedSelects.forEach((_,sel)=>syncCustomSelect(sel))
    g.cut()
    save()
  }
  function clearRun(){
    settle(true)
    score=earned=counted=drift=radars=until=yaw=angle=tilt=0;streak=1;nextGate=38;prev=0
    paused=hidden=false;drag=null;closeCustomSelect();held.clear();garage.closeAwards()
    if($('aboutModal'))$('aboutModal').hidden=true
  }
  // Leave the road and show the car on the menu or in the garage.
  function goHome(shop=false){
    if(mode!=='home'&&mode!=='garage'){
      if(mode==='drive')settle(true)
      clearRun();reset();audio.pause(true)
    }
    p.eye=null;paused=false;orbit=spin=0
    mode=shop?'garage':'home'
    if(shop){traffic.reset();traffic.step(1/120,p,0)}
    g.cut();state();save()
    if(shop)garage.open()
  }
  function leaveGarage(){
    garage.close()
    // Leaving without buying returns the car the player really owns.
    if(car.id!==profile.car)car.select(profile.car,profile.colour(profile.car)).catch(()=>{})
    p.showroom=0;mode='home'
  }
  function closeGarage(){leaveGarage();reset();goHome()}
  // Money and lifetime statistics are kept in small steps while driving.
  function settle(end=false){
    if(mode!=='drive')return
    profile.peak('score',score)
    earned+=profile.earn(score-counted);counted=score
    if(end)profile.save()
    garage.celebrate(award(profile))
  }
  function park(){
    if(mode==='drive')settle(true)
    paused=hidden=false;closeCustomSelect()
    if($('aboutModal'))$('aboutModal').hidden=true
    mode='walk';p.showroom=0;garage.closeAwards()
    held.clear();person.reset();reset();equip(p,profile.car)
    profile.add('runs',1)
    Object.assign(p,{s:-60,x:14,engineOff:true,lights:false,launching:true,rpm:0})
    dist=person.update(0,keys,false);traffic.reset();traffic.step(1/120,p,settings.density)
    score=earned=counted=drift=radars=until=yaw=angle=tilt=0;streak=1;nextGate=38;prev=0
    switchMode(false);audio.pause(false);audio.start().then(ok=>{if(!ok)$('sound').classList.add('muted')})
    state()
  }
  function seat(){
    if(mode==='walk'&&dist<=3.75){
      held.clear();mode='seat';p.eye=null;g.cut();state()
    }else if(mode==='seat'){
      mode='walk';person.update(0,keys,false);g.cut();state()
    }
  }
  function ignite(){
    if(mode!=='seat')return
    p.engineOff=false;p.lights=true;p.rpm=1460;g.cut();mode='drive'
    held.clear();state()
  }
  function act(){
    if(mode==='home')park()
    else if(mode==='garage')garage.press()
    else if(mode==='seat')ignite()
    else if(mode==='walk')seat()
  }
  function pause(){
    closeCustomSelect()
    if($('aboutModal'))$('aboutModal').hidden=true
    held.clear();drag=null;settle();paused=!paused;prev=0
    // A closed panel must not keep the focus, or Enter would press it again.
    document.activeElement?.blur?.()
    audio.pause(paused||mode==='home'||mode==='garage');state();save()
  }
  function mute(){
    muted=!muted;updateSettings()
    if(!muted&&!paused)audio.start()
  }
  function camera(){settings.cam=(settings.cam+1)%4;updateSettings()}
  function fullscreen(){
    if(window.chrome?.webview)post('fullscreen-toggle')
    else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
    else document.documentElement.requestFullscreen?.().catch(()=>{})
  }

  for(const key of options)$('preset').add(new Option(tWeather(key),key))

  // Bind UI buttons
  $('options').onclick=$('resume').onclick=$('close').onclick=pause
  $('sound').onclick=mute;$('full').onclick=fullscreen
  $('changeCam').onclick=camera
  $('leaveCar').onclick=seat
  $('restart').onclick=()=>{
    if(mode!=='home'&&mode!=='garage'){park();return}
    Object.assign(settings,{weather:'night',cam:0,shake:.62,exposure:1.04,density:.74,quality:'Auto',blur:.62,volume:.72,units:'kmh',speedo:'dial',smooth:'60',fps:true})
    themeState={theme:'gold',btn:'liquid',accent:'',alpha:0.56}
    muted=false;applyTheme();updateSettings();budget.reset(true);resize(1);pause()
  }
  action.onclick=play.onclick=act
  $('garageBack').onclick=closeGarage
  $('toGarage').onclick=()=>goHome(true)
  $('weather').onclick=()=>{settings.weather=options[(options.indexOf(settings.weather)+1)%options.length];updateSettings()}
  $('carBtn').addEventListener('click',()=>goHome(true))
  $('aboutBtn')?.addEventListener('click',()=>{
    closeCustomSelect()
    paused=false
    if($('panel'))$('panel').hidden=true
    if($('aboutModal'))$('aboutModal').hidden=false
  })
  $('aboutClose')?.addEventListener('click',()=>{if($('aboutModal'))$('aboutModal').hidden=true})
  $('aboutOk')?.addEventListener('click',()=>{if($('aboutModal'))$('aboutModal').hidden=true})

  // Bind selects & theme controls
  $('lang')?.addEventListener('change',e=>{lang=e.target.value;applyLang()})
  $('preset').onchange=e=>{settings.weather=e.target.value;updateSettings()}
  $('quality').onchange=e=>{settings.quality=e.target.value;budget.reset(true);resize(1);updateSettings()}
  for(const id of ['units','speedo','smooth'])$(id).onchange=e=>{settings[id]=e.target.value;updateSettings()}
  $('fpsShow').onchange=e=>{settings.fps=e.target.checked;updateSettings()}
  $('camera').onchange=e=>{settings.cam=e.target.selectedIndex;updateSettings()}
  $('themePreset')?.addEventListener('change',e=>{
    themeState.theme=e.target.value;themeState.accent='';applyTheme()
  })
  $('btnStyle')?.addEventListener('change',e=>{
    themeState.btn=e.target.value;applyTheme()
  })
  $('customAccent')?.addEventListener('input',e=>{
    themeState.accent=e.target.value;applyTheme()
  })
  $('glassAlpha')?.addEventListener('input',e=>{
    themeState.alpha=Number(e.target.value);applyTheme()
  })
  document.querySelectorAll('[data-theme-pick]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      themeState.theme=btn.dataset.themePick;themeState.accent='';applyTheme()
    })
  })
  for(const k of controls)$(k).oninput=e=>{settings[k]=Number(e.target.value);if(k==='volume')muted=false;updateSettings()}

  // Enhance all <select> elements into Liquid Glass popovers!
  document.querySelectorAll('#panel select').forEach(enhanceSelect)

  addEventListener('resize',()=>resize())
  addEventListener('keydown',e=>{
    const k=e.code
    if(k==='Escape'&&!e.repeat){
      if(activeMenu){closeCustomSelect();return}
      if($('aboutModal')&&!$('aboutModal').hidden){$('aboutModal').hidden=true;return}
      if(garage.awardsOpen()){garage.closeAwards();return}
      if(mode==='garage'&&!paused){closeGarage();return}
      pause();return
    }
    if(paused||garage.awardsOpen()||e.altKey||e.metaKey||e.ctrlKey)return
    if(!/^(Key[ACBFELHWRMSD]|Arrow.*|Space|Shift.*|Enter)$/.test(k))return
    // Enter on a focused button must press that button, nothing else.
    if(k==='Enter'&&(mode==='home'||mode==='garage')&&e.target.closest?.('button'))return
    e.preventDefault()
    if(mode==='garage'&&/^(Arrow(Left|Right)|Key[AD])$/.test(k)){garage.move(k==='ArrowLeft'||k==='KeyA'?-1:1);return}
    if(e.repeat)return
    held.add(k)
    if(k==='KeyM')mute()
    if(k==='Enter')act()
    if(mode==='home'||mode==='garage')return
    if(k==='KeyR')park()
    if(k==='KeyF')seat()
    if(k==='KeyE')ignite()
    if(k==='KeyC'&&mode!=='walk')camera()
    if(k==='KeyL'&&mode==='drive')p.lights=!p.lights
    if(k==='KeyH'){hidden=!hidden;state()}
  })
  addEventListener('keyup',e=>held.delete(e.code))
  function lostFocus(){
    held.clear();drag=null
    if(mode==='home'||mode==='garage')save()
    else if(!paused&&!qa)pause()
  }
  addEventListener('blur',lostFocus)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus()})
  addEventListener('pagehide',()=>{settle();save()})
  const game=$('game')
  game.onpointerdown=e=>{
    if(mode==='home'||paused||drag)return
    game.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  game.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.x=e.clientX;drag.y=e.clientY
    if(mode==='garage'){orbit-=dx*.007;spin=2.5}
    else if(mode==='walk')person.look(dx,dy)
    else{yaw+=dx*.005;tilt=clamp(tilt+dy*.002,-.24,.67)}
  }
  game.onlostpointercapture=game.onpointerup=game.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}

  function inputs(dt){
    const h=k=>+(held.has(k)||touch.down.has(k)),gamepad=pad()
    const val=i=>gamepad?.buttons[i]?.value||0
    const sx=gamepad?.axes[0]||0
    const left=h('KeyA')||h('ArrowLeft'),right=h('KeyD')||h('ArrowRight')
    keys.analog=Math.abs(sx)>.11;keys.steer=keys.analog?sx:right-left
    keys.throttle=h('KeyW')||h('ArrowUp')||Number(touch.down.has('ShiftLeft'))||val(7)
    keys.brake=h('KeyS')||h('ArrowDown')||val(6)
    keys.nitro=h('ShiftLeft')||h('ShiftRight')||val(0)
    keys.hand=h('Space')||val(1)
    if(val(2)&&!padF)seat()
    if(val(3)&&!padE)ignite()
    padF=!!val(2);padE=!!val(3)
    if(!drag){yaw=follow(yaw,0,5,dt);tilt=follow(tilt,0,6,dt)}
    angle=follow(angle,yaw,15,dt)
    p.orbitPitch=tilt
    switchMode(false,!!h('KeyB')||!!val(5),angle)
    if(mode==='walk'){
      if(gamepad)person.look((gamepad.axes[2]||0)*dt*990,(gamepad.axes[3]||0)*dt*810)
      dist=person.update(dt,keys,keys.nitro)
      if(dist<=3.75)cue('F',T('cueEnter'))
      else cue('',(mobile?T('cueHoldWalk'):T('cueWalk'))+'   ·   '+Math.ceil(dist)+' '+T('unitM'),true)
    }else if(mode==='seat')cue('E',T('cueStart'))
  }

  function drive(dt){
    const passes=p.passes,hits=p.hits,events=p.wrecks,s=p.s,traps=radars
    move(dt)
    const kmh=Math.round(3.6*p.speed)
    const area=zone(Math.floor(p.s/48))
    const combo=clamp(1+Math.floor(p.streak/3),1,5)
    if(p.launching){
      if(p.speed<.35)cue('W',T('cueAccel'))
      else cue('',mobile?T('cueMergeMobile'):T('cueMerge'),true)
    }else{
      action.hidden=true
      score+=Math.max(0,p.s-s)*.36
      if(p.hits>hits)message(T('msgContact'),.47)
      if(p.passes>passes){
        const points=100*combo*(p.passes-passes)
        message(T('msgOvertake')+'   +'+points);score+=points
      }
      if(p.wrecks>events){
        const points=1000*(p.wrecks-events)
        message(T('msgTakedown')+'   +'+fmt(points),1.83);score+=points
      }
      const sliding=p.slip>.26&&Math.abs(p.yaw)>.128&&kmh>39
      if(sliding){
        drift+=dt*kmh*p.slip*combo
      }else if(drift>0){
        if(drift>15){score+=drift;profile.add('drift',drift);profile.peak('driftBest',drift);message(T('msgDrift')+'   +'+fmt(drift))}drift=0
      }
      while(p.s>=nextGate){
        if(kmh>=145){const bonus=kmh*3;score+=bonus;radars++;message(T('msgSpeedTrap')+'   '+hudSpeed(kmh)+'   +'+bonus,1.82)}
        else if(kmh>25)message(T('msgSpeedTrap')+'   '+Math.round(kmhOf(kmh))+' / '+hudSpeed(145),1.05)
        nextGate+=nextGate%3072===38?1152:nextGate%3072===1190||nextGate%3072===1766?576:768
      }
      const km=Math.max(0,p.s-s)/1000
      profile.add('km',km);profile.add('passes',p.passes-passes);profile.add('takedowns',p.wrecks-events);profile.add('traps',radars-traps)
      if((p.rain||0)>.2)profile.add('rain',km)
      if((p.day||0)<.2)profile.add('night',km)
      if(p.nitroActive)profile.add('nitro',dt)
      profile.peak('top',3.6*p.speed);profile.peak('clean',p.clean);profile.peak('streak',p.streak)
      if(p.time-lastCheck>.5||p.time<lastCheck){lastCheck=p.time;settle()}
      if(p.time-lastSave>12||p.time<lastSave){lastSave=p.time;save()}
      if(score>best){best=score;if(Math.floor(s/300)<Math.floor(p.s/300))save()}
    }
    if(hidden)return
    help.hidden=p.speed>12||mobile||innerWidth/innerHeight<1.45
    text($('place'),p.launching?T('westParking'):tDistrict(area.name))
    text($('score'),fmt(score));text($('multi'),combo>1?' ×'+combo:'')
    text($('earned'),earned<1?'':'+'+Math.floor(earned).toLocaleString('ru-RU')+' $')
    text($('stats'),(Math.max(0,p.s)/1000).toFixed(2)+' '+T('unitKm')+'   /   '+p.wrecks+' '+T('statTakedowns')+'   /   '+radars+' '+T('statTraps'))
    text($('notice'),drift>=15?T('msgDrift')+'  +'+fmt(drift):p.time<until?notice:'')
    text($('radar'),!p.launching&&nextGate-p.s<250?'◉  '+T('msgSpeedTrap')+'   ·   '+Math.ceil(nextGate-p.s)+' '+T('unitM')+'   /   '+hudSpeed(145):'')
    text(speedNow,String(Math.round(kmhOf(kmh))));text(gearNow,String(p.gear))
    if(settings.speedo==='dial')speedo.draw(dt,{value:kmhOf(3.6*p.speed),max:dialMax(kmhOf(measure(profile.car).top)),rpm:p.rpm,nitro:p.nitro,boost:p.boost})
    else{
      rpmBar.style.transform='scaleX('+clamp(p.rpm/9250)+')'
      nitroBar.style.transform='scaleX('+p.nitro+')'
    }
  }

  const rpmBar=$('rpm').firstElementChild,nitroBar=$('bar').firstElementChild
  let valid=true
  function frame(now){
    const dt=prev?Math.min(.1,(now-prev)/1000):1/60
    prev=now
    if(paused)return
    count++;elapsed+=dt
    if(elapsed>=.55){fps=Math.round(count/elapsed);elapsed=count=0;text($('fps'),mode==='home'||mode==='garage'?'':fps+' '+T('fpsLabel'))}
    if(mode==='home'){
      p.time+=dt;p.showroom=0;switchMode(true);paint(dt)
    }else if(mode==='garage'){
      // A slow turn that waits while the player looks around by hand.
      spin=Math.max(0,spin-dt)
      if(!spin&&!drag&&!calm.matches)orbit+=dt*.16
      p.showroom=follow(p.showroom||0,1,5,dt)
      p.time+=dt;switchMode(true,false,orbit);paint(dt)
    }else{
      inputs(dt)
      if(mode==='drive')drive(dt)
      else move(dt)
    }
    if(settings.quality==='Auto'&&mode!=='home'&&mode!=='garage'){
      const change=budget.sample(dt)
      if(change)resize(change)
    }
  }
  function loop(t){
    if(!valid)return
    // rAF timestamps jitter, so accept a frame slightly early instead of
    // skipping it and showing the previous one twice.
    const rate=mode==='home'?1000/30:settings.smooth==='max'?0:1000/60
    if(t-spent>=rate-1.5){
      spent=Math.max(t-rate*.3,Math.min(t,spent+rate))
      frame(t)
    }
    requestAnimationFrame(loop)
  }

  garage.wallet();applyTheme();applyLang();updateSettings();resize(1);paint(1/60);state();post('ready')
  if(!qa)requestAnimationFrame(loop)
  return {frame,goHome,park,seat,ignite,drive,act,mode:()=>mode,score:()=>score,dist:()=>dist,stop:()=>{valid=false}}
}
