import * as T from 'three'
import { surfaceFlow } from './surface-flow.js'

const ease = (a, b, value) => T.MathUtils.smoothstep(value, a, b)
const sides = 28
const rings = 64
const filmRows = 12
const blendRows = 16
const joinRow = filmRows + blendRows
const between = (low,high) => T.MathUtils.randFloat(low,high)

// Interpolate the very same triangles as the sculpted sphere's UV grid.
// This retains its dimples, asymmetry, small ridges, and shifted bottom tip.
function surfaceAt(geometry, u, v, attribute, out) {
  const {widthSegments: w, heightSegments: h} = geometry.parameters
  const x = T.MathUtils.euclideanModulo(u, 1) * w
  const y = T.MathUtils.clamp(1-v, 0, 1) * h
  const col = Math.floor(x), row = Math.min(h-1, Math.floor(y))
  const fx = x-col, fy = y-row
  const a = row*(w+1) + col
  const upper = fx+fy <= 1
  const indices = upper ? [a,a+1,a+w+1] : [a+w+2,a+w+1,a+1]
  const weights = upper ? [1-fx-fy,fx,fy] : [fx+fy-1,1-fx,1-fy]
  const data = geometry.attributes[attribute]
  out.set(0,0,0)
  for (let i=0; i<3; i++) {
    out.x += weights[i]*data.getX(indices[i])
    out.y += weights[i]*data.getY(indices[i])
    out.z += weights[i]*data.getZ(indices[i])
  }
  return out
}

function skin(material) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array((joinRow+rings+1)*sides*3),3).setUsage(T.DynamicDrawUsage))
  const indices=[]
  for (let i=0;i<joinRow+rings;i++) for (let j=0;j<sides;j++) {
    const a=i*sides+j, b=i*sides+(j+1)%sides
    indices.push(a,b,a+sides,b,b+sides,a+sides)
  }
  const colors=new Float32Array((joinRow+rings+1)*sides*4).fill(1)
  for(let i=0;i<joinRow;i++) {
    const alpha=i<=filmRows ? .34*ease(0,1,i/filmRows) : .34+.66*ease(0,1,(i-filmRows)/blendRows)
    for(let j=0;j<sides;j++) colors[(i*sides+j)*4+3]=alpha
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,4))
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  return mesh
}

const cosine=Array.from({length:sides},(_,j)=>Math.cos(2*Math.PI*j/sides))
const sine=Array.from({length:sides},(_,j)=>Math.sin(2*Math.PI*j/sides))

// Distance along world -Y to the plane 9% above the bottom of the
// viewport. In clip space its inside half-space is y + .82w >= 0.
function clearancePlane(camera,plane,matrix) {
  camera.updateWorldMatrix(true,false)
  const m=matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
  plane.setComponents(m[1]+.82*m[3],m[5]+.82*m[7],m[9]+.82*m[11],m[13]+.82*m[15]).normalize()
}

function recipe(quick, heavy=false) {
  const pulse = {
    radius:quick ? between(.075,.10) : between(.12,.158),
    reach:quick ? between(.08,.17) : between(.44,.88),
    duration:quick ? between(1.35,2.15) : between(3.7,5.3),
    aspect:quick ? between(1.05,1.15) : between(1.13,1.34),
    widthScale:1,
    root:quick ? between(.13,.16) : between(.179,.22)
  }
  if (heavy) {
    pulse.widthScale = between(1.5,1.65)
    const radiusScale = Math.cbrt(between(1.7,1.95))
    pulse.radius *= radiusScale
    // Aspect preserves volume. Bias the extra syrup toward fullness,
    // with only a small increase in vertical stretch at pinch-off.
    pulse.aspect *= 1.075 / radiusScale
    pulse.reach *= 1.08
  }
  return pulse
}

