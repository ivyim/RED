// Linear distance across the projected mesh cell gives a grazing-angle cue:
// a folded surface projects many threads into a small area.
const palette=Array.from({length:96},(_,i)=>{
  const t=i/95
  const stops=[
    [0,66,0,16,.29],[.34,154,3,31,.54],[.64,244,12,48,.77],
    [.84,255,68,90,.88],[.96,255,164,165,.95],[1,255,238,229,.98]
  ]
  const k=stops.findIndex(s=>s[0]>=t)
  const b=stops[k],a=stops[Math.max(0,k-1)],f=(t-a[0])/(b[0]-a[0]||1)
  const channel=j=>a[j]+(b[j]-a[j])*f
  return 'rgba('+[1,2,3].map(j=>Math.round(channel(j))).join(',')+','+channel(4).toFixed(3)+')'
})
const gaussian=x=>Math.exp(-x*x)

export function lightRibbon(ctx,grid,w,h,time,brightness){
  const n=grid.length-1,m=grid[0].length-1
  const phase=time*.14+(1-brightness)*5
  // Soft, broad illumination travels along the folds. Only the finest ridge
  // receives the pale reflection. Both thread directions sample the same field.
  const colors=grid.map((col,i)=>{
    const u=i/n, wave=Math.sin(phase+u*8)
    const key=Math.max(
      gaussian((u-.096-.022*wave)/.078),
      gaussian((u-.465-.035*Math.sin(phase*.8))/.11),
      gaussian((u-.795-.036*wave)/.095),
      .84*gaussian((u-.995-.018*wave)/.085))
    const ridge=.48+.44*Math.sin(u*7.8+brightness*3.4+.32*Math.sin(phase))
    return col.map((p,j)=>{
      const along=grid[i===n?i-1:i+1][j], across=col[j===m?j-1:j+1]
      const area=Math.abs((along[0]-p[0])*(across[1]-p[1])-(along[1]-p[1])*(across[0]-p[0]))*n*m/(w*h)
      const fold=1/(1+17*area),v=j/m
      const stripe=gaussian((v-ridge)/.18),crest=gaussian((v-ridge)/.068)
      const exposure=.036+.27*fold+key*(.19+.32*fold+.32*stripe+.30*crest)
      return palette[Math.min(95,Math.round(95*exposure))]
    })
  })
  function filament(points,colorAt,stride){
    const a=points[0],b=points[points.length-1],dx=b[0]-a[0],dy=b[1]-a[1]
    const gradient=ctx.createLinearGradient(...a,...b)
    const length2=dx*dx+dy*dy
    if(length2<.01)return
    for(let i=0;i<points.length-1;i+=stride){
      const p=points[i]
      const fraction=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length2
      gradient.addColorStop(Math.max(0,Math.min(1,fraction)),colorAt(i))
    }
    gradient.addColorStop(1,colorAt(points.length-1))
    ctx.strokeStyle=gradient
    ctx.beginPath();ctx.moveTo(...a)
    for(let k=1;k<points.length;k++)ctx.lineTo(...points[k])
    ctx.stroke()
  }
  ctx.lineWidth=.83
  for(let i=0;i<=n;i+=2)filament(grid[i],j=>colors[i][j],3)
  ctx.lineWidth=Math.max(.48,Math.min(1.05,h/830))
  for(let j=0;j<=m;j++)filament(grid.map(col=>col[j]),i=>colors[i][j],2)
}

// Centers lie on the original letter paths, including the R counter and
// the inside of the E. Only short arcs around these contacts catch light.
const contacts=[[0,28,35],[66,41,17],[125,206,27],[216,83,21],[290,202,37],[431,163,26]]
export function lightEdges(ctx,letters,time){
  ctx.save()
  for(let i=0;i<contacts.length;i++){
    const [x,y,r]=contacts[i],phase=time*.15+i*1.9
    const px=x+4*Math.sin(phase),py=y+5*Math.cos(phase*.83)
    for(const [width,radius,peak] of [[7,r*1.45,'rgba(249,12,52,.23)'],[2.3,r,'rgba(255,92,108,.74)'],[1.05,r*.53,'rgba(255,235,228,.95)']]){
      const falloff=ctx.createRadialGradient(px,py,0,px,py,radius)
      falloff.addColorStop(0,peak);falloff.addColorStop(1,'rgba(220,4,40,0)')
      ctx.lineWidth=width;ctx.strokeStyle=falloff;ctx.stroke(letters)
    }
  }
  ctx.restore()
}
