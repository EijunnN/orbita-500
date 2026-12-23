// GLSL común: iluminación estilizada-PBR con sol + ambiente hemisférico + entorno, dos cascadas de sombra y bruma.
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn3(p);p=p*2.03+17.;a*=.5;}return s;}
`

export const LIGHT_PARS = /* glsl */`
precision highp sampler2DShadow;precision highp sampler2DArray;
uniform vec3 uSunDir,uSunCol,uAmbUp,uAmbHor,uAmbDn,uFogCol,uFogSun,uCam;
uniform vec4 uFog;                    // densidad, altura base, caída con altura, máximo
uniform float uTime,uEnvInt;
uniform samplerCube uEnv;
uniform sampler2DShadow uShN,uShF;
uniform mat4 uShNM,uShFM;
uniform vec4 uShP;                    // texel cerca, texel lejos, borde, fuerza
float shPcf(sampler2DShadow t,vec3 c,float px){
#if SHQ>1
  float s=0.;vec2 o=vec2(px);
  s+=texture(t,c);
  s+=texture(t,c+vec3(o.x*1.2,o.y*.4,0.));s+=texture(t,c+vec3(-o.x*.4,o.y*1.2,0.));
  s+=texture(t,c+vec3(-o.x*1.2,-o.y*.4,0.));s+=texture(t,c+vec3(o.x*.4,-o.y*1.2,0.));
  return s*.2;
#else
  return texture(t,c);
#endif
}
float shadow(vec3 p,vec3 n){
  float nl=max(dot(n,uSunDir),0.);if(uShP.w<=0.)return 1.;
  vec3 q=p+n*(.05+.16*(1.-nl));
  vec4 a=uShNM*vec4(q,1.);vec3 c=a.xyz*.5+.5;
  vec2 e=abs(c.xy-.5)*2.;float w=1.-smoothstep(.82,.98,max(e.x,e.y));
  float sf=1.,sn=1.;
  if(w<1.){vec3 q2=p+n*(.35+.6*(1.-nl));vec4 b=uShFM*vec4(q2,1.);vec3 d=b.xyz*.5+.5;if(all(lessThan(abs(d-.5),vec3(.5))))sf=shPcf(uShF,vec3(d.xy,d.z-.0006),uShP.y);}
  if(w>0.&&c.z<1.)sn=shPcf(uShN,vec3(c.xy,c.z-.0004),uShP.x);
  return mix(1.,mix(sf,sn,w),uShP.w);
}
vec3 ambient(vec3 n){float u=n.y;return u>0.?mix(uAmbHor,uAmbUp,u):mix(uAmbHor,uAmbDn,-u);}
vec3 envS(vec3 r,float ro){return textureLod(uEnv,r,sqrt(ro)*6.5).rgb*uEnvInt;}
vec3 fogIt(vec3 c,vec3 p){
  c=clamp(c,0.,60.);
  vec3 v=p-uCam;float d=length(v);vec3 r=v/max(d,1e-3);
  float hh=exp(-max(p.y-uFog.y,0.)*uFog.z);
  float f=1.-exp(-d*uFog.x*mix(.35,1.,hh));f=min(f,uFog.w);
  float s=pow(max(dot(r,uSunDir),0.),6.);
  return mix(c,mix(uFogCol,uFogSun,s),f);
}
// superficie: albedo lineal, normal, rugosidad, metal, ao, vista
vec3 shade(vec3 alb,vec3 N,vec3 V,float ro,float me,float ao,float sh){
  vec3 L=uSunDir,H=normalize(L+V);float nl=max(dot(N,L),0.),nv=max(dot(N,V),1e-3),nh=max(dot(N,H),0.),lh=max(dot(L,H),0.);
  vec3 F0=mix(vec3(.04),alb,me),dif=alb*(1.-me);
  vec3 nx=dFdx(N),ny=dFdy(N);float ka=min(.6*(dot(nx,nx)+dot(ny,ny)),.35);float a=max(ro*ro,.02),a2=min(a*a+ka,1.);a=sqrt(a2);ro=sqrt(a);float d=nh*nh*(a2-1.)+1.;
  float D=a2/(3.14159*d*d),k=a*.5,G=1./(4.*mix(nl,1.,k)*mix(nv,1.,k)+1e-4);
  vec3 F=F0+(1.-F0)*pow(1.-lh,5.);
  vec3 c=(dif+min(D*G,7.)*F)*uSunCol*nl*sh;
  // rebote cálido en sombra + ambiente con AO coloreado
  ao=clamp(ao,.02,1.);alb=max(alb,0.);
  vec3 aoc=pow(vec3(ao),mix(vec3(1.),1.35-alb*.7,.6));
  c+=dif*ambient(N)*aoc;
  vec3 Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
  vec3 R=reflect(-V,N);c+=envS(R,ro)*Fr*aoc*mix(.55,1.,sh);
  return c;
}
`
export const VERT_COMMON = /* glsl */`
#include <common>
#ifdef USE_SKINNING
#include <skinning_pars_vertex>
#endif
`
export const s2l = /* glsl */`vec3 s2l(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}`

// ---------- mundo estático ----------
export const WORLD_V = /* glsl */`
in vec4 aCol;in vec4 aMat;
out vec3 vP;centroid out vec3 vN;centroid out vec4 vC;flat out vec4 vM;
#ifdef INST
in vec4 aTint;flat out float vFd;
#endif
#ifdef WIND
uniform float uTime;uniform float uWind;
#endif
${s2l}
void main(){
  vec3 p=position,n=normal;vC=vec4(s2l(aCol.rgb),aCol.a);vM=aMat;
  #ifdef INST
  #ifdef WIND
    vec3 ip=instanceMatrix[3].xyz;float ph=ip.x*.13+ip.z*.17;float hh=max(p.y,0.);
    float sw=(sin(uTime*1.1+ph)+.5*sin(uTime*2.3+ph*1.7))*.012*uWind*hh*hh*.12;
    p.x+=sw;p.z+=sw*.6;p+=n*sin(uTime*3.1+p.x*2.+p.y*1.7+ph)*.02*uWind*aMat.z;
  #endif
  mat3 m=mat3(instanceMatrix);vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  p=(instanceMatrix*vec4(p,1.)).xyz;n=m*(n/s);vC.rgb*=aTint.rgb;vFd=aTint.w;
  #endif
  vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*w;
}`
export const WORLD_F = /* glsl */`
in vec3 vP;centroid in vec3 vN;centroid in vec4 vC;flat in vec4 vM;
layout(location=0) out vec4 o;
uniform sampler2DArray uDet;uniform float uDetS[16];uniform float uDetN[16];
#ifdef INST
flat in float vFd;
#endif
${LIGHT_PARS}
${NOISE}
void main(){
  #ifdef FADE
  if(vFd<1.){float q=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(vFd>=0.?q>vFd:q<=-vFd)discard;}
  #endif
  vec3 N=normalize(vN);
  #ifdef DOUBLE
  if(!gl_FrontFacing)N=-N;
  #endif
  vec3 V=normalize(uCam-vP);vec3 alb=vC.rgb;
  int l=int(vM.w*255.+.5);float ro=vM.x,me=vM.y,em=vM.z,sc=uDetS[l],ns=uDetN[l];
  vec3 aw=pow(abs(N),vec3(5.));aw/=aw.x+aw.y+aw.z;
  vec3 q=vP*sc;
  #if DETQ>1
  vec4 tx=texture(uDet,vec3(q.zy,l)),ty=texture(uDet,vec3(q.xz,l)),tz=texture(uDet,vec3(q.xy,l));
  vec4 t=tx*aw.x+ty*aw.y+tz*aw.z;
  vec2 nx=tx.xy*2.-1.,ny=ty.xy*2.-1.,nz=tz.xy*2.-1.;
  vec3 dn=vec3(0.,nx.y,nx.x)*aw.x+vec3(ny.x,0.,ny.y)*aw.y+vec3(nz.x,nz.y,0.)*aw.z;
  #else
  vec4 t;vec3 dn;if(aw.y>max(aw.x,aw.z)){t=texture(uDet,vec3(q.xz,l));vec2 n2=t.xy*2.-1.;dn=vec3(n2.x,0.,n2.y);}else if(aw.x>aw.z){t=texture(uDet,vec3(q.zy,l));vec2 n2=t.xy*2.-1.;dn=vec3(0.,n2.y,n2.x);}else{t=texture(uDet,vec3(q.xy,l));vec2 n2=t.xy*2.-1.;dn=vec3(n2.x,n2.y,0.);}
  #endif
  N=normalize(N+dn*ns);
  alb*=t.z*2.;ro=clamp(ro+(t.w-.5)*.6,.04,1.);
  #ifdef MACRO
  // variación a gran escala para que nada se repita
  float mv=vn(vP.xz*.035)*.6+vn(vP.xz*.11+7.)*.4;alb*=.82+.36*mv;
  #endif
  float sh=shadow(vP,normalize(vN));
  #ifdef LEAF
  float bk=max(dot(-N,uSunDir),0.)*.5+.12;float nl=dot(N,uSunDir);
  vec3 c=shade(alb,N,V,ro,me,vC.a,sh);c+=alb*vec3(1.15,1.05,.55)*uSunCol*(bk*.55+max(.35-abs(nl),0.)*.5)*mix(.25,1.,sh)*vC.a;
  #else
  vec3 c=shade(alb,N,V,ro,me,vC.a,sh);
  c+=vC.rgb*em*em*7.;
  #endif
  o=vec4(fogIt(c,vP),1.);
}`

// ---------- sombra ----------
export const DEPTH_V = /* glsl */`
${VERT_COMMON}
#ifdef WIND
uniform float uTime;uniform float uWind;in vec4 aMat;
#endif
void main(){
  vec3 transformed=position;
  #ifdef USE_SKINNING
  #include <skinbase_vertex>
  #include <skinning_vertex>
  #endif
  #ifdef INST
  transformed=(instanceMatrix*vec4(transformed,1.)).xyz;
  #endif
  gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(transformed,1.);
}`
export const DEPTH_F = `void main(){}`

// ---------- post ----------
export const FS_V = `out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
export const DOWN_F = /* glsl */`
in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float first;uniform float thr;
vec3 g(vec2 d){vec3 c=min(texture(t,vUv+d*px).rgb,vec3(60.));return c;}
float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
  vec3 a=g(vec2(-2,2)),b=g(vec2(0,2)),c=g(vec2(2,2)),d=g(vec2(-2,0)),e=g(vec2(0)),f=g(vec2(2,0)),h=g(vec2(-2,-2)),i=g(vec2(0,-2)),j=g(vec2(2,-2)),k=g(vec2(-1,1)),l=g(vec2(1,1)),m=g(vec2(-1,-1)),n=g(vec2(1,-1));
  vec3 r;
  if(first>.5){
    vec3 q0=(a+b+d+e)*.25,q1=(b+c+e+f)*.25,q2=(d+e+h+i)*.25,q3=(e+f+i+j)*.25,q4=(k+l+m+n)*.25;
    float w0=.125/(1.+lu(q0)),w1=.125/(1.+lu(q1)),w2=.125/(1.+lu(q2)),w3=.125/(1.+lu(q3)),w4=.5/(1.+lu(q4));
    r=(q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4);
    float L=max(r.r,max(r.g,r.b));float s=max(L-thr,0.);s=s*s/(s+.6);r*=s/max(L,1e-3);
  } else r=e*.125+(a+c+h+j)*.03125+(b+d+f+i)*.0625+(k+l+m+n)*.125;
  o=vec4(r,1.);
}`
export const UP_F = /* glsl */`
in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float w;
void main(){vec3 s=texture(t,vUv).rgb*4.;s+=(texture(t,vUv+px*vec2(-1,0)).rgb+texture(t,vUv+px*vec2(1,0)).rgb+texture(t,vUv+px*vec2(0,-1)).rgb+texture(t,vUv+px*vec2(0,1)).rgb)*2.;s+=texture(t,vUv+px*vec2(-1,-1)).rgb+texture(t,vUv+px*vec2(1,-1)).rgb+texture(t,vUv+px*vec2(-1,1)).rgb+texture(t,vUv+px).rgb;o=vec4(s/16.*w,1.);}`
export const BLUR_F = /* glsl */`
in vec2 vUv;out vec4 o;uniform sampler2D t,dp;uniform mat4 uReproj;uniform float amt,rad;uniform vec2 ctr;
uniform float seg;float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec4 c0=texture(t,vUv);float d=texture(dp,vUv).r;
  vec4 q=uReproj*vec4(vUv*2.-1.,d*2.-1.,1.);vec2 pu=q.xy/q.w*.5+.5;
  vec2 v=(vUv-pu)*amt;v+=(vUv-ctr)*rad;
  v*=c0.a;float l=length(v);v*=min(1.,.045/max(l,1e-5));
  if(l<.0006){o=c0;return;}
  // segunda pasada: tramo corto que borra la trama de la primera
  if(seg>0.)v*=seg;float j=seg>0.?0.:ign(gl_FragCoord.xy)-.5;vec3 s=c0.rgb;float w=1.;
  for(int i=0;i<TAPS;i++){float f=(float(i)+.5+j)/float(TAPS)-.5;vec4 c=texture(t,vUv+v*f);float k=.02+c.a;s+=c.rgb*k;w+=k;}
  o=vec4(s/w,c0.a);
}`
export const FXAA_F = /* glsl */`
in vec2 vUv;out vec4 o;uniform sampler2D t;uniform vec2 px;
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 m=texture(t,vUv).rgb;float M=L(m),a=L(texture(t,vUv+px*vec2(-.5,-.5)).rgb),b=L(texture(t,vUv+px*vec2(.5,-.5)).rgb),c=L(texture(t,vUv+px*vec2(-.5,.5)).rgb),d=L(texture(t,vUv+px*vec2(.5,.5)).rgb);
  float mn=min(M,min(min(a,b),min(c,d))),mx=max(M,max(max(a,b),max(c,d)));if(mx-mn<max(.045,mx*.11)){o=vec4(m,1.);return;}
  vec2 r=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float q=max((a+b+c+d)*.03125,.0078);r=clamp(r/(min(abs(r.x),abs(r.y))+q),-8.,8.)*px;
  vec3 A=.5*(texture(t,vUv+r*(1./3.-.5)).rgb+texture(t,vUv+r*(2./3.-.5)).rgb),B=A*.5+.25*(texture(t,vUv-r*.5).rgb+texture(t,vUv+r*.5).rgb);float l=L(B);o=vec4(l<mn||l>mx?A:B,1.);}`
