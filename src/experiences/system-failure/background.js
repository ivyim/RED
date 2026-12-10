const records=['BUS FAULT','FRAME DESYNC','STACK UNDERFLOW','READ PROTECTION','KERNEL TRAP','NO ACK','VECTOR LOST','PAGE INVALID']
const hex=()=>Math.floor(Math.random()*65536).toString(16).toUpperCase().padStart(4,'0')

function logSheet(size,columns){
  const tile=document.createElement('canvas')
  tile.width=columns*size*15
  tile.height=size*40
  const pen=tile.getContext('2d')
  pen.font=size+'px Menlo, monospace'
  for(let row=0;row<20;row++){
    for(let col=0;col<columns;col++){
      const record=records[Math.floor(Math.random()*records.length)]
      const value=(row+col)%4===0?record:hex()+'  '+hex()
      pen.fillStyle='rgba(176,25,44,'+(.2+.7*Math.random())+')'
      pen.fillText(value,col*size*15,(row*2+1)*size)
    }
  }
  return tile
}

export function startBackground(canvas,getStress){
  const ctx=canvas.getContext('2d',{alpha:false})
  const layers=[[9,8,.31,7,-2],[14,5,.23,-10,3],[31,3,.14,11,0]].map(
    ([size,cols,alpha,dx,dy])=>({pattern:ctx.createPattern(logSheet(size,cols),'repeat'),alpha,dx,dy}))
  const noise=document.createElement('canvas')
  noise.width=noise.height=128
  const brush=noise.getContext('2d'),pixels=brush.createImageData(128,128)
  for(let i=0;i<pixels.data.length;i+=4){
    pixels.data[i]=130
    pixels.data[i+3]=Math.random()**6*90
  }
  brush.putImageData(pixels,0,0)
  const grain=ctx.createPattern(noise,'repeat')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let last=0,phase=0,frame
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(now-last<(reduced?400:50))return
    const stress=getStress()
    phase+=Math.min(now-last,500)*.001*(1+stress*2)*(reduced?.12:1)
    last=now
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.globalAlpha=1
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,w,h)
    for(const layer of layers){
      ctx.save()
      ctx.translate(phase*layer.dx,phase*layer.dy)
      ctx.globalAlpha=layer.alpha*(1+.5*stress)
      ctx.fillStyle=layer.pattern
      ctx.fillRect(-phase*layer.dx,-phase*layer.dy,w,h)
      ctx.restore()
    }
    ctx.save()
    const shift=Math.floor(phase*6)%128
    ctx.translate(shift,0)
    ctx.globalAlpha=.12+.26*stress
    ctx.fillStyle=grain
    ctx.fillRect(-shift,0,w,h)
    ctx.restore()
  }
  frame=requestAnimationFrame(draw)
  return ()=>cancelAnimationFrame(frame)
}
