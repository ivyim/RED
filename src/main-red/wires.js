import * as T from 'three'
const tau=2*Math.PI
const v=(x,y,z)=>new T.Vector3(x,y,z)
function sphere(u,t){
  const lon=tau*u,lat=Math.PI*(t-.5),r=Math.cos(lat)
  return v(r*Math.sin(lon),Math.sin(lat),r*Math.cos(lon))
}

// Right-hand outline measured in the reference's 800px-wide image. The
// two splines share a vertical tangent at the cheek; their reflections
// share a short horizontal tangent at the tip and at the base of the V.
const upperCheek=[
  [400,119.5,402,119.5,405,114,411,107],
  [411,107,429,86,455,72,484,72],
  [484,72,535,72,574,111,574,161]
]
const lowerCheek=[
  [400,375,407,375,416,370,428,363],
  [428,363,466,340.8,499,314,525,282],
  [525,282,554.9,245.2,574,205,574,161]
]
function bezier(a,b,c,d,t){
  const s=1-t
  return s*s*s*a+3*s*t*(s*b+t*c)+t*t*t*d
}
function heightAtX(arcs,x){
  const arc=arcs.find(segment=>x<=segment[6])??arcs[arcs.length-1]
  let lo=0,hi=1
  for(let i=0;i<24;i++){
    const t=(lo+hi)/2
    if(bezier(arc[0],arc[2],arc[4],arc[6],t)<x)lo=t
    else hi=t
  }
  return bezier(arc[1],arc[3],arc[5],arc[7],(lo+hi)/2)
}
// Sample in angular distance to resolve the vertical tangent at the widest point.
const heartSections=Array.from({length:1025},(_,i)=>{
  const x=400+174*Math.sin(Math.PI*.5*i/1024)
  return [heightAtX(upperCheek,x),heightAtX(lowerCheek,x)]
})
function heart(u,t){
  // Place the grid poles slightly behind the crown and tip. This changes
  // the chart on the balloon, independently of the balloon's shape.
  const p=sphere(u,t),tilt=.20
  const y=p.y*Math.cos(tilt)-p.z*Math.sin(tilt),z=p.y*Math.sin(tilt)+p.z*Math.cos(tilt)
  const h=Math.sqrt(Math.max(0,1-p.x*p.x))
  if(h<1e-7)return v(1.07*p.x,(223.5-161)*1.07/174,0)
  const s=Math.asin(Math.min(1,Math.abs(p.x)))*2048/Math.PI
  const i=Math.min(1023,Math.floor(s)),f=s-i
  const top=T.MathUtils.lerp(heartSections[i][0],heartSections[i+1][0],f)
  const bottom=T.MathUtils.lerp(heartSections[i][1],heartSections[i+1][1],f)
  const center=161+54*h*h,ry=125*h,c=y/h
  // Closed, inflated sections. The notch and tip corrections fall away
  // before reaching the belly, so neither produces a groove down the face.
  const outlineY=center-ry*c
    +(top-center+ry)*Math.max(0,c)**3
    +(bottom-center-ry)*Math.max(0,-c)**3
  return v(1.07*p.x,(223.5-outlineY)*1.07/174,.73*z*(1+.10*y))
}
function sparkle(u,t){
  const p=sphere(u,t)
  // Tilt the parameter poles to carry the front parallels around the belly.
  const y=.966*p.y-.2585*p.z,z=.2585*p.y+.966*p.z
  const r=Math.hypot(p.x,y)
  if(r<1e-8)return v(0,0,.64*z)
  // A rounded superellipse defines the outer profile only. Regularizing its
  // powers keeps every meridian differentiable as it crosses an axis.
  const soft=n=>(n*n+.0009)**.34-.0009**.34
  const boundary=((soft(p.x/r)+soft(y/r))/soft(1))**(-1/.68)
  const scale=.46+(boundary-.46)*r**4
  return v(1.10*p.x*scale,1.22*y*scale,.64*z)
}

