import * as THREE from 'three'
import type { Theme, WorldView } from '../world'
import type { Engine } from '../engine'
import { LIGHT_PARS, NOISE, WORLD_F, WORLD_V, s2l } from '../shaders'
import { ROAD_F, ROAD_V } from '../mats'
import { Track } from '../../../shared/track'

// ---------- GLSL común de la pista ----------
const TEMP = /* glsl */`
vec3 hotc(float t){vec3 c=mix(vec3(.16,.006,.002),vec3(1.15,.085,.008),smoothstep(0.,.32,t));c=mix(c,vec3(3.1,.74,.045),smoothstep(.26,.62,t));return mix(c,vec3(5.2,2.7,.46),smoothstep(.6,1.12,t));}`
/** luz de la lava: mapa horneado con intensidad, altura de la fuente y dirección */
const LAVA_FN = /* glsl */`
uniform sampler2D uGlow;uniform vec3 uMap;
vec3 lavaL(vec3 N){vec4 g=texture(uGlow,(vP.xz-uMap.xy)/uMap.z);float y=g.y*40.-20.,h=max(vP.y-y,0.);vec2 d=g.zw*2.-1.;
 vec3 L=normalize(vec3(d.x,-.42-.4*smoothstep(4.,16.,h),d.y));float k=g.x*2.*exp(-h*.085);float w=clamp(dot(N,L)*.72+.28,0.,1.);
 return vec3(4.9,1.1,.17)*k*w*(.93+.07*sin(uTime*1.9+vP.x*.06+vP.z*.05));}
`
const inject = (f: string, a: string, b: string) => { if (!f.includes(a)) console.warn('fragua: no encuentro el punto de enganche', a.slice(0, 40)); return f.replace(a, b) }
const litF = (rust: boolean) => {
  let f = inject(WORLD_F, 'void main(){', LAVA_FN + 'void main(){'); f = inject(f, 'o=vec4(fogIt(c,vP),1.);', 'c+=alb*lavaL(N)*mix(.45,1.,vC.a);o=vec4(fogIt(c,vP),1.);')
  if (rust) f = inject(f, 'alb*=t.z*2.;', /* glsl */`
  if(l==14){float hz=(vP.x+vP.z)*.62+vP.y*.88,fw=fwidth(hz);float s=abs(fract(hz)-.5);float k=mix(smoothstep(.25-fw,.25+fw,s),.5,smoothstep(.25,.7,fw));alb=mix(alb,vec3(.018,.013,.03),k);float ch=smoothstep(.62,.7,vn3(vP*2.3));alb=mix(alb,vec3(.12,.05,.03),ch*.7);}
  else alb*=t.z*2.;
  #if DETQ>1
  if(l==2){float dr=vn(vec2((vP.x+vP.z)*3.1,vP.y*.16));float n=vn3(vP*.33);float r=smoothstep(.66,.8,dr*.62+n*.42)*(1.-abs(N.y))*.6;r=max(r,smoothstep(.79,.86,vn3(vP*1.3)*.7+n*.35)*.7);float ed=clamp((t.z-.5)*3.,0.,1.);alb=mix(alb,vec3(.2,.07,.028),r*.8);alb*=1.+.25*ed*(1.-r);ro=mix(ro,.85,r);me*=1.-r;}
  #endif
`)
  return f
}
const VP = (head: string, body: string) => `${head}\nout vec3 vP,vN;uniform float uTime;\nvoid main(){vec3 p=position,n=normal;vec4 w=modelMatrix*vec4(p,1.);vec3 wn=normalize(mat3(modelMatrix)*n);${body}\nvP=w.xyz;vN=wn;gl_Position=projectionMatrix*viewMatrix*w;}`
const FH = /* glsl */`in vec3 vP,vN;layout(location=0) out vec4 o;uniform sampler2DArray uDet;${LIGHT_PARS}${NOISE}${s2l}${TEMP}`