export const FINAL_F = /* glsl */`
in vec2 vUv;out vec4 o;uniform sampler2D t,bl;uniform vec2 px;uniform float uBloom,uExp,uCa,uVig,uSat,uCon,uSharp,uFlash,uFade,uT,uRad;uniform vec3 uLift,uGain,uFlashC;uniform vec2 ctr;
vec3 gt(vec3 x){const float P=1.,a=1.02,m=.22,l=.4,c=1.28,b=0.;
  const float l0=((P-m)*l)/a,S0=m+l0,S1=m+a*l0,C2=(a*P)/(P-S1),CP=-C2/P;
  vec3 w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2;
  vec3 T=m*pow(max(x/m,1e-5),vec3(c))+b,S=P-(P-S1)*exp(CP*(x-S0)),Li=m+a*(x-m);return T*w0+Li*w1+S*w2;}
float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 rd(vec2 u){return min(texture(t,u).rgb,vec3(400.));}
void main(){
  vec2 d=vUv-ctr;vec3 c;
  #if FQ>1
  float ca=uCa*dot(d,d);
  c=vec3(rd(vUv+d*ca).r,rd(vUv).g,rd(vUv-d*ca).b);
  vec3 n=rd(vUv+vec2(0,px.y)),s=rd(vUv-vec2(0,px.y)),e=rd(vUv+vec2(px.x,0)),w=rd(vUv-vec2(px.x,0));
  vec3 mn=min(min(n,s),min(e,w)),mx=max(max(n,s),max(e,w));
  vec3 sh=c+(c*4.-n-s-e-w)*uSharp;c=clamp(sh,min(mn,c),max(mx,c));
  #else
  c=rd(vUv);
  #endif
  c+=texture(bl,vUv).rgb*uBloom;
  c*=uExp;
  float r=length(d*vec2(1.,.8));c*=1.-uVig*smoothstep(.35,1.05,r*1.25);
  c=mix(c,uFlashC,uFlash);
  c=gt(max(c,0.));
  c=c*uGain+uLift*(1.-c);
  float L=lu(c);c=mix(vec3(L),c,uSat);c=mix(c,c*c*(3.-2.*c),uCon);
  c*=uFade;
  c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
  float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy+uT,vec2(.06711056,.00583715))));
  o=vec4(c+(dz-.5)/255.,1.);
}`
