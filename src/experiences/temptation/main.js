import {catchPlan,caughtPosition,recoil} from './damage.js'
import {sparkleSequence,drawSparkles} from './sparkles.js'
import {Sound} from '../red03/audio.js'
import {prepareReels,drawReel,order,windows} from './reels.js'

const width=840,height=472.5,px=591,py=237,bx=608.5,by=94.5
const handle=new Path2D('M584 225L596 117 A26.7 26.7 0 1 1 613.8 121 L599 230 Z')
const hub=new Path2D('M562 208Q568 202 579 207L584 223Q600 220 608 227Q614 243 608 262L585 268Q579 281 566 279Z')
const smooth=x=>x*x*(3-2*x)
function drumProgress(t){
  // Integrate an accelerating clutch, a free run, then a slowing flywheel.
  const a=.13,b=.35,total=a/2+(b-a)+(1-b)/2
  const ramp=u=>u*u*u*(1-.5*u)
  if(t<a)return a*ramp(t/a)/total
  if(t<b)return (a/2+t-a)/total
  return 1-(1-b)*ramp((1-t)/(1-b))/total
}
function pressure(ctx,x,y,r,intensity){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba(255,124,47,'+intensity+')');g.addColorStop(.20,'rgba(254,47,15,'+(intensity*.72)+')')
  g.addColorStop(.57,'rgba(219,0,10,'+(intensity*.24)+')');g.addColorStop(1,'rgba(180,0,0,0)')
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
// Traced highlights on the upper arch, reel bezel and lower lacquer shoulder.
const tracks=[
  [294,90,305,24,504,21,525,91],
  [288,266,282,126,287,128,417,129],
  [421,292,524,294,527,285,522,170],
  [268,307,334,310,492,306,546,305]
]
function highlights(ctx,t,power){
  for(const [i,p] of tracks.entries()){
    const u=(t*(.30+.035*i)+i*.27)%1,v=1-u
    const x=v**3*p[0]+3*v*v*u*p[2]+3*v*u*u*p[4]+u**3*p[6]
    const y=v**3*p[1]+3*v*v*u*p[3]+3*v*u*u*p[5]+u**3*p[7]
    const gain=power*Math.sin(Math.PI*u)**2
    const g=ctx.createRadialGradient(x,y,0,x,y,25)
    g.addColorStop(0,'rgba(255,231,202,'+gain+')');g.addColorStop(.18,'rgba(255,147,118,'+gain*.88+')')
    g.addColorStop(1,'rgba(215,14,18,0)')
    ctx.strokeStyle=g;ctx.lineWidth=i===3?1.65:2
    ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.bezierCurveTo(...p.slice(2));ctx.stroke()
    const sparkle=gain*Math.exp(-((u-.53)**2)/.0015)
    if(i<3&&sparkle>.04){
      ctx.save();ctx.translate(x,y);ctx.rotate(-.20+i*.08)
      ctx.fillStyle='rgba(255,229,203,'+sparkle+')'
      ctx.beginPath();ctx.moveTo(-7*sparkle,0);ctx.lineTo(-.55,-.5);ctx.lineTo(0,-4*sparkle)
      ctx.lineTo(.55,-.5);ctx.lineTo(7*sparkle,0);ctx.lineTo(.55,.5);ctx.lineTo(0,4*sparkle);ctx.lineTo(-.55,.5);ctx.closePath();ctx.fill();ctx.restore()
    }
  }
}
export async function mount(canvas,signal){
  const photo=new Image();photo.src='/RED/references/temptation.jpg';await photo.decode()
  const assets=prepareReels(photo),sound=new Sound(),ctx=canvas.getContext('2d')
  const scale=photo.naturalWidth/width
  const body=document.createElement('canvas');body.width=photo.naturalWidth;body.height=photo.naturalHeight
  const paint=body.getContext('2d');paint.drawImage(photo,0,0)
  paint.scale(scale,scale);paint.save();paint.clip(handle);paint.fillStyle='#000';paint.fillRect(550,57,130,178);paint.restore()
  // Clear the original silhouette's antialiased edge; the pivot is restored after drawing the lever.
  paint.strokeStyle='#000';paint.lineWidth=3;paint.stroke(handle)
  const ball=document.createElement('canvas');ball.width=ball.height=Math.ceil(56*scale)
  const head=ball.getContext('2d');head.scale(scale,scale);head.beginPath();head.arc(28,28,26.5,0,2*Math.PI);head.clip()
  head.drawImage(photo,-bx+28,-by+28,width,height)
  const shaft=document.createElement('canvas');shaft.width=32*scale;shaft.height=152*scale
  const rod=shaft.getContext('2d'),L=Math.hypot(bx-px,by-py)
  rod.scale(scale,scale);rod.translate(16,150);rod.rotate(-Math.atan2(bx-px,py-by))
  rod.translate(-px,-py);rod.clip(new Path2D('M581 234L596.6 117L613.5 119L599 235Z'));rod.drawImage(photo,0,0,width,height)
  let zoom,ox,oy,dpr,frame=0,spin=null,completed=0,celebration=null,motor=null,lastLight=0
  let attempt=null
  const values=[0,0,0],last=[...values],speed=[0,0,0]
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    dpr=Math.min(devicePixelRatio,2);canvas.width=w*dpr;canvas.height=h*dpr
    zoom=Math.min(w*.78/402,h*.73/400)
    const outer=window.frameElement,viewport=outer?.ownerDocument.documentElement
    const symbol=outer?.ownerDocument.querySelector('.chapter-mark')?.getBoundingClientRect()
    const title=outer?.ownerDocument.querySelector('.experience-footer h1')?.getBoundingClientRect()
    // The infinity silhouette ends at 67% of its square orthographic canvas.
    const center=symbol&&title?(symbol.top+.67*symbol.height+title.top)/2-outer.getBoundingClientRect().top:h*.5
    ox=(viewport?viewport.clientWidth/2-outer.getBoundingClientRect().left:w/2)-(windows[0].x+windows[2].x+windows[2].w)*.5*zoom
    oy=center-(37+429)*.5*zoom
    draw(performance.now())
  }
  function lever(t){
    const a=t<.23?1.65*smooth(t/.23):t<.55?1.65*(1-smooth((t-.23)/.32)):0
    const z=Math.sin(a),perspective=1+.13*z
    const hx=px+(bx-px+31*z)*perspective,hy=py+(by-py)*Math.cos(a)*perspective
    ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(hx-px,py-hy))
    const len=Math.hypot(hx-px,hy-py)
    ctx.drawImage(shaft,-16,-len*150/L,32,len*152/L);ctx.restore()
    ctx.drawImage(ball,hx-28*perspective,hy-28*perspective,56*perspective,56*perspective)
    ctx.save();ctx.clip(hub);ctx.drawImage(photo,0,0,width,height);ctx.restore()
  }
  function motorStart(){
    const c=sound.context,src=sound.noise(1.87),filter=c.createBiquadFilter(),amp=c.createGain()
    filter.type='bandpass';filter.frequency.value=520;filter.Q.value=.8
    amp.gain.setValueAtTime(.0001,c.currentTime);amp.gain.linearRampToValueAtTime(.085,c.currentTime+.13)
    src.connect(filter);filter.connect(amp);amp.connect(sound.output);src.start()
    motor={src,filter,amp}
  }
  function stopMotor(){
    if(!motor)return
    motor.src.stop();motor.src.disconnect();motor.filter.disconnect();motor.amp.disconnect();motor=null
  }
  function draw(now){
    if(!zoom)return
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.clientWidth,canvas.clientHeight)
    ctx.translate(ox,oy);ctx.scale(zoom,zoom)
    const action=spin||attempt
    const elapsed=action?Math.max(0,(now-action.time)/1000):0
    if(spin?.stage>=4){
      const contact=spin.reels[1].plan.catches.at(-1)
      const t=(elapsed-contact.start)/.096
      if(t>0&&t<1)ctx.translate(0,.42*Math.sin(2*Math.PI*t)*(1-t)**2)
    }
    if(attempt){
      for(let i=0;i<3;i++)values[i]=attempt.rest[i]+recoil(elapsed,i,attempt.phases[i])
      if(elapsed>=1)attempt=null
    }
    if(spin){
      let moving=0
      spin.reels.forEach((r,i)=>{
        const t=Math.max(0,Math.min(1,elapsed/r.duration))
        let q=r.plan?caughtPosition(r,elapsed,drumProgress):r.from+(r.to-r.from)*drumProgress(t)
        if(t===1){
          const age=elapsed-r.duration
          q+=spin.stage===6?recoil(age+.053*i,i,i*.9):.046*Math.sin(age*55)*Math.exp(-age*26)
          if(!r.stopped){r.stopped=true;sound.hit([1360+i*140,360,89],.082,.15)}
        }else moving++
        values[i]=q;speed[i]=(q-last[i])/Math.max(.001,(now-spin.last)/1000);last[i]=q
      })
      spin.last=now
      const c=sound.context
      if(motor){motor.filter.frequency.setTargetAtTime(180+moving*140,c.currentTime,.1);motor.amp.gain.setTargetAtTime(moving*.024,c.currentTime,.08)}
      if(moving&&elapsed>spin.tooth){
        sound.hit([330+moving*57,890],.023,.027);spin.tooth=elapsed+.04+(3-moving)*.019+Math.random()*.015
      }
      const motion=Math.min(1,Math.max(...speed.map(Math.abs))/16)
      lastLight=smooth(Math.min(1,elapsed/.20))*(.55+.45*motion)*smooth(Math.min(1,Math.max(0,(3.24-elapsed)/.34)))
      if(elapsed>=3.25){
        spin.reels.forEach((r,i)=>{values[i]=((r.to%order.length)+order.length)%order.length;speed[i]=0})
        completed++
        if(completed===2)celebration={time:now,marks:sparkleSequence(true,tracks)}
        spin=null;lastLight=0;stopMotor()
      }
    }
    ctx.drawImage(completed||spin?body:photo,0,0,width,height)
    for(let i=0;i<3;i++)drawReel(ctx,assets,i,values[i],speed[i])
    if(completed||spin)lever(elapsed)
    const age=celebration?(now-celebration.time)/1000:0
    if(age>=2.45)celebration=null
    if(celebration)lastLight=smooth(Math.min(1,age/.12))*smooth(Math.min(1,(2.45-age)/1.4))
    else if(!spin)lastLight=0
    const lightTime=celebration?3.25+age:elapsed
    if(lastLight){
      ctx.save();ctx.globalCompositeOperation='screen'
      for(const [i,x] of [288,529].entries()){
        const beat=.54+.46*Math.cos(5.2*lightTime+Math.PI*i)
        pressure(ctx,x,109,celebration?32:24,lastLight*(.42+.54*beat))
      }
      for(let i=0;i<11;i++){
        const chase=(.5+.5*Math.cos(lightTime*7.4-i*.92))**2
        const x=306+i*19.7
        pressure(ctx,x,320,13,lastLight*(.23+.77*chase))
        pressure(ctx,x,326,6,lastLight*.29*chase)
      }
      highlights(ctx,lightTime,lastLight)
      if(celebration)highlights(ctx,lightTime+.91,lastLight*.85)
      ctx.restore()
    }
    if(spin)drawSparkles(ctx,spin.marks,elapsed)
    if(celebration)drawSparkles(ctx,celebration.marks,age)
  }
  function tick(now){frame=0;draw(now);if(spin||attempt||celebration)frame=requestAnimationFrame(tick)}
  canvas.addEventListener('click',e=>{
    if(spin||attempt||e.button!==0)return
    ctx.save();ctx.setTransform(1,0,0,1,0,0)
    const inside=ctx.isPointInPath(handle,(e.clientX-ox)/zoom,(e.clientY-oy)/zoom)
    ctx.restore();if(!inside)return
    if(completed===6){
      attempt={time:performance.now(),rest:[...values],phases:values.map(()=>Math.random()*1.2)}
      if(!frame)frame=requestAnimationFrame(tick)
      return
    }
    if(sound.activate()){sound.hit([107,681,1900],.15,.18);motorStart()}
    const now=performance.now()
    const stage=completed+1
    const jackpot=stage===2
    const results=values.map(()=>Math.floor(Math.random()*order.length))
    if(jackpot)results.fill(order.indexOf('7'))
    else if(results.every(i=>order[i]==='7'))results[Math.floor(Math.random()*3)]=order.indexOf('cherries')
    celebration=null
    spin={stage,time:now,last:now-16,tooth:.08,marks:sparkleSequence(false,tracks),reels:values.map((v,i)=>{
      const result=results[i]+(stage===6?[.13,-.19,.08][i]:0)
      const duration=stage===6?1.72+i*.29:1.65+i*.63
      const plan=stage>=3?catchPlan(stage,i,duration):null
      // Decreasing strip coordinates carry the printed faces downward.
      const turns=stage>=5?1:2
      const to=plan?result-(turns+(result>=v?1:0))*order.length:(3+i)*order.length+result
      last[i]=v
      return {from:v,to,duration,plan,stopped:false}
    })}
    if(!frame)frame=requestAnimationFrame(tick)
  },{signal})
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();stopMotor();sound.close()}
}
