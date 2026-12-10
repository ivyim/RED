import {Sound} from '../red03/audio.js'

const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
const random=(l,h)=>l+Math.random()*(h-l)
function interference(sound){
  const c=sound.activate(),sources=[],gains=[],filters=[]
  for(const [i,freq] of [115,610,1950].entries()){
    const src=sound.noise(2.6+i*.31),filter=c.createBiquadFilter(),amp=c.createGain()
    filter.type='bandpass';filter.Q.value=1.4+i*.9;filter.frequency.value=freq;amp.gain.value=.012
    src.connect(filter);filter.connect(amp);amp.connect(sound.output);src.start()
    sources.push(src);filters.push(filter);gains.push(amp)
  }
  let next=0
  return {
    update(){
      const t=c.currentTime
      if(t<next)return
      next=t+random(.055,.19)
      filters.forEach((filter,i)=>{
        filter.frequency.exponentialRampToValueAtTime(random(100,280)*(1+4*i),next)
        gains[i].gain.linearRampToValueAtTime(random(.035,.17),t+.012)
        gains[i].gain.exponentialRampToValueAtTime(.008,next)
      })
    },
    dispose(){sources.forEach(s=>s.stop());sound.close()}
  }
}
// First intersection of a finite ray with the expanded rectangle; retain its face normal.
function contact(x,y,dx,dy,d,box){
  let near=0,far=d,axis=-1
  for(let i=0;i<2;i++){
    const q=i?y:x,v=i?dy:dx,lo=box[i],hi=box[i+2]
    if(Math.abs(v)<1e-7){if(q<lo||q>hi)return;continue}
    let t=(lo-q)/v,u=(hi-q)/v
    if(t>u)[t,u]=[u,t]
    if(t>near){near=t;axis=i}
    far=Math.min(far,u)
    if(near>far)return
  }
  if(axis>=0)return {t:near,axis}
}
function turn(){
  return {angle:random(-.82,.82),speed:random(.38,1.6),phase:random(0,6.28),
    run:random(.08,.31),weight:random(.18,1.4)}
}
function strand(){
  return {angle:random(0,Math.PI*2),offset:random(-.57,.57),rate:random(.38,1.35),
    phase:random(0,6.28),width:random(.48,2.5),red:Math.round(random(95,224)),
    alpha:random(.36,.92),joints:Array.from({length:13},turn)}
}
export function mount(canvas,signal){
  const ctx=canvas.getContext('2d'),sound=new Sound()
  let w,h,bw,bh,x,y,tx,ty,locked=false,noise=null,last=performance.now(),t=0
  let lines=[],progress=0,expanding=false,rectW,rectH,singleTimer=0
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    const d=Math.min(2,devicePixelRatio);canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)
    const k=Math.min(1,w/610,h/415);bw=280*k;bh=180*k
    x=clamp(x??w*.5,bw/2,w-bw/2);y=clamp(y??h*.5,bh/2,h*.84-bh/2);tx=x;ty=y
    const count=Math.round(1.5*clamp(Math.round(w*h/5500),55,142))
    lines=Array.from({length:count},strand)
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  function aim(e){
    tx=clamp(e.clientX,bw*.5+2,w-bw*.5-2)
    ty=clamp(e.clientY,bh*.5+2,h*.84-bh*.5)
  }
  canvas.addEventListener('pointermove',aim,{signal})
  canvas.addEventListener('pointerdown',e=>{if(Sound.enabled&&!locked&&e.button===0&&!noise)noise=interference(sound)},{signal})
  function toggleLock(){
    singleTimer=0;locked=!locked
    if(!Sound.enabled)return
    if(!noise)noise=interference(sound)
    const c=sound.activate()
    sound.output.gain.setValueAtTime(locked?0:.38,c.currentTime)
  }
  canvas.addEventListener('click',e=>{
    if(e.button!==0||expanding||progress>0)return
    if(e.detail>1){clearTimeout(singleTimer);singleTimer=0;return}
    aim(e)
    if(singleTimer){clearTimeout(singleTimer);toggleLock()}
    singleTimer=setTimeout(toggleLock,380)
  },{signal})
  canvas.addEventListener('dblclick',e=>{
    if(e.button!==0)return
    clearTimeout(singleTimer);singleTimer=0
    expanding=!expanding
    if(!expanding){locked=false;aim(e)}
  },{signal})
  function paintLine(line){
    const diag=Math.hypot(w,h),a=line.angle+.12*Math.sin(t*.37*line.rate+line.phase)
    const ax=Math.cos(a),ay=Math.sin(a),s=diag*(line.offset+.15*Math.sin(t*line.rate+line.phase))
    let px=.5*w-diag*ax-ay*s,py=.5*h-diag*ay+ax*s
    let flipX=1,flipY=1
    const pad=2*line.width+1
    const bounds=[x-rectW/2-pad,y-rectH/2-pad,x+rectW/2+pad,y+rectH/2+pad]
    if(px>bounds[0]&&px<bounds[2]&&py>bounds[1]&&py<bounds[3]){
      // Expanding walls can overtake an offscreen strand origin.
      const sides=[px-bounds[0],py-bounds[1],bounds[2]-px,bounds[3]-py]
      const side=sides.indexOf(Math.min(...sides))
      if(side%2===0)px=bounds[side]+(side===0?-.01:.01)
      else py=bounds[side]+(side===1?-.01:.01)
    }
    const pts=[[px,py,line.width]]
    for(let i=0;i<line.joints.length;i++){
      const j=line.joints[i],k=t*j.speed+j.phase
      const heading=a+j.angle+.61*Math.sin(k)+.22*Math.sin(k*2.37)
      let dx=Math.cos(heading)*flipX,dy=Math.sin(heading)*flipY
      let length=i===line.joints.length-1?diag*4:diag*j.run*(1+.19*Math.sin(k*.91))
      const hit=contact(px,py,dx,dy,length,bounds)
      if(hit){
        px+=dx*hit.t;py+=dy*hit.t;length-=hit.t;pts.push([px,py,line.width*j.weight])
        if(hit.axis===0){dx=-dx;flipX*=-1}else{dy=-dy;flipY*=-1}
      }
      px+=dx*length;py+=dy*length;pts.push([px,py,line.width*j.weight])
    }
    // Stroke each connected path as a variable-width beveled strip.
    const edges=[[],[]]
    for(let i=1;i<pts.length;i++){
      const [x0,y0,r0]=pts[i-1],[x1,y1,r1]=pts[i],len=Math.hypot(x1-x0,y1-y0)||1
      const nx=(y0-y1)/len*.5,ny=(x1-x0)/len*.5
      for(let side=0;side<2;side++){
        const sign=side?1:-1
        edges[side].push([x0+sign*nx*r0,y0+sign*ny*r0],[x1+sign*nx*r1,y1+sign*ny*r1])
      }
    }
    ctx.beginPath()
    for(const [vx,vy] of edges[0])ctx.lineTo(vx,vy)
    for(let i=edges[1].length-1;i>=0;i--)ctx.lineTo(...edges[1][i])
    ctx.closePath();ctx.fillStyle='rgba('+line.red+',0,31,'+line.alpha+')';ctx.fill()
  }
  let id
  function render(now){
    const dt=Math.min(.04,(now-last)*.001);last=now;t+=dt
    progress=clamp(progress+(expanding?1:-1)*dt/1.05,0,1)
    const ease=progress*progress*(3-2*progress)
    rectW=bw+(2*Math.max(x,w-x)+10-bw)*ease
    rectH=bh+(2*Math.max(y,h-y)+10-bh)*ease
    if(!locked&&progress===0){const follow=1-Math.exp(-dt*18);x+=(tx-x)*follow;y+=(ty-y)*follow}
    if(!locked)noise?.update()
    ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);if(progress<1)lines.forEach(paintLine)
    ctx.lineWidth=.85;ctx.strokeStyle='#c20b27';ctx.strokeRect(x-rectW/2,y-rectH/2,rectW,rectH)
    id=requestAnimationFrame(render)
  }
  id=requestAnimationFrame(render)
  return ()=>{clearTimeout(singleTimer);cancelAnimationFrame(id);observer.disconnect();noise?.dispose()}
}
