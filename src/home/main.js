import {mountPanels} from './panels.js'
import {wordmark,ribbon} from './art.js'

const home=document.querySelector('.home'),panels=mountPanels(document.body,home)
const logo=home.querySelector('[data-mark]')
const paintLogo=wordmark(logo)
const ribbons=[...document.querySelectorAll('[data-ribbon]')].map(canvas=>({canvas,draw:ribbon(canvas)}))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let tx=.5,ty=.5,x=.5,y=.5,hover=false,power=0,mx=0,my=0,dx=0,dy=0,last=-100
document.addEventListener('pointermove',e=>{
  if(panels.active||e.pointerType==='touch'){hover=false;return}
  dx=e.clientX/innerWidth-.5;dy=e.clientY/innerHeight-.5
  const r=logo.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
  hover=u>=0&&v>=0&&u<=1&&v<=1
  if(hover){tx=u;ty=v;if(power<.015){x=u;y=v}}
},{capture:true,passive:true})
document.addEventListener('pointerleave',()=>{hover=false})
window.addEventListener('blur',()=>{hover=false})
function paint(now){
  requestAnimationFrame(paint)
  if(now-last<31)return
  const k=1-Math.exp(-Math.min(100,now-last)/115)
  last=now
  if(panels.active){hover=false;dx=dy=0}
  power+=((hover?1:0)-power)*k;x+=(tx-x)*k;y+=(ty-y)*k
  mx+=(dx-mx)*k;my+=(dy-my)*k
  const time=reduced.matches?0:now*.001
  for(const {canvas,draw} of ribbons){
    const mode=canvas.dataset.ribbon
    if(mode!=='home'&&getComputedStyle(canvas.parentElement).visibility!=='visible')continue
    const crests=draw(time,mx,my,mode==='home'?logo.getBoundingClientRect():undefined)
    if(mode==='home')paintLogo(time,x,y,panels.active?0:power,crests)
  }
}
requestAnimationFrame(paint)
