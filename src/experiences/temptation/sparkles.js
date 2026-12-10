// Positions use the same photograph coordinates as the lever and reel bezels.
export function sparkleSequence(jackpot,tracks){
  const marks=[]
  for(let i=0;i<(jackpot?172:46);i++){
    const edge=Math.random()<.48,angle=Math.random()*Math.PI*2
    let x,y
    if(edge){
      const p=tracks[i%tracks.length],u=Math.random(),v=1-u
      x=v**3*p[0]+3*v*v*u*p[2]+3*v*u*u*p[4]+u**3*p[6]
      y=v**3*p[1]+3*v*v*u*p[3]+3*v*u*u*p[5]+u**3*p[7]
    }else{
      const spread=.9+Math.random()*(jackpot?.56:.39)
      x=407+Math.cos(angle)*179*spread
      y=231+Math.sin(angle)*201*spread
    }
    const drift=edge?0:jackpot?25+Math.random()*84:Math.random()*8
    const heading=edge?Math.atan2(y-220,x-407):angle
    marks.push({x,y,dx:Math.cos(heading)*drift,dy:Math.sin(heading)*drift,
      start:Math.random()**(jackpot?2:1)*(jackpot?1.2:2.48),life:.32+Math.random()*(jackpot?.89:.44),
      size:(.65+Math.random()**2.6*5.0)*(jackpot?2:1),star:Math.random()<.43,
      angle:Math.random()*.7-.35,color:Math.random()<.48?'#fff8ef':'#ff3149'})
  }
  return marks
}
export function drawSparkles(ctx,marks,time){
  for(const m of marks){
    const t=(time-m.start)/m.life
    if(t<=0||t>=1)continue
    const intensity=Math.sin(Math.PI*t)**2,r=m.size*(.65+.35*intensity)
    ctx.save();ctx.translate(m.x+m.dx*t*(2-t),m.y+m.dy*t*(2-t));ctx.rotate(m.angle)
    ctx.fillStyle=m.color
    ctx.globalAlpha=intensity*.07
    ctx.beginPath();ctx.arc(0,0,r*1.8,0,2*Math.PI);ctx.fill()
    ctx.globalAlpha=intensity
    ctx.beginPath()
    if(m.star){
      ctx.moveTo(0,-2.6*r);ctx.lineTo(.23*r,-.24*r);ctx.lineTo(1.8*r,0)
      ctx.lineTo(.23*r,.24*r);ctx.lineTo(0,2.6*r);ctx.lineTo(-.23*r,.24*r)
      ctx.lineTo(-1.8*r,0);ctx.lineTo(-.23*r,-.24*r);ctx.closePath()
    }else ctx.arc(0,0,r*.56,0,2*Math.PI)
    ctx.fill();ctx.restore()
  }
}
