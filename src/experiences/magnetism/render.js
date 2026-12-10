import * as T from 'three'
import {particleMotion} from './motion.js'
import {pigmentBed,readReference} from './dynamics.js'

const vertex=`
  attribute vec4 grain;
  attribute vec3 tint;
  uniform sampler2D motion;
  uniform int side,mobileCount;
  uniform vec2 span;
  uniform float pixelRatio;
  varying vec3 pigment;
  varying float diameter,footprint,opacity;
  void main(){
    vec2 offset=vec2(0.);
    if(gl_VertexID<mobileCount){
      offset=texelFetch(motion,ivec2(gl_VertexID%side,gl_VertexID/side),0).xy;
    }
    gl_Position=vec4(2.*(position.xy+offset/span),0.,1.);
    diameter=(.73+.34*grain.w)*pixelRatio;
    footprint=ceil(diameter+1.);
    gl_PointSize=footprint;
    vec3 ink=max(tint,vec3(.08,.004,.022));
    pigment=ink*(.94+.02*grain.z)/(.36+.64*ink.r);
    opacity=.91;
  }`
const fragment=`
  varying vec3 pigment;
  varying float diameter,footprint,opacity;
  void main(){
    float d=length(gl_PointCoord-.5)*footprint;
    float coverage=1.-smoothstep(max(0.,diameter*.5-.5),diameter*.5+.5,d);
    gl_FragColor=vec4(pigment,coverage*opacity*min(1.,diameter));
  }`

export function pigmentRenderer(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
  renderer.setClearColor(0)
  let geometry=new T.BufferGeometry()
  let simulation,lastTime=0
  let reference,width=0,height=0,timer,disposed=false
  function populate(){
    if(!reference||!width||!height||disposed)return
    const count=Math.round(Math.max(300000,Math.min(500000,width*height*.5)))
    const bed=pigmentBed(count,reference,width/height)
    const next=new T.BufferGeometry()
    next.setAttribute('position',new T.BufferAttribute(bed.rest,3))
    next.setAttribute('grain',new T.BufferAttribute(bed.grain,4))
    next.setAttribute('tint',new T.BufferAttribute(bed.tint,3,true))
    simulation?.dispose()
    simulation=particleMotion(renderer,bed)
    u.side.value=simulation.side
    u.mobileCount.value=simulation.count
    points.geometry=next
    geometry.dispose()
    geometry=next
  }
  const vector=()=>({value:new T.Vector2()})
  const u={span:vector(),motion:{value:null},side:{value:1},mobileCount:{value:0},pixelRatio:{value:1}}
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,depthTest:false,blending:T.NormalBlending})
  const scene=new T.Scene(),camera=new T.Camera(),points=new T.Points(geometry,material)
  points.frustumCulled=false;scene.add(points)
  readReference().then(data=>{
    if(disposed)return
    reference=data
    populate()
  })
  return {resize(w,h){
    if(w<=0||h<=0||(w===width&&h===height))return
    width=w;height=h
    const short=Math.min(w,h)
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(3800000/(w*h)))
    renderer.setPixelRatio(scale);renderer.setSize(w,h,false)
    u.span.value.set(w/short,h/short);u.pixelRatio.value=scale
    clearTimeout(timer)
    if(reference)timer=setTimeout(populate,120)
  },render(s){
    const dt=Math.min(.04,s.time-lastTime)
    lastTime=s.time
    if(!simulation)return
    u.motion.value=simulation.step(s,u.span.value,dt)
    renderer.render(scene,camera)
  },dispose(){disposed=true;clearTimeout(timer);simulation?.dispose();material.dispose();geometry.dispose();renderer.dispose()}}
}
