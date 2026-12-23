// Dial speedometer. The face is drawn once per size, theme and car. Each frame
// only copies it and draws the arcs and the needle.
const start=Math.PI*.78,sweep=Math.PI*1.44
const clamp=v=>Math.max(0,Math.min(1,v))
export const dialMax=top=>Math.ceil(top*1.12/40)*40

export function createSpeedo(canvas){
  const ctx=canvas.getContext('2d'),face=document.createElement('canvas')
  let box=0,key='',size=0,ratio=1,shown=0,revs=0,colours={}
  // Watch the size instead of measuring it, so a frame never forces a layout.
  new ResizeObserver(()=>{box=canvas.clientWidth}).observe(canvas)
  function arc(c,r,a,b,width,style){
    c.beginPath();c.arc(size/2,size/2,r,start+sweep*a,start+sweep*b);c.lineWidth=width;c.strokeStyle=style;c.stroke()
  }
  function build(max){
    const css=getComputedStyle(document.documentElement),get=n=>css.getPropertyValue(n).trim()
    colours={accent:get('--accent')||'#ffb441',ice:get('--hud-ice')||get('--ice')||'#9bebff'}
    face.width=face.height=canvas.width=canvas.height=Math.round(size*ratio)
    const c=face.getContext('2d'),m=size/2;c.scale(ratio,ratio)
    const glow=c.createRadialGradient(m,m,size*.1,m,m,m)
    glow.addColorStop(0,'rgba(8,10,14,.74)');glow.addColorStop(.86,'rgba(8,10,14,.5)');glow.addColorStop(1,'rgba(8,10,14,0)')
    c.fillStyle=glow;c.beginPath();c.arc(m,m,m,0,7);c.fill()
    c.lineCap='butt'
    arc(c,size*.445,0,1,size*.022,'rgba(255,255,255,.2)')
    arc(c,size*.445,.9,1,size*.022,'rgba(255,70,70,.75)')
    c.lineCap='round';arc(c,size*.27,0,1,size*.018,'rgba(255,255,255,.16)')
    const jump=max>280?40:20,small=jump/4
    c.textAlign='center';c.textBaseline='middle';c.font=`italic 800 ${size*.062}px Race,sans-serif`
    for(let v=0;v<=max;v+=small){
      const a=start+sweep*v/max,big=v%jump===0,x=Math.cos(a),y=Math.sin(a)
      c.strokeStyle=big?'#fff':'rgba(255,255,255,.45)';c.lineWidth=size*(big?.011:.006)
      c.beginPath();c.moveTo(m+x*size*.418,m+y*size*.418);c.lineTo(m+x*size*(big?.375:.392),m+y*size*(big?.375:.392));c.stroke()
      if(big){c.fillStyle='rgba(255,255,255,.88)';c.fillText(v,m+x*size*.326,m+y*size*.326)}
    }
  }
  return {
    refresh(){key=''},
    draw(dt,{value,max,rpm,nitro,boost}){
      if(!box)return
      ratio=Math.min(2,devicePixelRatio||1)
      const next=box+'|'+max+'|'+ratio
      if(next!==key){key=next;size=box;build(max)}
      const ease=1-Math.exp(-14*dt)
      shown+=(value-shown)*ease;revs+=(clamp(rpm/9250)-revs)*(1-Math.exp(-22*dt))
      const m=size/2
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(face,0,0)
      ctx.setTransform(ratio,0,0,ratio,0,0)
      ctx.lineCap='butt';if(revs>.002)arc(ctx,size*.445,0,revs,size*.022,revs>.9?'#ff5050':colours.accent)
      ctx.lineCap='round';if(nitro>.01)arc(ctx,size*.27,0,clamp(nitro),size*(.018+.012*boost),colours.ice)
      const a=start+sweep*clamp(shown/max),x=Math.cos(a),y=Math.sin(a)
      ctx.strokeStyle=colours.accent;ctx.lineWidth=size*.016
      ctx.beginPath();ctx.moveTo(m+x*size*.2,m+y*size*.2);ctx.lineTo(m+x*size*.405,m+y*size*.405);ctx.stroke()
    }
  }
}