class Loop extends T.Curve{
  getPoint(t){
    const a=tau*t
    return v(1.055*Math.sin(a),.46*Math.sin(2*a),.37*Math.cos(a))
  }
}
const loop=new Loop(),frameCount=192
loop.arcLengthDivisions=768
const frames=loop.computeFrenetFrames(frameCount,true)
function infinity(u,t){
  const k=Math.min(frameCount-1,Math.floor(u*frameCount))
  const center=loop.getPointAt(u),axis=loop.getTangentAt(u)
  const n=frames.normals[k].clone().lerp(frames.normals[k+1],u*frameCount-k)
  n.addScaledVector(axis,-n.dot(axis)).normalize()
  const b=axis.clone().cross(n),a=tau*u
  // A closed parallel-transport frame distributes the twist through each bend.
  const twist=.55*Math.sin(a+.35)+.18*Math.sin(2*a)
  const wide=(.207+.017*Math.cos(2*a))*Math.cos(tau*t)
  const thick=(.148+.011*Math.sin(2*a))*Math.sin(tau*t)
  return center.addScaledVector(n,wide*Math.cos(twist)-thick*Math.sin(twist))
    .addScaledVector(b,wide*Math.sin(twist)+thick*Math.cos(twist))
}
// Sample only the two families of threads. Each thread has a camera-space
// width independent of its object's scale, with a subpixel antialiased edge.
function net(surface,nu,nv,{wrapU=false,wrapV=false,flip=false}={}){
  const points=[],tangents=[],normals=[],sides=[],indices=[]
  function thread(f,count){
    const base=points.length/3
    for(let k=0;k<=count;k++){
      const [u,t]=f(k/count),p=surface(u,t)
      const du=surface(Math.min(1,u+.001),t).sub(surface(Math.max(0,u-.001),t))
      const dv=surface(u,Math.min(1,t+.001)).sub(surface(u,Math.max(0,t-.001)))
      const n=du.cross(dv).normalize()
      if(flip)n.negate()
      const a=f(Math.max(0,(k-1)/count)),b=f(Math.min(1,(k+1)/count))
      const dir=surface(...b).sub(surface(...a)).normalize()
      for(const side of [-1,1]){points.push(...p.toArray());normals.push(...n.toArray());tangents.push(...dir.toArray());sides.push(side)}
      if(k){const i=base+2*k;indices.push(i-2,i-1,i,i,i-1,i+1)}
    }
  }
  for(let i=0;i<(wrapU?nu:nu+1);i++)thread(t=>[i/nu,t],Math.max(64,nv*3))
  for(let j=0;j<(wrapV?nv:nv+1);j++)thread(u=>[u,j/nv],Math.max(96,nu*3))
  const g=new T.BufferGeometry()
  for(const [key,data,size] of [['position',points,3],['normal',normals,3],['direction',tangents,3],['side',sides,1]])g.setAttribute(key,new T.Float32BufferAttribute(data,size))
  g.setIndex(indices);return g
}
const deformation=`
uniform float kind,clock,illum;
vec3 deform(vec3 p){
  if(kind==2.){
    float a=.12*sin(clock*.44+p.x*2.5);
    p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
  }
  return p;
}
vec3 deformedNormal(vec3 p,vec3 n){
  if(kind==2.){
    float a=.12*sin(clock*.44+p.x*2.5);
    n.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*n.yz;
    n.x-=.30*cos(clock*.44+p.x*2.5)*dot(n.yz,vec2(p.z,-p.y));
  }
  return normalize(normalMatrix*n);
}`

// Grazing softboxes catch opposite shoulders. A broader reflection runs along
// the strand tangent and a narrow specular core sits inside it.
const illumination=`
float reflection(vec3 n,vec3 tangent,vec3 light,vec3 view){
  vec3 h=normalize(light+view),b=cross(n,tangent);
  float along=dot(h,tangent),across=dot(h,b);
  return smoothstep(.40,.86,dot(n,h))*exp(-7.*along*along-38.*across*across);
}
float shine(vec3 n,vec3 t){
  vec3 view=vec3(0.,0.,1.);
  return max(reflection(n,t,normalize(vec3(-.41,.55,-.84)),view),
         .96*reflection(n,t,normalize(vec3(.37,-.48,-.90)),view));
}
vec3 radiance(float base,float highlight){
  vec3 c=mix(vec3(.26,.001,.033),vec3(.94,.023,.117),base);
  c=mix(c,vec3(1.,.20,.29),smoothstep(.12,.65,highlight));
  return mix(c,vec3(1.,.98,.94),smoothstep(.61,.965,highlight));
}`

