import {magneticField} from './dynamics.js'
import {pigmentRenderer} from './render.js'

export function mountMagnetism(canvas){
  const field=magneticField(), view=pigmentRenderer(canvas)
  const cursor={x:0,y:0,active:false,held:false}
  const events=new AbortController()
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal})
  let pointer=null,frame=0,last=0
  function point(e){
    const bounds=canvas.getBoundingClientRect()
    cursor.x=(e.clientX-bounds.left)/bounds.width-.5
    cursor.y=.5-(e.clientY-bounds.top)/bounds.height
    cursor.active=true
  }
  function release(){
    pointer=null;cursor.held=false;cursor.active=false
  }
  on(canvas,'pointermove',e=>{if(pointer===null||pointer===e.pointerId)point(e)})
  on(canvas,'pointerdown',e=>{
    if(pointer!==null||e.button!==0)return
    point(e);pointer=e.pointerId;canvas.setPointerCapture(pointer);cursor.held=true
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    on(canvas,event,e=>{if(e.pointerId===pointer)release()})
  on(canvas,'pointerleave',()=>{if(pointer===null)cursor.active=false})
  on(window,'blur',release)
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(w&&h)view.resize(w,h)
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  function draw(now){
    field.step(Math.min((now-last)/1000,.04),cursor);last=now
    view.render(field.state);frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();events.abort();view.dispose()}
}
const dispose=mountMagnetism(document.querySelector('canvas'))
window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()})
