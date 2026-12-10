import * as T from 'three'
import {Sound} from '../red03/audio.js'
import {chromeStudio} from './reflections.js'
import {release} from '../red03/studio.js'

const unit=160
const uv=(x,y)=>[x/720,1-y/405]
function dome(x,y){
  const r=((x-363)/186)**2+((y-202)/166)**2
  return .49*Math.sqrt(Math.max(0,1-r))+.13*Math.exp(-(((x-359)/85)**2+((y-136)/66)**2))
}
function mesh(points,indices,material){
  const g=new T.BufferGeometry(),pos=[],tex=[]
  for(const [x,y,z] of points){pos.push((x-363)/unit,(202-y)/unit,z);tex.push(...uv(x,y))}
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(indices);g.computeVertexNormals()
  return new T.Mesh(g,material)
}
// Photograph-registered overlapping lips: each pair describes the exposed edge
// and the recessed turn of a petal. Their true depth produces parallax at the seams.
const lips=[
 [[239,94,259,72,300,65,329,76,354,79],[244,109,265,95,299,86,327,87,351,85]],
 [[321,76,349,54,391,49,425,72,441,95],[331,85,351,72,387,70,418,84,436,102]],
 [[415,82,446,75,473,86,500,105,510,132],[415,93,443,90,467,98,490,111,508,137]],
 [[248,121,266,93,293,86,321,88,342,100],[248,132,268,107,294,101,319,100,338,105]],
 [[247,161,251,185,270,207,298,223,319,227],[237,156,241,191,260,216,286,228,312,230]],
 [[280,164,303,181,334,190,370,202,399,200],[277,175,300,197,329,207,365,215,395,206]],
 [[402,188,423,168,437,140,436,111,423,91],[413,195,436,174,446,143,444,112,426,91]],
 [[246,193,262,200,283,219,316,239,360,246],[243,200,254,222,275,244,312,257,355,252]],
 [[350,245,389,235,427,215,461,190,474,165],[357,250,397,242,439,229,469,204,477,174]],
 [[313,133,320,115,338,105,357,105,374,112],[315,139,326,124,340,114,358,112,373,116]],
 [[320,141,330,157,349,168,368,169,390,157],[316,143,327,164,347,178,368,177,394,161]],
 [[340,134,348,125,359,122,370,130,369,140],[338,134,345,121,360,118,374,127,372,142]],
 [[270,278,299,274,330,271,358,279,385,294],[274,285,301,282,330,279,358,286,384,298]]
]
function makeFlower(photo){
  const c=document.createElement('canvas');c.width=720;c.height=405
  const ctx=c.getContext('2d');ctx.drawImage(photo,0,0,720,405)
  const pixels=ctx.getImageData(0,0,720,405).data
  const colorAt=(x,y)=>pixels[4*(Math.round(y)*720+Math.round(x))]
  const map=new T.Texture(photo);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide})
  const flower=new T.Group(),points=[],indices=[],rows=136,cols=180
  for(let i=0;i<=rows;i++){
    const y=43+320*i/rows
    let l=363,r=363
    for(let x=178;x<554;x++)if(colorAt(x,y)>14){l=x;break}
    for(let x=553;x>=178;x--)if(colorAt(x,y)>14){r=x;break}
    for(let j=0;j<=cols;j++){
      const x=T.MathUtils.lerp(l,r,j/cols),z=dome(x,y)+.042*colorAt(x,y)/150
      points.push([x,y,z])
      if(i&&j){const d=points.length-1,a=d-cols-2;indices.push(a,d-1,d,a,d,a+1)}
    }
  }
  flower.add(mesh(points,indices,mat))
  // Close the silhouette with a curved return surface sampled from the outer petals.
  const rim=[],ri=[]
  const edge=[...Array.from({length:rows+1},(_,i)=>points[i*(cols+1)]),
    ...Array.from({length:rows+1},(_,i)=>points[(rows-i)*(cols+1)+cols])]
  for(let i=0;i<=edge.length;i++){
    const [x,y,z]=edge[i%edge.length]
    for(let j=0;j<=12;j++){
      const a=j/12*Math.PI*.48,k=Math.cos(a)
      rim.push([363+(x-363)*k,202+(y-202)*k,z*k-.53*Math.sin(a)])
      if(i&&j){const d=rim.length-1;ri.push(d-14,d-1,d,d-14,d,d-13)}
    }
  }
  flower.add(mesh(rim,ri,mat))
  for(const pair of lips){
    const curves=pair.map(coords=>new T.SplineCurve(Array.from({length:coords.length/2},(_,i)=>new T.Vector2(coords[i*2],coords[i*2+1]))))
    const pts=[],idx=[]
    for(let i=0;i<=42;i++){
      const t=i/42,edge=curves[0].getPoint(t),base=curves[1].getPoint(t)
      for(let j=0;j<=8;j++){
        const v=j/8,p=edge.clone().lerp(base,v)
        const lift=.13*Math.sin(Math.PI*t)**.7*(1-v*v)
        pts.push([p.x,p.y,dome(p.x,p.y)+.042*colorAt(p.x,p.y)/150+lift+.001])
        if(i&&j){const d=pts.length-1;idx.push(d-10,d-1,d,d-10,d,d-9)}
      }
    }
    flower.add(mesh(pts,idx,mat))
  }
  return flower
}
const roots=[
 [241,148,-.78,.34,-.36,.71],[269,88,-.43,.94,-.36,.64],[372,70,.09,.72,-.55,.48],
 [438,85,.57,.78,-.22,.85],[486,147,.75,.47,.20,.66],[499,207,1,-.09,-.31,.86],
 [446,258,.52,-.65,.45,.71],[385,291,.16,-.8,-.22,.64],[289,271,-.60,-.77,.16,.66],
 [222,219,-1,-.16,.04,.72],[280,187,-.48,.32,.86,.62],[319,211,-.27,-.54,1,.65],
 [414,174,.53,.38,.83,.61],[391,235,.60,-.29,1,.56],[337,111,-.23,.41,.68,.42],
 [457,214,.87,.01,.27,.58],[303,111,-.55,.63,.38,.49]]
