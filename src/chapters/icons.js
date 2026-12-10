import * as T from 'three'
import {wireObject,chapterSymbol,sparkle} from '../main-red/wires.js'
const tau=2*Math.PI
const vec=(x,y,z=0)=>new T.Vector3(x,y,z)
const wrap={wrapU:true}
function orbit(path,radii,closed=true,rows=48){
  const curve=new T.CatmullRomCurve3(path.map(p=>vec(...p)),closed,'centripetal')
  curve.arcLengthDivisions=600
  const count=120,frames=curve.computeFrenetFrames(count,closed)
  return wireObject((u,v)=>{
    const k=Math.min(count-1,Math.floor(u*count)),p=curve.getPointAt(u),axis=curve.getTangentAt(u)
    const n=frames.normals[k].clone().lerp(frames.normals[k+1],u*count-k)
    n.addScaledVector(axis,-n.dot(axis)).normalize()
    const b=axis.clone().cross(n),[wide,thin,twist]=radii(u)
    const x=wide*Math.cos(v*tau),y=thin*Math.sin(v*tau)
    return p.addScaledVector(n,x*Math.cos(twist)-y*Math.sin(twist)).addScaledVector(b,x*Math.sin(twist)+y*Math.cos(twist))
  },rows,14,{wrapU:closed,wrapV:true,flip:true})
}
function heartPair(){
  const near=chapterSymbol(0),far=chapterSymbol(0)
  near.group.position.set(-.27,-.16,.28)
  far.group.scale.setScalar(.87);far.group.position.set(.39,.28,-.26)
  far.group.rotation.z=-.39;far.group.rotation.y=.16
  return [far,near]
}
// Corresponding inner and outer profiles keep the V and point in the face of
// the band itself. A circular tube around a tight turn would round them off.
function heartProfile(points){
  const path=new T.CurvePath()
  let start=vec(...points[0])
  for(let i=1;i<points.length;i+=3){
    const end=vec(...points[i+2])
    path.add(new T.CubicBezierCurve3(start,vec(...points[i]),vec(...points[i+1]),end))
    start=end
  }
  return path
}
function heartRing(){
  const outer=heartProfile([[0,.65],[.025,.65],[.21,1.03],[.60,1.03],
    [.96,1.03],[1.175,.78],[1.175,.42],
    [1.175,-.14],[.77,-.51],[.29,-.88],[.15,-.986],[.025,-1.075],[0,-1.075]])
  const inner=heartProfile([[0,.27],[.022,.27],[.23,.66],[.58,.66],
    [.78,.66],[.82,.48],[.82,.33],
    [.82,-.02],[.49,-.34],[.19,-.56],[.10,-.626],[.014,-.68],[0,-.68]])
  return wireObject((u,t)=>{
    const k=1-Math.abs(2*u-1),a=outer.getPoint(k),b=inner.getPoint(k)
    const p=b.lerp(a,.5+.5*Math.cos(t*tau))
    return vec(u>.5?-p.x:p.x,p.y,.192*Math.sin(t*tau))
  },54,16,{wrapU:true,wrapV:true,flip:true})
}

// A uniform cubic spline carries the ribbon through both lobes, across its
// return and around the lower curl, closing behind the forward sweep.
class RibbonSpine extends T.Curve{
  constructor(points){
    super()
    const p=points.map(coords=>vec(...coords))
    this.controls=[p.at(-1),...p,p[0],p[1]]
  }
  getPoint(t){
    const p=this.controls,s=t*(p.length-3),i=Math.min(Math.floor(s),p.length-4),f=s-i
    return p[i].clone().multiplyScalar((1-f)**3/6)
      .addScaledVector(p[i+1],(3*f**3-6*f*f+4)/6)
      .addScaledVector(p[i+2],(-3*f**3+3*f*f+3*f+1)/6)
      .addScaledVector(p[i+3],f**3/6)
  }
}
function heartRibbon(){
  const curve=new RibbonSpine([[-.27,-.48,-.20],[-.58,-.36,-.19],[-1.03,.04,-.12],
    [-1.04,.55,0],[-.81,.86,.04],[-.43,.88,.04],[-.16,.59,.03],[0,.38,.04],
    [.17,.61,-.03],[.44,.89,-.12],[.82,.86,-.15],[1.06,.62,-.09],
    [1.04,.35,.05],[.86,.15,.19],[.50,-.01,.30],[.08,-.17,.33],
    [-.21,-.34,.29],[-.33,-.56,.19],[-.28,-.77,.09],[-.12,-.93,.04],
    [.056,-.97,-.02],[.10,-.81,-.12],[.028,-.65,-.20],[-.11,-.55,-.23]])
  curve.arcLengthDivisions=650
  return wireObject((u,t)=>{
    const p=curve.getPointAt(u),axis=curve.getTangentAt(u)
    const lateral=vec(0,0,1).cross(axis).normalize(),depth=axis.clone().cross(lateral)
    const twist=.25+Math.PI*(T.MathUtils.smoothstep(u,.41,.86)+T.MathUtils.smoothstep(u,.87,1))
    const taper=1-.42*(1-T.MathUtils.smoothstep(p.y,-.87,-.39))
    const wide=.204*taper*Math.cos(t*tau),thin=.087*taper*Math.sin(t*tau)
    p.addScaledVector(lateral,wide*Math.cos(twist)-thin*Math.sin(twist))
      .addScaledVector(depth,wide*Math.sin(twist)+thin*Math.cos(twist))
    // Shape both edges of the band into the same medial fold, leaving
    // clearance through the tight turn on its inner edge.
    const notch=T.MathUtils.smoothstep(p.y,.14,.42)*Math.exp(-Math.abs(p.x)/.105)
    return p.set(.9494*p.x,.9401*(p.y-.145*notch),p.z)
  },68,14,{wrapU:true,wrapV:true,flip:true})
}
function warpedStar(){
  return wireObject((u,t)=>{
    const p=sparkle(u,t),a=.30+.22*p.y
    const x=p.x*(1-.17*p.y),y=p.y+.16*p.x
    return vec(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),p.z+.14*p.x*p.y)
  },32,20,wrap)
}
function crossed(){
  // Two complete parent sparkles cross on their long axes. Rolling each
  // around its axis puts the short arms and convex bellies at distinct depths.
  return [[Math.PI/4,.50,.68,.10],[-Math.PI/4,-.34,.78,-.10]].map(([diagonal,roll,width,z])=>{
    const star=wireObject(sparkle,32,20,wrap)
    star.group.scale.set(1.22,width,.62)
    star.group.rotation.set(roll,0,diagonal,'ZXY')
    star.group.position.z=z
    return star
  })
}

