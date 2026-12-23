import * as THREE from 'three'
import type { Mood } from '../engine'
import { LIGHT_PARS, NOISE } from '../shaders'
import type { Theme } from '../world'
import { Track } from '../../../shared/track'
// Cinta Infinita: nada más que pista y cosmos. Dos universos (negro y nácar) unidos por dos agujeros de gusano; el cambio ocurre a mitad de túnel.
const NEGRO: Mood = { sun: [0, 1, 0], sunCol: [3.1, 2.75, 2.5], ambUp: [.34, .36, .5], ambHor: [.32, .3, .42], ambDn: [.3, .28, .42], fog: [0, 0, 0], fogSun: [0, 0, 0], fogP: [0, 0, .01, 0], env: 1.1, exp: .9, sat: 1.1, con: .2, lift: [0, 0, .006], gain: [1, 1, 1], bloom: .075, vig: .3 }
const NACAR: Mood = { sun: [0, 1, 0], sunCol: [2.7, 2.6, 2.6], ambUp: [.62, .6, .7], ambHor: [.6, .58, .68], ambDn: [.56, .54, .64], fog: [1, 1, 1], fogSun: [1, 1, 1], fogP: [0, 0, .01, 0], env: .9, exp: .82, sat: 1.12, con: .24, lift: [0, 0, 0], gain: [1, 1, 1], bloom: .05, vig: .22 }
const mezcla = (a: Mood, b: Mood, t: number): Mood => { const o: any = {}; for (const k in a) { const x = (a as any)[k], y = (b as any)[k]; o[k] = Array.isArray(x) ? x.map((v: number, i: number) => v + (y[i] - v) * t) : x + (y - x) * t } return o }

/** película fina (pompa de jabón) y muestreo de los cielos horneados */
const FILM = /* glsl */`vec3 film(float x){x=fract(x)*5.;vec3 a=vec3(1.,.60,.22),b=vec3(1.,.24,.36),c=vec3(.52,.20,.95),d=vec3(.10,.38,1.),e=vec3(.16,.85,.86);return x<1.?mix(a,b,smoothstep(0.,1.,x)):x<2.?mix(b,c,smoothstep(1.,2.,x)):x<3.?mix(c,d,smoothstep(2.,3.,x)):x<4.?mix(d,e,smoothstep(3.,4.,x)):mix(e,a,smoothstep(4.,5.,x));}
vec3 perla(float x){return mix(vec3(.93,.90,.90),film(x),.36);}`
const SKY = /* glsl */`uniform samplerCube uSkA,uSkB;uniform float uB;vec3 cielo(vec3 r,float l){r.x=-r.x;return uB<.5?textureLod(uSkA,r,l).rgb:textureLod(uSkB,r,l).rgb;}`
const QV = /* glsl */`out vec2 vU;void main(){vU=uv*2.-1.;gl_Position=vec4(position.xy,0.,1.);}`
/** distancia con signo a la cámara a lo largo de la cinta */
const DS = /* glsl */`uniform float uS,uL;float dS(float s){float d=s-uS;return d-uL*floor(d/uL+.5);}`

// ---------- losas de cristal ----------
const LO_V = /* glsl */`in vec4 aRoad;in vec4 aC;in vec2 aE;out vec4 vR;out vec2 vE;out vec3 vP,vN;flat out vec2 vH;out float vF;uniform float uTime;uniform vec4 uA;${DS}${NOISE}
vec3 rot(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);}
void main(){vec3 p=position,n=normal;float h=aC.w,d=dS(aRoad.y);
  // la cinta se ensambla por delante y se deshace por detrás
  float f=d>0.?smoothstep(uA.x,uA.y,d+(h-.5)*50.):smoothstep(uA.z,uA.w,-d+(h-.5)*36.);
  if(f>0.){vec3 r=h33(aC.xyz*.37+h*7.)*2.-1.;vec3 k=normalize(r+.001);float e=f*f;p=aC.xyz+rot((p-aC.xyz)*(1.-.3*f),k,e*(2.+5.*h)+f*uTime*(.25+.5*h))+normalize(r.zxy+.001)*(1.5+11.*h*h)*e+k*sin(uTime*.6+h*40.)*.7*f;n=rot(n,k,e*(2.+5.*h)+f*uTime*(.25+.5*h));}
  vF=f;vP=p;vN=n;vR=aRoad;vE=aE;vH=vec2(h,fract(h*57.31));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const LO_F = /* glsl */`in vec4 vR;in vec2 vE;in vec3 vP,vN;flat in vec2 vH;in float vF;layout(location=0) out vec4 o;uniform sampler2D uN;uniform float uLen;uniform vec3 uCa[4];${LIGHT_PARS}${SKY}${FILM}