function thorn(direction,index){
  const axis=direction.clone().normalize(),side=new T.Vector3().crossVectors(axis,new T.Vector3(.2,1,.25)).normalize()
  const normal=new T.Vector3().crossVectors(axis,side).normalize()
  const pts=[],indices=[]
  const sides=36,segments=26,base=.105+.034*(.5+.5*Math.sin(index*2.4))
  for(let j=0;j<segments;j++){
    const t=j/segments
    const center=direction.clone().multiplyScalar(t).addScaledVector(side,Math.sin(t*Math.PI)*(.009+.005*Math.sin(index)))
    const radius=base*(1-t)**1.26*(1+.20*Math.exp(-9*t))
    for(let i=0;i<sides;i++){
      const a=i/sides*Math.PI*2,r=radius*(1+.025*Math.cos(3*a+index))
      pts.push(...center.clone().addScaledVector(side,r*Math.cos(a)).addScaledVector(normal,r*Math.sin(a)).toArray())
      if(j){
        const d=j*sides+i,e=j*sides+(i+1)%sides
        indices.push(d-sides,e-sides,e,d-sides,e,d)
      }
    }
  }
  const tip=pts.length/3;pts.push(...direction.toArray())
  for(let i=0;i<sides;i++)indices.push(tip-sides+i,tip-sides+(i+1)%sides,tip)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(indices);g.computeVertexNormals();return g
}
// Bake the petal response once in flower coordinates. The hold drives a single
// uniform, so the photographed velvet returns exactly to its resting surface.
function preparePetals(flower,junctions){
  const opening={value:0}
  for(const petal of flower.children){
    petal.receiveShadow=true
    const g=petal.geometry,pos=g.attributes.position
    const offset=new Float32Array(pos.count*3),occlusion=new Float32Array(pos.count)
    for(let i=0;i<pos.count;i++)for(const {root,axis} of junctions){
      const dx=pos.getX(i)-root.x,dy=pos.getY(i)-root.y,dz=pos.getZ(i)-root.z
      const along=T.MathUtils.clamp(dx*axis.x+dy*axis.y+dz*axis.z,-.085,.16)
      const distance=(dx-along*axis.x)**2+(dy-along*axis.y)**2+(dz-along*axis.z)**2
      if(distance>.065)continue
      const weight=Math.exp(-distance/.011)
      // Keep the overlapping lip curled over the buried side of the metal.
      const spread=petal===flower.children[0] ? .52 : .23
      offset[i*3]+=spread*dx*weight;offset[i*3+1]+=spread*dy*weight
      offset[i*3+2]+=(petal===flower.children[0]?-.019:.039)*weight
      const contact=.63*Math.exp(-distance/.007)+.32*Math.exp(-distance/.0016)
      occlusion[i]=Math.max(occlusion[i],contact)
    }
    g.setAttribute('petalOffset',new T.BufferAttribute(offset,3))
    g.setAttribute('contactShade',new T.BufferAttribute(occlusion,1))
  }
  flower.children[0].material.onBeforeCompile=shader=>{
    shader.uniforms.opening=opening
    shader.vertexShader='attribute vec3 petalOffset; attribute float contactShade; uniform float opening; varying float shade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=opening*petalOffset;shade=opening*contactShade;')
    shader.fragmentShader='varying float shade;\n'+shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <opaque_fragment>',`
        float castShade=getShadowMask();
        outgoingLight=diffuseColor.rgb*(1.-shade)*castShade;
        outgoingLight.r+=diffuseColor.r*.045*shade*(1.-shade);
        #include <opaque_fragment>`)

  }
  return opening
}
export async function mount(canvas,signal){
  const image=new Image();image.src='/RED/references/rose.jpg';await image.decode()
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,40),group=new T.Group()
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const light=new T.DirectionalLight(0xffffff,1.8)
  light.position.set(-3.2,4.4,5.2);light.castShadow=true
  light.shadow.mapSize.set(1024,1024)
  Object.assign(light.shadow.camera,{left:-2.35,right:2.35,top:2.35,bottom:-2.35,near:2,far:13})
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias=-.00045;light.shadow.intensity=.66
  scene.add(light)
  const env=chromeStudio(renderer);scene.environment=env.texture
  const flower=makeFlower(image);group.add(flower);scene.add(group)
  const metal=new T.MeshPhysicalMaterial({color:0xba1125,metalness:1,roughness:.064,clearcoat:1,clearcoatRoughness:.038,envMapIntensity:1.42})
  metal.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float rootShelter; varying float shelter;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nshelter=rootShelter;')
    shader.fragmentShader='varying float shelter;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>','outgoingLight*=(1.-.97*shelter)/(1.+3.*shelter*shelter*outgoingLight);\n#include <opaque_fragment>')
  }
  const ray=new T.Raycaster()
  const junctions=[],tips=[]
  const spikes=roots.map(([x,y,dx,dy,dz,length],i)=>{
    const px=(x-363)/unit,py=(202-y)/unit
    ray.set(new T.Vector3(px,py,3),new T.Vector3(0,0,-1))
    const hit=ray.intersectObject(flower,true)[0]
    const dir=new T.Vector3(dx,dy,dz).normalize().multiplyScalar(length*1.63+.15)
    const spike=new T.Mesh(thorn(dir,i),metal)
    const junction=new T.Vector3(px,py,hit?.point.z??dome(x,y))
    junctions.push({root:junction,axis:dir.clone().normalize()})
    spike.position.copy(junction).addScaledVector(dir,-.16)
    spike.position.z-=.07
    // Seat the root ring below the photographic relief, including back-facing shafts.
    // Only the buried foot is adjusted; the exposed centerline and tip stay in place.
    const pos=spike.geometry.attributes.position
    for(let k=0;k<pos.count;k++){
      const t=Math.floor(k/36)/26
      if(t>=.24)break
      const vx=spike.position.x+pos.getX(k),vy=spike.position.y+pos.getY(k)
      const skin=dome(363+unit*vx,202-unit*vy)
      const sink=Math.max(0,spike.position.z+pos.getZ(k)-skin+.065)
      pos.setZ(k,pos.getZ(k)-sink*(1-T.MathUtils.smoothstep(t,.025,.24)))
    }
    // Attenuate reflections only while the shaft is sheltered by the local
    // petal surface. The exposure gradient varies around the circumference.
    const shelter=new Float32Array(pos.count)
    for(let k=0;k<pos.count;k++){
      const vx=spike.position.x+pos.getX(k),vy=spike.position.y+pos.getY(k)
      const relief=dome(363+unit*vx,202-unit*vy)+junction.z-dome(x,y)
      const gap=spike.position.z+pos.getZ(k)-relief
      const reach=Math.hypot(vx-junction.x,vy-junction.y)
      shelter[k]=(1-T.MathUtils.smoothstep(gap,-.03,.17))*(1-T.MathUtils.smoothstep(reach,.068,.27))
    }
    spike.geometry.setAttribute('rootShelter',new T.BufferAttribute(shelter,1))
    spike.geometry.computeVertexNormals()
    spike.castShadow=true
    tips.push(spike.position.clone().add(dir))
    spike.visible=false;group.add(spike);return spike
  })
  const opening=preparePetals(flower,junctions)
  const audio=new Sound(),target=new T.Vector2(),pointer=new T.Vector2()
  let held=null,extension=0,last=performance.now()
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    const frame=window.frameElement,doc=frame?.ownerDocument
    const top=doc?.querySelector('.chapter-mark')?.getBoundingClientRect()
    const bottom=doc?.querySelector('.experience-footer h1')?.getBoundingClientRect()
    const center=top&&bottom?(top.top+top.height/2+bottom.top+bottom.height/2)/2-frame.getBoundingClientRect().top:h/2
    const fraction=1.25*Math.min(.38*(doc?.documentElement.clientHeight??h)/h,.45*w/h)
    const tangent=Math.tan(T.MathUtils.degToRad(16))
    const distance=.43+1/(fraction*tangent)
    // Fit individual tips at the cursor rotation limits without shrinking the rose.
    const bottomLimit=bottom?bottom.top-frame.getBoundingClientRect().top:h
    const slopes=[new T.Vector3(1,0,.96*w/h*tangent),new T.Vector3(-1,0,.96*w/h*tangent),
      new T.Vector3(0,1,1.94*center/h*tangent),new T.Vector3(0,-1,1.94*(bottomLimit-center)/h*tangent)]
    spikes.forEach((spike,i)=>{
      let fit=1
      for(const rx of [-.30,0,.30])for(const ry of [-.32,0,.32]){
        const rotation=new T.Euler(rx,ry,0),root=spike.position.clone().applyEuler(rotation)
        const reach=tips[i].clone().sub(spike.position).applyEuler(rotation)
        for(const plane of slopes){
          const outward=reach.dot(plane)
          if(outward>0)fit=Math.min(fit,(distance*plane.z-root.dot(plane))/outward)
        }
      }
      spike.userData.fit=T.MathUtils.clamp(fit,0,1)
    })
    camera.position.z=distance
    camera.setViewOffset(w,h,0,h/2-center,w,h)
    camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false)
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  function aim(e){
    pointer.set(2*e.clientX/canvas.clientWidth-1,1-2*e.clientY/canvas.clientHeight)
    target.set(-pointer.y*.30,pointer.x*.32)
  }
  canvas.addEventListener('pointermove',aim,{signal})
  canvas.addEventListener('pointerleave',()=>target.set(0,0),{signal})
  canvas.addEventListener('pointerdown',e=>{
    if(held!==null||e.button!==0)return
    aim(e);ray.setFromCamera(pointer,camera)
    if(!ray.intersectObject(flower,true).length)return
    held=e.pointerId;canvas.setPointerCapture(held)
    audio.activate();audio.hit([1210,2467,3780],.12,.19);audio.hit([89,53],.16,.32)
  },{signal})
  const releaseHold=e=>{if(e.pointerId===held)held=null}
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,releaseHold,{signal})
  window.addEventListener('blur',()=>{held=null;target.set(0,0)},{signal})
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.05,(now-last)/1000);last=now
    extension=T.MathUtils.clamp(extension+dt*(held===null?-16:14),0,1)
    opening.value=1-(1-extension)**2
    for(const spike of spikes){spike.visible=extension>0;spike.scale.setScalar(opening.value*spike.userData.fit)}
    const k=1-Math.exp(-dt*6)
    group.rotation.x+=(target.x-group.rotation.x)*k;group.rotation.y+=(target.y-group.rotation.y)*k
    group.position.y=.018*Math.sin(now*.00085);renderer.render(scene,camera)
  })
  return ()=>{renderer.setAnimationLoop(null);observer.disconnect();audio.close();release(scene);light.shadow.dispose();env.dispose();renderer.dispose()}
}
