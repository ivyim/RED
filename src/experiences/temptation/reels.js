// Coordinates refer to the 840-pixel study of the supplied 16:9 photograph.
const cell=152,W=180
export const order=['7','cherries','heart','BAR','heart','7','BAR','cherries']
export const windows=[
  {x:306,y:143,w:62,h:140,path:'M311 145Q304 151 307 237Q306 269 310 278Q311 282 316 282H367V144Z'},
  {x:375,y:143,w:59,h:140,path:'M376 144H433V282H375Z'},
  {x:442,y:143,w:60,h:140,path:'M442 144H494Q502 145 502 159V260Q501 282 495 282H443Z'}
]
for(const box of windows)box.mask=new Path2D(box.path)
function layer(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  return canvas.getContext('2d',{willReadFrequently:true})
}
export function prepareReels(photo){
  const scale=photo.naturalWidth/840
  const art=layer(W,cell*order.length)
  const scan=layer(photo.naturalWidth,photo.naturalHeight)
  scan.drawImage(photo,0,0)
  const source=scan.getImageData(0,0,scan.canvas.width,scan.canvas.height)
  // Estimate unprinted stock independently on each scanline. A fixed vertical
  // sliver crosses the printed BAR and 7 and stretches their ink across the drum.
  function sampleRow(box,y){
    const left=Math.ceil((box.x+4)*scale),right=Math.floor((box.x+box.w-4)*scale)
    const row=Math.min(source.height-1,Math.floor(y*scale))*source.width
    const samples=[]
    for(let x=left;x<right;x++)samples.push(4*(row+x))
    const rgb=source.data
    samples.sort((a,b)=>rgb[b+1]-rgb[a+1])
    const clean=samples.slice(2,Math.max(4,Math.floor(samples.length*.18)))
    return [0,1,2].map(c=>clean.reduce((v,k)=>v+rgb[k+c],0)/clean.length)
  }
  // Both solid borders of the photographed BAR occupy the entire center
  // sampling span. Recover the stock underneath from its clean adjacent rows.
  const above=sampleRow(windows[1],247),below=sampleRow(windows[1],267)
  function stock(box,y){
    if(box!==windows[1]||y<=247||y>=267)return sampleRow(box,y)
    const t=(y-247)/20
    return above.map((value,c)=>value+(below[c]-value)*t)
  }
  const inkBoxes={'7':[383,192,43,43],'cherries':[316,195,41,46],
    'heart':[388,156,35,28],'BAR':[380,249,50,17]}
  for(const [i,key] of order.entries()){
    const [x,y,w,h]=inkBoxes[key],cut=layer(Math.round(w*scale),Math.round(h*scale))
    cut.drawImage(photo,x*scale,y*scale,w*scale,h*scale,0,0,cut.canvas.width,cut.canvas.height)
    const data=cut.getImageData(0,0,cut.canvas.width,cut.canvas.height)
    const box=windows[key==='cherries'?0:1]
    for(let row=0;row<cut.canvas.height;row++){
      const base=stock(box,y+(row+.5)/scale)
      for(let col=0;col<cut.canvas.width;col++){
        const n=4*(row*cut.canvas.width+col),rgb=data.data
        const red=rgb[n]/Math.max(1,base[0]),green=rgb[n+1]/Math.max(1,base[1])
        const chroma=1-green/Math.max(.02,red)
        const coverage=Math.max(0,Math.min(1,(chroma-.12)/.63))
        // Recover just the pigment. Warm substrate and neutral shadow carry zero ink.
        for(let c=0;c<3;c++){
          const ratio=rgb[n+c]/Math.max(1,base[c])
          rgb[n+c]=255*(1-(1-ratio)/Math.max(.01,coverage))
        }
        rgb[n+3]=255*coverage
      }
    }
    cut.putImageData(data,0,0)
    // The original top and bottom rows are foreshortened on the cylinder.
    const dw=key==='BAR'?152:key==='7'?125:119,dh=key==='BAR'?62:key==='heart'?97:key==='7'?119:123
    art.drawImage(cut.canvas,(W-dw)/2,i*cell+(cell-dh)/2,dw,dh)
  }
  const papers=windows.map(box=>{
    const height=Math.ceil(box.h*2),paper=new Uint8ClampedArray(3*height)
    for(let y=0;y<height;y++)paper.set(stock(box,box.y+(y+.5)*box.h/height),3*y)
    return paper
  })
  // Integrate pigment vertically over a continuous shutter interval. A doubled
  // strip makes sampling across the last/first symbol boundary seamless.
  const rows=art.canvas.height,rowSize=W*3
  const ink=art.getImageData(0,0,W,rows).data
  const integral=new Uint32Array((rows*2+1)*rowSize)
  for(let y=0;y<rows*2;y++)for(let x=0;x<W;x++){
    const src=((y%rows)*W+x)*4,k=y*rowSize+x*3
    for(let c=0;c<3;c++)integral[k+rowSize+c]=integral[k+c]+Math.round((255-ink[src+c])*ink[src+3]/255)
  }
  const projected=windows.map(box=>{
    const context=layer(W,Math.ceil(box.h*2)),image=context.createImageData(W,context.canvas.height)
    image.data.fill(255)
    return {context,image}
  })
  return {integral,rows,rowSize,papers,projected}
}
export function drawReel(ctx,assets,index,position,speed){
  const box=windows[index],{x,y,w,h}=box
  const {integral,rows,rowSize}=assets,{context,image}=assets.projected[index]
  const phase=(position+.5)*cell
  const exposure=Math.min(.26,Math.max(0,Math.abs(speed)-6)/115)*cell
  for(let r=0;r<image.height;r++){
    const v=2*(r+.5)/image.height-1,angle=Math.asin(.974*v)
    const sample=phase+cell*1.46*angle
    const footprint=cell*1.46*1.948/(image.height*Math.cos(angle))
    const span=Math.max(1,footprint+exposure)
    const start=((sample-.5*span)%rows+rows)%rows,end=start+span
    const a=Math.floor(start)*rowSize,b=Math.floor(end)*rowSize
    const fa=start%1,fb=end%1
    for(let col=0;col<W;col++){
      const dst=(r*W+col)*4
      for(let c=0;c<3;c++){
        const k=col*3+c,lo=integral[a+k],hi=integral[b+k]
        const pigment=hi-lo+fb*(integral[b+rowSize+k]-hi)-fa*(integral[a+rowSize+k]-lo)
        image.data[dst+c]=assets.papers[index][r*3+c]*(1-pigment/(255*span))
      }
    }
  }
  context.putImageData(image,0,0)
  ctx.save();ctx.clip(box.mask)
  ctx.drawImage(context.canvas,x,y,w,h)
  const shade=ctx.createLinearGradient(x,0,x+w,0)
  shade.addColorStop(0,'#311c1859');shade.addColorStop(.12,'#24110a00');shade.addColorStop(.83,'#24110a00');shade.addColorStop(1,'#24110a66')
  ctx.fillStyle=shade;ctx.fillRect(x,y,w,h);ctx.restore()
}
