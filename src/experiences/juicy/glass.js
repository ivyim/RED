import { opticalFunctions, fruitTransmission } from './optics.js'
import * as T from 'three'

// The cards light the glass from outside the frame. The camera sees only black.
export function studio(renderer) {
  const room = new T.Scene()
  room.background = new T.Color().setRGB(.012,.009,.012)
  const card = (x,y,z,w,h,r,g,b,roll=0) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { radiance: { value: new T.Color().setRGB(r,g,b) } },
      vertexShader: 'varying vec2 panelUV; void main(){ panelUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 panelUV; uniform vec3 radiance;
        void main(){
          vec2 uv=panelUV*2.-1.;
          uv.x += .33*(uv.y*uv.y-.3) + .09*sin(4.*uv.y);
          vec2 q=abs(uv);
          float falloff=1.-smoothstep(.25,1.,pow(q.x,2.)+pow(q.y,2.));
          gl_FragColor=vec4(radiance*falloff*(1.35-.7*panelUV.y),1.);
        }`
    }))
    mesh.position.set(x,y,z)
    mesh.lookAt(0,0,0)
    mesh.rotateZ(roll)
    room.add(mesh)
  }
  card(-4,4,3,2.8,5.9,13,9.6,10.3,-.34)
  card(4.2,2,1,.9,4.4,4.6,2.3,3.1,.25)
  card(-3,-1,-3,.5,5.5,7,2.5,2.8,-.2)
  card(2,3,-4,4,.45,9,4,4.5,.24)
  card(.5,-3,-3,4.8,3.8,12,1,1.1,-.45)
  card(.7,-.6,-5,3.3,2.5,2.3,.18,.22,-.3)
  card(-3,1,-4,3.4,2.5,4,.9,.9,.4)
  card(3,-3,1,.28,3.6,4,2,2,.55)
  card(-2.8,1.2,-4,.18,4.8,12,4.8,6.2,-.47)
  card(1.5,-1.6,-4,4.6,.12,17,6.7,8.5,-.5)
  card(-1.8,-3,1.2,2.8,.22,8,3.3,4.7,.65)
  card(-2.7,3,1.7,.30,4.2,24,16,18,-.45)
  card(3.2,-1.9,-1,.24,4.7,22,9,12,-.7)
  const generator = new T.PMREMGenerator(renderer)
  const target = generator.fromScene(room, .016)
  generator.dispose()
  room.children.forEach(m=>{ m.geometry.dispose(); m.material.dispose() })
  return target
}

export function ruby(stem=false) {
  const material = new T.MeshPhysicalMaterial({
    color:0xd21b36, roughness:.034, metalness:0, transmission:1,
    ior:1.54, thickness:stem ? .15 : 1.7, attenuationColor:0xdb0d28,
    attenuationDistance:1.45, clearcoat:.30, clearcoatRoughness:.032
  })
  // Screen-space transmission sees black outside the silhouette. Approximate the
  // exit interface and internal bounces to pick up the off-camera studio.
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 glassLocal;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nglassLocal = position;')
    shader.fragmentShader = 'varying vec3 glassLocal;\n' + opticalFunctions + shader.fragmentShader
    const stemTransmission = `
      vec3 ray = refract(-v, n, 1.0 / material.ior);
      vec3 radial = n;
      float chord = max(0.05, -2.0 * dot(ray, radial));
      vec3 exitN = normalize(radial + chord * ray);
      // Broad striae bend transmitted light inside the hand-shaped glass.
      vec3 striae = vec3(sin(6.2*glassLocal.y + 3.7*glassLocal.z),
                         sin(5.1*glassLocal.x - 4.3*glassLocal.z),
                         cos(4.7*glassLocal.x + 5.3*glassLocal.y));
      exitN = normalize(exitN + mat3(modelMatrix)*striae*.095);
      vec3 outRay = refract(ray, -exitN, material.ior);
      vec3 bounce = reflect(ray, exitN);
      float escapes = smoothstep(.01,.2,length(outRay));
      vec3 outside = textureCubeUV(envMap, normalize(mix(bounce,outRay,escapes)), .085).rgb;
      vec3 inside = textureCubeUV(envMap, bounce, .12).rgb;
      vec3 farN = normalize(exitN - 2.0*dot(exitN,bounce)*bounce);
      vec3 secondary = textureCubeUV(envMap, reflect(bounce,farN), .10).rgb;
      float edge = pow(1.0 - max(dot(n,v),0.0), 2.0);
      vec3 rubyLight = vec3(.68,.004,.018) * exp(-chord * vec3(.56,2.1,1.8));
      transmitted.rgb += rubyLight * (.045 + .70*outside + (.27 + edge*.48)*inside + .22*secondary);
    `
    const volume = T.ShaderChunk.transmission_fragment.replace('material.transmissionAlpha = mix', (stem ? stemTransmission : fruitTransmission) + '\nmaterial.transmissionAlpha = mix')
    shader.fragmentShader = shader.fragmentShader.replace('#include <transmission_fragment>', volume)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // Gentle, continuous slopes in the glass turn the reflected cards.
        vec3 slope = vec3(sin(dot(glassLocal,vec3(8.3,5.2,3.7))),
                          cos(dot(glassLocal,vec3(-4.7,7.1,6.3))),
                          sin(dot(glassLocal,vec3(5.6,-4.1,8.8))));
        vec3 ripple = mat3(viewMatrix * modelMatrix) * (slope+1.35*localFigure(glassLocal));
        normal = normalize(normal + .014 * (ripple-normal*dot(normal,ripple)));
      `)
      .replace('#include <tonemapping_fragment>', `
        // Retain saturated wine shadows alongside the narrow specular peaks.
        float underside=smoothstep(.43,.92,-glassLocal.y);
        float grazing=1.-smoothstep(.09,.58,dot(normal,normalize(vViewPosition)));
        gl_FragColor.rgb*=mix(vec3(1.),vec3(.94,.57,.65),underside*grazing);
        gl_FragColor.rgb = pow(max(gl_FragColor.rgb,vec3(0.)),vec3(1.25)) * vec3(1.24,.61,.80);
        #include <tonemapping_fragment>
      `)
  }
  material.customProgramCacheKey = () => stem ? 'ruby-stem' : 'ruby-fruit'
  return material
}
