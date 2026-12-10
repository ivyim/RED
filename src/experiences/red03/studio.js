import * as T from 'three'

// Long reflected softboxes separated by a dark studio, visible in polished metal only.
export function studio(renderer){
  const w=256,h=128,data=new Float32Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h
    const strip=(cx,cy,sx,sy)=>Math.exp(-Math.pow((u-cx)/sx,4)-Math.pow((v-cy)/sy,4))
    const a=.048+3*strip(.27,.52,.022,.29)+2*strip(.76,.39,.052,.16)+1.1*strip(.48,.72,.19,.032)
    const k=(j*w+i)*4;data[k]=a*1.06;data[k+1]=a;data[k+2]=a*.95;data[k+3]=1
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true
  const pm=new T.PMREMGenerator(renderer),target=pm.fromEquirectangular(tex)
  tex.dispose();pm.dispose();return target
}
export function release(scene){
  const geometries=new Set(),materials=new Set(),textures=new Set()
  scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of [].concat(o.material))materials.add(m)})
  for(const m of materials){for(const value of Object.values(m))if(value?.isTexture)textures.add(value);m.dispose()}
  geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose())
}