const LAVA_V = VP('in vec4 aL;out vec4 vL;', 'vL=aL;')
const LAVA_F = /* glsl */`in vec4 vL;${FH}
uniform sampler2D uShore;uniform vec3 uMap,uPour;
// costra: x grietas finas, y resplandor ancho alrededor, zw normal
vec4 plates(vec2 u,float s,float bias){vec4 a=texture(uDet,vec3(u*s,8.)),b=texture(uDet,vec3(u*s,8.),bias);return vec4(clamp((a.w-.52)*6.,0.,1.),clamp((b.w-.5)*6.,0.,1.),a.xy*2.-1.);}
void main(){
  vec2 u=vP.xz;vec2 fl=vL.xy;float dist=length(uCam-vP),bas=step(.5,vL.z),aq=step(1.5,vL.z);
  vec2 mu=(u-uMap.xy)/uMap.z;float inM=step(0.,min(min(mu.x,mu.y),min(1.-mu.x,1.-mu.y)));float sd=mix(15.,texture(uShore,mu).r*15.,inM*(1.-aq));
  float T0=uTime/9.,p0=fract(T0),p1=fract(T0+.5),w1=abs(p0*2.-1.);
  // deformación: rompe la regularidad de las placas
  vec2 wp=vec2(vn(u*.031),vn(u*.031+19.))*15.+vec2(vn(u*.17+3.),vn(u*.17+41.))*2.2;
  vec2 a0=u+wp-fl*(p0-.5)*9.,a1=u+wp-fl*(p1-.5)*9.+vec2(37.,-61.);
  mat2 R=mat2(.8,.6,-.6,.8);
  float sc=mix(.0125,.022,bas);
  vec4 A=mix(plates(a0,sc,3.),plates(a1,sc,3.),w1),B=mix(plates(R*a0,.05,2.6),plates(R*a1,.05,2.6),w1);
  // canales: ríos de lava limpia que serpentean entre la costra
  vec2 q0=(u+wp*2.-fl*(p0-.5)*9.),q1=(u+wp*2.-fl*(p1-.5)*9.);
  float ch=mix(vn(q0*.017),vn(q1*.017),w1)*.7+vn(u*.011+uTime*.006)*.3;float rd=abs(ch-.5);
  float riv=smoothstep(.055,.012,rd);float hot=smoothstep(.17,.0,rd);
  float m=mix(vn(a0*.03),vn(a1*.03),w1);m=clamp(smoothstep(.35,.8,m)*.7+hot*.6+bas*.35,0.,1.2);
  float fr=smoothstep(330.,70.,dist);
  float cr=A.x*(.44+.6*m)+A.y*(.1+.34*m);cr+=(B.x*.5*m*m+B.y*.16*m)*fr;
  float st=mix(vn(a0*vec2(.42,.36))*.6+vn(R*a0*1.05)*.4,vn(a1*vec2(.42,.36))*.6+vn(R*a1*1.05)*.4,w1);st=smoothstep(.2,.8,st);
  cr=max(cr,riv*(.4+.62*st)+B.x*riv*.12*fr);
  // borde al rojo donde la costra roza la roca
  float nz=vn(u*.8+fl*uTime*-.25)*.7+vn(u*2.3-uTime*.12)*.3;
  float e=smoothstep(1.7,.2,sd+(nz-.5)*1.7),e2=smoothstep(7.5,.8,sd+(nz-.5)*3.);
  float t=cr*(1.+.4*e2)+e*.95+e2*.2;
  // bajo la colada, ondas de metal limpio
  float pd=length(u-uPour.xz);if(bas>.5&&aq<.5){float rg=sin(pd*1.05-uTime*5.5)*.5+.5;float q=smoothstep(19.,2.5,pd+(nz-.5)*8.);t=max(t,q*(.66+.34*rg));t+=.08;}
  if(aq>.5)t=.62+.45*st;
  float crust=1.-smoothstep(.14,.46,t);
  vec2 nn=(A.zw*.9+B.zw*.7*fr);vec3 N=normalize(vec3(-nn.x*.6,1.,-nn.y*.6)),V=normalize(uCam-vP);
  float sh=aq>.5?1.:shadow(vP,vec3(0.,1.,0.));
  float k1=vn(u*.4+wp),k2=vn(a0*1.7);
  vec3 al=mix(vec3(.028,.02,.034),vec3(.085,.055,.07),k1*.7+k2*.4);al=mix(al,vec3(.13,.075,.05),smoothstep(.62,.8,vn(a0*.11+8.))*.6);
  vec3 c=shade(al,N,V,.42,0.,1.,sh)*crust;
  c+=hotc(t)*smoothstep(.04,.26,t)*(.92+.08*sin(uTime*1.3+u.x*.05));
  // de lejos, un rescoldo que conserva los canales
  c=mix(c,mix(vec3(.12,.035,.03),vec3(2.3,.5,.07),riv*.75+hot*.25+.12*m),smoothstep(200.,800.,dist)*.8);
  o=vec4(fogIt(c,vP),1.);
}`
const POUR_V = VP('in vec4 aF;out vec4 vF;', 'vF=aF;float q=aF.w-uTime*13.;w.xyz+=wn*(sin(q*.9+aF.x*6.283)*.16+sin(q*2.3+aF.x*18.85)*.09)*smoothstep(.12,.5,aF.y);')
const POUR_F = /* glsl */`in vec4 vF;${FH}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float f=abs(dot(N,V)),v=vF.w-uTime*13.;
 vec2 a=vec2(vF.x*12.,v*.14);float s=vn(a+vec2(sin(v*.08),0.))*.55+vn(a*vec2(2.6,2.2)+7.)*.3+vn(a*vec2(6.,4.)+3.)*.15;
 float t=.42+.5*f+.62*(s-.42);t-=.22*smoothstep(.72,.92,vn(vec2(vF.x*20.,v*.4)+31.));
 vec3 c=hotc(t);c+=hotc(1.1)*.35*pow(f,3.)*s;o=vec4(fogIt(c,vP),1.);}`
