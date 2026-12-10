import * as T from 'three'
import {signs} from './signs.js'

// Register the geometry to one calibrated camera, in source-image pixel units.
export const distance=2350
const W=1792,H=1008,cx=845,cy=504
const eye=new T.Vector3(0,0,distance)
const point=(x,y,z)=>new T.Vector3((x-cx)*(1-z/distance),(cy-y)*(1-z/distance),z)
const rad=T.MathUtils.degToRad

function outline(path){
  const shape=new T.Shape()
  for(const [,op,args] of path.matchAll(/([MLQZ])([^MLQZ]*)/g)){
    const v=args.trim().split(/\s+/).map(Number)
    if(op==='M')shape.moveTo(...v)
    if(op==='L')shape.lineTo(...v)
    if(op==='Q')shape.quadraticCurveTo(...v)
  }
  return shape.getPoints(5)
}

export function makeSculpture(photo){
  const root=new T.Group(),plates=[]
  const steel=new T.MeshStandardMaterial({color:0x39332f,roughness:.72,metalness:.38})
  const edge=new T.MeshStandardMaterial({color:0x513d35,roughness:.64,metalness:.48})
  const back=new T.MeshStandardMaterial({color:0x35302d,roughness:.85,metalness:.3})
  const lamp=new T.PointLight(0xff1005,1600,350,2)
  const projected=new T.ShaderMaterial({
    uniforms:{atlas:{value:photo},lampPower:{value:lamp.intensity},lampWorld:{value:new T.Vector3()}},side:T.DoubleSide,
    vertexShader:`attribute vec3 sourceUV; attribute float exposure; varying vec3 uvq; varying float seen;
      uniform vec3 lampWorld;
      varying vec3 toLamp,faceNormal;
      varying vec3 local; void main(){
      faceNormal=normalMatrix*normal;
      toLamp=(viewMatrix*vec4(lampWorld,1.)-modelViewMatrix*vec4(position,1.)).xyz;
      uvq=sourceUV;seen=exposure;local=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D atlas; varying vec3 uvq; varying float seen; varying vec3 local;
      uniform float lampPower;
      varying vec3 toLamp,faceNormal;
      void main(){
      vec2 uv=uvq.xy/uvq.z;
      // Fold only the out-of-frame pole coordinates back into bare weathered metal.
      const float strip=62./1008.;
      if(uv.y<0.)uv.y=strip-abs(mod(-uv.y,2.*strip)-strip);
      vec3 photographed=texture2D(atlas,uv).rgb;
      vec2 pixel=vec2(uv.x,1.-uv.y)*vec2(1792.,1008.);
      vec2 lens=pixel-vec2(904.,105.);
      if(lampPower==0. && abs(lens.x)<84. && abs(lens.y)<73.){
        float spill=1.-smoothstep(.82,1.,length(lens/vec2(84.,73.)));
        // Separate the baked red cast from the housing's neutral reflections.
        photographed.r=mix(photographed.r,min(photographed.r,1.18*photographed.g+.001),spill);
        float glass=1.-smoothstep(.87,1.12,length(lens/vec2(32.,34.)));
        vec3 unlit=texture2D(atlas,uv-vec2(0.,96./1008.)).rgb;
        photographed=mix(photographed,unlit*.72+photographed*.018,glass);
      }
      vec2 metalUV=vec2(.458,.007)+fract(vec2(local.x+local.z,local.y)*.008)*vec2(.026,.055);
      vec3 metal=texture2D(atlas,metalUV).rgb*.62;
      vec3 surface=mix(metal,photographed,smoothstep(-.07,.27,seen));
      // The photo material uses baked lighting, so evaluate the moving lamp
      // explicitly here with the same power and cutoff as the physical light.
      float d=max(length(toLamp),1.);
      float cutoff=max(0.,1.-pow(d/350.,4.));
      float diffuse=max(0.,dot(normalize(faceNormal),toLamp/d));
      vec3 bounce=vec3(1.,.005,.002)*(surface+.018)*diffuse*lampPower*cutoff*cutoff/max(d*d,900.);
      gl_FragColor=vec4(surface+bounce,1.);
      #include <colorspace_fragment>
      }`})
  function mesh(geometry,material=projected,parent=root){
    const object=new T.Mesh(geometry,material)
    parent.add(object)
    return object
  }
  function cylinder(x,y,z,rt,rb,height){
    const m=mesh(new T.CylinderGeometry(rt,rb,height,64))
    m.position.set(x,y,z)
    return m
  }
  cylinder(0,-166,0,38,43,676)
  // Keep the original radius and angular registration at the last photographed ring.
  const lowerTube=new T.CylinderGeometry(43,43,20000,64,1,true)
  lowerTube.translate(0,-338-10000,0)
  mesh(lowerTube).position.y=-166
  for(const [y,r,h] of [[132,41,14],[108,42,8],[40,50,72],[-90,48,27],[-153,45,12],[-320,51,28],[-405,46,16]]){
    cylinder(0,y,0,r,r+1,h)
  }
  function rail(a,b,height,depth){
    const dir=b.clone().sub(a)
    const m=mesh(new T.BoxGeometry(dir.length(),height,depth))
    m.position.copy(a).lerp(b,.5)
    m.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir.normalize())
  }

  // Two perpendicular signal faces meet at the front ridge of a cast housing.
  const housing=mesh(new T.BoxGeometry(129,291,124,4,8,4))
  housing.position.set(6,299,-1)
  housing.rotation.y=rad(40)
  const cap=mesh(new T.SphereGeometry(1,64,24,0,Math.PI*2,0,Math.PI/2))
  cap.position.set(1,442,0);cap.scale.set(66,50,65)
  cylinder(2,157,0,68,48,25)
  const knob=mesh(new T.SphereGeometry(7,16,12))
  knob.position.set(2,490,0)
  // Each visor is an open cowl, longer over the lens than beneath it.
  function signal(x,y,z,angle,r){
    const g=new T.Group()
    root.add(g);g.position.copy(point(x,y,z));g.rotation.y=rad(angle)
    if(x===904&&y===105){g.add(lamp);lamp.position.set(0,0,29)}
    const bezel=mesh(new T.CylinderGeometry(r+3,r+4,8,48),projected,g)
    bezel.rotation.x=Math.PI/2
    const lens=mesh(new T.SphereGeometry(1,40,24),projected,g)
    lens.scale.set(r,r,9);lens.position.z=5
    const vertices=[],indices=[]
    for(let j=0;j<=1;j++)for(let i=0;i<=64;i++){
      const a=i*Math.PI/32,top=(1+Math.sin(a))/2
      vertices.push((r+2+j*3)*Math.cos(a),(r+2+j*3)*Math.sin(a),3+j*(8+41*top))
      if(i&&j){const k=65+i;indices.push(k-66,k-65,k,k-66,k,k-1)}
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    mesh(geo,projected,g)
  }
  for(let i=0;i<3;i++){
    signal(904,105+i*96,62,31,35)
    signal(777,120+i*89,46,-62,30)
  }

  const depths=[22,-21,38,-7,34,0,93]
  const angles=[39,-27,20,-19,33,-24,-12]
  signs.forEach(([name,px,py,path],i)=>{
    const pivot=new T.Group()
    root.add(pivot);pivot.name=name;pivot.position.copy(point(px,py,depths[i]))
    pivot.rotation.set(rad([3,-3,1,-2,2,-3,1][i]),rad(angles[i]),0,'YXZ')
    const normal=new T.Vector3(0,0,1).applyQuaternion(pivot.quaternion)
    const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,pivot.position)
    const inverse=pivot.quaternion.clone().invert()
    const contour=outline(path).map(({x,y})=>{
      const ray=new T.Ray(eye,point(x,y,0).sub(eye).normalize())
      const local=ray.intersectPlane(plane,new T.Vector3()).sub(pivot.position).applyQuaternion(inverse)
      return new T.Vector2(local.x,local.y)
    })
    const geo=new T.ExtrudeGeometry(new T.Shape(contour),{depth:4.4,bevelEnabled:false})
    geo.translate(0,0,-4.4)
    // ExtrudeGeometry groups both caps together; separate the unphotographed rear.
    const pos=geo.attributes.position, capCount=geo.groups[0].count
    geo.clearGroups();geo.addGroup(0,capCount/2,1);geo.addGroup(capCount/2,capCount/2,0)
    geo.addGroup(capCount,pos.count-capCount,2)
    const plate=mesh(geo,[projected,back,edge],pivot)
    plate.userData.plate=pivot
    plates.push(pivot)
    const left=px<cx
    const mountYs=i===2?[613,698]:i===5?[836,902]:[py]
    for(const y of mountYs){
      const socket=point(px,y,depths[i]-6)
      const innerY=y+(left?1:-1)*(left?17:-9)
      rail(point(cx+(left?-27:27),innerY,27),socket,15,12)
      const bolt=mesh(new T.CylinderGeometry(4.5,5,5,6),steel)
      bolt.rotation.x=Math.PI/2;bolt.position.copy(socket);bolt.position.z+=8
    }
  })

  // Homogeneous UVs undo the source perspective on each angled plate. The
  // coordinates stay attached to the mesh as it rotates or scales.
  root.updateMatrixWorld(true)
  root.traverse(m=>{
    if(!m.isMesh)return
    const geo=m.geometry,pos=geo.attributes.position,n=geo.attributes.normal
    const uv=[],visibility=[],v=new T.Vector3(),normal=new T.Vector3(),view=new T.Vector3()
    const matrix=new T.Matrix3().getNormalMatrix(m.matrixWorld)
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld)
      const q=(distance-v.z)/distance
      uv.push((cx*q+v.x)/W,((H-cy)*q+v.y)/H,q)
      normal.fromBufferAttribute(n,i).applyMatrix3(matrix).normalize()
      visibility.push(view.copy(eye).sub(v).normalize().dot(normal))
    }
    geo.setAttribute('sourceUV',new T.Float32BufferAttribute(uv,3))
    geo.setAttribute('exposure',new T.Float32BufferAttribute(visibility,1))
  })
  return {root,plates,
    setLamp(on){
      lamp.intensity=on?1600:0
      projected.uniforms.lampPower.value=lamp.intensity
    },
    updateLampPosition(){lamp.getWorldPosition(projected.uniforms.lampWorld.value)}
  }
}
