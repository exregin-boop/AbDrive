// The car the player drives. Garage models share one root, so the camera,
// road reflections and effects never notice a swap.
import * as T from 'three'
import {createMustang,vertexShader,fragmentShader} from './car.js'
import {createExhaust} from './exhaust.js'
import {createVapour} from './vapour.js'
import {rackAngle,follow,clamp} from './drive.js'
import {closeModel} from './traffic.js'
import {carById,sizeOf} from './cars.js'

// Traffic meshes carry one material role per vertex. Give each role the
// Mustang's lacquer: colour, coat, roughness and shader kind.
const finish=`
void role(int k){
  tint=vec3(.02);coat=.05;rough=.6;kind=1.;mapped=0.;
  if(k==1){tint=paint*.74;coat=.24;rough=.1;kind=5.;}
  if(k==12){tint=vec3(.74);coat=.13;rough=.2;kind=5.;mapped=1.;}
  if(k==2){tint=vec3(.004,.009,.012);coat=.6;rough=.02;kind=14.;}
  if(k==4){tint=vec3(.34);coat=.3;rough=.17;kind=19.;}
  if(k==5)kind=34.;
  if(k==6||k==11||k==13)kind=27.;
  if(k==7||k==8)tint=vec3(.193,.061,.004);
  if(k==9){tint=vec3(.23,.217,.2);coat=.2;rough=.39;kind=29.;}
  if(k==14){tint=vec3(.764,.738,.66);kind=25.;}
  if(k==15)tint=vec3(.002,.049,.217);
  if(k==16)tint=vec3(.73,.74,.76);
  if(k==17)tint=vec3(.9,.32,.003);
  if(k==18)tint=vec3(.36);
}`
const vertex='attribute float panel;uniform vec3 paint;flat varying vec3 tint;flat varying float coat,rough,kind,mapped;'+finish+
  vertexShader.replace('void main(){','void main(){role(int(panel+.5));')
const fragment=fragmentShader
  .replace('uniform float enabled,day,kind,progress,brake,heat,rough,coat,origin;',
    'uniform float enabled,day,progress,brake,heat,origin;flat varying float coat,rough,kind,mapped;')
  // Low-poly shells have smooth normals that lean past the silhouette. Bend
  // them back to the viewer instead of flipping, which sparkles along edges.
  .replace('if(dot(eye,n)<0.)n=-n;','if(!gl_FrontFacing)n=-n;float facing=dot(eye,n);if(facing<.04)n=normalize(n+eye*(.04-facing));')
  .replace('uniform vec3 pigment;','flat varying vec3 tint;')
  .replace('vec3 base=pigment;','vec3 base=tint;')
  .replace('if(map.a<.11)discard;\n    base*=map.rgb;','base*=mix(vec3(1.),map.rgb,mapped);')

async function fleetRig(id,shared){
  const {body:shell,wheel,texture,spec}=await closeModel(carById(id).model)
  const root=new T.Group(),body=new T.Group(),wheels=[]
  root.name=id;root.add(body)
  const paint={value:new T.Color(spec.paint??0x9a1c22)}
  const material=new T.ShaderMaterial({uniforms:{...shared,paint,label:{value:texture||null}},
    vertexShader:vertex,fragmentShader:fragment,defines:texture?{MAPPED:1}:{},side:T.DoubleSide})
  body.add(new T.Mesh(shell,material))
  for(const axle of [0,1])for(const side of [-1,1]){
    const pivot=new T.Group(),spin=new T.Mesh(wheel,material),r=spec.radius?.[axle]??spec.r
    pivot.position.set(side*spec.track[axle],r,spec.z[axle])
    spin.scale.setScalar(r);spin.rotation.order='YXZ';spin.rotation.y=side<0?Math.PI:0
    pivot.add(spin);root.add(pivot);wheels.push({pivot,spin,side,r,front:!axle})
  }
  // The exhaust effects are modelled at the Mustang's rear bumper.
  const pipes=new T.Group();body.add(pipes)
  pipes.position.set(0,Math.min(0,spec.tail[1]-.8),(spec.plate?.[2]??spec.l*.5)-2.35)
  const jets=createExhaust(pipes),vapour=createVapour(pipes)
  return {root,body,paint,stock:paint.value.clone(),paintable:!spec.map,update(p,dt,quiet){
    const steering=rackAngle(p)
    for(const w of wheels){
      w.spin.rotation.x=(w.spin.rotation.x-w.side*p.speed*dt/w.r)%(2*Math.PI)
      if(w.front)w.pivot.rotation.y=-steering
    }
    body.rotation.x=follow(body.rotation.x,.00068*p.accel-.018*p.impact,14,dt)
    body.rotation.z=follow(body.rotation.z,.0012*p.lateralAcc/(p.tune?.grip||1),9,dt)
    body.position.y=p.impact*.019
    jets(p,quiet);vapour(p,quiet)
  }}
}

export async function createPlayerCar(scene){
  const root=new T.Group(),mustang=await createMustang(scene)
  scene.add(root);root.add(mustang.root)
  const uniforms=mustang.uniforms,rigs=new Map([['mustang',Promise.resolve({root:mustang.root,paintable:false})]])
  const car={root,localSky:mustang.localSky,size:sizeOf('mustang'),id:'mustang',paintable:false}
  let current={root:mustang.root},ticket=0,enter=1,heat=0
  // A failed download is forgotten, so the next tap can try again.
  function load(id){
    if(!rigs.has(id))rigs.set(id,fleetRig(id,uniforms).catch(e=>{rigs.delete(id);throw e}))
    return rigs.get(id)
  }
  car.select=async(id,colour)=>{
    const turn=++ticket,rig=await load(id)
    if(turn!==ticket)return false
    if(rig!==current&&rig.root!==current.root){
      current.root.visible=false
      root.add(rig.root);rig.root.visible=true;enter=0
    }
    current=rig
    car.id=id;car.size=sizeOf(id);car.paintable=rig.paintable
    car.paint(colour)
    return true
  }
  car.paint=colour=>{
    if(!current.paintable)return
    if(colour===undefined)current.paint.value.copy(current.stock)
    else current.paint.value.set(colour)
  }
  car.update=(p,dt,home)=>{
    if(enter<1){
      enter=Math.min(1,enter+dt/.55)
      const k=(1-enter)**3
      current.root.position.set(0,.16*Math.sin(enter*Math.PI)*k,2.6*k)
      if(enter===1)current.root.position.set(0,0,0)
    }
    if(!current.update)return mustang.update(p,dt,home)
    const u=uniforms,quiet=home||p.engineOff
    u.enabled.value=p.lights?1:0;u.day.value=p.day||0;u.progress.value=p.s%3072;u.origin.value=p.x
    u.brake.value=Math.max(p.brake,p.hand)
    heat=follow(heat,clamp((p.speed-6)/18)*Math.max(clamp((p.brake-.72)*4),p.hand),u.brake.value>.7?1.75:.91,dt)
    u.heat.value=clamp((heat-.22)*1.29)
    current.update(p,dt,quiet)
  }
  return car
}