function material(kind){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,
    uniforms:{viewport:{value:new T.Vector2()},clock:{value:0},opacity:{value:1},accent:{value:0},kind:{value:kind},illum:{value:1}},
    vertexShader:`attribute vec3 direction;attribute float side;
      uniform vec2 viewport;
      varying vec3 N,Tan;varying float across,spread;
      ${deformation}
      ${illumination}
      void main(){
        vec3 p=deform(position);
        N=deformedNormal(p,normal);
        Tan=normalize(mat3(modelViewMatrix)*(deform(position+direction*.001)-p));
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
        vec2 d=normalize(Tan.xy+vec2(.000001));
        spread=1.+5.*shine(N,Tan)*illum;
        across=side;clip.xy+=spread*vec2(-d.y,d.x)*side*2./viewport*clip.w*clamp(viewport.x/1200.,.9,1.4);
        clip.z-=.00010*clip.w;gl_Position=clip;
      }`,
    fragmentShader:`varying vec3 N,Tan;varying float across,spread;uniform float opacity,accent,illum;
      ${illumination}
      void main(){
        vec3 n=normalize(N),t=normalize(Tan-n*dot(n,Tan));
        float rim=pow(1.-abs(n.z),1.55);
        float base=.10+.36*max(dot(n,normalize(vec3(-.57,.76,.26))),0.)+.48*rim;
        float hot=illum*shine(n,t)*(1.+.12*accent);
        float radius=abs(across)*spread;
        float core=1.-smoothstep(.25,1.09,radius);
        float bloom=.48*hot*exp(-radius*radius*.17)*(1.-smoothstep(.72,1.,abs(across)));
        vec3 color=mix(vec3(1.,.047,.13),radiance(base,hot),core);
        gl_FragColor=vec4(mix(vec3(.245,.004,.035),color,illum),opacity*(core*(.78+.22*max(rim,hot))+bloom*(1.-core)));
      }`})
}

// The expanded back faces fail the depth test everywhere except the true
// silhouette. Three narrow falloffs model local light bleed at bright ridges.
function contour(shell,mat,width,alpha){
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,transparent:true,
    blending:T.AdditiveBlending,uniforms:mat.uniforms,
    vertexShader:`uniform vec2 viewport;varying float energy;
      ${deformation}
      void main(){
        vec3 p=deform(position),n=deformedNormal(p,normal);
        vec2 facing=normalize(n.xy+vec2(.00001));
        float a=max(dot(facing,normalize(vec2(-.63,.77))),0.);
        float b=max(dot(facing,normalize(vec2(.56,-.83))),0.);
        energy=max(pow(a,8.),pow(b,10.));
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
        clip.xy+=facing*clip.w*2./viewport*(.35+${width.toFixed(2)}*energy);
        gl_Position=clip;
      }`,
    fragmentShader:`varying float energy;uniform float opacity,illum;
      void main(){
        vec3 c=mix(vec3(.83,.012,.08),vec3(1.,.83,.79),${width<2?'smoothstep(.77,1.,energy)':'0.'});
        gl_FragColor=vec4(c,illum*opacity*${alpha.toFixed(2)}*(.06+.94*energy));
      }`})
  return new T.Mesh(shell,m)
}
// Only threads emit color. This depth pass hides far-side lines at the lobes,
// around the diamond's belly and behind the nearer infinity crossover.
function depthShell(surface,mat,flip){
  const positions=[],indices=[],nu=128,nv=96
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    positions.push(...surface(i/nu,j/nv).toArray())
    if(i&&j){const k=j*(nu+1)+i;if(flip)indices.push(k,k-nu-1,k-nu-2,k-1,k,k-nu-2)
      else indices.push(k-nu-2,k-nu-1,k,k-nu-2,k,k-1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals()
  const depth=new T.ShaderMaterial({side:T.DoubleSide,colorWrite:false,uniforms:mat.uniforms,
    vertexShader:`uniform float kind,clock;void main(){vec3 p=position;
      if(kind==2.){float a=.12*sin(clock*.44+p.x*2.5);p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'})
  return new T.Mesh(g,depth)
}
export function wireObject(surface,nu,nv,options={},kind=0){
  const group=new T.Group(),mat=material(kind)
  const shell=depthShell(surface,mat,options.flip)
  group.add(shell,new T.Mesh(net(surface,nu,nv,options),mat))
  for(const [width,alpha] of [[6.5,.085],[3.25,.24],[1.15,.91]])group.add(contour(shell.geometry,mat,width,alpha))
  return {group,mat}
}
const forms=[[heart,36,20,{wrapU:true}],[sparkle,32,20,{wrapU:true}],[infinity,52,14,{wrapU:true,wrapV:true,flip:true}]]
export function chapterSymbol(index){return wireObject(...forms[index],index)}
export function symbols(){return forms.map((_,i)=>chapterSymbol(i))}
export {sparkle}
