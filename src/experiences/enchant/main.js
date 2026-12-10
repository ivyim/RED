import {Vector3} from 'three'
import {createView} from './render.js'

const canvas=document.querySelector('canvas'),view=createView(canvas)
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const rand=(a,b)=>a+Math.random()*(b-a)
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const bubbles=[],drops=[],pointer={x:0,y:0,speed:0,inside:false},events=new AbortController()
const options={signal:events.signal}
let w,h,aspect,unit,bottom,time=0,last=0,raf,gesture=null,nextBirth=0
const temp=V(),delta=V(),projected=V()
function lobe(r,seed,spin=0){return {r,seed,spin,offset:V()}}
function bubble(p,r,seed=rand(1,75),spin=rand(-2,2)){
  const b={p,r,child:false,collisionDent:0,parts:[lobe(r,seed,spin)],v:V(rand(-.019,.019),rand(-.015,.015),rand(-.008,.008)),
    drift:V(),phase:rand(0,60),angleSpeed:rand(-.13,.13),mode:'idle',age:0,cool:0,contact:V(0,0,1),
    axis:V(1,0,0),stretch:0,dent:0,dentV:0,hole:0,neck:0,bound:r*1.16}
  bubbles.push(b);return b
}
function remove(b){const i=bubbles.indexOf(b);if(i>=0)bubbles.splice(i,1)}
function resize(){
  const old=aspect,oldUnit=unit
  w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return
  aspect=w/h;unit=Math.min(1,aspect/.52)
  const frame=window.frameElement,footer=frame?.ownerDocument.querySelector('.experience-footer .step')
  bottom=footer ? .512-(footer.getBoundingClientRect().top-frame.getBoundingClientRect().top)/h : -.47
  if(old){
    for(const b of bubbles){
      b.p.x*=aspect/old
      const k=unit/oldUnit;b.r*=k
      for(const part of b.parts){part.r*=k;part.offset.multiplyScalar(k)}
      if(b.transition){b.transition.radius*=k;b.transition.targets.forEach(l=>{l.r*=k;l.offset.multiplyScalar(k)})}
    }
  }
  view.resize(w,h)
}
resize()
const composition=[
  [.34,.58,.238,.13],[.18,.27,.178,-.31],[.72,.31,.192,.015],
  [.57,.81,.137,-.26],[.87,.72,.162,.24],[.48,.18,.127,.34],[.082,.78,.131,.10]
]
for(const [x,y,r,z] of composition){
  const depth=1-z/2,radius=r*unit
  const px=clamp((x-.5)*aspect,-aspect/2+radius+.014,aspect/2-radius-.014)
  const py=clamp(bottom+y*(.49-bottom),bottom+radius+.012,.49-radius)
  bubble(V(px*depth,py*depth,z),radius*depth)
}