function sixPoint(){
  // Carry the parent's concave quarter-arc into six 60-degree sectors.
  // At the forward pole it fades into a single convex belly.
  const soft=n=>(n*n+.0004)**.34-.0004**.34
  return wireObject((u,t)=>{
    const lat=Math.PI*(t-.5),lon=tau*u,c=Math.cos(lat)
    const x=c*Math.sin(lon),y=Math.sin(lat),z=c*Math.cos(lon),r=Math.hypot(x,y)
    if(r<1e-8)return vec(0,0,.56*z)
    const a=1.5*(Math.atan2(y,x)-Math.PI/2)
    const edge=((soft(Math.cos(a))+soft(Math.sin(a)))/soft(1))**(-1/.68)
    const radius=.46+(edge-.46)*r**4
    return vec(1.2471*x*radius,1.08*y*radius,.56*z)
  },48,26,wrap)
}
function twistedLobes(){
  return wireObject((u,t)=>{
    const x=-Math.cos(Math.PI*t),a=u*tau
    const radius=Math.sin(Math.PI*t)*(.071+.72*(1-Math.exp(-((x-.31)**2)/.19))*(.73-.39*x))
    const twist=2.5*T.MathUtils.smoothstep(x,-.25,.70)
    const fullness=1+.145*T.MathUtils.smoothstep(x,.36,.73)
    const y=fullness*radius*Math.cos(a),z=.78*fullness*radius*Math.sin(a)
    const height=1-.06*(1-T.MathUtils.smoothstep(x,-.7,.10))+.09*T.MathUtils.smoothstep(x,.35,.76)
    return vec(1.23*x,height*(y*Math.cos(twist)-z*Math.sin(twist))+.035*Math.sin(3*x),y*Math.sin(twist)+z*Math.cos(twist))
  },24,35,wrap)
}
function ring(){
  return wireObject((u,t)=>{
    const r=.85+.155*Math.cos(t*tau)
    return vec(r*Math.cos(u*tau),r*Math.sin(u*tau),.155*Math.sin(t*tau))
  },46,14,{wrapU:true,wrapV:true})
}
function knot(){
  const path=Array.from({length:72},(_,i)=>{
    const a=i*tau/72
    return [.44*(Math.sin(a)+2*Math.sin(2*a)),.44*(2*Math.cos(2*a)-Math.cos(a)),.25*Math.sin(3*a)]
  })
  // Both icons are fitted by height: preserve the ring's tube-diameter
  // to displayed-height ratio and inset the spine to keep the footprint.
  const height=2.4344,width=2.6129,oldRadius=.118
  const radius=.155*height/(2*(.85+.155))
  const inset=span=>(span-2*radius)/(span-2*oldRadius)
  return orbit(path.map(([x,y,z])=>[x*.988*inset(width),y*.987*inset(height),z]),
    ()=>[radius,radius,0],true,75)
}
export const chapters=[
  {paths:['juicy','enchant','magnetism'],icons:[heartPair,heartRing,heartRibbon]},
  {paths:['system-failure','stop','alarm'],icons:[warpedStar,crossed,sixPoint]},
  {paths:['thorns','silence','temptation'],icons:[twistedLobes,ring,knot]}
]
