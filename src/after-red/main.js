import {mountHeader} from '../main-red/header.js'

const page=document.querySelector('.after-red')
const envelope=page.querySelector('.envelope'), letter=envelope.querySelector('.letter')
const seal=envelope.querySelector('.seal'), hinge=envelope.querySelector('.hinge'), take=letter.querySelector('.take')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const {paintHeader,panels}=mountHeader(page)
const aim={x:0,y:0}, smooth={x:0,y:0}
document.addEventListener('pointermove',event=>{
  aim.x=event.clientX/innerWidth-.5
  aim.y=event.clientY/innerHeight-.5
},{passive:true})
let previous=-100
function render(now){
  requestAnimationFrame(render)
  if(now-previous<32)return
  const mix=1-Math.exp(-(now-previous)/240)
  previous=now
  for(const axis of ['x','y'])smooth[axis]+=((panels.active?0:aim[axis])-smooth[axis])*mix
  paintHeader(reduced.matches?0:now*.001,smooth)
}
requestAnimationFrame(render)

const motion=(element,frames,ms)=>element.animate(frames,{
  duration:reduced.matches?0:ms,easing:'cubic-bezier(.42,0,.2,1)'
}).finished
// Typeset once at a fixed measure; scale the complete sheet as a single object.
function sizePaper(){
  envelope.style.setProperty('--insert-scale',envelope.clientWidth*.83/letter.offsetWidth)
  envelope.style.setProperty('--read-scale',Math.min(innerWidth*.85,innerHeight*.55,490)/letter.offsetWidth)
}
new ResizeObserver(sizePaper).observe(page)
sizePaper()
let state='sealed'
page.querySelector('.envelope-target').addEventListener('pointerenter',()=>{
  if(state!=='sealed')return
  envelope.getAnimations().forEach(animation=>animation.cancel())
  envelope.animate([0,-1.6,1.1,-.45,0].map(a=>({transform:'rotate('+a+'deg)'})),{duration:reduced.matches?0:860,easing:'cubic-bezier(.42,0,.2,1)'})
})

seal.addEventListener('click',async()=>{
  if(state!=='sealed')return
  state='opening'
  seal.disabled=true
  await motion(seal,[{opacity:1},{opacity:0}],320)
  seal.hidden=true
  await motion(hinge,[{transform:'perspective(1100px) rotateX(0deg)'},{transform:'perspective(1100px) rotateX(180deg)'}],1150)
  envelope.classList.add('unsealed')
  await motion(letter,[{top:'calc(var(--insert-half) + 43%)'},{top:'var(--insert-half)'}],500)
  state='open'
  letter.inert=false
  if(!panels.active)take.focus({preventScroll:true})
})

take.addEventListener('click',async()=>{
  if(state!=='open')return
  state='extracting'
  take.disabled=true
  const paper=letter.getBoundingClientRect()
  const clearance=page.querySelector('.mast').getBoundingClientRect().bottom+8
  const lift=Math.max(0,Math.min(paper.height, paper.top-clearance))
  const drop=Math.max(0,paper.bottom-lift-hinge.getBoundingClientRect().top+4)
  const raised='calc(var(--insert-half) - '+lift+'px)'
  const shells=[...envelope.querySelectorAll('.shell')]
  const slide=[{translate:'0 0px'},{translate:'0 '+drop+'px'}]
  // Move the opaque pocket and its exterior together until the sheet clears the flap.
  const exterior=envelope.animate([{'--pocket-drop':'0px'},{'--pocket-drop':drop+'px'}],{
    duration:reduced.matches?0:790,easing:'cubic-bezier(.42,0,.2,1)'
  })
  await Promise.all([exterior.finished,motion(letter,[{top:'var(--insert-half)'},{top:raised}],790),
    ...shells.map(el=>motion(el,slide,790))])
  envelope.style.setProperty('--pocket-drop',drop+'px')
  letter.style.top=raised
  shells.forEach(el=>el.style.translate='0 '+drop+'px')
  await Promise.all(shells.map(el=>motion(el,[{opacity:1},{opacity:0}],160)))
  envelope.classList.add('read')
  page.classList.add('reading')
  letter.style.removeProperty('top')
  await motion(letter,[{top:raised,transform:'translate(-50%,-50%) scale(var(--insert-scale))'},
    {top:'var(--reading-center)',transform:'translate(-50%,-50%) scale(var(--read-scale))'}],740)
  state='reading'
})

page.querySelector('.field').addEventListener('click',event=>{
  if(state!=='reading'||letter.contains(event.target))return
  state='sealed'
  letter.querySelectorAll('.kiss').forEach(mark=>mark.remove())
  envelope.style.removeProperty('--pocket-drop')
  envelope.querySelectorAll('.shell').forEach(el=>el.style.removeProperty('translate'))
  letter.inert=true
  envelope.classList.remove('unsealed','read')
  page.classList.remove('reading')
  take.disabled=false
  seal.hidden=false
  seal.disabled=false
})

// Remove the neutral paper component while retaining each pixel's pigment density.
async function lipstick(){
  const photo=new Image()
  photo.src='/RED/assets/kiss-mark.png'
  await photo.decode()
  const canvas=document.createElement('canvas')
  canvas.width=photo.naturalWidth;canvas.height=photo.naturalHeight
  const ctx=canvas.getContext('2d')
  ctx.drawImage(photo,0,0)
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  let left=canvas.width,right=0,top=canvas.height,bottom=0
  for(let i=0;i<pixels.data.length;i+=4){
    const [r,g,b]=[pixels.data[i],pixels.data[i+1],pixels.data[i+2]]
    const coverage=1-Math.min(g,b)/255
    if(r<=Math.min(g,b)+3 || !coverage){pixels.data[i+3]=0;continue}
    for(let c=0;c<3;c++)pixels.data[i+c]=255-(255-pixels.data[i+c])/coverage
    pixels.data[i+3]*=coverage
    if(pixels.data[i+3]>3){
      const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width)
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
    }
  }
  ctx.putImageData(pixels,0,0)
  const cut=document.createElement('canvas')
  cut.width=right-left+1;cut.height=bottom-top+1
  cut.getContext('2d').drawImage(canvas,-left,-top)
  return new Promise(resolve=>cut.toBlob(blob=>resolve(URL.createObjectURL(blob))))
}
const stamp=lipstick()
let lastAngle=0
letter.addEventListener('click',async event=>{
  if(state!=='reading')return
  const box=letter.getBoundingClientRect(),mark=new Image()
  mark.alt='';mark.className='kiss';mark.draggable=false
  mark.style.left=(event.clientX-box.left)/box.width*100+'%'
  mark.style.top=(event.clientY-box.top)/box.height*100+'%'
  let angle
  do{angle=(7+Math.random()*26)*(Math.random()<.5?-1:1)}while(Math.abs(angle-lastAngle)<10)
  lastAngle=angle
  mark.style.transform='translate(-50%,-50%) rotate('+angle+'deg)'
  letter.append(mark)
  mark.src=await stamp
})