// Smooth, nonperiodic current knots. Inertia carries each bubble through their changes.
function breeze(t,seed){
  const i=Math.floor(t),u=smooth(t-i)
  const a=Math.sin((i+seed)*127.13)*43758.5453,b=Math.sin((i+1+seed)*127.13)*43758.5453
  return 2*((a-Math.floor(a))*(1-u)+(b-Math.floor(b))*u)-1
}
function planePoint(z,out){
  return out.set((pointer.x/w-.5)*aspect*(1-z/2),(.5-pointer.y/h)*(1-z/2),z)
}
function pick(){
  let best=null,nearest=-Infinity
  for(const b of bubbles){
    if(b.mode!=='idle'&&b.mode!=='recovery')continue
    delta.copy(planePoint(b.p.z,temp)).sub(b.p)
    const disc=b.r*b.r-delta.lengthSq()
    if(disc<0)continue
    delta.z=Math.sqrt(disc)
    const depth=b.p.z+delta.z
    if(depth>nearest){nearest=depth;best=b;projected.copy(delta).normalize()}
  }
  return best
}
function locate(e){
  const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
  if(pointer.inside){
    const dt=Math.max(12,e.timeStamp-(pointer.stamp??e.timeStamp))
    pointer.speed=Math.max(pointer.speed,Math.min(2,Math.hypot(x-pointer.x,y-pointer.y)/h*1000/dt))
  }
  Object.assign(pointer,{x,y,inside:x>=0&&x<w&&y>=0&&y<h,stamp:e.timeStamp})
}
canvas.addEventListener('pointerdown',e=>{
  if(gesture||e.button!==0)return
  locate(e);const b=pick();if(!b)return
  b.departing=false
  gesture={id:e.pointerId,b,depth:b.p.z,x:pointer.x,y:pointer.y,stamp:e.timeStamp,drag:false,merged:false,
    offset:b.p.clone().sub(planePoint(b.p.z,temp))}
  canvas.setPointerCapture(e.pointerId)
},options)
canvas.addEventListener('pointermove',e=>{
  if(gesture&&e.pointerId!==gesture.id)return
  locate(e)
  if(!pointer.inside){release();return}
  if(gesture&&Math.hypot(pointer.x-gesture.x,pointer.y-gesture.y)>5)gesture.drag=true
},options)
function release(e){
  if(!gesture||(e?.pointerId!=null&&e.pointerId!==gesture.id))return
  const g=gesture;gesture=null
  if(e?.type==='pointercancel'||e?.type==='lostpointercapture')pointer.inside=false
  if(canvas.hasPointerCapture(g.id))canvas.releasePointerCapture(g.id)
  if(e?.type==='pointerup'){
    locate(e)
    if(pointer.inside&&!g.drag&&e.timeStamp-g.stamp<460&&Math.hypot(pointer.x-g.x,pointer.y-g.y)<5&&pick()===g.b){
      g.b.contact.copy(projected);activate(g.b)
    }
    if(e.pointerType!=='mouse')pointer.inside=false
  }
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release,options)
canvas.addEventListener('pointerleave',()=>{pointer.inside=false;release()},options)
window.addEventListener('blur',()=>{pointer.inside=false;release()},options)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pointer.inside=false;pointer.speed=0;release()}
},options)
function activate(b){
  b.age=0
  const population=bubbles.reduce((n,q)=>n+(q.mode==='split'?q.parts.length:1),0)
  if(b.child||b.r<.075*unit||population>13||Math.random()<.75){
    b.mode='pop';b.dentV=.6
    return
  }
  const n=Math.min(3+Math.floor(Math.random()*3),17-population)
  const targets=[],weights=Array.from({length:n},()=>rand(.72,1.35)),sum=weights.reduce((a,c)=>a+c,0)
  const turn=rand(0,6.28),parent=b.parts[0]
  for(let i=0;i<n;i++){
    const angle=turn+i*2*Math.PI/n+rand(-.09,.09)
    const r=b.r*Math.cbrt(weights[i]/sum),l=lobe(r,parent.seed+rand(-1.8,1.8),parent.spin)
    l.offset.set(Math.cos(angle),Math.sin(angle),rand(-.32,.32)).multiplyScalar(b.r*(1.08/Math.sin(Math.PI/n)))
    targets.push(l)
  }
  b.transition={targets,radius:b.r,seed:parent.seed,spin:parent.spin}
  b.parts=targets.map(()=>lobe(b.r,parent.seed,parent.spin))
  b.mode='split'
}
function merge(a,b){
  const av=a.r**3,bv=b.r**3,weight=bv/(av+bv),radius=Math.cbrt(av+bv)
  // Begin the union on the held plane. Preserve both projected silhouettes
  // at first contact, then settle to the radius from their physical volumes.
  const projection=(2-a.p.z)/(2-b.p.z)
  const partner=V(b.p.x*projection,b.p.y*projection,a.p.z)
  const center=a.p.clone().lerp(partner,weight)
  const targets=[a,b].map(q=>{
    const l=lobe(q.r*(q===b?projection:1),q.parts[0].seed,q.parts[0].spin)
    l.offset.copy(q===b?partner:a.p).sub(center)
    return l
  })
  a.parts=targets.map(l=>({...l,offset:l.offset.clone()}))
  a.transition={targets,radius,seed:targets[0].seed*(1-weight)+targets[1].seed*weight,
    spin:targets[0].spin*(1-weight)+targets[1].spin*weight}
  a.child=a.child||b.child
  a.p.copy(center);a.v.lerp(b.v,weight);a.mode='merge';a.age=0
  gesture.merged=true;gesture.offset.copy(center).sub(planePoint(center.z,temp))
  remove(b)
}
function transitions(b){
  if(b.mode==='pop'){
    b.hole=smooth((b.age-.055)/.17)
    if(b.hole>0&&!b.shed){
      b.shed=true
      for(let i=0;i<7;i++){
        const n=V(rand(-1,1),rand(-1,1),rand(-1,1)).normalize()
        drops.push({p:b.p.clone().addScaledVector(n,b.r),v:n.multiplyScalar(rand(.035,.11)).add(b.v),age:0,life:rand(.22,.48)})
      }
    }
    if(b.hole>=1)remove(b)
    return
  }
  const tr=b.transition;if(!tr)return
  const split=b.mode==='split',t=smooth((b.age-(split?.095:.055))/(split?1.06:.91))
  const compression=split?.037*Math.sin(Math.PI*clamp(b.age/.19)):0
  const blend=split?t:1-t
  b.filmBlend=1-blend
  b.neck=tr.radius*.40*Math.sin(Math.PI*t)
  b.bound=0
  for(let i=0;i<b.parts.length;i++){
    const part=b.parts[i],target=tr.targets[i]
    part.offset.copy(target.offset).multiplyScalar(blend)
    part.r=tr.radius+(target.r-tr.radius)*blend
    part.r-=tr.radius*compression
    part.seed=target.seed;part.spin=target.spin
    b.bound=Math.max(b.bound,part.offset.length()+part.r*1.19+b.neck)
  }
  if(t<1)return
  if(split){
    remove(b)
    for(const l of tr.targets){
      const child=bubble(l.offset.clone().add(b.p),l.r,l.seed,l.spin)
      child.v.copy(b.v).addScaledVector(delta.copy(l.offset).normalize(),.046*unit)
      child.child=true;child.cool=.8;child.mode='recovery'
    }
  }else{
    b.r=tr.radius;b.parts=[lobe(b.r,tr.seed,tr.spin)];b.stretch=.052;b.cool=1.1;b.mode='recovery';b.bound=b.r*1.18
  }
  b.transition=null
}
// Resolve each genuine 3D contact once per substep. Only an approaching
// pair receives a rebound; persistent contact is relieved by a soft correction.
function collide(dt){
  for(let i=0;i<bubbles.length;i++)for(let j=i+1;j<bubbles.length;j++){
    const a=bubbles[i],b=bubbles[j]
    if(a.transition||b.transition||a.mode==='pop'||b.mode==='pop')continue
    if(gesture?.drag&&!gesture.merged&&(gesture.b===a||gesture.b===b)
        &&!a.cool&&!b.cool&&Math.cbrt(a.r**3+b.r**3)<=.31*unit)continue
    delta.copy(b.p).sub(a.p)
    const distance=delta.length(),overlap=a.r+b.r-distance
    if(overlap<=0||distance<.00001)continue
    delta.multiplyScalar(1/distance)
    const wa=b.r**3/(a.r**3+b.r**3),wb=1-wa
    const incoming=temp.copy(b.v).sub(a.v).dot(delta)
    const impulse=Math.max(0,-incoming)*1.43+Math.min(.25,overlap*3)*dt
    const relief=overlap*(-Math.expm1(-dt*12))
    a.v.addScaledVector(delta,-wa*impulse);b.v.addScaledVector(delta,wb*impulse)
    a.p.addScaledVector(delta,-wa*relief);b.p.addScaledVector(delta,wb*relief)
    for(const body of [a,b]){
      const compression=Math.min(.067,overlap/body.r*.45+Math.max(0,-incoming)*.30)
      if(compression>body.collisionDent){
        body.contact.copy(delta).multiplyScalar(body===a?1:-1)
        body.collisionDent=compression
      }
    }
  }
}

