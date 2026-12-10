import * as T from 'three'

// A texel carries one responsive grain's displacement and velocity.
const integrate=`
  uniform sampler2D origins,previous;
  uniform int hoverCount;
  uniform vec2 span,nearPole,fastPole,slowPole;
  uniform float dt,charge,hover,time;
  uniform bool reset;
  void main(){
    ivec2 cell=ivec2(gl_FragCoord.xy);
    vec4 seed=texelFetch(origins,cell,0);
    vec4 state=reset?vec4(0.):texelFetch(previous,cell,0);
    vec2 rest=seed.xy*span;
    vec2 p=rest+state.xy;
    float affinity=seed.z,lag=seed.w;
    vec2 pole=mix(fastPole,slowPole,lag*.85)*span;
    // Independent capture sites give the core a broad, folded density profile.
    float angle=6.283185*lag;
    vec2 core=sqrt(-2.*log(max(.0001,affinity)))*vec2(cos(angle),sin(angle));
    core.y+=.52*sin(1.8*core.x+.14*time)-.26*core.x;
    vec2 arm=pole+core*vec2(.125,.067)-p;
    float distanceToPole=length(arm);
    float reach=length(span)*(.66+.99*affinity);
    float localReach=1.-smoothstep(.04,reach,distanceToPole);
    float fullReach=smoothstep(.61+.14*lag,.99,charge);
    float field=max(localReach,fullReach)
                *smoothstep(.03+.32*lag,.89+.10*lag,charge);
    vec2 local=nearPole*span-p;
    float h=hover*(1.-smoothstep(.01,.17+.13*lag,length(local)));
    if(cell.y*textureSize(origins,0).x+cell.x>=hoverCount)h=0.;
    float bearing=atan(arm.y,arm.x+.000001);
    float bend=sin(3.*bearing+2.7*distanceToPole+.7*sin(5.*p.y))
              +.46*sin(5.*bearing-2.1*distanceToPole+affinity);
    vec2 tangent=vec2(-arm.y,arm.x);
    vec2 force=(arm+tangent*bend*.66/(1.+distanceToPole))
               *field*(1.9+3.1*affinity)/(1.+distanceToPole);
    vec2 crossFlow=vec2(-local.y,local.x)*sin(p.x*9.+p.y*4.+lag);
    force+=h*(local+.65*crossFlow)*(2.1+2.9*affinity);
    float tether=mix(2.8,.045,field);
    vec2 velocity=(state.zw+(force-tether*state.xy)*dt)*exp(-dt*(2.4+lag));
    gl_FragColor=vec4(state.xy+velocity*dt,velocity);
  }`

export function particleMotion(renderer,bed){
  const count=bed.rest.length/3
  const side=Math.ceil(Math.sqrt(count))
  const data=new Float32Array(side*side*4)
  for(let i=0;i<count;i++){
    data[i*4]=bed.rest[i*3]
    data[i*4+1]=bed.rest[i*3+1]
    data[i*4+2]=bed.grain[i*4+2]
    data[i*4+3]=bed.grain[i*4+3]
  }
  const origins=new T.DataTexture(data,side,side,T.RGBAFormat,T.FloatType)
  origins.needsUpdate=true
  const target=()=>new T.WebGLRenderTarget(side,side,{type:T.FloatType,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  let read=target(),write=target(),idleTime=0,initialized=false
  const vector=()=>({value:new T.Vector2()})
  const u={origins:{value:origins},previous:{value:null},span:vector(),nearPole:vector(),
    fastPole:vector(),slowPole:vector(),dt:{value:0},charge:{value:0},hover:{value:0},
    reset:{value:true},time:{value:0},hoverCount:{value:Math.floor(count*.69)}}
  const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:integrate})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  const camera=new T.Camera()
  return {side,count,step(s,span,dt){
    const quiet=s.hover+s.charge<.0001
    if(initialized&&quiet&&idleTime>12)return read.texture
    idleTime=quiet?idleTime+dt:0
    u.span.value.copy(span)
    u.nearPole.value.fromArray(s.near)
    u.fastPole.value.fromArray(s.fast)
    u.slowPole.value.fromArray(s.slow)
    u.dt.value=dt
    u.time.value=s.time
    u.charge.value=s.charge
    u.hover.value=s.hover
    u.reset.value=!initialized
    u.previous.value=read.texture
    renderer.setRenderTarget(write)
    renderer.render(quad,camera)
    renderer.setRenderTarget(null)
    const old=read
    read=write
    write=old
    if(!initialized&&quiet)idleTime=13
    initialized=true
    return read.texture
  },dispose(){
    origins.dispose()
    read.dispose()
    write.dispose()
    quad.geometry.dispose()
    material.dispose()
  }}
}