const FAR_F = /* glsl */`in vec4 vC;in float vE;uniform vec4 uVo[8];${FH}
void main(){vec4 vo=uVo[0];float bd=1e9;for(int i=0;i<8;i++){float d=length(vP.xz-uVo[i].xy);if(d<bd){bd=d;vo=uVo[i];}}vec4 vA=vec4((vP.xz-vo.xy)/(bd+1e-3),clamp((vP.y+14.)/vo.z,0.,1.),vo.w);vec3 N=normalize(vN);float t=vA.z,an=atan(vA.y,vA.x),sd=floor(vA.w*10.);vec2 dr=normalize(vA.xy);
 float wb=(vn(dr*3.+t*4.+sd)-.5)*1.6+(vn(dr*9.+t*13.+sd)-.5)*.45;float u=an*17./6.28319+wb;float id=floor(u),x=abs(fract(u)-.5);float h=fract(sin(id*12.7+sd*3.1)*4375.5),h2=fract(h*57.3);
 float on=step(.58,h)*smoothstep(h2*.3,h2*.3+.1,t);float wd=mix(.2,.3,t)*(.6+h2*.6);float g=on*smoothstep(wd,wd*.25,x);float gl=on*smoothstep(wd*3.2,0.,x);
 float gu=vn(vec2(an*26.+wb*3.,t*3.+sd));vec3 al=vC.rgb*(.55+.75*gu);al=mix(al,vec3(.5,.32,.1),smoothstep(.5,.75,vn(dr*7.+t*6.+sd))*smoothstep(.75,.35,t)*.3);
 vec3 c=al*(uSunCol*max(dot(N,uSunDir),0.)*.8+ambient(N))*(1.-g);float cm=smoothstep(.93,.985,t);
 float pl=.75+.25*vn(vec2(id*7.,t*30.+uTime*.6));c+=hotc((.45+.4*t)*pl+.1)*g+vec3(1.1,.17,.02)*gl*.45+hotc(.8)*max(cm,step(.5,vE))+al*vec3(3.2,.62,.1)*exp(-max(vP.y+12.,0.)*.06)*.9;
 o=vec4(fogIt(c,vP),1.);}`

// ---------- partículas analíticas ----------
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as THREE.ShaderMaterialParameters
const QV = /* glsl */`uniform float uTime;uniform vec3 uCam;const vec4 HID=vec4(2.,2.,2.,1.);
vec3 cR(){return vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);}vec3 cU(){return vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);}
float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}`
const SMOKE_V = /* glsl */`in vec4 aA,aB;in vec2 aC;out vec2 vQ;out vec3 vP;out vec4 vK;${QV}
void main(){int kd=int(aB.y+.5);float life=kd==0?15.:kd==1?7.:kd==2?3.2:kd==3?6.5:4.5;float k=fract(uTime/life+aC.x);float s=aA.w,h=aB.x,sd=aC.y*37.+aC.x*11.;
 vec3 c=aA.xyz;c.y+=h*pow(k,.82);vec2 wd=vec2(.86,-.32)*h*.62*aB.z*k*k;c.xz+=wd+vec2(sin(k*5.+sd),cos(k*4.3+sd*1.7))*s*(.18+.55*k);
 float z=s*mix(.55,2.5,pow(k,.7));float a=sd+k*(h1(sd)-.5)*2.;vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;vec3 p=c+(cR()*r.x+cU()*r.y)*z*2.;
 vQ=position.xy*2.;vP=p;float d=length(uCam-c);vK=vec4(k,float(kd),sd,smoothstep(z*.5,z*2.2+4.,d));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const SMOKE_F = /* glsl */`in vec2 vQ;in vec3 vP;in vec4 vK;layout(location=0) out vec4 o;${LIGHT_PARS}${NOISE}
