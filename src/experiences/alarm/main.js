import * as T from 'three'
import {vertex,beamExposure,environment,beaconSurface} from './shaders.js'

const canvas=document.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
const loader=new T.TextureLoader()
const beacon=await loader.loadAsync('/RED/references/alarm.jpg')
// Trace the photographic silhouette once at source resolution, including the curved foot.
const cutout=document.createElement('canvas')
cutout.width=beacon.image.naturalWidth;cutout.height=beacon.image.naturalHeight
const ctx=cutout.getContext('2d')
ctx.scale(cutout.width/640,cutout.height/360)
const silhouette=new Path2D(`M320 24 C271 24 237 44 233 82 L229 208
 Q220 209 220 215 Q213 217 214 223 L214 240 Q214 243 217 245
 L216 256 Q209 258 208 264 L207 308 C207 331 431 333 433 308
 L432 264 Q431 259 423 256 L423 245 Q426 242 426 239 L426 222
 Q426 218 418 215 Q419 210 410 208 L406 82 C403 45 370 24 320 24 Z`)
ctx.clip(silhouette)
ctx.drawImage(beacon.image,0,0,640,360)
// Recover coverage only at the traced edge, where the JPG already blends
// into black. Keep interior shadows out of the matte calculation.
const pixels=ctx.getImageData(0,0,cutout.width,cutout.height)
const source=pixels.data.slice(),w=cutout.width
const step=Math.round(1.6*w/640)
const peak=i=>Math.max(source[i],source[i+1],source[i+2])
for(let y=Math.floor(20*cutout.height/360);y<Math.ceil(334*cutout.height/360);y++){
  for(let x=Math.floor(203*w/640);x<Math.ceil(438*w/640);x++){
    const i=4*(y*w+x)
    if(!source[i+3])continue
    const dx=source[i+4*step+3]-source[i-4*step+3]
    const dy=source[i+4*w*step+3]-source[i-4*w*step+3]
    const length=Math.hypot(dx,dy)
    if(!length)continue
    const inside=i+4*(Math.round(step*dx/length)+w*Math.round(step*dy/length))
    const reference=peak(inside),value=peak(i)
    if(reference<8||value>=reference)continue
    const coverage=value/reference
    pixels.data[i+3]=source[i+3]*coverage
    if(coverage>0)for(let c=0;c<3;c++)pixels.data[i+c]=source[i+c]/coverage
  }
}
ctx.putImageData(pixels,0,0)
const metal=new T.CanvasTexture(cutout)
metal.premultiplyAlpha=true
beacon.dispose()
const ages=new Float32Array(20).fill(-1)
const uniforms={
  beacon:{value:metal},aspect:{value:1},photoHeight:{value:.57},phase:{value:0},
  sweep:{value:0},charge:{value:0},decay:{value:0},exposure:{value:null},
  history:{value:null},ages:{value:ages},waveSpeed:{value:.35},safeY:{value:new T.Vector2()}
}
function pass(fragmentShader){
  return new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false})
}
const beam=pass(beamExposure),surround=pass(environment),lamp=pass(beaconSurface)
lamp.transparent=true
renderer.autoClear=false
const scene=new T.Scene(),camera=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),beam)
quad.frustumCulled=false
scene.add(quad)
const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
const buffers=Array.from({length:2},()=>new T.WebGLRenderTarget(1,1,{
  type,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false
}))
function resize(){
  const w=innerWidth,h=innerHeight,aspect=w/h
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3200000/(w*h))))
  renderer.setSize(w,h,false)
  const scale=Math.min(1,880/Math.max(w,h))
  for(const buffer of buffers){
    buffer.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)))
    renderer.setRenderTarget(buffer);renderer.clear()
  }
  renderer.setRenderTarget(null)
  uniforms.aspect.value=aspect
  uniforms.photoHeight.value=.75*Math.min(.58,1.42*aspect)
  uniforms.waveSpeed.value=Math.hypot(.5*aspect,.5)/3.0
  const frame=window.frameElement,top=frame?.getBoundingClientRect().top??0
  const header=frame?.ownerDocument.querySelector('.mast')?.getBoundingClientRect()
  const footer=frame?.ownerDocument.querySelector('.experience-footer .step')?.getBoundingClientRect()
  uniforms.safeY.value.set(footer?1-(footer.top-top)/h:0,header?1-(header.bottom-top)/h:1)
}
const events=new AbortController(),options={signal:events.signal}
addEventListener('resize',resize,options)
resize()
let held=null,nextWave=0,slot=0,clock=0
const hit=cutout.getContext('2d')
canvas.addEventListener('pointerdown',event=>{
  if(held!==null||event.button!==0)return
  const rect=canvas.getBoundingClientRect(),height=rect.height*uniforms.photoHeight.value
  const x=((event.clientX-rect.left-rect.width/2)/(height*16/9)+.5)*cutout.width
  const y=((event.clientY-rect.top-rect.height/2)/height+.5)*cutout.height
  if(!hit.isPointInPath(silhouette,x,y))return
  held=event.pointerId
  canvas.setPointerCapture(held)
  nextWave=clock
},options)
function release(event){
  if(held===null||(event.pointerId!=null&&event.pointerId!==held))return
  const id=held
  held=null
  if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release,options)
window.addEventListener('blur',release,options)
document.addEventListener('visibilitychange',event=>{if(document.hidden)release(event)},options)

let last=performance.now(),speed=1,charge=0,current=0
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.1,Math.max(0,(now-last)*.001))
  last=now;clock+=dt
  const active=held!==null
  speed+=((active?6:1)-speed)*(-Math.expm1(-dt*(active?4.6:2.8)))
  charge+=((active?1:0)-charge)*(-Math.expm1(-dt*(active?1.55:3.1)))
  const sweep=4.752*speed*dt
  uniforms.phase.value=(uniforms.phase.value+sweep)%(2*Math.PI)
  uniforms.sweep.value=sweep
  uniforms.charge.value=charge
  uniforms.decay.value=charge>.001?Math.exp(-dt/.31):0
  for(let i=0;i<ages.length;i++)if(ages[i]>=0){
    ages[i]+=dt
    if(ages[i]>=3.4)ages[i]=-1
  }
  if(active&&clock>=nextWave){
    ages[slot]=clock-nextWave
    slot=(slot+1)%ages.length
    nextWave+=.18+Math.random()*.04
  }
  uniforms.history.value=buffers[current].texture
  current=1-current
  renderer.setRenderTarget(buffers[current])
  quad.material=beam;renderer.render(scene,camera)
  uniforms.exposure.value=buffers[current].texture
  renderer.setRenderTarget(null)
  quad.material=surround;renderer.render(scene,camera)
  quad.material=lamp;renderer.render(scene,camera)
})
window.addEventListener('pagehide',event=>{
  if(event.persisted){release(event);return}
  events.abort();renderer.setAnimationLoop(null)
  for(const resource of [...buffers,beam,surround,lamp,quad.geometry,metal,renderer])resource.dispose()
},{signal:events.signal})
