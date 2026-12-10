import * as T from 'three'

// HDR reflection cards: wide red bounce panels, narrow neutral strip lights,
// and unlit flags between them. The photograph receives none of this lighting.
export function chromeStudio(renderer){
  const w=768,h=384,data=new Float32Array(w*h*4)
  // longitude, elevation, half-width, half-height, lean, radiance (linear RGB).
  const cards=[
    [.12,.50,.087,.24,.12,1.5,.50,.54],
    [.23,.51,.027,.34,-.06,8.5,5.0,5.4],
    [.28,.46,.009,.27,-.06,90,90,90],
    [.43,.62,.067,.16,.33,2.7,.22,.33],
    [.52,.75,.12,.018,-.10,22,22,22],
    [.65,.49,.065,.31,-.16,.72,.20,.25],
    [.76,.43,.023,.28,.08,5.4,3.5,3.7],
    [.805,.45,.012,.24,.08,74,74,74],
    [.93,.32,.075,.13,.24,.43,.10,.15]
  ]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w,v=(y+.5)/h,k=4*(y*w+x)
    let r=.009,g=.006,b=.007
    for(const [cx,cy,rx,ry,lean,cr,cg,cb] of cards){
      const dy=v-cy,dx=u-cx-lean*dy
      const d=Math.max(Math.abs((dx-Math.round(dx))/rx),Math.abs(dy/ry))
      const intensity=1-T.MathUtils.smoothstep(d,.63,1.08)
      r+=cr*intensity;g+=cg*intensity;b+=cb*intensity
    }
    data.set([r,g,b,1],k)
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true
  const pm=new T.PMREMGenerator(renderer),target=pm.fromEquirectangular(map)
  pm.dispose();map.dispose();return target
}
