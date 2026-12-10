import {lightRibbon,lightEdges} from './lighting.js'

// Letter outlines in the same 440 × 206 space for both printed marks.
const letters=new Path2D(
  'M0 0H76C124 0 149 12 149 56Q150 94 120 109L154 206H92L68 126H57V206H0Z '+
  'M57 41V80H69Q87 80 87 59Q87 41 69 41Z '+
  'M156 0H284V43H216V74H280V120H216V160H284V206H156Z '+
  'M290 0H365Q440 0 440 66V140Q440 206 365 206H290Z '+
  'M350 44V160H360Q378 160 378 135V69Q378 44 360 44Z')
const inkTest=document.createElement('canvas').getContext('2d')

function shader(gl,kind,source){
  const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
}
function surface(){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false})
  if(!gl){
    const ctx=canvas.getContext('2d')
    const grain=document.createElement('canvas')
    grain.width=grain.height=128
    const pen=grain.getContext('2d'),data=pen.createImageData(128,128)
    for(let i=0;i<data.data.length;i+=4){data.data[i]=Math.random()<.5?0:255;data.data[i+3]=Math.random()*22}
    pen.putImageData(data,0,0)
    const texture=ctx.createPattern(grain,'repeat')
    return (w,h,t)=>{
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const shift=.08*Math.sin(t*.12)
      const g=ctx.createLinearGradient(w*shift,0,w*(.82+shift),h)
      ;['#bf0028','#650016','#d60029','#770019','#c80025'].forEach((v,i)=>g.addColorStop(i/4,v))
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.fillStyle=texture;ctx.fillRect(0,0,w,h)
      return canvas
    }
  }
  const program=gl.createProgram()
  gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,'attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;uv.y=1.-uv.y;gl_Position=vec4(p,0.,1.);}'))
  gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,`precision highp float;
    uniform float t; uniform vec2 res; varying vec2 uv;
    void main(){
      vec2 p=uv*vec2(2.136,1.);float phase=t*.12;
      float warp=.22*sin(3.2*p.x+phase)+.1*sin(6.3*p.x-.6*phase);
      float s=sin(8.1*(p.y+warp)+2.4*p.x+.22*cos(7.*p.y-phase));
      float light=.42+.26*s+.13*sin(6.*p.x-4.*p.y-phase)+.13*cos(11.*p.x+3.*p.y);
      light+=.13*exp(-6.*abs(p.y+warp-.74));
      float grain=fract(sin(dot(mod(floor(uv*res),251.),vec2(12.9898,78.233)))*43758.5453)-.5;
      float red=clamp(.36+.57*light+.085*grain,.20,.96);
      gl_FragColor=vec4(red,.003+.009*light,red*.155,1.);
    }`))
  gl.linkProgram(program);gl.useProgram(program)
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0)
  const t=gl.getUniformLocation(program,'t'),res=gl.getUniformLocation(program,'res')
  return (w,h,time)=>{
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.viewport(0,0,w,h);gl.uniform1f(t,time);gl.uniform2f(res,w,h);gl.drawArrays(gl.TRIANGLES,0,3)
    return canvas
  }
}

function meshPatch(ctx,time){
  function project(u,v){
    return [u+13*Math.sin(v/39+u/65+time*.11),v+17*Math.sin(u/62+v/95-time*.08)+5*Math.sin(u/25+v/52)]
  }
  for(const cross of [false,true]){
    ctx.beginPath()
    const end=cross?468:235
    for(let i=-28;i<end;i+=cross?11:6){
      for(let j=-32;j<=(cross?245:480);j+=5){
        const pt=cross?project(i,j):project(j,i)
        if(j===-32)ctx.moveTo(...pt);else ctx.lineTo(...pt)
      }
    }
    ctx.lineWidth=cross?.65:.9;ctx.strokeStyle=cross?'#aa1336':'#f02a4c';ctx.stroke()
  }
}

export function wordmark(canvas){
  const home=canvas.closest('.main-mark')!==null
  const ctx=canvas.getContext('2d'),paintSurface=surface()
  const mesh=document.createElement('canvas'),wire=mesh.getContext('2d')
  return (time,x,y,amount,crests=[] )=>{
    size(canvas)
    const w=canvas.width,h=canvas.height
    ctx.setTransform(w/440,0,0,h/206,0,0);ctx.clearRect(0,0,440,206)
    ctx.save();ctx.clip(letters,'evenodd')
    ctx.drawImage(paintSurface(w,h,time),0,0,440,206)
    if(home)lightEdges(ctx,letters,time)
    // Specular streaks share the exact animated edge vertices of each ribbon.
    for(const {path,focus} of crests){
      for(const [width,color] of [[10,'rgba(254,14,52,.24)'],[3.6,'rgba(255,63,86,.76)'],[1.15,'#ffe6df']]){
        const spread=width===10?57:width===3.6?36:19
        const g=ctx.createLinearGradient(focus-spread,0,focus+spread,0)
        g.addColorStop(0,'rgba(244,10,49,0)');g.addColorStop(.5,color);g.addColorStop(1,'rgba(244,10,49,0)')
        ctx.strokeStyle=g;ctx.lineWidth=width;ctx.stroke(path)
      }
    }
    if(amount>.002){
      if(mesh.width!==w||mesh.height!==h){mesh.width=w;mesh.height=h}
      wire.setTransform(w/440,0,0,h/206,0,0);wire.clearRect(0,0,440,206)
      meshPatch(wire,time)
      const cx=x*440,cy=y*206
      const fade=ctx.createRadialGradient(cx,cy,18,cx,cy,77)
      fade.addColorStop(0,'rgba(0,0,0,'+amount+')');fade.addColorStop(1,'transparent')
      ctx.globalCompositeOperation='destination-out';ctx.fillStyle=fade;ctx.fillRect(0,0,440,206)
      wire.globalCompositeOperation='destination-in';wire.fillStyle=fade;wire.fillRect(0,0,440,206)
      wire.globalCompositeOperation='source-over';ctx.globalCompositeOperation='source-over'
      ctx.drawImage(mesh,0,0,440,206)
    }
    ctx.restore()
  }
}
function size(c){
  const d=Math.min(devicePixelRatio,2),w=Math.max(1,Math.round(c.clientWidth*d)),h=Math.max(1,Math.round(c.clientHeight*d))
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
}

