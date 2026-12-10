// A bounded ray pass finds both interfaces of each hollow implicit membrane.
export const vertex=`
varying vec3 screenPoint;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  screenPoint=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`
export const fragment=`
varying vec3 screenPoint;
uniform sampler2D behind,optics;
uniform vec2 resolution;
uniform vec3 center,contact,axis;
uniform float bound,time,indent,stretch,neck,rupture;
uniform int count;
uniform vec2 sharedFilm;
uniform float filmBlend,joining;
uniform vec4 lobes[5]; // center relative to the group, radius
uniform vec2 film[5]; // thickness seed and local rotation
float shell(vec3 p,int i){
  vec3 v=p-lobes[i].xyz;
  float l=length(v),r=lobes[i].w;
  vec3 n=v/max(l,.000001);
  float facing=dot(contact,n)*(i==1?1.-2.*joining:1.);
  // A compact dent with a raised shoulder. The two spherical caps have
  // cancelling first-order volume changes; the rest stays at the rest radius.
  float dent=indent*(1.5*smoothstep(.82,1.,facing)-.5*smoothstep(.52,.94,facing));
  float strain=stretch*(1.5*dot(n,axis)*dot(n,axis)-.5);
  return l-r*(1.+strain-dent);
}
float field(vec3 p){
  float d=shell(p,0);
  for(int i=1;i<5;i++){if(i>=count)break;
    float b=shell(p,i),h=max(neck-abs(d-b),0.)/max(.000001,neck);
    d=min(d,b)-.25*h*h*neck;
  }
  return d;
}
vec3 normalAt(vec3 p,float e){
  vec2 k=vec2(1,-1);
  return normalize(k.xyy*field(p+k.xyy*e)+k.yyx*field(p+k.yyx*e)
                  +k.yxy*field(p+k.yxy*e)+k.xxx*field(p+k.xxx*e));
}
// The photograph records reflected radiance against black. Read it by
// surface normal, keeping transmission independent of the source pixels.
vec2 filmParameters(vec3 p){
  float d=shell(p,0);
  vec2 params=film[0];
  for(int i=1;i<5;i++){if(i>=count)break;
    float b=shell(p,i),h=clamp(.5+.5*(d-b)/max(neck,.000001),0.,1.);
    params=mix(params,film[i],h);
    d=mix(d,b,h)-neck*h*(1.-h);
  }
  return mix(params,sharedFilm,filmBlend);
}
// Pixel-filtered cross section of a narrow optical return.
float filament(float distanceToLine,float halfWidth,float pixel){
  return 1.-smoothstep(halfWidth,halfWidth+pixel*.72,abs(distanceToLine));
}
// Composite the original folds, their absorption and their optical displacement
// at one radial sample before filtering any of those signals.
vec4 innerSample(float gap,float crest,float reach,float innerTip,float fold,
                 float twist,float returnLight,float seed,vec2 az,float pixel,
                 vec3 light,float opacity,out float bend){
  float fade=smoothstep(innerTip,crest,gap);
  float burgundy=filament(gap-crest,.0012+.001*fold,pixel)*smoothstep(.12,.92,fold);
  float rubyDepth=innerTip+reach*(.021+.005*fold);
  float rubyShadow=fade*filament(gap-rubyDepth,.001+.0007*returnLight,pixel)
                  *(.23+.65*(1.-fold));
  float slitDepth=innerTip+reach*(.009+.0025*twist);
  float slit=fade*filament(gap-slitDepth,.0008+.0007*fold,pixel)
            *(.16+.62*returnLight);
  // Three subordinate returns per fold, confined to the existing inner band.
  {
    vec3 outer=vec3(crest,rubyDepth,slitDepth);
    vec3 inward=vec3(rubyDepth,slitDepth,innerTip);
    for(int i=1;i<=3;i++){
      float order=float(i);
      vec3 phaseShift=vec3(.7,2.9,5.2)+order*2.37+seed*.31;
      vec3 variation=sin(phaseShift+az.x*(2.+order)+az.y*(3.4-order)+twist);
      vec3 depths=mix(outer,inward,.24*order+.09*variation);
      vec3 arc=.5+.5*sin(phaseShift*1.8+az.y*4.6-az.x*2.3+variation);
      vec3 widths=.00055+.00095*smoothstep(.85,1.,variation);
      vec3 weight=fade*(.46-.065*order)*smoothstep(.08,.83,arc);
      burgundy=max(burgundy,weight.x*filament(gap-depths.x,widths.x,pixel));
      rubyShadow=max(rubyShadow,weight.y*filament(gap-depths.y,widths.y,pixel));
      slit=max(slit,weight.z*filament(gap-depths.z,widths.z,pixel));
    }
  }
  // Break every fold into arcs. Each family loses contrast at a different depth.
  burgundy*=smoothstep(.13,.71,fold)*smoothstep(innerTip+.016,crest+.022,gap);
  rubyShadow*=smoothstep(.18,.74,.5-.5*twist)*smoothstep(innerTip+.006,crest,gap);
  slit*=smoothstep(.20,.82,.5+.5*sin(seed+3.*az.x+az.y))*smoothstep(innerTip,crest-.014,gap);
  light=mix(light,vec3(.085,.002,.018),burgundy);
  light=mix(light,vec3(.015,.0004,.003),rubyShadow)*(1.-slit);
  opacity+=.055*burgundy+.042*rubyShadow+.075*slit;
  bend=.18*burgundy-.13*rubyShadow+.08*slit;
  return vec4(light,opacity);
}
vec4 interfaceLight(vec3 p,vec3 n,vec3 ray,bool rear,out float innerBend){
  vec2 params=filmParameters(p);
  float seed=params.x,mu=clamp(abs(dot(n,ray)),0.,1.);
  vec2 slope=n.xy;
  if(rear)slope=-slope;
  // Change the incident lighting angle and its apparent extent for each
  // sheet, retaining the photograph's continuous gradients and fine folds.
  float roll=.21*sin(seed)+.12*center.x+.09*sin(params.y)
            +.16*mu*cos(seed*.71)+.07*slope.x*sin(seed*.39);
  slope=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*slope;
  float radialShift=.16*sin(seed*.83)+.065*sin(params.y+slope.y*2.);
  slope*=1.+radialShift*mu*mu;
  vec2 uv=vec2(.5,.498)+slope*vec2(.482,.479);
  vec3 photo=texture2D(optics,uv).rgb;
  vec3 soft=texture2D(optics,uv,2.9).rgb;
  // Separate the neutral studio return from red film radiance. Taper the
  // photographic softbox along its length while retaining its bright core.
  float pale=min(photo.g,photo.b), diffuse=min(soft.g,soft.b);
  float along=dot(slope,normalize(vec2(.72,.69)));
  float taper=exp(-along*along*(24.+6.*sin(seed)));
  float radius=length(n.xy);
  float pixel=max(.00025,length(vec2(dFdx(radius),dFdy(radius))));
  float shoulder=smoothstep(.55,.88,radius);
  float edge=smoothstep(.78,.99,radius);
  float fineRed=max(photo.r-pale,0.),softRed=max(soft.r-diffuse,0.);
  float ruby=mix(softRed,fineRed,edge)*(.18+.58*edge);
  // Retain the dim red side of the photographed folds through the interior.
  float wash=(.018+.032*(.5+.5*n.y))*(.65+.35*sin(roll+2.6*n.x-1.7*n.y));
  float spec=.40*mix(diffuse,pale,.78)*taper*shoulder;
  vec3 light=vec3(1.,.014,.083)*(ruby+wash)+vec3(1.,.94,.95)*spec;
  float opacity=.055*(ruby+wash)+.32*spec;

  vec2 az=slope/max(length(slope),.0001);
  float phase=.32*sin(seed)+.13*sin(params.y);
  float key=dot(az,vec2(cos(2.28+phase),sin(2.28+phase)));
  float fill=dot(az,vec2(cos(-.86-phase),sin(-.86-phase)));
  float lit=max(smoothstep(.68,.95,key),.88*smoothstep(.78,.98,fill));
  float twist=sin(seed+.08*time+3.*az.x-2.*az.y);
  // Follow the photographed rim at every azimuth, independently of the two key lights.
  vec3 rimSample=texture2D(optics,vec2(.5,.498)+az*vec2(.473,.470),2.).rgb;
  float fold=.5+.5*sin(4.2*az.y+3.6*az.x*az.y+seed*.73+1.4*twist);
  float returnLight=smoothstep(.045,.53,rimSample.r);
  lit=max(lit,.17+.29*returnLight+.24*fold);
  // Curved caustic folds have different widths, separation and angular extent.
  float ridge=.967+.010*twist;
  float crimson=lit*filament(radius-ridge,.0025+.001*twist,pixel);
  float echo=(.24+.76*smoothstep(.20,.85,abs(az.x)))*lit
            *filament(radius-(.914+.023*twist+.011*az.y),.0018,pixel);
  light+=vec3(.76,.012,.065)*crimson+vec3(.43,.004,.051)*echo;
  if(!rear){
    // Nest the reflected dark slit inside a broader crimson return.
    float slit=ridge+.009;
    float surround=lit*exp(-pow((radius-slit)/(.011+.003*twist),2.));
    light+=vec3(.52,.008,.038)*surround;
    float shadowWidth=max(.0012,.32*pixel)*(.95+.30*twist);
    float shadowCenter=slit+.0018*twist;
    float black=smoothstep(.30,.84,lit)*filament(radius-shadowCenter,shadowWidth,pixel);
    float glint=max(smoothstep(.92,.987,key),smoothstep(.965,.998,fill));
    float darkSector=smoothstep(.25,.86,1.-fold+.26*returnLight);
    black=max(black,darkSector*filament(radius-shadowCenter,shadowWidth,pixel));
    glint=max(glint,smoothstep(.61,.91,.56*returnLight+.44*fold));
    float white=glint*filament(radius-(1.-max(.0025+.0015*twist,.6*pixel)),
                              max(.0009,.30*pixel),pixel);
    light=mix(mix(light,vec3(0.),black),vec3(1.),white);
    opacity=mix(mix(opacity,1.,black),1.,white);
  }
  // Sample the same pixel-filtered folds as the outer rim. All layers sit
  // outside the circular aperture; the innermost returns are the weakest.
  float gap=radius-.60;
  // Fan the folds inward from their outer burgundy crest. Keep each
  // filament narrow in screen space as the distance between folds grows.
  float reach=2.15+.65*fold;
  float crest=.036+.006*twist;
  float innerTip=crest*(1.-reach);
  innerBend=0.;
  vec4 surface=vec4(light,opacity);
  float span=3.*clamp(pixel,.00025,.006);
  if(gap>innerTip-span-.015 && gap<crest+span+.015){
    // Symmetric radial convolution across the stacked lines. Normalized
    // weights preserve their energy and leave the outer surface untouched.
    surface=vec4(0.);
    for(int j=-3;j<=3;j++){
      float offset=float(j)/3.;
      float weight=(4.-abs(float(j)))/16.;
      float bend;
      surface+=weight*innerSample(gap+span*offset,crest,reach,innerTip,fold,
                                  twist,returnLight,seed,az,pixel,light,opacity,bend);
      innerBend+=weight*bend;
    }
  }
  // One broad optical envelope governs reflection, extinction and image displacement.
  // Its slope vanishes at both ends; zero transmission loss needs no pixel discard.
  float membrane=smoothstep(innerTip-.045-.014*fold,.135+.023*twist,gap);
  surface*=membrane;
  innerBend=innerBend*membrane+(rear?0.:membrane-1.);
  // Both interfaces are present in the photographic measurement. Give
  // the rear sheet only a small share so its reflections stay secondary.
  if(rear)surface*=vec4(vec3(.072),.12);
  return surface;
}
void main(){
  // Parallel local rays retain circular silhouettes off axis. The projected
  // center and size still use each bubble's camera depth.
  vec3 ray=vec3(0.,0.,-1.),nearP=vec3(screenPoint.xy-center.xy,0.);
  float rr=dot(nearP,nearP),eps=max(bound*.0005,.00001);
  vec3 a,b,na,nb;
  float pixel=max(length(dFdx(nearP)),length(dFdy(nearP)));
  float coverage=1.;
  if(count==1 && abs(indent)+abs(stretch)<.0001){
    float disc=lobes[0].w*lobes[0].w-rr;
    // Integrate the projected circular silhouette over one pixel. MSAA
    // on the carrier quad alone cannot antialias an implicit surface.
    coverage=clamp(.5+(lobes[0].w-sqrt(rr))/pixel,0.,1.);
    if(coverage<=0.)discard;
    a=nearP+vec3(0.,0.,sqrt(max(0.,disc)));b=vec3(a.xy,-a.z);
    na=normalize(a);nb=normalize(b);
  }else{
    if(rr>=bound*bound)discard;
    float extent=sqrt(bound*bound-rr),front=-extent,back=extent;
    float closest=front,minD=bound;
    for(int j=0;j<48;j++){
      float d=field(nearP+ray*front);
      if(d<minD){minD=d;closest=front;}
      if(d<eps || front>extent)break;
      front+=d*.88;
    }
    a=nearP+front*ray;
    // At tangency the march converges slowly. Resolve the nearest sheet
    // along the ray before accepting or rejecting a silhouette pixel.
    bool missed=field(a)>eps*2.;
    if(missed && minD>2.*pixel+4.*eps)discard;
    if(missed || abs(normalAt(a,eps).z)<.16){
      float span=sqrt(bound*(6.*pixel+12.*eps))+.17*bound;
      float lo=max(-extent,closest-span),hi=min(extent,closest+span);
      for(int j=0;j<10;j++){
        float l=mix(lo,hi,.33333),h=mix(lo,hi,.66667);
        if(field(nearP+ray*l)<field(nearP+ray*h))hi=h;else lo=l;
      }
      float tangent=.5*(lo+hi);
      vec3 edge=nearP+ray*tangent;
      coverage=clamp(.5-field(edge)/pixel,0.,1.);
      if(coverage<=0.)discard;
      if(missed){front=tangent;a=edge;}
    }
    for(int j=0;j<42;j++){float d=field(nearP+ray*back);if(d<eps)break;back-=d*.88;if(back<=front)break;}
    b=nearP+ray*back;na=normalAt(a,eps);nb=normalAt(b,eps);
  }
  float frontBend,backBend;
  vec4 A=interfaceLight(a,na,ray,false,frontBend),B=interfaceLight(b,nb,ray,true,backBend);
  if(rupture>0.){
    float threshold=1.04-2.12*rupture;
    A*=1.-smoothstep(threshold-.04,threshold+.04,dot(na,contact));
    B*=1.-smoothstep(threshold-.04,threshold+.04,dot(nb,contact));
  }
  vec2 uv=gl_FragCoord.xy/resolution;
  // Bend transmitted scenery along the front/back optical path. Even
  // symmetric spheres displace the rear image slightly off the central ray.
  vec2 bend=na.xy*abs(na.z)+nb.xy*abs(nb.z);
  vec2 offset=bend*(1.+frontBend+.25*backBend)*(bound/(2.-center.z))*.014*vec2(resolution.y/resolution.x,1.)
             *(1.-rupture)*smoothstep(0.,.001,A.a+B.a);
  vec3 transmitted=texture2D(behind,uv+offset).rgb;
  vec3 coated=A.rgb+(1.-A.a)*(B.rgb+(1.-B.a)*transmitted);
  gl_FragColor=vec4(mix(texture2D(behind,uv).rgb,coated,coverage),1.);
}`
