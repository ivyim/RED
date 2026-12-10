export function bindControls(stage,assembly,pick,select,draw){
  let pitch=0,yaw=0,vx=0,vy=0,gesture=null,frame,lastFrame
  const clamp=(value,limit)=>Math.max(-limit,Math.min(limit,value))
  function turn(dx,dy){
    yaw=clamp(yaw+dx,30)
    pitch=clamp(pitch+dy,20)
    assembly.rotation.set(pitch*Math.PI/180,yaw*Math.PI/180,0,'YXZ')
    draw()
  }
  function glide(now){
    const dt=Math.min(40,now-lastFrame)
    lastFrame=now
    const decay=Math.exp(-dt/145)
    turn(vx*145*(1-decay),vy*145*(1-decay))
    vx*=decay;vy*=decay
    if(Math.abs(yaw)>=30)vx=0
    if(Math.abs(pitch)>=20)vy=0
    if(Math.abs(vx)+Math.abs(vy)>.001)frame=requestAnimationFrame(glide)
  }
  const events=new AbortController()
  const on=(type,fn)=>stage.addEventListener(type,fn,{signal:events.signal})
  on('pointerdown',e=>{
    if(e.button!==0||gesture)return
    cancelAnimationFrame(frame)
    vx=vy=0
    gesture={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,t:e.timeStamp,drag:false,hit:pick(e)}
    stage.setPointerCapture(e.pointerId)
  })
  on('pointermove',e=>{
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    if(!g.drag&&Math.hypot(e.clientX-g.sx,e.clientY-g.sy)<5)return
    g.drag=true;stage.classList.add('dragging')
    const gain=62/Math.max(250,Math.min(stage.clientWidth,stage.clientHeight))
    const dx=(e.clientX-g.x)*gain,dy=(g.y-e.clientY)*gain
    const dt=Math.max(6,e.timeStamp-g.t)
    turn(dx,dy)
    vx=.35*vx+.65*clamp(dx/dt,.22);vy=.35*vy+.65*clamp(dy/dt,.18)
    g.x=e.clientX;g.y=e.clientY;g.t=e.timeStamp
  })
  function finish(e){
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    gesture=null;stage.classList.remove('dragging')
    if(e.type!=='pointerup')return
    if(!g.drag&&Math.hypot(e.clientX-g.sx,e.clientY-g.sy)<5){
      const end=pick(e)
      if(end===g.hit)select(end)
    }else if(g.drag){
      const damping=Math.exp(-(e.timeStamp-g.t)/70)
      vx*=damping;vy*=damping;lastFrame=performance.now();frame=requestAnimationFrame(glide)
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(event,finish)
  return ()=>{events.abort();cancelAnimationFrame(frame)}
}