// Map each meridian to the underside using the mesh's local XZ-to-UV
// differential. Every sample then lands on an actual cherry triangle.
function wetFootprint(fruit,u,v,anchor,width) {
  const geometry=fruit.geometry, delta=.001
  const du=surfaceAt(geometry,u+delta,v,'position',new T.Vector3()).sub(anchor).divideScalar(delta)
  const dv=surfaceAt(geometry,u,v+delta,'position',new T.Vector3()).sub(anchor).divideScalar(delta)
  const det=du.x*dv.z-du.z*dv.x
  const patch=[]
  for(let i=0;i<=filmRows;i++) {
    const fraction=i/filmRows
    for(let j=0;j<sides;j++) {
      const x=cosine[j],z=sine[j]
      const upslope=x*Math.cos(2*Math.PI*u)*-1+z*Math.sin(2*Math.PI*u)
      const extent=width*(1.05+.49*upslope+.09*Math.sin(3*j*2*Math.PI/sides+u))
      const distance=extent*(1-.48*fraction)
      const su=u+distance*(dv.z*x-dv.x*z)/det
      const sv=v+distance*(du.x*z-du.z*x)/det
      patch.push({
        point:surfaceAt(geometry,su,sv,'position',new T.Vector3()).sub(anchor),
        normal:surfaceAt(geometry,su,sv,'normal',new T.Vector3()).normalize()
      })
    }
  }
  return patch
}

