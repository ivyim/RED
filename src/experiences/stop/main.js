import * as T from 'three'
import {makeSculpture,distance} from './sculpture.js'
import {warningField} from './warnings.js'
import {bindControls} from './controls.js'

async function mountStop(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setClearColor(0,0)
  const warnings=warningField(canvas,setUrgent)
  const photo=await new T.TextureLoader().loadAsync('/RED/references/stop.jpg')
  photo.colorSpace=T.SRGBColorSpace
  photo.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  const {root,plates,setLamp,updateLampPosition}=makeSculpture(photo)
  const scene=new T.Scene()
  scene.add(root,new T.HemisphereLight(0xfff3ec,0x332526,1.2))
  const key=new T.DirectionalLight(0xffeee2,2)
  key.position.set(-2,3,4);scene.add(key)
  const camera=new T.PerspectiveCamera(30,1,10,5000)
  camera.position.z=distance
  const draw=()=>{updateLampPosition();renderer.render(scene,camera)}
  function resize(){
    warnings.resize()
    const w=canvas.clientWidth,h=canvas.clientHeight
    camera.aspect=w/h
    const height=Math.max(1220,1220/camera.aspect)
    camera.fov=2*T.MathUtils.radToDeg(Math.atan(height/(2*distance)))
    const viewportHeight=window.frameElement?.ownerDocument.documentElement.clientHeight??h
    camera.setViewOffset(w,h,0,.07*viewportHeight,w,h)
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.setSize(w,h,false)
    draw()
  }
  resize()
  let on=true,urgent=false
  const regularCycles=()=>4+Math.floor(Math.random()*7)
  let remaining=regularCycles(),quickSteps=0
  function switchLamp(){
    on=!on
    setLamp(on);draw()
    if(urgent){
      blink=setTimeout(switchLamp,pulseDuration())
      return
    }
    if(on&&!quickSteps&&--remaining===0){
      quickSteps=3 // Short on, off, on; then the usual dark interval.
      remaining=regularCycles()
    }
    const delay=quickSteps?140:800
    if(quickSteps)quickSteps--
    blink=setTimeout(switchLamp,delay)
  }
  let blink=setTimeout(switchLamp,800)
  function pulseDuration(){
    return on?180+Math.random()*110:230+Math.random()*190
  }
  function setUrgent(active){
    if(urgent===active)return
    clearTimeout(blink)
    urgent=active
    quickSteps=0
    on=true
    setLamp(on);draw()
    blink=setTimeout(switchLamp,urgent?pulseDuration():800)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  function pick(e){
    const rect=canvas.getBoundingClientRect()
    pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
    ray.setFromCamera(pointer,camera)
    return ray.intersectObject(root,true)[0]?.object.userData.plate??null
  }
  let selected=null
  function select(plate){
    selected=plate===selected?null:plate
    for(const p of plates)p.scale.setScalar(p===selected?1.5:1)
    if(selected)warnings.play(selected.name.split(',')[0].toUpperCase())
    else warnings.clear()
    draw()
  }
  const unbind=bindControls(canvas,root,pick,select,draw)
  return ()=>{
    clearTimeout(blink);observer.disconnect();unbind();warnings.dispose()
    const materials=new Set()
    root.traverse(o=>{
      if(!o.isMesh)return
      o.geometry.dispose()
      for(const m of [].concat(o.material))materials.add(m)
    })
    materials.forEach(m=>m.dispose());photo.dispose();renderer.dispose()
  }
}
const dispose=await mountStop(document.querySelector('canvas'))
window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()})
