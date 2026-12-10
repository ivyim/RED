// Smooth implicit approximation of the rear wall. Front intersections and
// normals come directly from the high-resolution fruit mesh.
export const opticalFunctions = `
// Localized, smooth changes of curvature in the cooled glass.
vec3 lensSlope(vec3 p,vec3 center,vec3 scale) {
  vec3 d=(p-center)*scale;
  return d*exp(-dot(d,d));
}
vec3 localFigure(vec3 p) {
  return lensSlope(p,vec3(.35,-.40,-.64),vec3(5.,7.,3.))
       - lensSlope(p,vec3(-.45,.16,.74),vec3(6.,4.,4.));
}
float wall(vec3 p) {
  vec2 shoulder = p.xz * vec2(1.,1.10);
  float top = smoothstep(.15,.68,p.y);
  float socket = .39*exp(-6.4*dot(shoulder,shoulder))*top;
  float span = 1. + .16*p.y;
  vec3 q = vec3(shoulder.x/span, (p.y+socket)/.98, shoulder.y/span);
  return dot(q,q) - 1.
    + .029*sin(5.1*p.y+3.5*p.z)*sin(4.3*p.x-1.3*p.y)
    + .022*sin(6.3*p.x+2.1*p.y+1.3)*cos(4.6*p.z-2.*p.y);
}
vec3 rearNormal(vec3 p) {
  vec2 e=vec2(.002,0.);
  return normalize(vec3(wall(p+e.xyy)-wall(p-e.xyy),
                        wall(p+e.yxy)-wall(p-e.yxy),
                        wall(p+e.yyx)-wall(p-e.yyx)));
}
float nextWall(vec3 p, vec3 ray) {
  // Bracket the far interface using the convex body, then refine against
  // the actual dimple and curved shoulders. Keep grazing paths bounded.
  vec3 q = p*vec3(1.,1.,1.10);
  vec3 d = ray*vec3(1.,1.,1.10);
  float distance = clamp(-2.*dot(q,d)/dot(d,d),.08,2.5);
  for (int i=0;i<4;i++) {
    vec3 hit = p + ray*distance;
    float f=wall(hit);
    float slope=(wall(hit+ray*.008)-f)/.008;
    distance=clamp(distance-clamp(f/max(.19,slope),-.32,.32),.045,2.7);
  }
  return distance;
}
// A fold caustic concentrates light along a narrow curve with a softer
// skirt on its illuminated side. Evaluate it at the rear interface so
// its position and magnification change with the refracted view.
float foldCaustic(vec3 hit, vec3 incoming) {
  vec3 p=hit+.14*incoming;
  float warp=.16*sin(4.4*p.x+2.8*p.z)+.085*sin(7.*p.z-3.7*p.y+1.8*p.x)
             +.025*sin(15.*p.x+7.*p.z);
  float field=p.y+.49+.30*p.x*p.x+warp;
  float width=max(.009, fwidth(field));
  float ridge=exp(-abs(field)/width);
  float skirt=exp(-abs(field+.031)/.052);
  float broken=.17+.83*smoothstep(-.55,.62,sin(4.*p.x-3.*p.z+1.7*p.y));
  return broken*(ridge+.24*skirt);
}
float lightFocus(vec3 p,vec3 ray,float lengthInside,vec3 focus,vec3 scale){
  vec3 offset=(p-focus)*scale;
  vec3 d=ray*scale;
  float along=clamp(-dot(offset,d)/dot(d,d),0.,lengthInside);
  vec3 nearest=offset+along*d;
  return exp(-dot(nearest,nearest));
}
`

export const fruitTransmission = `
  mat3 orientation=mat3(modelMatrix);
  vec3 direction=normalize(transpose(orientation)*refract(-v,n,1./material.ior));
  vec3 origin=glassLocal;
  vec3 throughput=vec3(1.);
  vec3 light=vec3(0.);
  for(int bounceIndex=0;bounceIndex<4;bounceIndex++){
    float travel=nextWall(origin,direction);
    vec3 end=origin+direction*travel;
    vec3 normalAtExit=rearNormal(end);
    vec3 ripple=vec3(sin(9.*end.x+4.*end.y), cos(8.*end.z-5.*end.x), sin(7.*end.y+3.*end.z));
    normalAtExit=normalize(normalAtExit+.027*ripple+.14*localFigure(end));
    // Concentrated backlight seen along the refracted chord. The broad bed
    // and narrower focal patch occupy different depths in the glass.
    float bed=lightFocus(origin,direction,travel,vec3(.13,-.27,-.68),vec3(1.8,1.9,2.));
    float focus=lightFocus(origin,direction,travel,vec3(.09,-.52,-.44),vec3(5.8,7.4,4.2));
    float caustic = foldCaustic(end,direction);
    // The oblique ray grazes curved index gradients in the cooled glass.
    // These partial internal arcs follow the sightline through the volume.
    vec3 closest = origin + direction * clamp(-dot(origin,direction),0.,travel);
    float azimuth=atan(closest.y+.045,closest.x+.03);
    float radius=length(closest*vec3(1.04,1.18,1.))+
      .038*sin(3.*azimuth+.8)+.019*sin(7.*azimuth+4.*end.z)+.025*sin(6.*end.y);
    float arc=radius-(.45+.038*sin(2.*azimuth-end.z));
    float arc2=radius-(.595+.028*cos(4.*azimuth+end.y));
    float visibility=.14+.86*pow(.5+.5*sin(2.*azimuth+3.*end.z+.6),2.);
    float glint=visibility*(exp(-abs(arc)/.008)+.70*exp(-abs(arc2)/.006));
    float body=visibility*exp(-abs(arc+.021)/.034);
    light+=throughput*(glint*vec3(1.65,.012,.043)+body*vec3(.30,.001,.008));
    light+=throughput*(vec3(.075,.0002,.002)*bed+vec3(.98,.003,.014)*focus);
    float echo=foldCaustic(end+.061*normalAtExit+.028*direction,direction);
    float pocket=smoothstep(.22,.83,dot(normalAtExit,normalize(vec3(.42,-.77,.48))));
    light+=throughput*(caustic*vec3(3.2,.055,.085)+pocket*echo*vec3(2.1,.023,.043));
    throughput*=exp(-travel*vec3(.55+.075*bed,2.6,2.0));
    vec3 exitRay=refract(direction,-normalAtExit,material.ior);
    float escape=step(.01,dot(exitRay,exitRay));
    float fresnel=.06+.94*pow(1.-clamp(dot(direction,normalAtExit),0.,1.),5.);
    vec3 reflected=reflect(direction,normalAtExit);
    vec3 sampleDir=orientation*mix(reflected,exitRay,escape);
    vec3 beam=normalize(sampleDir);
    vec3 incident=textureCubeUV(envMap,beam,.045).rgb;
    // Concentrate the brightest backlight into two soft-edged reflected
    // strips. Their apparent paths separate at successive interfaces.
    float stripe=dot(beam,normalize(vec3(.86,-.39,.22)))+.075*sin(5.*beam.y);
    float strips=exp(-180.*stripe*stripe)+.48*exp(-650.*(stripe-.16)*(stripe-.16));
    float core=pow(max(0.,dot(beam,normalize(vec3(-.52,.68,-.51)))),380.);
    incident*=.34+1.45*strips;
    incident+=vec3(4.6,1.35,1.60)*core;
    light+=throughput*escape*(1.-fresnel)*incident*vec3(.82,.034,.071);
    direction=reflected;
    origin=end;
    throughput*=mix(.94,.34+.44*fresnel,escape);
  }
  transmitted.rgb+=light+vec3(.014,.00015,.0007);
`