float ln(float x,float c,float w){float a=fwidth(x)*.8;return 1.-smoothstep(w-a,w+a,abs(x-c));}
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-vP);float s=vR.y,lat=vR.x,hw=vR.z,al=abs(lat),dist=length(uCam-vP),near=1./(1.+dist*.02);
  vec3 h3=vec3(vH.x,vH.y,fract(vH.x*91.7))-.5;N=normalize(N+h3*.022);float nv=abs(dot(N,V));vec3 Nf=dot(N,V)<0.?-N:N;
  vec4 n1=texture(uN,vec2(lat,s)*.021),n2=texture(uN,vec2(lat,s)*.09+.3);
  float fr=.05+.95*pow(1.-nv,4.);vec3 R=reflect(-V,Nf);
  // ondas suaves en la película: el reflejo se riza sin parecer agua
  R=normalize(R+(vec3(n1.r,n1.g,n2.r)-.5)*.07);
  vec3 fi=film(nv*1.35+n1.r*1.5+n2.g*.25+s*.0021+vH.x*.09);
  vec3 atr=cielo(normalize(-V-Nf*.12+(vec3(n2.r,n2.g,n1.b)-.5)*.05),1.);
  vec3 ref=cielo(R,1.2);float lum=dot(ref,vec3(.3,.5,.2));
  vec3 c;
  if(uB<.5){c=atr*mix(vec3(.30,.34,.44),fi,.35)*.55*(1.-fr);c+=mix(ref,vec3(lum),.25)*mix(vec3(1.),fi*1.7,.62)*(fr*1.25+.05);c+=fi*(.012+.05*fr)+vec3(.006,.007,.014);}
  else{c=atr*vec3(.05,.045,.10);c+=ref*mix(vec3(.8,.78,.9),fi*1.35,.5)*(fr*.62+.03);c+=vec3(.006,.005,.02)+fi*(.012+.05*fr);}
  if(vR.w>.5){c*=.55;c+=fi*fr*.35;}
  float sh=shadow(vP,N);vec3 H=normalize(uSunDir+V);float sp=pow(max(dot(N,H),0.),160.);c+=uSunCol*sp*.8*mix(vec3(1.),fi,.5)*sh;c*=mix(.34,1.,sh);
  vec3 izq=uB<.5?uCa[0]:uCa[2],der=uB<.5?uCa[1]:uCa[3],em=vec3(0.);
  if(vR.w<.5){
    // juntas de las losas: respiran con un pulso que corre hacia delante
    float ed=min(min(vE.x,1.-vE.x)*hw*.4,min(vE.y,1.-vE.y)*4.),fw=max(fwidth(ed),.004);float ju=smoothstep(.05+fw,.05,ed);
    float ola=pow(fract(s/72.-uTime*.62),9.),luz=.10+1.5*ola+.55*step(.93,fract(vH.x*13.+uTime*.21));
    vec3 cj=mix(izq,der,smoothstep(-hw,hw,lat));em+=cj*ju*luz*mix(.35,1.,near);em+=cj*ola*.05;
    // losas encendidas al azar, como teclas
    float te=smoothstep(.965,1.,sin(vH.x*6283.+uTime*(.5+vH.y))*.5+.5);em+=film(vH.y+uTime*.03)*te*.22;
    // borde y flechas de guía
    em+=(lat<0.?izq:der)*ln(al,hw-.42,.1)*2.4;
    float ch=fract((s+al*.9)/26.);float ar=smoothstep(.0,.010,ch)*smoothstep(.034,.024,ch)*smoothstep(3.,2.8,al);em+=mix(cj,vec3(1.),.35)*ar*(.22+2.2*ola);
    float s2=s>uLen*.5?s-uLen:s;
    if(abs(s2)<1.8){vec2 q=floor(vec2(lat/.9+40.,s2/.9+40.));c=mix(c,mod(q.x+q.y,2.)<.5?vec3(.9,.88,.82)*mix(.4,1.,sh):vec3(.01),.95);em*=.2;}
    if(s2<0.&&s2>-52.)for(int i=0;i<8;i++){float gs=-7.-float(i)*5.2+1.6,g2=(i%2==1?1.:-1.)*3.4;vec2 q=vec2(lat-g2,s2-gs);float bx=max(ln(q.y,0.,.08)*step(abs(q.x),1.25),max(ln(q.x,1.25,.07),ln(q.x,-1.25,.07))*step(-1.5,q.y)*step(q.y,.09));em+=vec3(1.1)*bx;}
  } else em+=mix(izq,der,step(0.,lat))*.12*(1.-vF*.6);
  em+=fi*vF*.10;
  o=vec4(clamp(c+em,0.,40.),1.);}`

// ---------- raíles y cortina de luz ----------
const RA_V = /* glsl */`in vec4 aR;out vec4 vR;out vec3 vP,vN;out float vD;${DS}void main(){vR=aR;vP=position;vN=normal;vD=dS(aR.x);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
const RA_F = /* glsl */`in vec4 vR;in vec3 vP,vN;in float vD;layout(location=0) out vec4 o;uniform float uTime,uB;uniform vec3 uCam,uCa[4];${FILM}
void main(){vec3 c=vR.y<0.?(uB<.5?uCa[0]:uCa[2]):(uB<.5?uCa[1]:uCa[3]);float nv=abs(dot(normalize(uCam-vP),normalize(vN)));
  float p=fract(vR.x/36.-uTime*1.15),q=smoothstep(.0,.03,p)*smoothstep(.5,.05,p);float k=1.25+2.6*q;c=mix(c,vec3(1.),.4*q+.10*nv);
  o=vec4(c*k*(.55+.75*nv)*(uB<.5?1.:.85),1.);}`
const CO_F = /* glsl */`in vec4 vR;in vec3 vP,vN;in float vD;layout(location=0) out vec4 o;uniform float uTime,uB;uniform sampler2D uN;uniform vec3 uCam,uCa[4];${FILM}
void main(){vec3 c=vR.y<0.?(uB<.5?uCa[0]:uCa[2]):(uB<.5?uCa[1]:uCa[3]);float h=vR.z,n=texture(uN,vec2(vR.x*.035-uTime*.35,h*.35+vR.y)).r;
  float a=pow(max(1.-h,0.),2.2)*(.16+.75*smoothstep(.45,.8,n));a*=smoothstep(170.,40.,length(uCam-vP));vec3 k=mix(c,film(n*1.4+vR.x*.01),.45);o=vec4(k*a*(uB<.5?.75:.5),a*(uB<.5?0.:.35));}`

// ---------- ecos: la misma cinta repetida a escalas cada vez mayores ----------
const EC_V = /* glsl */`in vec4 aR;in vec4 iQ;in vec2 iS;out vec4 vR;out float vK;uniform vec3 uCe;uniform float uTime;uniform mat3 uEu;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vR=aR;vK=iS.y;float a=uTime*.012/(1.+iS.y);float c=cos(a),s=sin(a);vec3 p=position-uCe;p=qr(iQ,p);p.xz=mat2(c,-s,s,c)*p.xz;gl_Position=projectionMatrix*viewMatrix*vec4(uCe+p*iS.x,1.);}`
const EC_F = /* glsl */`in vec4 vR;in float vK;layout(location=0) out vec4 o;uniform float uTime,uB;${FILM}
void main(){float al=abs(vR.y),fw=fwidth(vR.y)*1.2;float e=smoothstep(.86-fw,.9,al),q=pow(fract(vR.x/420.-uTime*(.09-.018*vK)),7.);float g=smoothstep(.12,.02,abs(fract(vR.x/16.)-.5))*(1.-smoothstep(.1,.5,fwidth(vR.x/16.)));
  vec3 c=film(vR.x*.0011+vK*.23+uTime*.02);float k=(e*(.32+3.2*q)+.035+g*.05+q*.35)/(1.+vK*.42);
  o=uB<.5?vec4(c*k*.62,0.):vec4(mix(vec3(.05,.03,.16),c,.35)*k*.5,clamp(k*.62,0.,.8));}`

// ---------- agujeros de gusano ----------
const TU_V = /* glsl */`in vec4 aT;out vec4 vT;out vec3 vP,vN;void main(){vT=aT;vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
const TU_F = /* glsl */`in vec4 vT;in vec3 vP,vN;layout(location=0) out vec4 o;uniform sampler2D uN;uniform vec3 uCam;uniform float uTime;${FILM}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float a=vT.x,z=vT.y,u=vT.z;bool in_=dot(N,V)>0.;float B=vT.w>.5?1.-u:u;
  if(!in_){float f=pow(1.-abs(dot(N,V)),3.);vec3 c=film(a*2.+z*.02+uTime*.05)*f*.9+vec3(.004,.004,.012);o=vec4(c,1.);return;}
  // caleidoscopio: diez gajos en espejo que giran y avanzan
  float tw=a*8.+z*.026+sin(z*.04-uTime*.5)*.5;float k=abs(fract(tw)-.5)*2.;float y=z*.030-uTime*.62;
  vec4 n=textureLod(uN,vec2(k*.31+y*.06,y*.5),0.);vec4 m=textureLod(uN,vec2(k*.5+n.r*.28,y*.23-n.g*.3),0.);
  float w=m.r*.65+n.g*.35;vec3 c=film(w*2.1+y*.17+k*.2);
  float hq=abs(fract(w*3.2-uTime*.12)-.5),hilo=smoothstep(.035,.0,hq)+.35*smoothstep(.16,.0,hq);float aro=pow(1.-abs(fract(z/14.-uTime*1.35)-.5)*2.,18.);
  vec3 neg=c*c*.34*smoothstep(.35,.8,w)+c*hilo*.95+mix(vec3(1.,.5,.18),vec3(.45,.22,1.),k)*aro*1.3+vec3(.004,.003,.014);
  vec3 nac=mix(vec3(.80,.77,.86),c,.38)*(.30+.62*w)+hilo*.22*c+vec3(1.)*aro*.3;
  vec3 col=mix(neg,nac,smoothstep(.25,.75,B));col*=1.+1.1*exp(-pow((u-.5)*7.,2.));
  o=vec4(clamp(col,0.,12.),1.);}`
/** tapón: al fondo del túnel se ve el otro universo, y desde fuera la boca es una ventana a él */
const TA_F = /* glsl */`in vec4 vT;in vec3 vP,vN;layout(location=0) out vec4 o;uniform sampler2D uN;uniform vec3 uCam;uniform float uTime,uW;uniform samplerCube uSkA,uSkB;${FILM}
void main(){float r=vT.x;vec3 d=normalize(vP-uCam);float n=texture(uN,vec2(vT.y*3.,r*.6-uTime*.12)).r;d=normalize(d+normalize(vN+.001)*(n-.5)*.35*r);d.x=-d.x;
  vec3 c=uW<.5?textureLod(uSkA,d,0.).rgb:textureLod(uSkB,d,0.).rgb;c=mix(c,film(n*1.7+r+uTime*.06)*1.4,smoothstep(.55,1.,r)*.85);c+=vec3(1.)*pow(r,14.)*1.6;o=vec4(c,1.);}`
const AR_F = /* glsl */`in vec3 vP,vN;layout(location=0) out vec4 o;uniform vec3 uCam;uniform float uTime,uK;in vec2 vU;${FILM}
void main(){float f=1.-abs(dot(normalize(vN),normalize(uCam-vP)));float q=pow(fract(vU.x*3.-uTime*.6+uK),6.);vec3 c=film(vU.x*2.+uK+uTime*.1);o=vec4(mix(c,vec3(1.),q)*(1.1+2.6*q+1.4*f*f),1.);}`
const AR_V = /* glsl */`out vec3 vP,vN;out vec2 vU;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`

// ---------- agujero negro: las geodésicas se integran una sola vez y se guardan en dos texturas ----------
const GE_F = /* glsl */`in vec2 vU;layout(location=0) out vec4 o;uniform float uCual,uTh,uD;uniform vec3 e1,e2,en;
void main(){vec3 p=vec3(0.,0.,uD),v=normalize(vec3(vU*uTh,-1.));vec3 L=cross(p,v);float h2=dot(L,L);vec2 c1=vec2(0.),c2=vec2(0.);int nc=0;bool cap=false;float d0=dot(p,en);
  for(int i=0;i<700;i++){float r=length(p);if(r<1.02){cap=true;break;}if(r>uD*1.25&&dot(p,v)>0.)break;float dt=clamp(r*.045,.02,.9);
    vec3 a=-1.5*h2*p/pow(r,5.);vec3 vh=v+a*dt*.5;vec3 q=p+vh*dt;float rq=length(q);v=vh-1.5*h2*q/pow(rq,5.)*dt*.5;
    float d1=dot(q,en);if(d0*d1<0.){vec3 x=mix(p,q,d0/(d0-d1));vec2 k=vec2(dot(x,e1),dot(x,e2));if(length(k)<60.){if(nc==0)c1=k;else if(nc==1)c2=k;nc++;}}d0=d1;p=q;}
  if(uCual<.5)o=vec4(c1,c2);else o=vec4(normalize(v),cap?1.:0.);}`
const BH_V = /* glsl */`out vec2 vU;void main(){vU=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*w.xyz,1.));}`
const BH_F = /* glsl */`in vec2 vU;out vec4 o;uniform sampler2D t1,t2,uN;uniform samplerCube uCu;uniform mat3 uBa;uniform float uTime;${NOISE}
vec4 disco(vec2 p){float r=length(p);if(r<2.3||r>13.)return vec4(0.);float x=(r-2.3)/10.7,an=atan(p.y,p.x)/6.28318,om=.62*pow(r/3.,-1.5),T=30.;
  float a=fract(uTime/T),b=fract(uTime/T+.5),w=abs(a-.5)*2.;
  vec4 n=mix(textureLod(uN,vec2(an*2.+om*(a-.5)*T*.16,r*.31),0.),textureLod(uN,vec2(an*2.+om*(b-.5)*T*.16+.37,r*.31),0.),w);
  vec4 m=mix(textureLod(uN,vec2(an*5.+om*(a-.5)*T*.4,r*.93),0.),textureLod(uN,vec2(an*5.+om*(b-.5)*T*.4+.7,r*.93),0.),w);
  float d=smoothstep(.26,.78,n.r*.62+m.g*.38);d*=smoothstep(0.,.035,x)*smoothstep(1.,.35,x);
  vec3 c=mix(vec3(1.,.95,.88)*8.,vec3(1.,.63,.26)*4.2,smoothstep(.0,.16,x));c=mix(c,vec3(1.,.26,.2)*1.7,smoothstep(.14,.42,x));c=mix(c,vec3(.62,.2,.85)*.85,smoothstep(.4,.7,x));c=mix(c,vec3(.12,.55,.8)*.55,smoothstep(.68,.95,x));
  float dop=1.+.52*p.x/r*pow(3./max(r,3.),.35);c*=dop*dop*dop;c.b*=mix(.8,1.25,clamp(dop-.5,0.,1.));return vec4(c*d,clamp(d*1.25,0.,1.));}