// Opposite selvedges of each sheet, sampled across the approved composition.
// Cross threads bow through its depth and converge at the narrow folds.
const sheets={
  home:[
    [[.19,.225,.115,.17,.405,.49,.55,.565,.575,.47,.44],[.405,.229,.34,.435,.412,.665,.681,.573,.728,.716,.65],1],
    [[.425,.385,.235,.38,.365,.266,.305,.55,.561,.334,.327],[.18,.237,.32,.42,.456,.497,.469,.51,.564,.48,.625],.82]
  ],
  intro:[
    [[.272,.257,.215,.162,.135,.15,.193,.209,.154,.112,.12],[.163,.171,.19,.23,.232,.207,.223,.211,.221,.255,.318],.88],
    [[1.02,.935,.907,.915,.94,.953,.944,.917,.88,.845,.83],[.966,.929,.923,.942,.972,1.01,1.005,.936,.878,.927,.969],1]
  ],
  index:[[[.861,.866,.88,.889,.887,.863,.83,.799,.768,.749,.736],[1.01,.976,.948,.923,.898,.868,.857,.871,.893,.924,.951],1]]
}
function curve(nodes,x){
  const end=nodes.length-1,v=Math.max(0,Math.min(end-.000001,x*end)),i=Math.floor(v),t=v-i
  const a=nodes[Math.max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(end,i+2)]
  return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-a-3*c+d)))
}
export function ribbon(canvas){
  const ctx=canvas.getContext('2d'),mode=canvas.dataset.ribbon,home=mode==='home'
  const guides=sheets[mode],steps=home?138:86,rows=home?34:27
  return (time,mx,my,markRect)=>{
    const crests=[]
    const bounds=canvas.getBoundingClientRect()
    size(canvas)
    const w=canvas.clientWidth,h=canvas.clientHeight
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.clearRect(0,0,w,h)
    for(const [a,b,brightness] of guides){
      const grid=[]
      for(let i=0;i<=steps;i++){
        const x=i/steps,ph=time*.19
        const drift=.009*Math.sin(5*x+ph)+.004*Math.sin(12*x-ph)+my*.008*Math.sin(Math.PI*x)
        const delta=.009*Math.sin(4*x+ph*.7)+mx*.005
        const top=curve(a,x+delta)+drift,base=curve(b,x-delta)+drift
        const column=[]
        for(let j=0;j<=rows;j++){
          const v=j/rows
          const bend=Math.sin(Math.PI*v)*Math.sin(9*x+v*1.8+ph*.22)
          column.push([w*(x+(.043*bend+.023*(v-.5)*Math.cos(7*x+ph*.22))*Math.sin(Math.PI*x)),h*(top+(base-top)*(v+.23*bend))])
        }
        grid.push(column)
      }
      if(home)lightRibbon(ctx,grid,w,h,time,brightness)
      else{
        // A fine crossing weave stays quieter than the long red filaments.
        ctx.lineWidth=.73;ctx.strokeStyle='rgba(211,16,48,.46)';ctx.beginPath()
        for(let i=0;i<=steps;i+=3){grid[i].forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y))}
        ctx.stroke()
        ctx.lineWidth=Math.max(.48,Math.min(1.05,h/830))
        for(let j=0;j<=rows;j++){
          ctx.beginPath()
          grid.forEach((col,i)=>i?ctx.lineTo(...col[j]):ctx.moveTo(...col[j]))
          ctx.strokeStyle='rgba(230,6,40,'+brightness*(.27+.17*Math.cos(j/rows*4))+')';ctx.stroke()
        }
      }
      if(markRect){
        const columnX=px=>(bounds.left+px-markRect.left)*440/markRect.width
        const rowY=py=>(bounds.top+py-markRect.top)*206/markRect.height
        // Pick a glint on the photographed fold where it actually hits ink.
        for(const row of [1,rows-1]){
          const path=new Path2D()
          let best=Infinity,focus=null
          const target=(row===1?65:347)+20*Math.sin(time*.17+row)
          grid.forEach((col,i)=>{
            const x=columnX(col[row][0]),y=rowY(col[row][1])
            if(i)path.lineTo(x,y);else path.moveTo(x,y)
            if(Math.abs(x-target)<best&&inkTest.isPointInPath(letters,x,y,'evenodd')){
              best=Math.abs(x-target);focus=x
            }
          })
          if(focus!==null)crests.push({path,focus})
        }
      }
    }
    return crests
  }
}