void main(){float r=length(vQ),k=vK.x;if(r>1.)discard;float n=vn(vQ*1.7+vK.z)*.6+vn(vQ*4.1+vK.zx*vec2(1.,2.))*.4;float a=smoothstep(1.,.2,r+(n-.5)*.95)*smoothstep(0.,.08,k)*pow(1.-k,1.25);
 vec3 N=vec3(vQ,sqrt(max(0.,1.-r*r*.85)));N=normalize(N+(n-.5)*.9);vec3 w=transpose(mat3(viewMatrix))*N;float kd=vK.y;
 vec3 al=kd<.5?mix(vec3(.17,.12,.17),vec3(.34,.24,.26),k):kd<1.5?vec3(.3,.23,.26):kd<2.5?vec3(.86,.82,.8):kd<3.5?vec3(.62,.36,.26):vec3(.8,.55,.14);
 float am=kd<.5?.86:kd<1.5?.5:kd<2.5?.5:kd<3.5?.3:.42;vec3 c=al*(ambient(w)*1.05+uSunCol*(max(dot(w,uSunDir),0.)*.5+.07));
 float gl=kd<.5?exp(-k*7.):kd>2.5&&kd<3.5?(1.-k)*.9:.12;c+=vec3(2.6,.55,.08)*gl*(.5-.5*w.y+.15);
 a*=am*vK.w;if(a<.004)discard;c=fogIt(c,vP);o=vec4(c*a,a);}`
const JET_V = /* glsl */`in vec4 aA,aB,aC;in vec2 aD;out vec2 vQ;out vec3 vK;${QV}
void main(){float per=aC.x,life=aB.w,T=mod(uTime+aA.w*per,per),e=aD.x*aC.z*per,g=T-e;if(g<0.)g+=per;vQ=position.xy*2.;if(g>life){gl_Position=HID;vK=vec3(0.);return;}
 float fl=step(.7,aC.y),G=fl>.5?-3.:13.;float k=g/life;vec3 v=aB.xyz;vec3 c=aA.xyz+v*g;c.y-=.5*G*g*g;v.y-=G*g;float s=aC.y*(fl>.5?mix(.6,1.5,k):mix(1.,.55,k));
 float l=length(v)+1e-3;vec3 d=v/l,vv=normalize(uCam-c),sd=normalize(cross(d,vv)+1e-5);float st=fl>.5?s*1.3:s*(.9+l*(s<.3?.16:.045)/max(s,.05)*.5);
 vec3 p=c+sd*position.x*s*2.+d*position.y*st*2.;vK=vec3(k,fl,aD.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const JET_F = /* glsl */`in vec2 vQ;in vec3 vK;layout(location=0) out vec4 o;${NOISE}${TEMP}
void main(){float r=length(vQ);if(r>1.)discard;float k=vK.x,n=vn(vQ*2.2+vK.z*31.+vec2(0.,-k*4.));
 if(vK.y>.5){float a=smoothstep(1.,.1,r+(n-.4)*1.3)*(1.-k);o=vec4(hotc(.25+a*.85)*a*.7,a*.15);return;}
 float a=smoothstep(1.,.62,r+(n-.5)*.4);float t=(1.05-k*.75)*(1.-r*.35);o=vec4(hotc(t)*a*smoothstep(1.,.8,k),a*.9*smoothstep(1.,.85,k));}`
const ASH_V = /* glsl */`in vec4 aA;out vec2 vQ;out vec4 vK;${QV}
void main(){vec3 B=vec3(64.,30.,64.);float r=aA.w,em=step(.6,r);vec3 v=mix(vec3(1.7,-.75,-.7),vec3(1.4,1.5,-.4),em)*(.6+r);vec3 q=aA.xyz*B+v*uTime+vec3(sin(uTime*1.1+r*40.),sin(uTime*.8+r*70.),cos(uTime*.9+r*55.))*.7;
 vec3 c=mod(q-uCam,B)-B*.5+uCam;float d=length(c-uCam);float s=mix(.055,.045,em)*(.6+aA.y*1.1);float a=uTime*(1.+r*3.)+r*50.;vec2 x=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;x.y*=mix(.35+.65*abs(sin(a*1.7)),1.,em);
 vec3 p=c+(cR()*x.x+cU()*x.y)*s*2.;vQ=position.xy*2.;vK=vec4(em,smoothstep(1.2,4.5,d)*smoothstep(31.,20.,d),.55+.45*sin(uTime*(4.+r*9.)+r*90.),r);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const ASH_F = /* glsl */`in vec2 vQ;in vec4 vK;layout(location=0) out vec4 o;uniform vec3 uAmbHor,uSunCol;
void main(){float r=length(vQ);float a=vK.x>.5?exp(-r*r*3.):smoothstep(1.,.7,r);a*=vK.y;if(a<.01)discard;vec3 c=vK.x>.5?vec3(4.6,1.25,.16)*vK.z:vec3(.3,.25,.29)*(uAmbHor+uSunCol*.18);o=vec4(c*a,vK.x>.5?a*.2:a*.8);}`
const BUB_V = /* glsl */`in vec4 aA;out vec3 vP,vN;out vec2 vK;${QV}
void main(){float sd=h1(aA.x*3.1+aA.z*1.7),k=fract(uTime*(.16+.16*sd)+sd*7.);float g=smoothstep(0.,.74,k),pop=smoothstep(.8,.84,k);float s=aA.w*(.15+.85*g)*(1.-pop);vec3 p=position;p.y*=mix(.35,.92,g);p.xz*=1.+.06*sin(uTime*9.+sd*20.)*g;
 vP=aA.xyz+p*s+vec3(0.,-.12*s,0.);vN=normalize(position*vec3(1.,1.3,1.));vK=vec2(k,position.y);gl_Position=pop>=1.?HID:projectionMatrix*viewMatrix*vec4(vP,1.);}`
const BUB_F = /* glsl */`in vec2 vK;${FH}void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float n=vn(vP.xz*2.4+vP.y)*.6+vn(vP.xz*6.)*.4;float f=1.-abs(dot(N,V));float t=.36+.5*smoothstep(.5,.0,vK.y)+f*.3+vK.x*.3;float cr=smoothstep(.56,.4,n+vK.x*.22)*smoothstep(.1,.5,vK.y);vec3 c=mix(hotc(t),vec3(.06,.03,.03)*(ambient(N)+uSunCol*max(dot(N,uSunDir),0.)),cr*.8);o=vec4(fogIt(c,vP),1.);}`
const ORE_V = /* glsl */`in vec4 aA,aB;out vec3 vP,vN;out float vK;${QV}
void main(){float L=length(aB.xyz-aA.xyz),t=fract(aA.w+uTime*3.2/L);vec3 c=mix(aA.xyz,aB.xyz,t);float r=aB.w*6.283,s=.34+.3*h1(aB.w*77.);mat2 m=mat2(cos(r),-sin(r),sin(r),cos(r));vec3 p=position;p.xz=m*p.xz;vec3 n=normal;n.xz=m*n.xz;
 vec3 d=normalize(aB.xyz-aA.xyz);vec3 x=normalize(cross(vec3(0.,1.,0.),d));p=p*s;vP=c+p+x*(h1(aB.w*31.)-.5)*1.3+vec3(0.,.2,0.);vN=n;vK=aB.w;float e=smoothstep(0.,.03,t)*smoothstep(1.,.97,t);vP=mix(c,vP,e);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const ORE_F = /* glsl */`in float vK;${FH}void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uCam-vP);float h=vK<.45?0.:vK<.8?1.:2.;vec3 a=h<.5?vec3(.86,.55,.06):h<1.5?vec3(.13,.08,.13):vec3(.3,.05,.01);vec3 c=shade(a,N,V,.7,0.,.9,shadow(vP,N));if(h>1.5)c+=hotc(.62);o=vec4(fogIt(c,vP),1.);}`
const BELT_V = VP('out vec2 vU;', 'vU=uv;')
const BELT_F = /* glsl */`in vec2 vU;${FH}void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float v=vU.y-uTime*3.2;float g=smoothstep(.0,.06,abs(fract(v*.5+abs(vU.x-.5)*.55)-.5)-.4);vec3 a=mix(vec3(.05,.04,.065),vec3(.1,.08,.11),g);vec3 c=shade(a,N*(gl_FrontFacing?1.:-1.),V,.6,0.,1.,shadow(vP,N));o=vec4(fogIt(c,vP),1.);}`
const PLUME_V = /* glsl */`in vec4 aA;in vec2 aB;out vec2 vQ;out float vS;out vec3 vP;${QV}
void main(){vec3 c=aA.xyz;vec3 d=c-uCam;d.y=0.;d=normalize(d);vec3 r=vec3(-d.z,0.,d.x);vQ=vec2(position.x*2.,position.y+.5);vS=aB.x;vP=c+r*position.x*aA.w*3.4+vec3(0.,(position.y+.47)*aA.w*1.75,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
/** penacho en paraguas, como los de verdad en Ío */
const PLUME_F = /* glsl */`in vec2 vQ;in float vS;in vec3 vP;layout(location=0) out vec4 o;${LIGHT_PARS}${NOISE}${TEMP}
void main(){vec2 q=vQ;float t=uTime*.05;float r=length(vec2(q.x,q.y/.86));
 // paraguas: el gas sube, se abre y cae en velos; más denso en la corona y deshilachado abajo
 float an=atan(q.x,max(q.y,1e-3)),n=vn(vec2(an*5.+vS,r*2.4-t*6.))*.55+vn(vec2(an*15.+vS*3.,r*4.-t*10.))*.45;float a=0.;
 float e1=(r-.8-.1*(n-.5))/.13,e2=(r-.55-.12*(n-.5))/.2;a=exp(-e1*e1*(e1>0.?2.2:.35))*.75+exp(-e2*e2)*.3;a*=(.35+1.1*n)*smoothstep(-.02,.5,q.y+.18*(n-.5))*smoothstep(1.,.88,r);
 a*=.5;float col=smoothstep(.1+.2*q.y,.0,abs(q.x)+(n-.5)*.09)*smoothstep(.9,.25,q.y);
 vec3 c=vec3(1.5,.86,.4)*(.45+.6*n)*a;float ca=col*(.55+.5*n);c+=mix(vec3(3.6,.85,.1),vec3(1.1,.62,.36),smoothstep(0.,.55,q.y))*ca*.8;
 float al=clamp(a*.35+ca*.6,0.,1.)*smoothstep(0.,.03,q.y);c*=smoothstep(0.,.03,q.y);o=vec4(c*.62,al*.75);}`

const b64 = (s: string) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a }
interface Uni { uGlow: THREE.IUniform; uShore: THREE.IUniform; uMap: THREE.IUniform; uPour: THREE.IUniform; uVo: THREE.IUniform }
const tex = (d: Uint8Array, n: number, f: THREE.PixelFormat) => { const t = new THREE.DataTexture(d, n, n, f, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t }
const cur = new WeakMap<WorldView, Uni>()
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
const inst = (g: THREE.InstancedBufferGeometry, a: Record<string, [number[], number]>) => { let n = 0; for (const k in a) { g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a[k][0]), a[k][1])); n = a[k][0].length / a[k][1] } g.instanceCount = n; return g }

export const fragua: Theme = {
  atajo: { base: '#33283A', luz: '#19D6C3', filo: '#FFB01F' },
  ruina: { dentro: [.13,.09,.08], brasa: [4.,.95,.10] },
  mood: { sun: [0.3, 0.5, 0.82], sunCol: [4.3, 3.15, 1.95], ambUp: [0.36, 0.27, 0.52], ambHor: [0.5, 0.31, 0.36], ambDn: [0.72, 0.25, 0.11], fog: [0.52, 0.25, 0.15], fogSun: [1.35, 0.72, 0.26], fogP: [0.00125, -12, 0.014, 0.88], env: 0.85, exp: 0.9, sat: 1.12, con: 0.24, lift: [0.012, 0.002, 0.022], gain: [1, 0.985, 0.96], bloom: 0.06, vig: 0.3 },
  sky: { zen: [0.055, 0.022, 0.075], mid: [0.36, 0.15, 0.09], hor: [0.74, 0.37, 0.16], nad: [0.4, 0.1, 0.05], neb: [[0.2, 0.05, 0.12], [0.6, 0.24, 0.05], [0.42, 0.1, 0.14], [0.9, 0.5, 0.12]], nebAmt: 0.4, nebScale: 1.1, sunSize: 0.0007, sunCol: [4.4, 3.2, 1.9], stars: 900,
    clouds: { hi: 0.55, bank: 0.72, sea: 0, lit: [0.98, 0.6, 0.25], shade: [0.26, 0.11, 0.15] },
    planets: [
      { dir: [-0.95, 0.36, -0.5], r: 0.68, kind: 0, c: [[0.86, 0.6, 0.38], [0.96, 0.86, 0.68], [0.99, 0.95, 0.86], [0.6, 0.3, 0.2], [0.85, 0.24, 0.1]], tilt: 0.3, spin: 0.0025 },
      { dir: [0.85, 0.5, -0.45], r: 0.05, kind: 2, c: [[0.78, 0.72, 0.66], [0.95, 0.9, 0.82], [0, 0, 0], [0.6, 0.6, 0.6]], spin: 0.003 },
    ] },
  road: ['#6E6272', '#2B2433', '#FFB01F', '#F7E8CC', '#E8412A', '#1FB3A6'], wet: 0, water: ['#FF8A1F', '#C93A0E', '#5E1408', '#FFE08A'], pad: ['#12C7BC', '#E9FFF4'], macro: true, crowd: [],

  mats(e, v) {
    const u: Uni = { uGlow: { value: null }, uShore: { value: null }, uMap: { value: new THREE.Vector3(0, 0, 1) }, uPour: { value: new THREE.Vector3() }, uVo: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) } }; cur.set(v, u)
    const lin = (h: string) => { const f = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }; return new THREE.Vector3(f(1), f(3), f(5)) }
    const F0 = litF(false), F1 = litF(true), sub = u as unknown as Record<string, THREE.IUniform>
    const roadF = inject(inject(ROAD_F, 'void main(){', LAVA_FN + 'void main(){'), 'o=vec4(fogIt(r,vP),1.);', 'r+=c*lavaL(N)*.8*mix(.5,1.,vAo)+vec3(.035,.007,.001)*lavaL(N);o=vec4(fogIt(r,vP),1.);')
    const RV = inject(inject(WORLD_V, 'void main(){', 'in vec4 aRb;uniform float uTime;\nvoid main(){'), 'vec3 p=position,n=normal;', /* glsl */`vec3 p=position,n=normal;
  {vec3 ip=instanceMatrix[3].xyz;float h=fract(sin(ip.x*12.9898+ip.z*78.233)*43758.5453),ph=h*40.,t=uTime*(6.5+h*2.);float ch=smoothstep(.1,.5,sin(uTime*.55+ph));
   if(abs(aRb.x)>.5){float a=mix(-.3-.9*abs(sin(t*.5+ph)),-2.75+.35*sin(t*1.3+ph+aRb.x),ch*step(-.5+h,aRb.x*.4+.6));vec3 q=p-vec3(aRb.y,aRb.z,0.);float c=cos(a),s=sin(a);q.yz=vec2(c*q.y-s*q.z,s*q.y+c*q.z);n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);p=q+vec3(aRb.y,aRb.z,0.);}
   if(aRb.w>.5){float a=sin(uTime*1.1+ph)*.45*(1.-ch*.6),c=cos(a),s=sin(a);p.xz=mat2(c,s,-s,c)*p.xz;n.xz=mat2(c,s,-s,c)*n.xz;p.y+=.03*sin(t+ph);}
   float j=abs(sin(t*.5+ph))*ch;p.y+=j*.2;p.xz*=1.+.05*(1.-j)*ch;}`)
    return {
      terrain: e.shader(WORLD_V, F0, sub, { defines: { MACRO: 1 } }), world: e.shader(WORLD_V, F1, sub), inst: e.shader(WORLD_V, F1, sub, { defines: { INST: 1 } }), fino: e.shader(WORLD_V, F0, sub), robot: e.shader(RV, F1, sub, { defines: { INST: 1 } }),
      road: e.shader(ROAD_V, roadF, { uRC: { value: this.road.map(lin) }, uLen: { value: v.tr.length }, uWet: { value: 0 }, ...sub }),
      lava: e.shader(LAVA_V, LAVA_F, sub), colada: e.shader(POUR_V, POUR_F, {}, { side: THREE.DoubleSide }),
      lejos: e.shader(VP(`in vec4 aCol,aMat;out vec4 vC;out float vE;${s2l}`, 'vC=vec4(s2l(aCol.rgb),1.);vE=aMat.z;'), FAR_F, sub),
    }
  },

  extra(e: Engine, v: WorldView, w) {
    const m = w.meta, u = cur.get(v)!, q = e.q, P = q.particles
    const gt = tex(b64(m.glow), Math.round(Math.sqrt(m.glow.length * .1875)), THREE.RGBAFormat), st = tex(b64(m.shore), Math.round(Math.sqrt(m.shore.length * .75)), THREE.RedFormat); u.uGlow.value = gt; u.uShore.value = st; u.uMap.value.set(m.map.x, m.map.z, m.map.s); u.uPour.value.fromArray(m.pour); for (let i = 0; i < 8; i++) (u.uVo.value as THREE.Vector4[])[i].set(m.volc[i * 5], m.volc[i * 5 + 2], m.volc[i * 5 + 1] + 14, i * 1.37 + 0.5); v.own(gt, st)
    const addI = (g: THREE.BufferGeometry, mat: THREE.Material, order = 0) => { const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = order; v.group.add(o); v.own(g, mat); return o }
    let sd = 7; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 }
    { // humo y vapor
      const a: number[] = [], b: number[] = [], c: number[] = [], N = [13, 8, 9, 9, 8]; for (let i = 0; i < m.smoke.length; i += 8) { const s = m.smoke.slice(i, i + 8), n = Math.max(4, Math.round(N[s[5]] * Math.min(1, P + .1))); for (let k = 0; k < n; k++) { a.push(s[0], s[1], s[2], s[3]); b.push(s[4], s[5], s[6], 0); c.push((k + R() * .5) / n + s[7], R()) } }
      addI(inst(quad(), { aA: [a, 4], aB: [b, 4], aC: [c, 2] }), e.shader(SMOKE_V, SMOKE_F, {}, PRE), 8)
    }
    { // chorros, chispas y llamas
      const a: number[] = [], b: number[] = [], c: number[] = [], d: number[] = []; for (let i = 0; i < m.jets.length; i += 13) { const j = m.jets.slice(i, i + 13), n = Math.max(5, Math.round(j[10] * Math.min(1, P))); for (let k = 0; k < n; k++) { a.push(j[0], j[1], j[2], j[11]); b.push(j[3] + (R() - .5) * 2 * j[6], j[4] * (.6 + R() * .5), j[5] + (R() - .5) * 2 * j[6], j[8] * (.7 + R() * .3)); c.push(j[7], j[9] * (.6 + R() * .8), j[12], 0); d.push(R(), R()) } }
      addI(inst(quad(), { aA: [a, 4], aB: [b, 4], aC: [c, 4], aD: [d, 2] }), e.shader(JET_V, JET_F, {}, PRE), 9)
    }
    { const n = Math.round(420 * P), a: number[] = []; for (let i = 0; i < n; i++) a.push(R(), R(), R(), R()); addI(inst(quad(), { aA: [a, 4] }), e.shader(ASH_V, ASH_F, {}, PRE), 11) }
    { const s = new THREE.SphereGeometry(1, 11, 5, 0, Math.PI * 2, 0, Math.PI * .55), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', s.attributes.position); g.setIndex(s.index); addI(inst(g, { aA: [q.tier ? m.bub : m.bub.filter((_: number, i: number) => (i >> 2) % 2), 4] }), e.shader(BUB_V, BUB_F)) }
    { // cintas
      const A: number[] = [], B: number[] = [], pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], z = new THREE.Vector3(), x = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), y = new THREE.Vector3()
      for (let i = 0; i < m.belts.length; i += 7) { const [ax, ay, az, bx, by, bz, wd] = m.belts.slice(i, i + 7); z.set(bx - ax, by - ay, bz - az); const L = z.length(); z.normalize(); x.crossVectors(up, z).normalize(); y.crossVectors(z, x); const n = Math.round(L / (q.tier ? 1.15 : 2.4)); for (let k = 0; k < n; k++) { A.push(ax, ay, az, k / n); B.push(bx, by, bz, R()) } const o = pos.length / 3, h = wd / 2; for (const [t, s] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { pos.push(ax + z.x * L * t + x.x * h * s, ay + z.y * L * t + x.y * h * s + .08, az + z.z * L * t + x.z * h * s); nor.push(y.x, y.y, y.z); uv.push(s * .5 + .5, t * L) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
      const s = new THREE.IcosahedronGeometry(1, 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal); addI(inst(g, { aA: [A, 4], aB: [B, 4] }), e.shader(ORE_V, ORE_F))
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); addI(bg, e.shader(BELT_V, BELT_F, {}, { side: THREE.DoubleSide }))
    }
    { const a: number[] = [], b: number[] = []; for (let i = 0; i < m.volc.length; i += 5) if (m.volc[i + 4]) { a.push(m.volc[i], m.volc[i + 1], m.volc[i + 2], m.volc[i + 3]); b.push(i, 0) } addI(inst(quad(), { aA: [a, 4], aB: [b, 2] }), e.shader(PLUME_V, PLUME_F, {}, PRE), 6) }

    for (const [n, D] of [['fino', [22, 50, 90, 130][q.tier]], ['medio', [34, 100, 210, 320][q.tier]], ['brillo', q.tier ? 1e9 : 200]] as [string, number][]) { const fs = v.group.children.filter(o => o.name.startsWith(n)) as THREE.Mesh[], sp = fs.map(o => o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld)); v.update2.push((_t, _d, c) => { for (let i = 0; i < fs.length; i++) fs[i].visible = sp[i].center.distanceTo(c) - sp[i].radius < D }) }

    // ---------- piezas móviles ----------
    const mat = e.shader(WORLD_V, litF(true), u as unknown as Record<string, THREE.IUniform>, { defines: { INST: 1 } }); v.own(mat)
    interface Nd { p: string; m: number[]; k: string; a: number; b: number; c: number }
    const by = new Map<string, Nd[]>(); for (const n of m.nodes as Nd[]) { let l = by.get(n.p); if (!l) by.set(n.p, l = []); l.push(n) }
    const M = new THREE.Matrix4(), L = new THREE.Matrix4(), f = Track.frame(), tr = v.tr, X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Zv = new THREE.Vector3(), B0 = new THREE.Vector3()
    const grp: { im: THREE.InstancedMesh; nd: Nd[]; base: THREE.Matrix4[]; mv: boolean }[] = []
    for (const [p, nd] of by) {
      const part = w.parts.find(x => x.name === 'proto:' + p); if (!part) continue
      const g = new THREE.BufferGeometry(); for (const k in part.geo.attributes) g.setAttribute(k, part.geo.attributes[k]); g.setIndex(part.geo.index); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(nd.length * 4).fill(1), 4))
      const im = new THREE.InstancedMesh(g, mat, nd.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.matrixAutoUpdate = false; const bs = part.geo.boundingSphere!, mv = nd[0].k === 'haz' || nd[0].k === 'crane' || nd[0].k === 'ladle'
      const base = nd.map(n => new THREE.Matrix4().set(n.m[0], n.m[1], n.m[2], n.m[3], n.m[4], n.m[5], n.m[6], n.m[7], n.m[8], n.m[9], n.m[10], n.m[11], 0, 0, 0, 1))
      if (mv) im.frustumCulled = false; else { const bx = new THREE.Box3(); for (const b of base) bx.expandByPoint(B0.setFromMatrixPosition(b)); const s = new THREE.Sphere(); bx.getBoundingSphere(s); s.radius += bs.radius + bs.center.length() + 6; g.boundingSphere = s; im.boundingSphere = s }
      v.group.add(im); im.updateMatrixWorld(); e.addCaster(im, 'i', true, false); v.own(g, im); grp.push({ im, nd, base, mv })
    }
    if (q.tier === 0) for (const k of e.casters) if (k.userData.dk === 'i' || k.name.startsWith('medio') || k.name === 'ramps') k.userData.off = true // en calidad baja solo dan sombra el terreno y lo grande
    const far2 = q.tier === 0 ? 150 : q.tier === 1 ? 320 : 1e9
    const upright = (s: number, lat: number, y: number) => { tr.at(s, f); X.set(f.rx, 0, f.rz).normalize(); Zv.crossVectors(X, Y); M.makeBasis(X, Y, Zv); M.setPosition(f.px + X.x * lat, y, f.pz + X.z * lat) }
    v.update2.push((t, _dt, cam) => {
      for (let i = 0; i < grp.length; i++) {
        const G = grp[i]; if (!G.mv && !(G.im.visible = G.im.boundingSphere!.center.distanceTo(cam) - G.im.boundingSphere!.radius < far2)) continue
        for (let j = 0; j < G.nd.length; j++) {
          const n = G.nd[j]
          if (n.k === 'rot') { L.makeRotationZ(t * n.a + n.c); M.multiplyMatrices(G.base[j], L) }
          else if (n.k === 'slam') { const k = ((t + n.c * n.b) % n.b) / n.b, y = k < .05 ? 1 - (k / .05) ** 2 : k < .2 ? .03 * Math.sin((k - .05) / .15 * 9.4) * (1 - (k - .05) / .15) : k < .8 ? ((k - .2) / .6) * ((k - .2) / .6) * (3 - 2 * (k - .2) / .6) : 1; L.makeTranslation(0, Math.max(0, y) * n.a, 0); M.multiplyMatrices(G.base[j], L) }
          else if (n.k === 'haz') { const h = tr.hazards[n.a]; tr.at(h.s, f); const la = tr.hazardLat(h, (v as unknown as { raceT?: number }).raceT ?? t); M.set(f.rx, f.ux, -f.fx, f.px + f.rx * la, f.ry, f.uy, -f.fy, f.py + f.ry * la, f.rz, f.uz, -f.fz, f.pz + f.rz * la, 0, 0, 0, 1) }
          else { const L0 = n.b - n.a, s = n.a + L0 * (.5 - .5 * Math.cos(t * 6.283 / n.c)); if (n.k === 'crane') upright(s, 4, 15.6); else upright(s, -17.5 + 3 * Math.sin(t * .31), 16.6) }
          G.im.setMatrixAt(j, M)
        }
        G.im.instanceMatrix.needsUpdate = true
      }
    })
  },
}