vec3 estrellas(vec3 d){vec3 q=d*70.,i=floor(q),f=fract(q)-.5;float h=h31(i);vec3 j=(h33(i)-.5)*.6;return vec3(1.,.92,.85)*smoothstep(.13,.0,length(f-j))*step(.965,h)*3.*(h-.96)*25.;}
void main(){float r=length(vU);float al=smoothstep(1.,.72,r);if(al<=0.)discard;vec4 a=texture(t1,vU*.5+.5),b=texture(t2,vU*.5+.5);
  vec3 d=normalize(uBa*b.xyz);vec3 bg=(textureLod(uCu,vec3(-d.x,d.yz),0.).rgb+estrellas(d))*(1.-smoothstep(.35,.65,b.w));
  vec4 x=disco(a.xy),y=disco(a.zw);vec3 c=x.rgb+(1.-x.a)*(y.rgb+(1.-y.a)*bg);o=vec4(c,al);}`
const GA_F = /* glsl */`in vec2 vU;out vec4 o;uniform sampler2D uN;uniform float uTime;${NOISE}
float pol(vec2 p,float h){float s=0.;vec2 g=p*h,i=floor(g);vec2 f=fract(g)-.5;float k=h21(i);vec2 j=(h22(i+3.)-.5)*.7;return smoothstep(.22,.0,length(f-j))*pow(k,9.);}
void main(){float r=length(vU);if(r>1.)discard;float a=atan(vU.y,vU.x),l=log(r+.02),t=uTime*.006;vec2 q=vec2(cos(a),sin(a));
  mat2 g1=mat2(.8,.6,-.6,.8),g2=mat2(.28,.96,-.96,.28);float w=texture(uN,vU*.43+.2).r-.5;float br=cos(2.*(a-l*2.7+t*3.)+w*2.6)*.5+.5;float br2=cos(4.*(a-l*2.7+t*3.)+w*4.+1.)*.5+.5;
  float po=texture(uN,g1*vU*1.07+w*.3).g*.6+texture(uN,g2*vU*2.63+w*.4).r*.4,gr=texture(uN,g2*vU*1.9+w).g*.5+texture(uN,g1*vU*5.1).b*.5;float d=(pow(br,2.2)*.8+pow(br2,4.)*.25)*(.35+po)*exp(-r*2.1)*smoothstep(1.,.55,r);
  float osc=smoothstep(.55,.75,texture(uN,vU*.9+.5).b)*pow(1.-br,2.)*.0+smoothstep(.5,.8,po*br);
  vec3 c=mix(vec3(1.,.7,.42),vec3(.32,.55,1.),smoothstep(.05,.5,r));c=mix(c,vec3(1.,.3,.62),smoothstep(.6,.74,gr)*smoothstep(.15,.3,r)*.75);
  vec3 k=c*d*(1.5+gr)*(1.-.45*osc);k+=vec3(1.,.82,.6)*(exp(-r*r*160.)*5.+exp(-r*9.)*.85);k+=vec3(.8,.9,1.)*(pol(vU,120.)*5.+pol(g1*vU,230.)*4.)*d;o=vec4(k*1.25,0.);}`

// ---------- cielo de nácar: mandala de película fina que cae sin fin hacia un sol negro ----------
const NA_F = /* glsl */`in vec3 vD;out vec4 o;uniform sampler2D uN;uniform float uTime;uniform mat3 uEj;${FILM}
void main(){vec3 d=uEj*normalize(vD);float th=acos(clamp(d.z,-1.,1.)),r=log(tan(clamp(th,.02,3.12)*.5)),a=atan(d.y,d.x);const float K=9.;
  float g=a+r*.35+sin(r*1.7-uTime*.11)*.22;float s=6.28318/K;float k=abs(mod(g,s)-s*.5)/s*2.;float y=r*.62-uTime*.035;
  vec4 n=textureLod(uN,vec2(k*.34,y*.55),1.);vec4 m=textureLod(uN,vec2(k*.6+n.r*.35,y*.31+n.g*.3+.4),0.);
  float w=n.g*.4+m.r*.6;vec3 fi=film(w*1.5+y*.35+k*.12);
  vec3 c=mix(vec3(.50,.50,.68),vec3(.95,.89,.86),smoothstep(.3,.72,w));c=mix(c,fi,.22+.2*smoothstep(.55,.75,w));
  float ve=smoothstep(.05,.0,abs(fract(w*5.+y)-.5)-.02);c=mix(c,vec3(.17,.12,.34)+fi*.25,ve*.34);float pe=smoothstep(.1,.0,k)+smoothstep(.93,1.,k);c+=pe*.16*fi;
  // polo claro: agujero blanco. polo opuesto: sol negro con corona
  float A=th/3.14159;c=mix(c,vec3(1.7,1.6,1.65),exp(-A*A*70.));float B=1.-A;float rr=texture(uN,vec2(a/6.28318*3.,uTime*.02+B*1.5)).r;float co=smoothstep(.115+rr*.12,.1,B);c=mix(c,film(rr*1.5+B*9.)*1.5,co*.85);c=mix(c,vec3(.002,.001,.006),smoothstep(.086,.082,B));c+=vec3(1.5,1.35,1.6)*exp(-pow((B-.087)*220.,2.))*1.3;
  o=vec4(c*.8,1.);}`

export const infinita: Theme = {
  atajo: { base: '#17142C', luz: '#FFC24A', filo: '#B58CFF' },
  ruina: { dentro: [.30,.27,.44], brasa: [1.5,1.1,3.4] },
  mood: NEGRO,
  sky: { zen: [.004, .005, .016], mid: [.008, .01, .03], hor: [.016, .012, .04], nad: [.004, .004, .012], neb: [[.02, .05, .2], [.32, .07, .3], [.04, .28, .38], [.75, .34, .16]], nebAmt: .3, nebScale: 1.35, sunSize: .0001, sunCol: [0, 0, 0], stars: 6500, planets: [] },
  road: ['#101018', '#08080c', '#FFB01F', '#F4EFE2', '#7DE8FF', '#C8A0FF'], wet: 0, water: ['#fff', '#fff', '#fff', '#fff'].map(() => '#FFFFFF'), pad: ['#FF8A1F', '#FFF2C0'], macro: false, crowd: [],
  extra(e, v) {
    const tr = v.tr, r = e.r, q = e.q.tier, L = tr.length, f = Track.frame(), own = v.own.bind(v), Z = (n: string) => tr.zones.filter(z => z.name === n), V3 = THREE.Vector3
    const box = new THREE.Box3(); for (let i = 0; i < tr.n; i += 4) box.expandByPoint(new V3(tr.P[i * 3], tr.P[i * 3 + 1], tr.P[i * 3 + 2])); e.worldBox.copy(box).expandByScalar(10); const Ce = box.getCenter(new V3())
    // ruido en mosaico (4 canales)
    const NS = 256, nd = new Uint8Array(NS * NS * 4); { const g = Array.from({ length: 4 }, (_, c) => { let s = 77 + c * 991; const R = () => (s = s * 16807 % 2147483647) / 2147483647, T = Float32Array.from({ length: 4096 }, R); const at = (x: number, y: number, p: number) => T[((y % p) * 61 + (x % p) * 17 + p * 131) & 4095]; return (x: number, y: number) => { let v = 0, a = .5, p = 4; for (let o = 0; o < 6; o++) { const u = x / NS * p, w = y / NS * p, i = Math.floor(u), j = Math.floor(w), fx = u - i, fy = w - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), A = at(i, j, p), B = at(i + 1, j, p), C = at(i, j + 1, p), D = at(i + 1, j + 1, p); v += a * (A + (B - A) * sx + (C - A) * sy + (A - B - C + D) * sx * sy); a *= .5; p *= 2 } return v / .984 } }); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) for (let c = 0; c < 4; c++) nd[(y * NS + x) * 4 + c] = Math.max(0, Math.min(255, (g[c](x, y) - .5) * 1.45 * 255 + 128)) }
    const uN = { value: new THREE.DataTexture(nd, NS, NS) }; Object.assign(uN.value, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: e.q.anis, needsUpdate: true }); own(uN.value)
    // cielos horneados para reflejos y transparencias
    const cs = [256, 512, 512, 1024][q], ct = () => { const t = new THREE.WebGLCubeRenderTarget(cs, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); own(t); return t }, cA = ct(), cB = ct()
    const lin = (h: string) => { const g = (i: number) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2; return new V3(g(1), g(3), g(5)) }
    const uS = { value: 0 }, uL = { value: L }, uB = { value: 0 }, uSkA = { value: cA.texture }, uSkB = { value: cB.texture }, uCa = { value: [lin('#FF9A3C'), lin('#43DCFF'), lin('#FF2E8A'), lin('#2A55FF')] }, com = { uS, uL, uB, uSkA, uSkB, uCa, uN, uLen: uL }
    const sA = (() => { const g = Z('gusano')[0]; return (g.s0 + g.s1) / 2 })(), sB = (() => { const g = Z('tunel')[0]; return (g.s0 + g.s1) / 2 })(), uni = (s: number) => s > sA && s < sB ? 1 : 0
    const trozos: { m: THREE.Mesh; u: number }[] = [], add = (m: THREE.Mesh, u: number) => { m.matrixAutoUpdate = false; v.group.add(m); trozos.push({ m, u }); return m }
    const geo = (o: Record<string, [number[], number]>, idx: number[]) => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k][0], o[k][1])); g.setIndex(idx); g.computeBoundingSphere(); own(g); return g }
    const pt = (s: number, lat: number, h: number) => { tr.at(s, f); return [f.px + f.rx * lat + f.ux * h, f.py + f.ry * lat + f.uy * h, f.pz + f.rz * lat + f.uz * h] }

    // tramos macizos, y dentro trozos de ~90 m que no mezclan universos
    const runs: [number, number][] = []; { const g = tr.gaps; for (let i = 0; i < g.length; i++) runs.push([g[i].s1, i + 1 < g.length ? g[i + 1].s0 : g[0].s0 + L]) }
    const cortes: [number, number][] = []; for (const [a, b] of runs) { const mid = [sA, sB, sA + L, sB + L].filter(x => x > a + 8 && x < b - 8), P = [a, ...mid, b]; for (let i = 0; i < P.length - 1; i++) { const n = Math.max(1, Math.round((P[i + 1] - P[i]) / 90)); for (let k = 0; k < n; k++) cortes.push([P[i] + (P[i + 1] - P[i]) * k / n, P[i] + (P[i + 1] - P[i]) * (k + 1) / n]) } }
    const mLo = e.shader(LO_V, LO_F, { ...com, uA: { value: new THREE.Vector4(120, 235, 60, 130) } }), mRa = e.shader(RA_V, RA_F, com), mCo = e.shader(RA_V, CO_F, com, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); own(mLo, mRa, mCo)
    let se = 5; const R = () => (se = se * 16807 % 2147483647) / 2147483647, NL = 5, E = .32
    for (const [a, b] of cortes) {
      const u = uni(tr.wrap((a + b) / 2)), po: number[] = [], no: number[] = [], ro: number[] = [], ce: number[] = [], ed: number[] = [], ix: number[] = [], n = Math.max(1, Math.round((b - a) / 4)), dz = (b - a) / n
      for (let i = 0; i < n; i++) for (let l = 0; l < NL; l++) {
        const s0 = a + i * dz, C = [0, 0, 0], h = R(), W = (s: number) => { tr.at(s, f); return f.w / 2 + .05 }, la = (s: number, t: number) => -W(s) + 2 * W(s) * (l + t) / NL
        { const c = pt(s0 + dz / 2, la(s0 + dz / 2, .5), -E / 2); C[0] = c[0]; C[1] = c[1]; C[2] = c[2] }
        const vx = (s: number, t: number, y: number, nx: number[], k: number) => { const lt = la(s, t), hw = W(s) - .05; po.push(...pt(s, lt, y)); no.push(...nx); ro.push(lt, s % L, hw, k); ce.push(...C, h); ed.push(t, (s - s0) / dz); return po.length / 3 - 1 }
        const dir = (s: number, x: number, y: number, z: number) => { tr.at(s, f); return [f.rx * x + f.ux * y + f.fx * z, f.ry * x + f.uy * y + f.fy * z, f.rz * x + f.uz * y + f.fz * z] }
        // s sin envolver para que la numeración no salte dentro de una losa: el resto por L se hace en el sombreador
        const S = [s0, s0 + dz / 2, s0 + dz]
        for (const [y, sg, k] of [[0, 1, 0], [-E, -1, 1]] as const) { const I = S.map(s => { const nn = dir(s, 0, sg, 0); return [vx(s, 0, y, nn, k), vx(s, 1, y, nn, k)] }); for (let j = 0; j < 2; j++) { const [p, w] = I[j], [c, d] = I[j + 1]; if (sg > 0) ix.push(p, w, d, p, d, c); else ix.push(p, d, w, p, c, d) } }
        for (const sd of [0, 1]) { const I = S.map(s => { const nn = dir(s, sd ? 1 : -1, 0, 0); return [vx(s, sd, 0, nn, 1), vx(s, sd, -E, nn, 1)] }); for (let j = 0; j < 2; j++) { const [p, w] = I[j], [c, d] = I[j + 1]; if (sd) ix.push(p, w, d, p, d, c); else ix.push(p, d, w, p, c, d) } }
        for (const j of [0, 2]) { const nn = dir(S[j], 0, 0, j ? 1 : -1), A = vx(S[j], 0, 0, nn, 1), B = vx(S[j], 1, 0, nn, 1), c = vx(S[j], 1, -E, nn, 1), d = vx(S[j], 0, -E, nn, 1); if (j) ix.push(A, c, B, A, d, c); else ix.push(A, B, c, A, c, d) }
      }
      // s continua dentro del trozo (el trozo de la meta cruza el cero)
      const g = geo({ position: [po, 3], normal: [no, 3], aRoad: [ro, 4], aC: [ce, 4], aE: [ed, 2] }, ix); g.boundingSphere!.radius += 14; add(new THREE.Mesh(g, mLo), u).name = 'losas'
      const rp: number[] = [], rn: number[] = [], rr: number[] = [], ri: number[] = [], cp: number[] = [], cn: number[] = [], cr: number[] = [], ci: number[] = [], M = Math.max(2, Math.round((b - a) / 2))
      for (const sd of [-1, 1]) {
        const pr = [[-.02, -.36], [-.02, .3], [.05, .4], [.3, .4], [.37, .3], [.37, -.36]], o0 = rp.length / 3, c0 = cp.length / 3
        for (let i = 0; i <= M; i++) { const s = a + (b - a) * i / M, lm = (() => { const k = tr.idx(Math.min(s, b - .6)); return sd < 0 ? tr.limL(k) : tr.limR(k) })(); for (let k = 0; k < pr.length; k++) { const p = pr[k], t = pr[(k + 1) % pr.length]; const nx = (t[1] - p[1]), ny = -(t[0] - p[0]), ll = Math.hypot(nx, ny) || 1; for (const c of [p, t]) { rp.push(...pt(s, sd * (lm + c[0]), c[1])); const w = [-nx / ll * sd, -ny / ll]; rn.push(f.rx * w[0] + f.ux * w[1], f.ry * w[0] + f.uy * w[1], f.rz * w[0] + f.uz * w[1]); rr.push(s, sd, 0, 0) } }
          for (const h of [0, 1]) { cp.push(...pt(s, sd * (lm + .17), .4 + h * 1.5)); cn.push(-f.rx * sd, -f.ry * sd, -f.rz * sd); cr.push(s, sd, h, 0) } }
        const S = pr.length * 2; for (let i = 0; i < M; i++) { for (let k = 0; k < pr.length - 1; k++) { const p = o0 + i * S + k * 2; if (sd > 0) ri.push(p, p + 1, p + S + 1, p, p + S + 1, p + S); else ri.push(p, p + S + 1, p + 1, p, p + S, p + S + 1) } const c = c0 + i * 2; ci.push(c, c + 1, c + 3, c, c + 3, c + 2) }
      }
      add(new THREE.Mesh(geo({ position: [rp, 3], normal: [rn, 3], aR: [rr, 4] }, ri), mRa), u).name = 'raíl'; const c = add(new THREE.Mesh(geo({ position: [cp, 3], normal: [cn, 3], aR: [cr, 4] }, ci), mCo), u); c.name = 'cortina'; c.renderOrder = 6
    }
    mRa.side = THREE.DoubleSide

    // ecos de la cinta
    { const N = 620, po: number[] = [], ar: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) { const s = L * i / N; for (const sd of [-1, 1]) { po.push(...pt(s === L ? 0 : s, sd * 10.5, 0)); ar.push(s, sd, 0, 0) } if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2) } }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(ar, 4)); g.setIndex(ix)
      const esc = [3.6, 6.8, 12.5], iq: number[] = [], is: number[] = []; esc.forEach((s, i) => { const k = new THREE.Quaternion().setFromEuler(new THREE.Euler(.9 + i * 1.7, i * 2.4 + .6, .4 + i * 1.1)); iq.push(k.x, k.y, k.z, k.w); is.push(s, i) }); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(iq), 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(is), 2)); g.instanceCount = q ? 3 : 2
      const m = e.shader(EC_V, EC_F, { ...com, uCe: { value: Ce } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); own(g, m); const o = new THREE.Mesh(g, m); o.name = 'ecos'; o.frustumCulled = false; o.renderOrder = 4; v.group.add(o) }

    // túneles
    const mTu = e.shader(TU_V, TU_F, com, { side: THREE.DoubleSide }), tap = [0, 1].map(w => e.shader(TU_V, TA_F, { ...com, uW: { value: w } }, { side: THREE.DoubleSide })), mAr: THREE.Material[] = []; own(mTu, ...tap); const tapones: { m: THREE.Mesh; lado: number }[] = []
    const aro = (s: number, rad: number, gr: number, up: number, k: number, u: number, via: Track = tr) => { const g = new THREE.TorusGeometry(rad, gr, q ? 10 : 7, q ? 90 : 56), m = e.shader(AR_V, AR_F, { uK: { value: k } }), o = new THREE.Mesh(g, m); own(g, m); mAr.push(m); via.at(s, f); o.position.set(f.px + f.ux * up, f.py + f.uy * up, f.pz + f.uz * up); o.up.set(f.ux, f.uy, f.uz); o.lookAt(o.position.x + f.fx, o.position.y + f.fy, o.position.z + f.fz); o.name = 'aro'; v.group.add(o); if (u >= 0) trozos.push({ m: o, u }); return o }
    for (const [z, rad, up, dir] of [[Z('gusano')[0], 17, 3.2, 0], [Z('tunel')[0], 14.5, 2.4, 1]] as [{ s0: number; s1: number }, number, number, number][]) {
      const a = z.s0 + (dir ? 2 : 10), b = z.s1 + (dir ? -2 : -4), M = Math.round((b - a) / 3), K = q ? 48 : 32, po: number[] = [], no: number[] = [], at: number[] = [], ix: number[] = []
      for (let i = 0; i <= M; i++) { const s = a + (b - a) * i / M, w = 1 + .16 * Math.pow(Math.abs(i / M - .5) * 2, 6); tr.at(s, f); for (let k = 0; k <= K; k++) { const t = k / K * Math.PI * 2, c = Math.cos(t), d = Math.sin(t), x = c * rad * w, y = d * rad * w + up; po.push(f.px + f.rx * x + f.ux * y, f.py + f.ry * x + f.uy * y, f.pz + f.rz * x + f.uz * y); no.push(-f.rx * c - f.ux * d, -f.ry * c - f.uy * d, -f.rz * c - f.uz * d); at.push(k / K, s, i / M, dir) } if (i) for (let k = 0; k < K; k++) { const p = (i - 1) * (K + 1) + k; ix.push(p, p + 1, p + K + 2, p, p + K + 2, p + K + 1) } }
      const m = new THREE.Mesh(geo({ position: [po, 3], normal: [no, 3], aT: [at, 4] }, ix), mTu); m.name = 'gusano'; v.group.add(m)
      for (const [s, lado] of [[a, dir ? 1 : 0], [b, dir ? 0 : 1]]) { tr.at(s, f); boca(rad * 1.16, up, lado); aro(s, rad * 1.16, .55, up, s * .1, -1) }
    }
    // los atajos cruzan de un universo al otro sin túnel: un portal en medio de la nada
    for (const a of tr.atajos) { let u = -1; for (let s = 0; s < a.length; s += 1) { const B = uni(tr.comun(a.i, s)); if (u >= 0 && B !== u && a.junta(s) < 0) { a.at(s, f); boca(10.5, 2.6, 0); boca(10.5, 2.6, 1); aro(s, 10.5, .5, 2.6, s * .1, -1, a) } u = B } }
    /** disco que tapa una boca, en el marco f: lado = universo al que da */
    function boca(Rr: number, up: number, lado: number) {
        const K = q ? 48 : 32, p2: number[] = [], n2: number[] = [], a2: number[] = [], i2: number[] = []; for (let j = 0; j <= 8; j++) for (let k = 0; k <= K; k++) { const t = k / K * Math.PI * 2, c = Math.cos(t), d = Math.sin(t), w = j / 8 * Rr, x = c * w, y = d * w + up; p2.push(f.px + f.rx * x + f.ux * y, f.py + f.ry * x + f.uy * y, f.pz + f.rz * x + f.uz * y); n2.push(f.rx * c + f.ux * d, f.ry * c + f.uy * d, f.rz * c + f.uz * d); a2.push(j / 8, k / K, 0, 0); if (j && k < K) { const u = (j - 1) * (K + 1) + k; i2.push(u, u + 1, u + K + 2, u, u + K + 2, u + K + 1) } }
        const o = new THREE.Mesh(geo({ position: [p2, 3], normal: [n2, 3], aT: [a2, 4] }, i2), tap[lado]); o.name = 'boca'; v.group.add(o); tapones.push({ m: o, lado })
    }
    // aros del salto con media vuelta: enseñan cómo gira la caída
    { const g = Z('abismo')[0], n = 6; for (let i = 0; i < n; i++) { const o = aro(g.s0 + 12 + (g.s1 - g.s0 - 20) * i / (n - 1), 14.5, .28, 3.4, i * .17, 0); void o } }
    // vagón de hielo negro que cruza la cinta (obstáculo)
    if (tr.hazards.length) { const g = new THREE.OctahedronGeometry(1.5, 0), m = e.shader(AR_V, `in vec3 vP,vN;in vec2 vU;layout(location=0) out vec4 o;uniform sampler2D uN;${LIGHT_PARS}${SKY}${FILM}void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uCam-vP);float nv=abs(dot(N,V));vec3 c=cielo(reflect(-V,N),1.)*film(nv*1.6+uTime*.1)*1.1+vec3(1.,.16,.1)*(.35+.3*sin(uTime*6.))*(1.-nv)+vec3(1.4,.3,.12)*pow(1.-nv,3.)*2.;o=vec4(c,1.);}`, com, { side: THREE.DoubleSide }); own(g, m); const hs = tr.hazards.map(() => { const o = new THREE.Mesh(g, m); o.name = 'fragmento'; o.scale.set(1, 1.45, 1); v.group.add(o); return o })
      v.update2.push(t => { const T = v.raceT ?? t; tr.hazards.forEach((h, i) => { tr.at(h.s, f); const la = tr.hazardLat(h, T), y = 2; hs[i].position.set(f.px + f.rx * la + f.ux * y, f.py + f.ry * la + f.uy * y, f.pz + f.rz * la + f.uz * y); hs[i].up.set(f.ux, f.uy, f.uz); hs[i].lookAt(hs[i].position.x + f.fx, hs[i].position.y + f.fy, hs[i].position.z + f.fz); hs[i].rotateY(t * 2.2) }); void 0 }); for (const o of hs) trozos.push({ m: o, u: 1 }) }

    // polvo de estrellas alrededor de la cámara: da la velocidad que el vacío no da
    { const n = [500, 900, 1500, 1900][q], p = new Float32Array(n * 3).map(() => R() * 130), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); own(g)
      const m = e.shader(`uniform vec3 uCam;uniform float uPx;out float vA;void main(){vec3 p=mod(position-uCam,130.)-65.;float d=length(p);vA=smoothstep(64.,38.,d)*smoothstep(1.5,5.,d);gl_Position=projectionMatrix*viewMatrix*vec4(p+uCam,1.);gl_PointSize=clamp(uPx*.075/gl_Position.w,1.,7.);}`, `in float vA;out vec4 o;uniform float uB;void main(){vec2 u=gl_PointCoord*2.-1.;float a=vA*smoothstep(1.,.2,dot(u,u));o=uB<.5?vec4(vec3(.8,.9,1.)*a*.8,0.):vec4(vec3(.12,.08,.3)*a*.6,a*.7);}`, { ...com, uPx: { value: 900 } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); own(m); const o = new THREE.Points(g, m); o.name = 'polvo'; o.frustumCulled = false; o.renderOrder = 7; v.group.add(o); v.update2.push(() => { m.uniforms.uPx.value = e.h }) }

    // ---- cielos ----
    const gA = v.sky.group, gB = new THREE.Group(); e.skyScene.add(gB); own({ dispose: () => e.skyScene.remove(gB) })
    const patio = (dir: THREE.Vector3, up: THREE.Vector3, half: number, mat: THREE.Material, ord: number) => { const D = 5000, g = new THREE.PlaneGeometry(2 * D * Math.tan(half), 2 * D * Math.tan(half)), o = new THREE.Mesh(g, mat); own(g, mat); o.position.copy(dir).normalize().multiplyScalar(D); o.up.copy(up); o.lookAt(0, 0, 0); o.frustumCulled = false; o.renderOrder = ord; gA.add(o); o.updateMatrixWorld(true); return o }
    const uT = e.u.uTime, TH = .74, gs = [320, 512, 768, 1024][q], gt = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(gs, gs, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); own(t); return t })
    const bM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: BH_V, fragmentShader: BH_F, uniforms: { t1: { value: gt[0].texture }, t2: { value: gt[1].texture }, uN, uCu: { value: (v.sky as any).rt.texture }, uBa: { value: new THREE.Matrix3() }, uTime: uT } })
    const bh = patio(new V3(.1, -.17, 1), new V3(0, 1, 0), TH, bM, -95); bM.uniforms.uBa.value.setFromMatrix4(bh.matrixWorld)
    { const s = Z('abismo')[0]; tr.at((s.s0 + s.s1) / 2, f); const d = new V3(f.fx, f.fy, f.fz).normalize(), gM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: BH_V, fragmentShader: GA_F, uniforms: { uN, uTime: uT } }), g = patio(d, new V3(0, 1, 0), .8, gM, -94); g.rotateX(1.02); g.rotateY(.35); g.updateMatrixWorld(true) }
    const nM = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: `out vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`, fragmentShader: NA_F, uniforms: { uN, uTime: uT, uEj: { value: new THREE.Matrix3() } } }), nG = new THREE.IcosahedronGeometry(1, 4), nO = new THREE.Mesh(nG, nM); own(nM, nG); nO.frustumCulled = false; nO.renderOrder = -100; gB.add(nO)
    { const z = Z('nacar')[0]; tr.at(z.s1, f); const a = new V3(-f.fx, -f.fy + .25, -f.fz).normalize(), x = new V3(0, 1, 0).cross(a).normalize(), y = a.clone().cross(x), m = nM.uniforms.uEj.value as THREE.Matrix3; m.set(x.x, x.y, x.z, y.x, y.y, y.z, a.x, a.y, a.z) }
    { const n = q ? 900 : 450, p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { const u = R() * 2 - 1, t = R() * 6.283, k = Math.sqrt(1 - u * u); p.set([Math.cos(t) * k, u, Math.sin(t) * k], i * 3); a[i] = R() ** 5 } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: `in float a;out float vA;uniform float uTime,px;void main(){vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;vA=.75+.25*sin(uTime*1.5+position.x*70.);gl_PointSize=(3.+a*22.)*px;}`, fragmentShader: `in float vA;out vec4 o;void main(){vec2 u=abs(gl_PointCoord*2.-1.);float d=pow(u.x,.5)+pow(u.y,.5);o=vec4(.02,.012,.07,smoothstep(1.,.75,d)*vA);}`, uniforms: { uTime: uT, px: { value: 1 } } }), o = new THREE.Points(g, m); own(g, m); o.frustumCulled = false; o.renderOrder = -99; gB.add(o); v.update2.push(() => { m.uniforms.px.value = Math.max(.8, e.h / 900) }) }

    // horneado: geodésicas y los dos cielos, antes de dar la pista por lista
    v.sky.ready = v.sky.ready.then(() => {
      const pt0 = r.getRenderTarget(), inc = .15, ro = -.3, en = new V3(-Math.sin(ro) * Math.cos(inc), Math.cos(ro) * Math.cos(inc), Math.sin(inc)), e1 = new V3(Math.cos(ro), Math.sin(ro), 0), e2 = en.clone().cross(e1)
      const gm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: QV, fragmentShader: GE_F, uniforms: { uCual: { value: 0 }, uTh: { value: Math.tan(TH) }, uD: { value: 17.5 }, e1: { value: e1 }, e2: { value: e2 }, en: { value: en } } }), qd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gm), sc = new THREE.Scene(), oc = new THREE.Camera(); qd.frustumCulled = false; sc.add(qd)
      for (const i of [0, 1]) { gm.uniforms.uCual.value = i; r.setRenderTarget(gt[i]); r.render(sc, oc) } gm.dispose(); qd.geometry.dispose()
      const va = gA.visible, vb = gB.visible; for (const [t, a] of [[cA, true], [cB, false]] as const) { gA.visible = a; gB.visible = !a; const cc = new THREE.CubeCamera(.1, 9000, t); cc.update(r, e.skyScene) } gA.visible = va; gB.visible = vb; r.setRenderTarget(pt0)
    })

    // ---- reloj: dónde va la cámara, en qué universo está y de dónde viene la luz ----
    let s = 0, ra = -1, rs = 0, prev = -1, mz = -1; const lejos = (t: Track, s: number, c: THREE.Vector3) => { t.at(s, f); return (c.x - f.px) ** 2 + (c.y - f.py) ** 2 + (c.z - f.pz) ** 2 }, last = new V3(1e9, 0, 0), sol = new V3(0, 1, 0), w = new V3()
    v.update2.push((_t, dt, cam) => {
      const jump = cam.distanceToSquared(last) > 900 || !e.hasPrev; last.copy(cam); if (jump) ra = -1
      if (ra >= 0) { const a = tr.atajos[ra]; rs = a.project(cam.x, cam.y, cam.z, rs); if (lejos(a, rs, cam) < 200) s = tr.comun(ra, rs); else { ra = -1; s = tr.nearest(cam.x, cam.y, cam.z) } } else s = jump ? tr.nearest(cam.x, cam.y, cam.z) : tr.project(cam.x, cam.y, cam.z, s)
      if (ra < 0 && tr.atajos.length && lejos(tr, s, cam) > 90) for (const a of tr.atajos) { const d = tr.delta(a.s0, s); if (!jump && (d < 0 || d > a.a.s1 - a.a.s0)) continue; const q = jump ? a.nearest(cam.x, cam.y, cam.z) : a.project(cam.x, cam.y, cam.z, a.inversa(s)); if (lejos(a, q, cam) < Math.min(120, lejos(tr, s, cam))) { ra = a.i; rs = q; s = tr.comun(ra, rs); break } }
      uS.value = s; const B = uni(s)
      if (B !== prev) { prev = B; uB.value = B; gA.visible = !B; gB.visible = !!B; e.u.uEnv.value = (B ? cB : cA).texture; for (const k of trozos) k.m.visible = k.u === B; for (const k of tapones) k.m.visible = k.lado !== B; e.cut() }
      const d = Math.min(Math.abs(tr.delta(sA, s)), Math.abs(tr.delta(sB, s))), t = Math.max(0, Math.min(1, .5 + (B ? .5 : -.5) * Math.min(1, d / 26))); if (t !== mz) { const ini = mz < 0; mz = t; e.setMood(mezcla(NEGRO, NACAR, t)); if (!ini) (e as any).farDirty = false; jump || e.sunDir.copy(sol) }
      // el espacio no tiene arriba: la luz siempre cae de lado sobre la cinta, vaya como vaya
      tr.at(s + 14, f); w.set(f.ux * .8 + f.rx * .42 - f.fx * .34, f.uy * .8 + f.ry * .42 - f.fy * .34, f.uz * .8 + f.rz * .42 - f.fz * .34).normalize(); if (jump) sol.copy(w); else sol.lerp(w, 1 - Math.exp(-dt * 5)).normalize(); e.sunDir.copy(sol)
    })
  },
}