function advance(dt){
  time+=dt;pointer.speed*=Math.exp(-dt*5)
  collide(dt)
  // Iterate a snapshot because finished transitions can replace their lobes.
  for(const b of [...bubbles]){
    b.age+=dt;b.cool=Math.max(0,b.cool-dt)
    if(!b.cool&&b.mode==='recovery')b.mode='idle'
    const dragging=gesture?.b===b&&gesture.drag
    const zScale=1-b.p.z/2
    const pad=.012*zScale,upper=.5*zScale-pad,lower=bottom*zScale+pad
    let above=b.r,below=b.r
    for(const l of b.parts){
      above=Math.max(above,l.offset.y+l.r+b.neck*.25)
      below=Math.max(below,-l.offset.y+l.r+b.neck*.25)
    }
    const high=upper-above,low=lower+below
    const left=-aspect*.5*zScale+b.r+pad,right=-left
    const phase=time*.16+b.phase,lift=.015*unit/Math.sqrt(Math.max(.38,b.r/(.075*unit)))
    b.drift.set(breeze(phase,b.phase),breeze(phase*.87,b.phase+13),.32*breeze(phase*.66,b.phase+81)).multiplyScalar(lift)
    if(b.entrySide){
      // Carry an ordinary inward current through the edge. A full-radius
      // overlap with the side wall must never load its restoring spring.
      b.drift.x=-b.entrySide*(.007+.55*Math.abs(b.drift.x))
      if(b.p.x*b.entrySide<right-.035)b.entrySide=0
    }else b.drift.x+=2.6*(Math.max(0,left+.035-b.p.x)-Math.max(0,b.p.x-right+.035))
    b.drift.y+=5*(Math.max(0,low+.036-b.p.y)-Math.max(0,b.p.y-high+.036))
    b.drift.z+=.65*(Math.max(0,-.43-b.p.z)-Math.max(0,b.p.z-.43))
    if(dragging){
      planePoint(b.p.z,temp).add(gesture.offset)
      temp.y=clamp(temp.y,low,high);temp.x=clamp(temp.x,left,right)
      b.drift.addScaledVector(temp.sub(b.p),100)
    }else if(pointer.inside&&gesture?.b!==b){
      delta.copy(b.p).sub(planePoint(b.p.z,temp))
      const dist=delta.length(),reach=b.r+.065*unit
      if(dist>0&&dist<reach)b.drift.addScaledVector(delta,(.055+.038*pointer.speed)*smooth(1-dist/reach)/dist)
    }
    if(b.departing)b.drift.x=(b.p.x<0?-1:1)*.24
    b.v.addScaledVector(b.drift,dt).multiplyScalar(Math.exp(-dt*(dragging?15:.68)))
    b.p.addScaledVector(b.v,dt)
    if(gesture?.b===b){b.p.z=gesture.depth;b.v.z=0}
    if(low<=high)b.p.y=clamp(b.p.y,low,high)
    const goal=b.mode==='pop'?.10:b.collisionDent
    b.collisionDent*=Math.exp(-dt*14)
    b.dentV+=((goal-b.dent)*145-b.dentV*17)*dt;b.dent+=b.dentV*dt
    if(b.v.lengthSq()>.00001)b.axis.lerp(delta.copy(b.v).normalize(),1-Math.exp(-dt*7)).normalize()
    b.stretch*=Math.exp(-dt*4)
    if(!b.transition){b.parts[0].spin+=dt*b.angleSpeed;b.bound=b.r*1.18}
    transitions(b)
    if(b.departing&&Math.abs(b.p.x)>aspect*.5*(zScale+b.bound/2)+b.bound)remove(b)
  }
  if(gesture?.drag&&!gesture.merged){
    const a=gesture.b
    if(!a.cool&&!a.transition){
      for(const b of bubbles){
        if(b===a||b.cool||b.mode!=='idle'||b.departing||Math.cbrt(a.r**3+b.r**3)>.31*unit)continue
        const k=(2-a.p.z)/(2-b.p.z),dx=b.p.x*k-a.p.x,dy=b.p.y*k-a.p.y
        if(Math.hypot(dx,dy)>(a.r+b.r*k)*.985)continue
        a.contact.set(dx,dy,0).normalize();a.dent=.055
        merge(a,b)
        break
      }
    }
  }
  for(let i=drops.length-1;i>=0;i--){
    const d=drops[i];d.age+=dt;if(d.age>d.life){drops.splice(i,1);continue}
    d.p.addScaledVector(d.v,dt);d.v.y-=.095*dt
  }
  const primaries=bubbles.filter(b=>!b.child&&b.mode!=='pop'&&b.mode!=='split').length
  if(primaries>=6)nextBirth=time+2.8
  else if(time>nextBirth){
    const z=rand(-.34,.32),depth=1-z/2,r=rand(.127,.201)*unit*depth,side=Math.random()<.5?-1:1
    const b=bubble(V(side*(aspect*.5*depth+r*1.15),rand(bottom*depth+r,.5*depth-r),z),r)
    b.entrySide=side;b.v.x=-side*rand(.010,.019)*unit;nextBirth=time+3.4
  }
  // Retire only temporary offspring, by drifting fully out of view.
  for(const b of bubbles)if(b.child&&b.age>23&&!b.transition&&b!==gesture?.b)b.departing=true

}
function frame(now){
  const dt=Math.min(.055,Math.max(0,(now-(last||now))/1000));last=now
  const steps=Math.max(1,Math.ceil(dt/.018))
  for(let i=0;i<steps;i++)advance(dt/steps)
  view.draw(bubbles,time);view.droplets(drops);raf=requestAnimationFrame(frame)
}
const observer=new ResizeObserver(resize);observer.observe(canvas)
raf=requestAnimationFrame(frame)
window.addEventListener('pagehide',()=>{events.abort();cancelAnimationFrame(raf);observer.disconnect();view.dispose()},{once:true})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
