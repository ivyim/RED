export const vertex=`
varying vec2 uvScreen;
void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}
`
export const beaconSurface=`
varying vec2 uvScreen;
uniform sampler2D beacon;
uniform float photoHeight,phase,charge,aspect;
void main(){
  vec2 p=uvScreen, world=(p-.5)*vec2(aspect,1.);
  vec2 uv=world/(photoHeight*vec2(16./9.,1.))+.5;
  vec4 samplePhoto=texture2D(beacon,clamp(uv,0.,1.));
  if(samplePhoto.a<=0.)discard;
  // Filter RGB with coverage, then recover straight color for the lamp pass.
  vec3 photo=samplePhoto.rgb/samplePhoto.a;
  vec2 local=(uv-vec2(.5,.63))/vec2(.135,.285);
  float az=asin(clamp(local.x,-1.,1.));
  float facing=cos(phase-az);
  float lobe=pow(max(0.,facing),6.);
  float rib=clamp(photo.r-photo.g,0.,1.);
  float dome=smoothstep(.02,.13,rib)*smoothstep(.36,.43,uv.y);
  float belt=exp(-local.y*local.y*2.2);
  vec3 surface=photo*mix(1.,.55+.84*lobe*belt,dome);
  surface+=vec3(1.,.094,.046)*dome*belt*lobe*(.08+.4*rib)*(1.+.46*charge);

  // Probe the actual silhouette toward the rotating reflector. Only the
  // interior glass near the illuminated side sees this grazing reflection.
  vec2 direction=vec2(sin(phase),-.29*cos(phase));
  vec2 probe=uv+direction*vec2(2.4/640.,2.4/360.);
  float edge=1.-textureLod(beacon,probe,4.).a;
  float glass=smoothstep(.407,.452,uv.y);
  float wrap=edge*smoothstep(.05,.88,facing)*glass;
  surface+=vec3(.105,.006,.002)*wrap*(.48+.52*rib);

  // The upper metal lip arcs down slightly toward its front center.
  float across=clamp((uv.x-.5)/.166,-1.,1.);
  float lip=.359+.030*across*across;
  float ridge=exp(-pow((uv.y-lip)/.020,2.));
  float reflected=pow(max(0.,cos(phase-asin(across))),5.);
  surface+=vec3(.035,.002,.0008)*ridge*reflected*sqrt(max(photo.r,0.));
  gl_FragColor=vec4(surface,samplePhoto.a);
}`

// The housing turns about its vertical spindle; frontward light projects down.
export const beamExposure=`
varying vec2 uvScreen;
uniform float aspect,photoHeight,phase,sweep,charge,decay;
uniform sampler2D history;
float beam(vec2 p,float angle){
  vec2 axis=vec2(sin(angle),-.29*cos(angle));
  float reach=length(axis);
  vec2 dir=axis/reach;
  float forward=dot(p,dir);
  float side=dot(p,vec2(-dir.y,dir.x));
  float travel=max(forward,0.);
  // Continuous optical attenuation with a dim tail beyond the viewport.
  float t=length(p/vec2(.56*aspect,.58));
  float transmission=exp(-.68*t-1.05*t*t)*mix(1.,.34,smoothstep(.60,1.08,t));
  float spread=tan(1.2*atan(.25/(.23+1.55*reach)));
  float width=.053*photoHeight+spread*travel;
  return smoothstep(-.035,.037,forward/photoHeight)
       *exp(-side*side/(2.*width*width))*transmission;
}
void main(){
  vec2 p=(uvScreen-.5)*vec2(aspect,1.)-vec2(0.,.13*photoHeight);
  float direct=beam(p,phase);
  float trail=0.;
  if(decay>0.){
    // Integrate the swept angle within this frame as well as prior exposures.
    float exposure=0.;
    for(int i=0;i<4;i++)exposure+=beam(p,phase-sweep*(float(i)+.5)/4.);
    trail=texture2D(history,uvScreen).g*decay+exposure*.25*(1.-decay)*charge;
  }
  gl_FragColor=vec4(direct,trail,0.,1.);
}`

export const environment=`
varying vec2 uvScreen;
uniform sampler2D exposure;
uniform float aspect,photoHeight,charge,waveSpeed;
uniform vec2 safeY;
uniform float ages[20];
void main(){
  float margin=min(uvScreen.x,1.-uvScreen.x);
  float safe=smoothstep(.042,.070,margin)*smoothstep(safeY.x,safeY.x+.043,uvScreen.y)
            *(1.-smoothstep(safeY.y-.043,safeY.y,uvScreen.y));
  vec2 light=texture2D(exposure,uvScreen).rg;
  vec2 p=(uvScreen-.5)*vec2(aspect,1.)-vec2(0.,photoHeight*.014);
  float r=length(p),theta=atan(p.y,p.x+.000001);
  float waves=0.;
  for(int i=0;i<20;i++){
    float age=ages[i];
    if(age<0.)continue;
    float radius=age*waveSpeed;
    if(abs(r-radius)>.075)continue;
    float grain=sin(3.*theta+radius*4.)+.45*sin(7.*theta-radius*9.)+.20*cos(11.*theta+radius*7.);
    float band=(r-radius+.0036*grain)/(.0068+.0026*sin(4.*theta+radius*5.)+.003*age/3.4);
    float ridge=exp(-band*band*.58);
    waves+=ridge*(.70+.19*grain)*smoothstep(.01,.24,age)*pow(max(0.,1.-age/3.4),1.15);
  }
  float headerFade=1.-smoothstep(safeY.y-.18,safeY.y,uvScreen.y);
  vec3 beamColor=vec3(.60,.018,.009)*light.r*(1.+.27*charge)
                +vec3(.88,.026,.013)*light.g;
  gl_FragColor=vec4(headerFade*beamColor+safe*vec3(.19,.005,.009)*waves,1.);
}`
