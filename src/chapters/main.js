import * as T from 'three'
import {mountHeader} from '../main-red/header.js'
import {chapterSymbol} from '../main-red/wires.js'
import {chapters} from './icons.js'

const id=Number(location.pathname.slice('/RED/'.length).split('/')[0].slice(-2))-1
const chapter=chapters[id],page=document.querySelector('main'),nav=page.querySelector('.choices')
const {panels,paintHeader}=mountHeader(page)
document.title='RED '+String(id+1).padStart(2,'0')
const links=chapter.paths.map(path=>{
  const a=document.createElement('a')
  a.href='/RED/'+path+'/';a.setAttribute('aria-label',path.replaceAll('-',' ').toUpperCase())
  nav.append(a);return a
})
const renderer=new T.WebGLRenderer({canvas:page.querySelector('.field'),antialias:true})
renderer.setClearColor(0)
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,16000)
camera.position.z=6000

function sculpture(parts){
  const pivot=new T.Group(),body=new T.Group()
  for(const part of parts)body.add(part.group)
  const box=new T.Box3().setFromObject(body,true)
  body.position.sub(box.getCenter(new T.Vector3()))
  pivot.add(body);scene.add(pivot)
  return {pivot,parts,size:box.getSize(new T.Vector3())}
}
const emblem=sculpture([chapterSymbol(id)])
const icons=chapter.icons.map(make=>sculpture([].concat(make())))
function place(object,link,maxW,maxH,w,h){
  const rect=link.getBoundingClientRect()
  object.pivot.position.set(rect.x+rect.width/2-w/2,h/2-rect.y-rect.height/2,0)
  object.pivot.scale.setScalar(Math.min(maxW/object.size.x,maxH/object.size.y))
  for(const part of object.parts)part.mat.uniforms.viewport.value.set(w,h)
}
function resize(){
  const w=page.clientWidth,h=page.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false)
  Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});camera.updateProjectionMatrix()
  const unit=Math.min(w/1000,h/562)
  // The emblem uses one physical scale for all three original symbol meshes.
  const badge=page.querySelector('.chapter-back')
  place(emblem,badge,emblem.size.x*23.1*unit,emblem.size.y*23.1*unit,w,h)
  icons.forEach((icon,i)=>place(icon,links[i],183.6*unit,138.6*unit,w,h))
}
new ResizeObserver(resize).observe(page);resize()

let pointed=-1,focused=-1,active=-1,start=0,last=-100
const weights=icons.map(()=>({lamp:1,turn:0,oldLamp:1,oldTurn:0}))
const pointer=new T.Vector2(),smooth=new T.Vector2()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
links.forEach((a,i)=>{
  a.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')pointed=i})
  a.addEventListener('pointerleave',()=>{if(pointed===i)pointed=-1})
  a.addEventListener('focus',()=>{if(a.matches(':focus-visible'))focused=i})
  a.addEventListener('blur',()=>{if(focused===i)focused=-1})
})
document.addEventListener('pointermove',e=>{if(!panels.active)pointer.set(e.clientX/innerWidth-.5,.5-e.clientY/innerHeight)},{passive:true})
window.addEventListener('blur',()=>{pointed=focused=-1;pointer.set(0,0)})
function render(now){
  requestAnimationFrame(render)
  if(now-last<30)return
  const dt=Math.min(100,now-last);last=now
  if(panels.active){pointed=focused=-1;pointer.set(0,0)}
  const target=pointed>=0?pointed:focused
  if(active!==target){
    for(const s of weights){s.oldLamp=s.lamp;s.oldTurn=s.turn}
    active=target;start=now
  }
  const k=reduced.matches?1:T.MathUtils.smoothstep(now-start,0,390)
  const t=reduced.matches?0:now*.001
  for(let i=0;i<3;i++){
    const icon=icons[i],s=weights[i]
    s.lamp=T.MathUtils.lerp(s.oldLamp,active===-1||active===i?1:0,k)
    s.turn=T.MathUtils.lerp(s.oldTurn,active===i?1:0,k)
    icon.pivot.rotation.y=s.turn*.39*Math.sin(t*.832+.4*i)
    for(const {mat} of icon.parts){mat.uniforms.illum.value=s.lamp;mat.uniforms.clock.value=t}
  }
  renderer.render(scene,camera)
  smooth.lerp(pointer,1-Math.exp(-dt/240));paintHeader(t,smooth)
}
requestAnimationFrame(render)
