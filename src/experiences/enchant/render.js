import * as T from 'three'
import reflectionMap from './reflection-map.js'
import {vertex,fragment} from './film.js'

export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
  renderer.setClearColor(0);renderer.autoClear=false
  const camera=new T.PerspectiveCamera(2*Math.atan(.25)*180/Math.PI,1,.1,5)
  camera.position.z=2
  const plane=new T.PlaneGeometry(1,1),scene=new T.Scene()
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false}))
  const optics=new T.TextureLoader().load(reflectionMap)
  const u={optics:{value:optics},behind:{value:null},resolution:{value:new T.Vector2()},center:{value:new T.Vector3()},
    sharedFilm:{value:new T.Vector2()},contact:{value:new T.Vector3()},axis:{value:new T.Vector3()},lobes:{value:Array.from({length:5},()=>new T.Vector4())},
    film:{value:Array.from({length:5},()=>new T.Vector2())}}
  for(const key of ['time','bound','count','indent','stretch','neck','rupture','filmBlend','joining'])u[key]={value:0}
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:u,depthTest:false,depthWrite:false})
  const quad=new T.Mesh(plane,material);quad.frustumCulled=false;scene.add(quad)
  const copy=new T.ShaderMaterial({uniforms:{source:{value:null}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy*2.,0.,1.);}',
    fragmentShader:'varying vec2 v;uniform sampler2D source;void main(){gl_FragColor=texture2D(source,v);}'})
  function blit(target,source){
    renderer.setRenderTarget(target);copy.uniforms.source.value=source;quad.material=copy
    renderer.render(scene,camera)
  }
  function resize(w,h){
    renderer.setPixelRatio(Math.max(1,Math.min(devicePixelRatio,2,Math.sqrt(5200000/(w*h)))))
    renderer.setSize(w,h,false);renderer.getDrawingBufferSize(u.resolution.value)
    targets.forEach(t=>t.setSize(u.resolution.value.x,u.resolution.value.y))
    camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  // Only overlapping projected bounds require a fresh background sample.
  // Non-overlapping films share a pass; each samples the completed layers behind it.
  function draw(bubbles,time){
    camera.updateMatrixWorld()
    const sorted=bubbles.slice().sort((a,b)=>a.p.z-b.p.z)
    let read=0,batch=[]
    renderer.setRenderTarget(targets[read]);renderer.clear()
    function flush(){
      if(!batch.length)return
      const target=targets[1-read]
      blit(target,targets[read].texture)
      quad.material=material;u.behind.value=targets[read].texture;u.time.value=time
      for(const b of batch){
        const radius=b.bound
        quad.position.copy(b.p);quad.scale.setScalar(2.01*radius)
        u.center.value.copy(b.p);u.bound.value=radius;u.count.value=b.parts.length
        u.contact.value.copy(b.contact);u.indent.value=b.dent;u.stretch.value=b.stretch
        u.axis.value.copy(b.axis);u.neck.value=b.neck;u.rupture.value=b.hole
        u.filmBlend.value=b.transition?b.filmBlend??0:0;u.joining.value=b.mode==='merge'?1:0
        if(b.transition)u.sharedFilm.value.set(b.transition.seed,b.transition.spin)
        b.parts.forEach((l,i)=>{
          u.lobes.value[i].set(l.offset.x,l.offset.y,l.offset.z,l.r)
          u.film.value[i].set(l.seed,l.spin)
        })
        material.uniformsNeedUpdate=true;renderer.render(scene,camera)
      }
      read=1-read;batch=[]
    }
    for(const b of sorted){
      const k=2/(2-b.p.z)
      b.sx=b.p.x*k;b.sy=b.p.y*k;b.sr=b.bound*k*1.005
      if(batch.some(a=>Math.abs(a.sx-b.sx)<a.sr+b.sr&&Math.abs(a.sy-b.sy)<a.sr+b.sr))flush()
      batch.push(b)
    }
    flush();blit(null,targets[read].texture)
  }
  // A few wet specks from a torn film, in the same perspective as the membrane.
  const positions=new Float32Array(192*3),fades=new Float32Array(192)
  const sprayGeo=new T.BufferGeometry()
  sprayGeo.setAttribute('position',new T.BufferAttribute(positions,3))
  sprayGeo.setAttribute('fade',new T.BufferAttribute(fades,1))
  const sprayMat=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,
    uniforms:{ratio:{value:1}},vertexShader:`attribute float fade;varying float f;uniform float ratio;
      void main(){f=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=ratio*(1.+1.45*f);}`,
    fragmentShader:`varying float f;void main(){vec2 p=gl_PointCoord-.5;float a=1.-smoothstep(.16,.5,length(p));
      gl_FragColor=vec4(mix(vec3(.66,.02,.08),vec3(.97,.71,.69),.48*exp(-22.*dot(p+.16,p+.16))),a*f);}`})
  const sprayScene=new T.Scene(),spray=new T.Points(sprayGeo,sprayMat);spray.frustumCulled=false;sprayScene.add(spray)
  function droplets(drops){
    if(!drops.length)return
    const n=Math.min(drops.length,fades.length)
    for(let i=0;i<n;i++){drops[i].p.toArray(positions,i*3);fades[i]=Math.max(0,1-drops[i].age/drops[i].life)}
    sprayGeo.setDrawRange(0,n);for(const a of Object.values(sprayGeo.attributes))a.needsUpdate=true
    sprayMat.uniforms.ratio.value=renderer.getPixelRatio();renderer.render(sprayScene,camera)
  }
  return {resize,draw,droplets,dispose(){
    for(const t of targets)t.dispose()
    optics.dispose();plane.dispose();copy.dispose();material.dispose();sprayGeo.dispose();sprayMat.dispose();renderer.dispose()
  }}
}