const p0=new T.Vector3(), p1=new T.Vector3(), p2=new T.Vector3(), end=new T.Vector3()
function shape(mesh, depth, root, radius, aspect, progress, widthScale=1) {
  mesh.visible=root>.001
  if (!mesh.visible) return 0
  const data=mesh.geometry.attributes.position
  const top=.82*root
  const pinch=ease(.67,1,progress)
  const h=radius*aspect, w=radius/Math.sqrt(aspect)
  const center=-depth-h*(.08+.92*pinch)
  const bottom=Math.min(-depth,center-h)
  const blend=w*w*.65*(1-pinch)
  function radiusAt(y) {
    const q=(top-y)/Math.max(.0001,top+depth)
    const v=T.MathUtils.clamp(q,0,1)
    const traveling=.115*Math.exp(-((v-progress*.98)**2)/.030)*Math.sin(Math.PI*progress)
    const section=root*widthScale*(.14+.23*(1-progress)+1.55*(1-v)**2+traveling)
    const upper=section**2*4*q*(1-q)
    const lower=h>.00001 ? w*w*(1-((y-center)/h)**2) : -1
    const overlap=Math.max(0,blend-Math.abs(upper-lower))
    return Math.sqrt(Math.max(0,Math.max(upper,lower)+overlap*overlap/(4*Math.max(.000001,blend))))
  }

  const patch=mesh.userData.patch
  const wet=ease(0,.055,root)
  mesh.material.opacity=wet
  const thickness=.003+.010*wet
  for(let i=0;i<=filmRows;i++) {
    const offset=.0007+thickness*(i/filmRows)**2
    for(let j=0;j<sides;j++) {
      const k=i*sides+j, sample=patch[k]
      p0.copy(sample.point).addScaledVector(sample.normal,offset)
      data.setXYZ(k,p0.x,p0.y,p0.z)
    }
  }
  const joinY=-.37*depth, joinR=radiusAt(joinY)
  const step=Math.max(.00001,(joinY-bottom)*.001)
  const slope=(joinR-radiusAt(joinY-step))/step
  for(let j=0;j<sides;j++) {
    // A cubic meridian shares the film's incoming tangent and the falling
    // neck's outgoing tangent. All three regions share indexed vertices.
    p0.fromBufferAttribute(data,filmRows*sides+j)
    p1.fromBufferAttribute(data,(filmRows-1)*sides+j)
    p1.subVectors(p0,p1).normalize()
    end.set(joinR*cosine[j],joinY,joinR*sine[j])
    const handle=p0.distanceTo(end)/3
    p1.multiplyScalar(handle).add(p0)
    p2.set(slope*cosine[j],1,slope*sine[j]).normalize().multiplyScalar(handle).add(end)
    for(let k=1;k<blendRows;k++) {
      const t=k/blendRows, a=1-t
      const b0=a*a*a,b1=3*a*a*t,b2=3*a*t*t,b3=t*t*t
      data.setXYZ((filmRows+k)*sides+j,
        b0*p0.x+b1*p1.x+b2*p2.x+b3*end.x,
        b0*p0.y+b1*p1.y+b2*p2.y+b3*end.y,
        b0*p0.z+b1*p1.z+b2*p2.z+b3*end.z)
    }
  }
  for(let i=0;i<=rings;i++) {
    const t=(1-Math.cos(Math.PI*i/rings))*.5
    const y=T.MathUtils.lerp(joinY,bottom,t), r=radiusAt(y)
    for(let j=0;j<sides;j++) data.setXYZ((joinRow+i)*sides+j,r*cosine[j],y,r*sine[j])
  }
  data.needsUpdate=true
  mesh.geometry.computeVertexNormals()
  return center
}
export function cherrySyrup(scene, camera, sculpture) {
  const caster=new T.Raycaster()
  const active=new Set()
  const material=new T.MeshPhysicalMaterial({
    color:0xb50d22, transmission:.73, roughness:.075, ior:1.46,
    thickness:.16, attenuationColor:0x9e081c, attenuationDistance:.27,
    clearcoat:1, clearcoatRoughness:.045, emissive:0x480311,
    side:T.DoubleSide
  })
  // Transmitted rays that leave the black camera frame still collect light
  // from the studio through the curved far side of the syrup.
  material.onBeforeCompile = shader => {
    const volume = T.ShaderChunk.transmission_fragment.replace('material.transmissionAlpha = mix', `
      vec3 ray = refract(-v, n, 1. / material.ior);
      vec3 farNormal = normalize(n - 2. * dot(n,ray) * ray);
      vec3 exitRay = refract(ray, -farNormal, material.ior);
      vec3 internalRay = reflect(ray,farNormal);
      vec3 throughLight = textureCubeUV(envMap, normalize(mix(internalRay,exitRay,step(.01,dot(exitRay,exitRay)))), .09).rgb;
      vec3 bouncedLight = textureCubeUV(envMap, internalRay,.13).rgb;
      transmitted.rgb += vec3(.43,.005,.016) * (.16 + .64*throughLight + .20*bouncedLight);
      material.transmissionAlpha = mix`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <transmission_fragment>',volume)
  }
  function pick(x,y,canvas) {
    const rect=canvas.getBoundingClientRect()
    caster.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera)
    const hit=caster.intersectObjects(sculpture.children,false)[0]
    return hit?.object.userData.releasesJuice ? hit : null
  }
  function start(hit) {
    if (!hit || active.size) return false
    const fruits=sculpture.children.filter(child=>child.userData.releasesJuice)
    const lead=hit.object, partner=fruits.find(fruit=>fruit!==lead)
    if(!partner) return false
    const heavyFruit=Math.random()<.5 ? lead : partner
    function add(fruit,quick,delay,offset,repeat=false,sourceV=null) {
      const eye=fruit.worldToLocal(camera.getWorldPosition(new T.Vector3()))
      const u=Math.atan2(eye.z,-eye.x)/(2*Math.PI)+offset+between(-.025,.025)
      const v=between(.12,.21)
      const anchor=surfaceAt(fruit.geometry,u,v,'position',new T.Vector3())
      const film=material.clone()
      film.onBeforeCompile=material.onBeforeCompile
      film.vertexColors=true
      film.transparent=true
      film.depthWrite=false
      film.side=T.FrontSide
      const pool=skin(film)
      pool.visible=false
      scene.add(pool)
      const pulses=[recipe(quick,!quick && fruit===heavyFruit)]
      if(repeat) pulses.push(recipe(true))
      pool.userData.patch=wetFootprint(fruit,u,v,anchor,pulses[0].root*pulses[0].widthScale)
      let side=null
      if(sourceV!==null) {
        const coating=film.clone()
        coating.onBeforeCompile=film.onBeforeCompile
        side=surfaceFlow(fruit,surfaceAt,coating,u,v,{
          sourceV,width:between(.062,.086)*(quick ? 1 : 1.4),
          delay,drainTime:pulses[0].duration
        })
      }
      active.add({fruit,anchor,pool,pulses,side,time:-delay-(side?.travel ?? 0),stage:'feed',falling:[],
        lastDepth:0,lastRoot:0})
    }
    const sign=Math.random()<.5 ? -1 : 1
    add(lead,false,0,-.085*sign)
    add(partner,true,between(.55,1.05),.14*sign)
    add(partner,false,between(1.6,2.5),-.095*sign,true)
    add(lead,true,between(2.8,3.9),.15*sign)
    // Separate surface-fed outlets let the original underside pours keep
    // their timing. Each uses the same attachment, release and clearance.
    add(lead,false,between(.05,.38),.015*sign,false,between(.66,.78))
    add(partner,true,between(.52,1.2),.035*sign,false,between(.56,.71))
    add(Math.random()<.5 ? lead : partner,true,between(1.7,2.6),-.18*sign,false,between(.43,.59))
    return true
  }
  const roundDrop=new T.SphereGeometry(1,40,36)
  const plane=new T.Plane(), viewProjection=new T.Matrix4()
  // Reserve enough room for the entire radial footprint, including the
  // perspective difference between the near and far sides of each ring.
  function below(point,radius) {
    return (plane.distanceToPoint(point)-radius)/plane.normal.y
  }
  function release(fx,radius,aspect,center) {
    const finish=material.clone()
    finish.onBeforeCompile=material.onBeforeCompile
    finish.transparent=true
    finish.depthWrite=false
    const mesh=new T.Mesh(roundDrop,finish)
    mesh.position.copy(fx.pool.position)
    mesh.position.y+=center
    mesh.renderOrder=3
    scene.add(mesh)
    fx.falling.push({mesh,radius,aspect,age:0,room:Math.max(.001,below(mesh.position,radius*aspect))})
  }
  function advanceOutlet(fx) {
    const {pool}=fx
    pool.position.copy(fx.anchor)
    fx.fruit.localToWorld(pool.position)
    fx.fruit.getWorldQuaternion(pool.quaternion)
    const pulse=fx.pulses[0]
    const radialMargin=1.95*pulse.root*pulse.widthScale*Math.hypot(plane.normal.x,plane.normal.z)
    const room=Math.max(0,below(pool.position,radialMargin))
    // Fit the whole deformation, leaving a visible flight corridor below
    // the release point. Re-evaluate during resizing, floating and rotation.
    const budget=room*.80
    const maxRadius=Math.min(pulse.radius,budget*.56/(2*pulse.aspect))
    const reach=Math.min(pulse.reach,budget-2*maxRadius*pulse.aspect)
    if(fx.stage==='recoil') {
      const p=ease(0,.72,fx.time)
      shape(pool,Math.min(room*.80,fx.lastDepth)*(1-p),fx.lastRoot*(1-p),0,1,1-p,pulse.widthScale)
      if(p===1) {
        fx.pulses.shift()
        fx.time=0
        fx.stage=fx.pulses.length ? 'feed' : 'done'
      }
      return
    }
    const p=T.MathUtils.clamp(fx.time/pulse.duration,0,1)
    const grow=ease(0,.33,p)
    const root=Math.min(pulse.root,budget*.55)*grow
    const radius=maxRadius*Math.cbrt(ease(0,1,p))
    const aspect=1+(pulse.aspect-1)*ease(.28,.97,p)
    const depth=reach*(.09*grow+.91*ease(.12,1,p))
    const center=shape(pool,depth,root,radius,aspect,p,pulse.widthScale)
    if(p===1) {
      if(radius>.001) release(fx,radius,aspect,center)
      fx.lastDepth=depth
      fx.lastRoot=root
      fx.stage='recoil'
      fx.time=0
      shape(pool,depth,root,0,1,1,pulse.widthScale)
    }
  }
  function discardDrop(drop) {
    drop.mesh.removeFromParent()
    drop.mesh.material.dispose()
  }
  function remove(fx) {
    fx.side?.dispose()
    fx.pool.removeFromParent()
    fx.pool.geometry.dispose()
    fx.pool.material.dispose()
    fx.falling.forEach(discardDrop)
    active.delete(fx)
  }
  function update(dt) {
    if(!active.size) return
    clearancePlane(camera,plane,viewProjection)
    for(const fx of active) {
      fx.side?.update(dt)
      fx.time+=dt
      if(fx.time<0) continue
      if(fx.stage!=='done') advanceOutlet(fx)
      for(let i=fx.falling.length-1;i>=0;i--) {
        const drop=fx.falling[i]
        const aspect=1.035+(drop.aspect-1.035)*(1-ease(0,.27,drop.age))
        const width=drop.radius/Math.sqrt(aspect)
        drop.mesh.scale.set(width,drop.radius*aspect,width)
        drop.mesh.position.y-=(.10+4.1*drop.age+2.05*dt)*dt
        drop.age+=dt
        const remaining=below(drop.mesh.position,drop.radius*aspect)
        drop.mesh.material.opacity=ease(0,1,remaining/drop.room)
        if(remaining<=0) {
          discardDrop(drop)
          fx.falling.splice(i,1)
        }
      }
      if(fx.stage==='done' && !fx.falling.length) remove(fx)
    }
  }
  return {pick,start,update,dispose(){
    for(const fx of active) remove(fx)
    roundDrop.dispose()
    material.dispose()
  }}
}
