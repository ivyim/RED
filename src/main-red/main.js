import * as T from 'three'
import {symbols} from './wires.js'
import {mountHeader} from './header.js'
const page=document.querySelector('main'),{panels,paintHeader}=mountHeader(page)
const links=[...page.querySelectorAll('.symbols a')]
const canvas=page.querySelector('.field')
const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true})
renderer.setClearColor(0)
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,16000)
camera.position.z=6000
const objects=symbols()
scene.add(...objects.map(o=>o.group))
const responses=objects.map(()=>({light:1,hover:0,fromLight:1,fromHover:0}))
let unit=1,active=-1,started=0,pointed=-1,focused=-1,last=0
const pointer=new T.Vector2(),smooth=new T.Vector2()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')

function resize(){
  const w=page.clientWidth,h=page.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(w,h,false)
  Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2})
  camera.updateProjectionMatrix()
  unit=.9*Math.min(w*(w<h?.116:.086),h*.16)
  objects.forEach(({group,mat},i)=>{
    const r=links[i].getBoundingClientRect()
    group.position.x=r.left+r.width/2-w/2
    mat.uniforms.viewport.value.set(w,h)
  })
}
new ResizeObserver(resize).observe(page);resize()

function change(index,now){
  if(active===index)return
  responses.forEach(s=>{s.fromLight=s.light;s.fromHover=s.hover})
  active=index;started=now
}
links.forEach((link,i)=>{
  link.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')pointed=i})
  link.addEventListener('pointerleave',()=>{if(pointed===i)pointed=-1})
  link.addEventListener('focus',()=>{if(link.matches(':focus-visible'))focused=i})
  link.addEventListener('blur',()=>{if(focused===i)focused=-1})
})
document.addEventListener('pointermove',e=>{
  if(!panels.active)pointer.set(e.clientX/innerWidth-.5,.5-e.clientY/innerHeight)
},{passive:true})
window.addEventListener('blur',()=>{pointed=focused=-1;pointer.set(0,0)})

function render(now){
  requestAnimationFrame(render)
  if(now-last<30)return
  const dt=Math.min(100,now-last);last=now
  if(panels.active){pointed=focused=-1;pointer.set(0,0)}
  change(pointed>=0?pointed:focused,now)
  let k=reduced.matches?1:Math.min(1,(now-started)/390)
  k=k*k*(3-2*k)
  const t=reduced.matches?0:now*.001
  smooth.lerp(pointer,1-Math.exp(-dt/240))
  objects.forEach(({group,mat},i)=>{
    const s=responses[i],target=active===i?1:0
    s.hover=T.MathUtils.lerp(s.fromHover,target,k)
    s.light=T.MathUtils.lerp(s.fromLight,active===-1||target?1:0,k)
    group.visible=s.light>0
    group.scale.setScalar(unit*(1+.09*s.hover))
    group.rotation.y=T.MathUtils.lerp(.32*Math.sin(t*.247+i*.83),.39*Math.sin(t*.832+.4*i),s.hover)
    group.rotation.x=.063*Math.sin(t*.273+i)*(1-.65*s.hover)
    mat.uniforms.clock.value=t;mat.uniforms.opacity.value=s.light;mat.uniforms.accent.value=s.hover
  })
  renderer.render(scene,camera)
  paintHeader(t,smooth)
}
requestAnimationFrame(render)
