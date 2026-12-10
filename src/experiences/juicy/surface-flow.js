import * as T from 'three'

const rows=96, columns=16
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)

// Trace uphill from the known outlet, then play the path downhill. The
// inverse surface metric converts projected gravity to a direction in UV.
function trace(geometry,sample,u,v,sourceV) {
  const path=[], du=new T.Vector3(), dv=new T.Vector3(), point=new T.Vector3()
  const step=(sourceV-v)/rows, delta=.0008
  let length=0
  for(let i=0;i<=rows;i++) {
    sample(geometry,u,v,'position',point)
    sample(geometry,u+delta,v,'position',du).sub(point).divideScalar(delta)
    sample(geometry,u,v+delta,'position',dv).sub(point).divideScalar(delta)
    if(i) length+=point.distanceTo(path[i-1].point)
    path.push({u,v,length,point:point.clone(),parallel:du.length()})
    const cross=du.dot(dv)
    const uphillU=dv.lengthSq()*du.y-cross*dv.y
    const uphillV=du.lengthSq()*dv.y-cross*du.y
    u+=step*T.MathUtils.clamp(uphillU/Math.max(.001,uphillV),-.65,.65)
    v+=step
  }
  return {path:path.reverse(),length}
}

export function surfaceFlow(fruit,sample,material,u,v,options) {
  const {sourceV,width,delay,drainTime}=options
  const {path,length}=trace(fruit.geometry,sample,u,v,sourceV)
  const travel=.85+.9*length
  const phase=T.MathUtils.randFloat(0,2*Math.PI)
  const count=(rows+1)*(columns+1)
  const base=new Float32Array(3*count), normals=new Float32Array(3*count)
  const colors=new Float32Array(4*count).fill(1), indices=[]
  const distance=[], profile=[], point=new T.Vector3()
  for(let i=0;i<=rows;i++) {
    const row=path[i], t=1-row.length/length
    distance.push(t)
    // Gradual changes in the wetted footprint leave softer edges on the
    // shoulder and concentrate the syrup as it approaches the underside.
    const spread=width*(.81+.20*Math.sin(phase+5.1*t)+.16*t)
    for(let j=0;j<=columns;j++) {
      const k=i*(columns+1)+j, lateral=2*j/columns-1
      const su=row.u+lateral*spread/row.parallel
      sample(fruit.geometry,su,row.v,'position',point).toArray(base,3*k)
      sample(fruit.geometry,su,row.v,'normal',point).normalize().toArray(normals,3*k)
      profile.push((1-lateral*lateral)**2)
      if(i<rows && j<columns) {
        const c=k+columns+1
        indices.push(k,c,k+1,k+1,c,c+1)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(base.slice(),3).setUsage(T.DynamicDrawUsage)
  const color=new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',color)
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,material)
  mesh.visible=false
  mesh.renderOrder=1
  fruit.add(mesh)
  let time=-delay
  return {
    travel,
    update(dt) {
      time+=dt
      if(time<0 || time>travel+drainTime+.7) {mesh.visible=false; return}
      mesh.visible=true
      const head=1.16*smooth(0,travel,time)
      const tail=1.15*smooth(travel*.74,travel+drainTime+.7,time)-.08
      for(let i=0;i<=rows;i++) {
        const t=distance[i]
        const supply=smooth(-.015,.10,t)*smooth(0,.11,t-tail)
        const covered=smooth(0,.13,head-t)*supply
        const arriving=Math.exp(-((head-t-.1)**2)/.011)
        const gather=.31+.41*t+.26*arriving
        // Overlap the graded perimeter of the existing attachment and
        // feather away inside it; there is no exposed edge at the outlet.
        const handoff=1-smooth(.91,1,t)
        for(let j=0;j<=columns;j++) {
          const k=i*(columns+1)+j, lobe=profile[k]
          const wet=covered*lobe
          const height=.0012+wet*(.010+.014*gather)*(width/.075)*handoff
          const p=3*k
          positions.setXYZ(k,base[p]+normals[p]*height,base[p+1]+normals[p+1]*height,base[p+2]+normals[p+2]*height)
          color.setW(k,wet*(.47+.42*gather)*handoff)
        }
      }
      positions.needsUpdate=color.needsUpdate=true
      geometry.computeVertexNormals()
    },
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}
  }
}
