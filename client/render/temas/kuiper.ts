import * as THREE from 'three'
import type { Theme, WorldView } from '../world'
import type { Engine } from '../engine'
import type { World } from '../load'
import { LIGHT_PARS, NOISE, s2l } from '../shaders'
import { DET } from '../textures'
import * as M from '../mats'
import { Track } from '../../../shared/track'
// Neón Kuiper: ciudad orbital nocturna en el cinturón de Kuiper

const lin = (h: string) => { const f = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }; return new THREE.Vector3(f(1), f(3), f(5)) }
const MAG = '#FF2E93', CYA = '#1FD8FF', AMB = '#FF9A2E', VIO = '#8A4DFF'

// ---------- bruma: la ciudad se hunde en una niebla luminosa magenta y cian ----------
const BRUMA = /* glsl */`
vec3 niebla(vec3 p){float k=.5+.5*sin(p.x*.0105+sin(p.z*.0068)*1.7+.6);float q=.5+.5*sin(p.z*.013-p.x*.0045+2.);return mix(mix(vec3(.20,.022,.19),vec3(.018,.10,.29),k),vec3(.075,.028,.25),q*.55);}
vec3 fogIt(vec3 c,vec3 p){
  c=clamp(c,0.,40.);vec3 v=p-uCam;float d=length(v);
  float f=min(1.-exp(-d*uFog.x),uFog.w);
  float ca=exp(clamp((uFog.y-uCam.y)*uFog.z,-8.,3.)),k=clamp(v.y*uFog.z,-9.,9.);
  float od=d*.012*ca*(abs(k)<.01?1.:(1.-exp(-k))/k);
  vec3 fc=textureLod(uEnv,vec3(v.x,abs(v.y)*.4+d*.03,v.z),4.).rgb;c=mix(c,mix(uFogCol,fc,.75),f);
  return mix(c,niebla(p)*(1.-.35*smoothstep(-60.,-130.,p.y)),1.-exp(-od));
}
`
const PARS = LIGHT_PARS.replace('vec3 fogIt(', 'vec3 fogBase(') + BRUMA

// ---------- material de la ciudad: sólidos con luz horneada, fachadas con cuartos, neones y pantallas ----------
const CI_V = /* glsl */`
in vec4 aCol;in vec4 aMat;out vec3 vP;centroid out vec3 vN;centroid out vec4 vC;out vec3 vL;out vec2 vU;flat out vec4 vM;flat out vec2 vS;
${s2l}
void main(){
  vec3 p=position,n=normal;vec4 b=floor(aMat*255.+.5);vC=vec4(s2l(aCol.rgb),aCol.a);vL=vec3(0.);vU=b.xy;vS=vec2(0.);vM=vec4(aMat.xyz,b.w);
  if(b.w>31.5){vM.w-=32.;float mi=mod(b.x,4.);vM.x=(b.x-mi)/255.;vM.y=mi<.5?0.:mi<1.5?.33:mi<2.5?.6:.9;vM.z=0.;float q=b.y*256.+b.z;vec3 e=vec3(floor(q/2048.)/31.,floor(mod(q,2048.)/32.)/63.,mod(q,32.)/31.);vL=e*e*4.;}
  else if(b.w>14.5)vM.z=b.z;
  #ifdef INST
  mat4 im=instanceMatrix;vS=vec2(im[0].w,im[1].w);im[0].w=0.;im[1].w=0.;im[2].w=0.;mat3 m=mat3(im);vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));p=(im*vec4(p,1.)).xyz;n=m*(n/s);
  if(vS.y<0.){if(min(vC.r,min(vC.g,vC.b))>.8){float k=fract(-vS.y*3.7);vC.rgb=k<.3?vec3(1.,.05,.28):k<.5?vec3(1.,.36,.05):k<.72?vec3(.05,.42,.75):vec3(.85,.78,.95);}vS.y=0.;}
  #endif
  vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;
}`
const CI_F = /* glsl */`
in vec3 vP;centroid in vec3 vN;centroid in vec4 vC;in vec3 vL;in vec2 vU;flat in vec4 vM;flat in vec2 vS;layout(location=0) out vec4 o;
uniform sampler2DArray uDet;uniform float uDetS[16];uniform float uDetN[16];uniform sampler2D uAds;uniform vec3 uNe[4];
${PARS}${NOISE}${s2l}
float caja(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 cuarto(vec2 f,vec2 wh,vec3 r,vec2 h,vec3 lamp){
  float dp=2.4+h.x*2.4;vec3 p=vec3(f*wh,0.);r.z=max(r.z,.1);if(abs(r.x)<1e-3)r.x=1e-3;if(abs(r.y)<1e-3)r.y=1e-3;
  vec3 t=vec3(((r.x>0.?wh.x:0.)-p.x)/r.x,((r.y>0.?wh.y:0.)-p.y)/r.y,dp/r.z);float m=min(t.x,min(t.y,t.z));vec3 q=p+r*m;vec2 g=q.xy/wh;vec3 c;
  if(m==t.z){c=mix(vec3(.62,.42,.36),vec3(.36,.4,.62),h.y);float cu=step(caja(g-vec2(.3+.4*h.x,.58),vec2(.13,.11),.02),0.);c=mix(c,vec3(.95,.8,.6)*(.4+h.y),cu);c*=1.-.6*step(g.y,.3)*step(abs(g.x-.5),.34);
    vec2 b=vec2((g.x-(.18+.64*h.y))*wh.x,g.y*wh.y);float pe=min(caja(b-vec2(0.,.75),vec2(.24,.75),.2),length(b-vec2(0.,1.72))-.2);c=mix(c,vec3(.03,.02,.05),step(.45,h.x)*smoothstep(.03,-.02,pe));}
  else if(m==t.y)c=r.y>0.?vec3(.8):vec3(.3,.2,.26);else c=vec3(.5,.36,.4);
  float d=length(q-vec3(wh.x*.5,wh.y*.92,dp*.45));return c*lamp*(.22+2.1/(1.+d*d*.55));
}
vec4 anuncio(vec2 u,float id,vec2 dx,vec2 dy){vec2 a,b;if(id<5.5){a=vec2(mod(id,2.)*.5,floor(id*.5+.01)*.25);b=vec2(.5,.25);}else{a=vec2((id-6.)*.125,.75);b=vec2(.125,.25);}vec2 q=a+clamp(vec2(u.x,1.-u.y),.006,.994)*b;return textureGrad(uAds,q,dx*b,dy*b);}
void main(){
  vec3 Ng=normalize(vN),V=normalize(uCam-vP);float ty=vM.w;
  if(ty>15.5&&ty<16.5){ // tubo de neón
    float md=floor(vM.z/32.),sd=(vM.z-md*32.)/31.;float nv=abs(dot(Ng,V)),k=1.;
    // el tipo viaja en el segundo byte (interpolado constante)
    md=floor(vU.y/32.+.01);sd=fract(vU.y/32.)*1.03;
    if(md>.5&&md<1.5){float p=fract(vU.x/16.-uTime*1.1);k=.72+1.5*smoothstep(.0,.06,p)*smoothstep(.55,.06,p);}
    else if(md>1.5&&md<2.5){float z=step(.82,h11(floor(uTime*11.+sd*50.)))*step(.7,fract(uTime*.13+sd));k=1.-.75*z;}
    else if(md>2.5&&md<3.5){float a=fwidth(vU.x)*1.2;float q=abs(fract(vU.x*1.6)-.5);float b=smoothstep(.34,.2,q);k=mix(b,.45,smoothstep(.25,.8,a))*(step(.33,fract(floor(vU.x*1.6)/3.-floor(uTime*7.)/3.+.01))*1.2+.35)*1.3;}
    else if(md>3.5)k=.15+1.6*smoothstep(.0,.05,fract(uTime*.7+sd))*smoothstep(.35,.1,fract(uTime*.7+sd));
    vec3 nc=vC.rgb;if(nc.b<.1)nc.g*=.55;vec3 c=nc*(2.4+3.4*nv)*k;c+=mix(vec3(1.),nc,.6)*nv*nv*nv*1.4*k;o=vec4(fogIt(c*vM.z/128.,vP),1.);return;
  }
  if(ty>16.5){ // pantalla LED
    vec2 u=vU/255.;float id=vM.z;bool an=id<5.5;float n=an?6.:8.,b0=an?0.:6.;id=mod(id-b0+floor(vS.x*7.9),n);
    float tt=uTime/6.5+id*.37+vS.x,ph=fract(tt),st=floor(tt);vec2 dx=dFdx(u),dy=dFdy(u);vec2 px=an?vec2(160.,80.):vec2(80.,160.);float lod=max(length(dx*px),length(dy*px));
    float wi=smoothstep(0.,.075,ph)*1.2;float sel=an?step(u.x+.08*sin(u.y*20.+st),wi):step(1.-u.y,wi);
    vec2 uu=u;float gl=step(.985,h11(floor(uTime*9.)+id))*step(.6,h11(floor(u.y*14.)+floor(uTime*18.)));uu.x+=gl*.03;
    vec4 a=anuncio(uu,b0+mod(id+st+(sel>.5?1.:0.),n),dx,dy);vec3 c=s2l(a.rgb);c*=1.+.9*smoothstep(.05,.0,abs((an?u.x:1.-u.y)-wi))*step(ph,.075);
    vec2 g=abs(fract(u*px)-.5);float led=mix(1.18*smoothstep(.5,.3,max(g.x,g.y)),.86,smoothstep(.18,.6,lod));
    c=c*led*1.75+vec3(.012,.012,.03);c*=.93+.07*sin(u.y*30.-uTime*7.);float nv=max(dot(Ng,V),0.);c*=mix(.55,1.,nv);vec3 R=reflect(-V,Ng);c+=envS(R,.12)*.1*(1.-nv);o=vec4(fogIt(c,vP),1.);return;
  }
  float sh=shadow(vP,Ng);
  if(ty>14.5){ // fachada: módulos de ventana con cuartos en perspectiva
    float cod=vM.z,sty=mod(cod,8.),tone=mod(floor(cod/8.),4.),mu=mod(floor(cod/32.),2.)>.5?8.:4.,sb=floor(cod/64.);vec2 uv=vec2(vU.x/mu,vU.y+.001);
    vec2 wh=sty<.5?vec2(2.6,3.4):sty<1.5?vec2(3.2,3.4):sty<2.5?vec2(3.2,3.8):sty<3.5?vec2(2.2,3.4):sty<4.5?vec2(3.,3.):vec2(4.2,4.6);
    vec2 id=floor(uv),f=fract(uv),fw=max(fwidth(uv),vec2(1e-4));float px=max(fw.x*wh.x,fw.y*wh.y),fm=max(fw.x,fw.y),lej=smoothstep(.2,.75,fm);
    vec2 p=(f-.5)*wh;float dw,ma=.045;
    if(sty<.5){dw=caja(p-vec2(0.,.12),vec2(.82,1.32),.1);dw=max(dw,-(abs(p.x)-ma));}
    else if(sty<1.5){dw=abs(p.y-.12)-.92;dw=max(dw,-(abs(abs(p.x)-.8)-ma));}
    else if(sty<2.5){vec2 q=p-vec2(0.,.35);dw=q.y>0.?length(q)-1.12:max(abs(q.x)-1.12,-q.y-1.75);dw=max(dw,-(abs(q.x)-ma));dw=max(dw,-(abs(q.y)-ma));}
    else if(sty<3.5){dw=max(abs(p.x)-1.04,abs(p.y-.18)-1.42);dw=max(dw,-(abs(p.y-.95)-ma));}
    else if(sty<4.5)dw=length(p)-1.08;
    else{dw=caja(p-vec2(0.,-.35),vec2(1.9,1.65),.12);dw=max(dw,-(abs(abs(p.x)-.65)-ma));}
    float win=smoothstep(px*.7,-px*.7,dw),cov=sty<.5?.5:sty<1.5?.5:sty<2.5?.5:sty<3.5?.78:sty<4.5?.4:.66;win=mix(win,cov,lej);
    float mar=smoothstep(px*.7,-px*.7,abs(dw-.1)-.07)*(1.-lej);
    float se=sb*17.+floor(vS.x*63.)*3.7+sty*5.;vec2 h=h22(id+se),h2=h22(id*1.7+se+40.);
    // qué cuartos están encendidos: plantas vivas y plantas dormidas
    float viva=.42+.4*vn(vec2(id.x*.31,id.y*.23)+se)+.16*step(.86,h21(vec2(id.y,se)));float on=step(h.x,sty>4.5?.98:viva);
    vec3 cal=mix(vec3(1.,.56,.24),vec3(1.,.74,.46),h.y),lam=tone<.5?cal:tone<1.5?mix(cal,vec3(1.,.84,.66),.6):tone<2.5?mix(vec3(.42,.78,1.),cal,step(.55,h.y)):mix(vec3(1.,.3,.62),cal,step(.5,h.y));
    lam=mix(lam,h2.x<.5?vec3(1.,.22,.6):vec3(.2,.72,1.),step(.93,h2.y));lam*=.55+1.05*h2.x;
    vec3 Tn=normalize(cross(Ng,vec3(0.,1.,0.))),r=vec3(dot(-V,Tn),-V.y,dot(V,Ng));vec3 en;
    if(lej<.98){en=cuarto(f,wh,r,h,lam);
      // persianas y cortinas
      float per=step(.62,h2.y)*step(1.-h2.x*.75,f.y);en=mix(en,lam*(.42+.16*step(.5,fract(f.y*wh.y*7.))),per);en*=on;en+=vec3(.012,.012,.035);}else en=vec3(0.);
    vec3 me2=(tone<.5?vec3(1.,.62,.33):tone<1.5?vec3(1.,.76,.52):tone<2.5?vec3(.75,.78,.85):vec3(1.,.48,.55))*.42*(.3+1.05*smoothstep(.2,.8,vn(id*vec2(.31,.4)+se)));en=mix(en,me2,lej)*1.55;
    // muro
    vec3 alb=vC.rgb*(.86+.28*h21(vec2(floor(uv.y/6.),se)))*(vS.y>0.?.8+.4*vS.y:1.);alb=mix(alb,alb*1.7+.05,mar);float rib=sty<.5?abs(p.x)-1.12:9.;alb*=1.-.35*smoothstep(.05,-.02,abs(rib))*(1.-lej);
    vec3 N=Ng;if(lej<.98)N=normalize(Ng+Tn*smoothstep(.16,.0,abs(dw))*sign(p.x)*.35*(1.-lej)*(1.-win));
    vec3 c=shade(alb,N,V,.5,.0,vC.a*.94+.06,sh);
    vec3 ban=uNe[int(mod(sb+floor(vS.x*4.),4.))];c+=alb*ban*2.6*exp(-uv.y*.32)*step(uv.y,18.);                    // baño de luz desde la base de cada cuerpo
    if(sty>4.5){float ro2=smoothstep(.05,-.05,abs(p.y-1.86)-.24)*(1.-lej);c+=ban*ro2*(1.6+.8*step(.4,fract(p.x*1.2)))*.9;}
    float nv=max(dot(Ng,V),0.),fr=.05+.95*pow(1.-nv,5.);vec3 R=reflect(-V,normalize(Ng+(vec3(h.x,h.y,h2.x)-.5)*.035*(1.-lej)));vec3 gl=en*(1.-fr)*mix(.82,1.,nv)+envS(R,.06)*(fr*1.1+.05)*(1.-lej*.6);
    gl+=uSunCol*pow(max(dot(R,uSunDir),0.),180.)*1.2*sh;
    c=mix(c,gl,win);o=vec4(fogIt(c,vP),1.);return;
  }
  // sólidos
  vec3 N=Ng;int l=int(ty+.5);float ro=vM.x,me=vM.y,em=vM.z,sc=uDetS[l],ns=uDetN[l];vec3 q=vP*sc,dn;vec4 t;
  #if DETQ>1
  vec3 aw=pow(abs(N),vec3(5.));aw/=aw.x+aw.y+aw.z;vec4 tx=texture(uDet,vec3(q.zy,l)),t2=texture(uDet,vec3(q.xz,l)),tz=texture(uDet,vec3(q.xy,l));t=tx*aw.x+t2*aw.y+tz*aw.z;vec2 nx=tx.xy*2.-1.,ny=t2.xy*2.-1.,nz=tz.xy*2.-1.;dn=vec3(0.,nx.y,nx.x)*aw.x+vec3(ny.x,0.,ny.y)*aw.y+vec3(nz.x,nz.y,0.)*aw.z;
  #else
  vec3 a3=abs(N);if(a3.y>max(a3.x,a3.z)){t=texture(uDet,vec3(q.xz,l));vec2 n2=t.xy*2.-1.;dn=vec3(n2.x,0.,n2.y);}else if(a3.x>a3.z){t=texture(uDet,vec3(q.zy,l));vec2 n2=t.xy*2.-1.;dn=vec3(0.,n2.y,n2.x);}else{t=texture(uDet,vec3(q.xy,l));vec2 n2=t.xy*2.-1.;dn=vec3(n2.x,n2.y,0.);}
  #endif
  N=normalize(N+dn*ns);vec3 alb=vC.rgb*t.z*2.;ro=clamp(ro+(t.w-.5)*.6,.04,1.);
  vec3 c=shade(alb,N,V,ro,me,vC.a,sh);float up=.85+.15*dot(N,Ng);c+=(alb*(1.-me*.55)+.03*(1.-ro))*vL*up*(.35+.65*vC.a);c+=vC.rgb*em*em*7.*(l==14?.25+2.4*texture(uDet,vec3(vP.xz*.21+uTime*.03,14.)).z+vec3(0.,.25,.3):vec3(1.));
  o=vec4(fogIt(c,vP),1.);
}`

// ---------- asfalto mojado: charcos que reflejan el panorama horneado y los neones del muro ----------
const REF = /* glsl */`
uniform sampler2D uPano;uniform vec3 uPs;uniform vec3 uNe[4]; // paso, filas, activo
vec4 pan(vec2 d,float s,float lod){float th=acos(clamp(d.x/max(length(d),1e-4),-1.,1.));if(d.y<0.)th=d.x>0.?0.:3.14159;float x=acos(clamp(1.-2.*th/3.14159,-1.,1.))/3.14159;return textureLod(uPano,vec2(clamp(x,.008,.992),s/uPs.x/uPs.y),lod);}
vec3 reflejo(float lat,float s,float L,vec3 r,vec3 Rw,float ro,float ld){ // r: derecha, arriba, delante
  r.y=max(r.y,.01);vec2 O=vec2(lat,-.7);float a=dot(r.xy,r.xy),b=dot(O,r.xy),oo=dot(O,O),t=8.;vec4 q=vec4(0.);float lod=max(ro*5.5+1.,ld);
  for(int i=0;i<3;i++){vec2 P=O+r.xy*t;float z=s+clamp(r.z*t,-70.,70.);q=pan(P,z,lod);float D=clamp(pan(P,z,4.4).a*90.,L*.8,60.);t=(-b+sqrt(max(b*b-a*(oo-D*D),0.)))/a;}
  vec3 c=q.rgb*q.rgb*8.;c=mix(c,envS(Rw,ro),smoothstep(.72,.97,q.a));
  float m=sqrt(a);vec2 d=r.xy/m;
  for(int i=0;i<2;i++){vec2 C=vec2(i==0?-L-.3:L+.3,1.08)-vec2(lat,0.);float k=max(dot(C,d),0.),e=length(C-d*k),w=.09+k*(ro*.42+.012)*max(m,.25);c+=uNe[i]*5.*min(.2/w,1.4)*exp(-e*e/(w*w));}
  return c;
}`
const RO_V = /* glsl */`in vec4 aRoad;in vec4 aCol;in vec4 aMat;out vec4 vR;out float vAo;out vec3 vLu;out vec3 vF;out float vLi;out vec3 vP,vN;
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vR=aRoad;vAo=aCol.a;vLu=aCol.rgb*aCol.rgb*4.;vF=aMat.xyz*2.-1.;vLi=aMat.w*25.5;gl_Position=projectionMatrix*viewMatrix*w;}`
const cam = (s: string, a: string, b: string) => { if (!s.includes(a)) console.warn('kuiper: el asfalto común cambió:', a.slice(0, 50)); return s.replace(a, () => b) }
const RO_F = () => { let f = M.ROAD_F.replace(LIGHT_PARS, () => PARS + REF)
  f = cam(f, 'in vec4 vR;in float vAo;', 'in vec4 vR;in float vAo;in vec3 vLu;in vec3 vF;in float vLi;')
  f = cam(f, 'ro=mix(ro,.07,uWet*smoothstep(.45,.7,big+.1));', /* glsl */`
  float bor=smoothstep(hw*.3,hw+.5,al),ch0=sf<.5?vn(uv*vec2(.2,.045)+3.)*.7+vn(uv*vec2(.55,.16)+11.)*.2+bor*.22:0.,cha=smoothstep(.56,.68,ch0),mo=sf<.5?mix(.6,1.,vn(uv*vec2(.5,.12)+60.)):.25,lj=1./(1.+dist*.05);
  c*=mix(1.,.66,mo*.7)*mix(1.,.6,cha);ro=mix(ro,.27,mo*.8);ro=mix(ro,.06,cha);N=normalize(mix(N,normalize(vN),max(cha,mo*.93)));
  if(cha>.01){vec2 rq=uv*1.3;float w1=vn(rq+uTime*.7),w2=vn(rq*1.9-uTime);N=normalize(N+(cross(normalize(vF),normalize(vN))*(w1-.5)*.012+normalize(vF)*(w2-.5)*.03)*lj*cha);}`)
  f = cam(f, 'vec3 r=shade(c,N,V,clamp(ro,.05,1.),me,vAo,sh)+em;', /* glsl */`
  vec3 Fw=normalize(vF),Up=normalize(vN),Rg=normalize(cross(Fw,Up));ro=clamp(ro,.045,1.);if(sf>.5&&sf<1.5){me=min(me,.35);ro=max(ro,.4);c*=.32;}
  // guías luminosas: magenta a la izquierda, cian a la derecha
  float gu=ln(al,hw+.02,.075);vec3 gc=lat<0.?uNe[0]:uNe[1];float fl=fract(s/12.-uTime*1.6);if(sf<1.5||sf>3.5)em+=gc*gu*(1.5+3.*smoothstep(.75,1.,fl));
  vec3 r=shade(c,N,V,ro,me,vAo,sh)+em+c*vLu*(1.-me*.6)*1.35;
  {vec3 R=reflect(-V,N);float nv=max(dot(N,V),1e-3);vec3 F0=mix(vec3(.04),c,me),Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
  vec3 rf=uPs.z>.5?reflejo(lat,s,vLi,vec3(dot(R,Rg),dot(R,Up),dot(R,Fw)),R,ro,log2(1.+dist*.07)):envS(R,ro);rf*=mix(1.,.38,me);r+=(rf-envS(R,ro)*mix(.55,1.,sh)*mix(1.,.6,me))*Fr*mix(1.,1.5,cha);r=max(r,0.)+vec3(.010,.010,.028)*cha;}`)
  return f }

// ---------- calzada de vidrio del sacacorchos ----------
const CR_F = /* glsl */`in vec4 vR;in float vAo;in vec3 vLu;in vec3 vF;in float vLi;in vec3 vP,vN;layout(location=0) out vec4 o;${PARS}${REF}${NOISE}${s2l}
float ln(float x,float w){float a=fwidth(x)*.8;return 1.-smoothstep(w-a,w+a,abs(x));}
void main(){float lat=vR.x,s=vR.y,hw=vR.z,al=abs(lat);vec3 N=normalize(vN),V=normalize(uCam-vP);float dn=dot(N,V),nv=abs(dn);vec3 Nf=dn<0.?-N:N;
  float far=length(uCam-vP),lo=smoothstep(90.,25.,far);
  vec3 lc=lat<0.?uNe[0]:uNe[1];vec3 em=vec3(0.);float a=.34;
  // placas de vidrio con junta cromada, tramado fino y flechas que corren
  float jt=max(ln((fract(s/4.+.5)-.5)*4.,.05),ln(lat,.04)*.45);float fin=max(ln((fract(s+.5)-.5),.018),ln((fract(lat+.5)-.5),.018))*lo;
  em+=vec3(.30,.32,.75)*jt*.75+vec3(.16,.2,.55)*fin*.5;a+=jt*.4+fin*.1;
  float ch=fract((s-al*.9)/12.-uTime*1.5),fle=(smoothstep(.0,.015,ch)*smoothstep(.06,.045,ch)+.45*smoothstep(.09,.1,ch)*smoothstep(.13,.12,ch))*smoothstep(3.6,3.4,al);em+=mix(uNe[2],vec3(1.,.8,.5),.2)*fle*2.4;a+=fle*.4;
  float ed=ln(al-hw+.35,.13);em+=lc*ed*4.2;a+=ed*.6;float ba=smoothstep(hw-2.6,hw,al);em+=lc*ba*.22;a+=ba*.16;
  float se=step(.5,fract(s/8.));em*=1.;vec3 base=mix(vec3(.018,.02,.07),vec3(.05,.022,.1),se);
  vec3 R=reflect(-V,Nf),Fw=normalize(vF),Rg=normalize(cross(Fw,N));float fr=.05+.95*pow(1.-nv,5.);
  vec3 rf=uPs.z>.5&&dn>0.?reflejo(lat,s,vLi,vec3(dot(R,Rg),dot(R,N),dot(R,Fw)),R,.06,log2(1.+far*.07)):envS(R,.06);
  vec3 c=base+em+rf*fr+base*vLu*2.;a=clamp(a+fr*.8,0.,1.);vec3 g=fogIt(c,vP);o=vec4(g,a);}`
// ---------- rampas sueltas: galones que empujan hacia delante ----------
const RA_V = /* glsl */`in vec2 aV;in vec4 aCol;out vec3 vP,vN;out vec3 vU;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vU=vec3(aV,aCol.a);gl_Position=projectionMatrix*viewMatrix*w;}`
const RA_F = /* glsl */`in vec3 vP,vN,vU;layout(location=0) out vec4 o;uniform sampler2DArray uDet;uniform vec3 uNe[4];${PARS}${NOISE}${s2l}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float ax=abs(vU.x),la=smoothstep(1.02,.99,ax)*smoothstep(.55,.75,N.y+.2),t=vU.y;vec4 d=texture(uDet,vec3(vec2(vU.x*3.,t)*.35,2.));
  float g=fract((t-ax*2.2)/2.6-uTime*1.5),aa=fwidth((t-ax*2.2)/2.6)*1.2,ch=smoothstep(.0,aa,g)*smoothstep(.5+aa,.5,g)*smoothstep(.8,.78,ax);float bo=smoothstep(.86,.875,ax)*smoothstep(.97,.955,ax);
  vec3 c=shade(vec3(.035,.03,.09)*(.6+d.z),N,V,.55,.1,vU.z,shadow(vP,N));vec3 q=mix(uNe[0],uNe[2],clamp(t/11.,0.,1.));c+=la*(q*ch*1.05+uNe[1]*bo*2.2)+(1.-la)*vec3(.09,.05,.25);o=vec4(fogIt(c,vP),1.);}`
// ---------- vidrio del túnel ----------
const VI_V = /* glsl */`in vec2 aV;out vec2 vU;out vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vU=aV;vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`
const VI_F = /* glsl */`in vec2 vU;in vec3 vP,vN;layout(location=0) out vec4 o;${PARS}${NOISE}
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),0.),fr=.04+.96*pow(1.-nv,4.);vec3 R=reflect(-V,N);
  float p=fract(vU.y/48.-uTime*.9);float lu=smoothstep(.0,.08,p)*smoothstep(.3,.08,p);vec3 c=envS(R,.05)*1.3+vec3(.03,.04,.1);vec3 t=mix(vec3(1.,.03,.3),vec3(.02,.68,1.),smoothstep(.2,.8,vU.x));
  vec2 gq=vec2(vU.x*14.,vU.y/3.),gw=fwidth(gq)*.8+.012;vec2 gl=smoothstep(gw,vec2(0.),.5-abs(fract(gq)-.5)-.012);float st=max(gl.x,gl.y)*smoothstep(.9,.2,max(gw.x,gw.y)*4.);c+=t*lu*(.5+1.1*(1.-nv))+vec3(.34,.36,.85)*st*.9+t*.05;float a=clamp(.13+fr*.8+lu*.2+st*.45,0.,.9);
  float ga=smoothstep(.62,.9,vn(vec2(vU.x*9.,vU.y*.22)));c+=vec3(.5,.55,.9)*ga*.05;o=vec4(fogIt(c,vP),a+ga*.05);}`
// ---------- hologramas gigantes ----------
const HO_V = /* glsl */`in vec4 aCol;out vec3 vP,vN,vC,vO;uniform float uTime;${NOISE}${s2l}
void main(){vec3 c=modelMatrix[3].xyz;vec3 q=mat3(modelMatrix)*position;float a=uTime*.32+c.x*.02;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));q.xz=r*q.xz;vec3 n=normalize(mat3(modelMatrix)*normal);n.xz=r*n.xz;
  float g=step(.93,h11(floor(uTime*8.)))*step(.55,h11(floor(q.y*.6)+floor(uTime*21.)));q.x+=g*1.8;q.y+=sin(uTime*.7)*1.1;vO=q;vP=c+q;vN=n;vC=s2l(aCol.rgb);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const HO_F = /* glsl */`in vec3 vP,vN,vC,vO;layout(location=0) out vec4 o;${PARS}${NOISE}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float nv=abs(dot(N,V)),rim=pow(1.-nv,2.2);float d=length(uCam-vP),fw=fwidth(vP.y);
  float li=mix(.72+.5*smoothstep(-.3,.6,sin(vP.y*7.-uTime*5.)),.95,smoothstep(.25,.7,fw)),ba=.8+.5*smoothstep(.92,1.,sin(vP.y*.16-uTime*1.6));
  float lu=dot(vC,vec3(.3,.55,.15));vec3 t=mix(vec3(.06,.55,1.),vec3(1.,.09,.5),clamp((vC.r-vC.b)*1.3+.25+.35*sin(vO.y*.06),0.,1.));
  vec3 c=t*(.12+1.1*lu*(.45+.55*max(N.y*.5+.5,0.)))+mix(t,vec3(1.),.25)*rim*1.7;c*=li*ba*(.94+.06*sin(uTime*37.));
  float f=exp(-d*.0016);o=vec4(c*f*1.05,0.);}`
const SUMA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const

// ---------- anuncios (lienzo 2048²: seis apaisados y ocho verticales) ----------
type Pincel = (c: CanvasRenderingContext2D, w: number, h: number) => void
const F = (s: number, it = false, f = 'Anybody, "Arial Black", Impact, sans-serif') => `${it ? 'italic ' : ''}900 ${s}px ${f}`
const tx = (c: CanvasRenderingContext2D, t: string, x: number, y: number, mw: number, s: number, col: string, it = false, al: CanvasTextAlign = 'center') => { c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; do { c.font = F(s, it); s -= 2 } while (c.measureText(t).width > mw && s > 10); c.fillText(t, x, y) }
const gr = (c: CanvasRenderingContext2D, w: number, h: number, a: string, b: string, hor = false) => { const g = c.createLinearGradient(0, 0, hor ? w : 0, hor ? 0 : h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, w, h) }
const disco = (c: CanvasRenderingContext2D, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
const rayos = (c: CanvasRenderingContext2D, x: number, y: number, n: number, col: string, R = 2000) => { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = i / n * 6.283; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); c.lineTo(x + Math.cos(a + 3.14 / n) * R, y + Math.sin(a + 3.14 / n) * R); c.fill() } }
const planeta = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a: string, b: string, an: string) => { c.lineWidth = r * .16; c.strokeStyle = an; c.beginPath(); c.ellipse(x, y, r * 1.75, r * .5, -.35, Math.PI, 0); c.stroke(); const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, a); g.addColorStop(1, b); disco(c, x, y, r, ''); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y, r * 1.75, r * .5, -.35, 0, Math.PI); c.stroke() }
const ANCHOS: Pincel[] = [
  (c, w, h) => { gr(c, w, h, '#FF2E93', '#7A1058'); rayos(c, w * .8, h * .5, 14, 'rgba(255,120,190,.35)'); c.save(); c.translate(w * .81, h * .52); c.rotate(.18); c.fillStyle = '#FFF0D0'; c.beginPath(); c.roundRect(-62, -150, 124, 330, 40); c.fill(); c.fillStyle = '#E0206F'; c.fillRect(-62, -60, 124, 130); c.fillStyle = '#2A1040'; c.fillRect(-34, -190, 68, 44); c.restore(); tx(c, 'COMETA', w * .34, h * .3, w * .58, 170, '#FFF0D0', true); tx(c, 'COLA', w * .3, h * .62, w * .5, 170, '#FFD25A', true); tx(c, 'BURBUJAS CON GRAVEDAD', w * .33, h * .88, w * .58, 48, '#FFFFFF') },
  (c, w, h) => { gr(c, w, h, '#0A1440', '#2A1A70'); planeta(c, w * .2, h * .46, 105, '#C8F0FF', '#5A6AD0', '#FF9A2E'); tx(c, 'HOTEL PLUTÓN', w * .67, h * .34, w * .58, 120, '#8FE8FF'); tx(c, 'PEQUEÑO, PERO PLANETA', w * .67, h * .6, w * .56, 50, '#FFFFFF'); tx(c, 'Con vistas a nada. Preciosas.', w * .67, h * .8, w * .56, 40, '#FF9ACB') },
  (c, w, h) => { gr(c, w, h, '#FF9A2E', '#D0381E'); c.fillStyle = '#2A0E38'; c.fillRect(0, h * .7, w, h * .3); disco(c, w * .83, h * .36, 130, '#FFF3C8'); disco(c, w * .79, h * .3, 26, '#E8D49A'); disco(c, w * .87, h * .43, 38, '#E8D49A'); disco(c, w * .84, h * .22, 16, '#E8D49A'); tx(c, 'SE VENDE LUNA', w * .36, h * .3, w * .64, 130, '#2A0E38', true); tx(c, 'POCO USO', w * .3, h * .55, w * .4, 74, '#FFF3C8'); tx(c, 'UN SOLO DUEÑO · NO INCLUYE MAREAS', w * .5, h * .85, w * .9, 56, '#FFC45A') },
  (c, w, h) => { gr(c, w, h, '#0B0820', '#200C48'); const x = w * .2, y = h * .5; for (let i = 6; i > 0; i--) { c.strokeStyle = ['#FF9A2E', '#FF5A5A', '#FF2E93', '#8A4DFF', '#5A30C0', '#2A1870'][6 - i]; c.lineWidth = 20; c.beginPath(); c.ellipse(x, y, 60 + (6 - i) * 24, 34 + (6 - i) * 19, -.3, 0, 7); c.stroke() } disco(c, x, y, 62, '#000'); tx(c, 'TAQUERÍA', w * .67, h * .22, w * .5, 82, '#FFC45A'); tx(c, 'EL AGUJERO NEGRO', w * .68, h * .48, w * .58, 100, '#FFFFFF', true); tx(c, 'ENTRAS Y NO SALES (DE LO RICO)', w * .67, h * .74, w * .58, 46, '#FF7DB8') },
  (c, w, h) => { gr(c, w, h, '#0E7A9A', '#0A2A60'); c.strokeStyle = 'rgba(160,240,255,.35)'; c.lineWidth = 6; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(w * .86, h * .5, 40 + i * 46, 0, 7); c.stroke() } tx(c, 'VIAJES EN EL TIEMPO', w * .46, h * .3, w * .84, 104, '#FFFFFF'); tx(c, 'VUELVA AYER', w * .46, h * .62, w * .7, 140, '#FFD25A', true); tx(c, 'ABIERTO DE 9:00 A 8:00', w * .46, h * .88, w * .6, 44, '#A8F0FF') },
  (c, w, h) => { gr(c, w, h, '#170A3A', '#5A1A8A'); for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#FFFFFF' : '#170A3A'; c.fillRect(i * w / 24, 0, w / 24, 34); c.fillStyle = i % 2 ? '#170A3A' : '#FFFFFF'; c.fillRect(i * w / 24, 34, w / 24, 34); c.fillStyle = i % 2 ? '#FFFFFF' : '#170A3A'; c.fillRect(i * w / 24, h - 34, w / 24, 34) } tx(c, 'ÓRBITA 500', w * .5, h * .42, w * .86, 190, '#FF4FA0', true); tx(c, 'GRAN FINAL · ESTA NOCHE · Y MAÑANA TAMBIÉN', w * .5, h * .72, w * .86, 52, '#8FF0FF') },
]
const ALTOS: Pincel[] = [
  (c, w, h) => { gr(c, w, h, '#FF5FA8', '#8A1A6A'); tx(c, 'KARAOKE', w / 2, h * .1, w * .86, 60, '#FFF0D0'); c.save(); c.translate(w / 2, h * .46); c.rotate(.5); disco(c, 0, -90, 58, '#2A1040'); c.fillStyle = '#FFD25A'; c.beginPath(); c.moveTo(-36, -40); c.lineTo(36, -40); c.lineTo(20, 150); c.lineTo(-20, 150); c.fill(); c.restore(); tx(c, 'EN EL', w / 2, h * .8, w * .5, 36, '#FFF'); tx(c, 'VACÍO', w / 2, h * .87, w * .8, 56, '#FFF'); tx(c, 'nadie te oirá desafinar', w / 2, h * .95, w * .9, 22, '#FFD0E8') },
  (c, w, h) => { gr(c, w, h, '#0A1240', '#123A78'); tx(c, '25', w / 2, h * .26, w * .9, 190, '#FFC23E', true); tx(c, 'HORAS', w / 2, h * .46, w * .86, 70, '#FFF'); tx(c, 'ABIERTOS', w / 2, h * .57, w * .86, 48, '#8FE8FF'); c.fillStyle = '#FF2E93'; c.fillRect(0, h * .68, w, h * .32); tx(c, 'LA QUE SOBRA', w / 2, h * .8, w * .88, 40, '#FFF'); tx(c, 'ES GRATIS', w / 2, h * .9, w * .8, 44, '#FFF0D0') },
  (c, w, h) => { gr(c, w, h, '#0FA0B8', '#0A3060'); disco(c, w / 2, h * .34, 86, '#FFF8F0'); c.fillStyle = '#FFF8F0'; c.beginPath(); c.moveTo(w * .2, h * .36); c.lineTo(w * .36, h * .62); c.lineTo(w * .46, h * .44); c.lineTo(w * .54, h * .44); c.lineTo(w * .64, h * .62); c.lineTo(w * .8, h * .36); c.fill(); disco(c, w * .4, h * .32, 9, '#0A3060'); disco(c, w * .6, h * .32, 9, '#0A3060'); tx(c, 'DENTISTA', w / 2, h * .74, w * .88, 54, '#FFF'); tx(c, 'KUIPER', w / 2, h * .84, w * .8, 54, '#FFD25A'); tx(c, 'hielo incluido', w / 2, h * .93, w * .7, 28, '#C8F8FF') },
  (c, w, h) => { gr(c, w, h, '#FFB02E', '#E04A2E'); rayos(c, w / 2, h * .4, 12, 'rgba(255,240,180,.35)'); c.fillStyle = '#2A1040'; c.beginPath(); c.moveTo(w / 2, h * .14); c.lineTo(w * .84, h * .24); c.lineTo(w * .78, h * .5); c.lineTo(w / 2, h * .64); c.lineTo(w * .22, h * .5); c.lineTo(w * .16, h * .24); c.fill(); disco(c, w * .56, h * .36, 40, '#FFB02E'); tx(c, 'SEGUROS', w / 2, h * .74, w * .86, 50, '#2A1040'); tx(c, 'METEORO', w / 2, h * .83, w * .9, 56, '#FFF'); tx(c, 'si cae, ya veremos', w / 2, h * .93, w * .88, 26, '#2A1040') },
  (c, w, h) => { gr(c, w, h, '#2A1058', '#FF2E93'); tx(c, 'CAFÉ', w / 2, h * .12, w * .8, 72, '#FFF0D0'); tx(c, 'PERIHELIO', w / 2, h * .22, w * .9, 46, '#FFF0D0'); c.fillStyle = '#FFF0D0'; c.beginPath(); c.roundRect(w * .24, h * .46, w * .46, h * .2, 24); c.fill(); c.lineWidth = 14; c.strokeStyle = '#FFF0D0'; c.beginPath(); c.arc(w * .72, h * .55, 24, -1.5, 1.5); c.stroke(); c.lineWidth = 8; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(w * (.34 + i * .12), h * .43); c.bezierCurveTo(w * (.28 + i * .12), h * .38, w * (.42 + i * .12), h * .36, w * (.35 + i * .12), h * .3); c.stroke() } tx(c, 'TAN CERCA', w / 2, h * .8, w * .84, 40, '#FFF'); tx(c, 'QUE QUEMA', w / 2, h * .89, w * .84, 40, '#FFD25A') },
  (c, w, h) => { gr(c, w, h, '#101848', '#0E6A8A'); c.save(); c.translate(w / 2, h * .36); c.rotate(-.5); c.fillStyle = '#FFF'; c.beginPath(); c.ellipse(0, 0, 100, 26, 0, 0, 7); c.fill(); c.fillStyle = '#FF9A2E'; c.beginPath(); c.moveTo(-10, 0); c.lineTo(-60, 90); c.lineTo(-20, 90); c.lineTo(40, 0); c.lineTo(-20, -80); c.lineTo(-50, -80); c.fill(); c.restore(); tx(c, 'AEROLÍNEAS', w / 2, h * .68, w * .88, 42, '#8FE8FF'); tx(c, 'TAL VEZ', w / 2, h * .79, w * .88, 66, '#FFF', true); tx(c, 'salimos. creo.', w / 2, h * .91, w * .8, 30, '#FFD25A') },
  (c, w, h) => { gr(c, w, h, '#FF7A2E', '#FF2E70'); tx(c, 'RAMEN', w / 2, h * .13, w * .88, 72, '#FFF6DC'); disco(c, w / 2, h * .46, 96, '#FFF6DC'); disco(c, w / 2, h * .46, 80, '#C83A1E'); c.strokeStyle = '#FFD25A'; c.lineWidth = 9; for (let i = -3; i < 4; i++) { c.beginPath(); c.arc(w / 2 + i * 10, h * .46 + i * 5, 50, i, i + 3); c.stroke() } disco(c, w * .6, h * .41, 24, '#FFF'); disco(c, w * .6, h * .41, 12, '#FFB02E'); tx(c, 'SIN CAÍDA', w / 2, h * .78, w * .88, 44, '#2A1040'); tx(c, 'LIBRE', w / 2, h * .87, w * .7, 56, '#2A1040') },
  (c, w, h) => { gr(c, w, h, '#1A0A40', '#4A1A90'); planeta(c, w / 2, h * .3, 60, '#FFB0D8', '#C02A80', '#1FD8FF'); tx(c, 'SE BUSCA', w / 2, h * .56, w * .88, 50, '#FFD25A'); tx(c, 'PLUTÓN', w / 2, h * .67, w * .88, 62, '#FFF'); tx(c, 'por hacerse pasar', w / 2, h * .79, w * .88, 28, '#C8B0FF'); tx(c, 'por planeta', w / 2, h * .85, w * .8, 28, '#C8B0FF'); tx(c, 'RECOMPENSA: 3 TUERCAS', w / 2, h * .94, w * .9, 22, '#1FD8FF') },
]
function lienzo(an: number) {
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!
  const p = (f: Pincel, x: number, y: number, w: number, h: number) => { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); f(c, w, h); c.restore() }
  ANCHOS.forEach((f, i) => p(f, (i % 2) * 1024, Math.floor(i / 2) * 512, 1024, 512)); ALTOS.forEach((f, i) => p(f, i * 256, 1536, 256, 512))
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = an; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; return t
}

// ---------- mar de niebla, planeta, fuegos, focos ----------
const MA_F = /* glsl */`in vec3 vP;layout(location=0) out vec4 o;${PARS}${NOISE}
void main(){vec2 p=vP.xz;float d=length(uCam-vP);float t=uTime*.012;float a=vn(p*.011+t),b=vn(p*.027-t*1.7+a*1.4),c0=vn(p*.07+b*2.+t*2.);float n=a*.5+b*.34+c0*.16;
  vec3 g=niebla(vP);vec3 c=g*(.42+.95*smoothstep(.28,.78,n));
  // resplandor de barrios bajo la niebla
  vec2 q=p*.016;float ce=smoothstep(.62,.95,vn(q+20.))*smoothstep(.35,.7,b);c+=mix(vec3(1.,.42,.16),vec3(1.,.1,.45),vn(q*.7))*ce*.5;
  vec3 hv=vP-uCam;c=mix(c,textureLod(uEnv,vec3(hv.x,d*.02,hv.z),3.).rgb,smoothstep(350.,1400.,d));o=vec4(c,1.);}`
const PL_F = /* glsl */`in vec3 vN,vP,vL;layout(location=0) out vec4 o;${NOISE}uniform vec3 uL,uC;
void main(){vec3 n=normalize(vN),v=normalize(-vP),q=normalize(vL);float nl=dot(n,uL),f=fbm3(q*3.1),g=fbm3(q*8.+f*3.);
  vec3 a=mix(vec3(.17,.13,.24),vec3(.34,.22,.30),smoothstep(.35,.62,f));a=mix(a,vec3(.10,.07,.14),smoothstep(.52,.6,fbm3(q*vec3(2.2,3.4,2.2)+9.)));a*=.75+.5*g;
  // glaciar en forma de corazón, como el de Plutón
  vec3 h0=normalize(uC);vec3 hx=normalize(cross(vec3(0.,1.,0.),h0)),hy=cross(h0,hx);vec2 u=vec2(dot(q,hx),dot(q,hy))*2.5+vec2(.2,.25);u+= (vec2(fbm3(q*9.),fbm3(q*9.+4.))-.5)*.16;float y=u.y-.42*sqrt(abs(u.x)+.02);float he=smoothstep(.06,-.04,u.x*u.x+y*y*1.3-.42)*step(0.,dot(q,h0));
  vec3 ice=vec3(.80,.72,.78)*(.8+.3*fbm3(q*22.));vec2 pc=u*9.;float ce=smoothstep(.02,.09,abs(vn(pc)-.5));a=mix(a,ice*mix(.85,1.,ce),he);
  float cr=0.;for(int i=0;i<3;i++){float s=5.+float(i)*6.;vec3 k=q*s,id=floor(k),ff=fract(k)-.5,j=(h33(id)-.5)*.5;float d=length(ff-j)/(.14+.2*h31(id+2.));cr+=(smoothstep(1.,.8,d)-smoothstep(1.3,1.,d)*.7)*(-.22);}a*=1.+cr*(1.-he);
  float di=smoothstep(-.12,.5,nl)*max(nl*.9+.1,0.);vec3 c=a*vec3(1.25,1.12,1.7)*di+a*vec3(.10,.03,.13);
  // ciudades en la cara oscura
  vec3 k=q*46.;float ci=smoothstep(.62,.8,fbm3(q*5.+3.))*step(.8,h31(floor(k)))*smoothstep(.45,.1,length(fract(k)-.5));c+=vec3(1.,.55,.22)*ci*smoothstep(.12,-.15,nl)*1.6;
  float fr=pow(1.-max(dot(n,v),0.),3.4);c+=mix(vec3(.9,.12,.55),vec3(.15,.6,1.),smoothstep(-.4,.6,nl))*fr*(.25+.65*smoothstep(-.5,.5,nl));o=vec4(c,1.);}`
const AN_F = /* glsl */`in vec2 vU;layout(location=0) out vec4 o;uniform float uTime;${NOISE}
void main(){float r=vU.y,a=vU.x;float b=smoothstep(0.,.03,r)*smoothstep(1.,.97,r);float pi=step(.32,r)*step(r,.36)+step(.66,r)*step(r,.70);vec3 c=vec3(.045,.035,.10)*b;
  float n=520.;float i=floor(a*n),f=abs(fract(a*n)-.5);float w=step(.42,h11(i+3.*floor(r*8.)))*smoothstep(.36,.2,f)*smoothstep(.3,.15,abs(fract(r*8.)-.5));c+=vec3(1.,.62,.3)*w*1.25*b;
  float bd=smoothstep(.06,.0,abs(r-.03))+smoothstep(.06,.0,abs(r-.97));float ru=fract(a*18.-uTime*.05);c+=mix(vec3(1.,.05,.42),vec3(.05,.62,1.),step(.5,r))*bd*(.7+2.2*smoothstep(.75,1.,ru));c+=vec3(.3,.12,.6)*pi*.5;o=vec4(c,b*.96);}`
const FU_V = /* glsl */`in vec4 aB;in vec4 aD;out vec4 vC;uniform float uTime,uH;uniform vec3 uCam;uniform vec3 uNe[4];${NOISE}
void main(){float per=4.6+aB.w*2.6,t0=uTime/per+aB.w*7.3,k=floor(t0),t=fract(t0)*per;vec3 h=h33(vec3(k*1.7+aB.x,aB.y,aB.z+k));vec3 c=aB.xyz+(h-.5)*vec3(120.,46.,120.);
  float up=.95;vec3 p;float I;vec3 col=mix(uNe[int(h.x*3.99)],vec3(1.,.8,.5),step(.72,aD.w)*.8);
  if(t<up){float q=t/up;p=c-vec3(0.,95.*(1.-q)*(1.-q)+aD.w*7.*(1.-q),0.);I=.9*(1.-aD.w)*step(aD.w,.35);col=vec3(1.,.7,.4);}
  else{float q=t-up;float R=26.+h.y*22.;vec3 d=normalize(aD.xyz);if(h.z>.66){d=normalize(vec3(d.x,d.y*.12,d.z));}float e=1.-exp(-q*2.1);p=c+d*R*(.72+.28*aD.w)*e;p.y-=q*q*2.6;I=exp(-q*1.25)*(1.+1.2*step(.6,fract(q*9.+aD.w*7.))*smoothstep(.8,1.8,q))*2.6*smoothstep(.05,.6,e);}
  vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float s=1.5*uH/max(-v.z,1.);gl_PointSize=clamp(s,1.4,26.);vC=vec4(col*I*min(1.,s/1.4),1.);}`
const FU_F = /* glsl */`in vec4 vC;layout(location=0) out vec4 o;void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);o=vec4(vC.rgb*exp(-d*3.5)*(1.-smoothstep(.7,1.,d)),0.);}`
const FO_V = /* glsl */`in vec4 aB;in vec4 aD;out vec2 vU;out vec3 vC,vP,vX;uniform float uTime;uniform vec3 uNe[4];
void main(){float a=aD.x+sin(uTime*aD.y+aD.x*5.)*.62,b=aD.z+cos(uTime*aD.y*.77+aD.x)*.16;vec3 d=normalize(vec3(cos(a)*b,1.,sin(a)*b)),x=normalize(cross(d,vec3(0.,0.,1.))),z=cross(x,d);float h=position.y;float r=aD.w*(.25+h*3.2);vec3 n=x*position.x+z*position.z;vP=aB.xyz+d*h*230.+n*r;vX=n;vU=vec2(0.,h);vC=mix(uNe[int(aB.w)],vec3(.7,.75,1.),.45);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
const FO_F = /* glsl */`in vec2 vU;in vec3 vC,vP,vX;layout(location=0) out vec4 o;uniform vec3 uCam;void main(){vec3 V=normalize(uCam-vP);float e=abs(dot(normalize(vX),V));float a=pow(e,2.4)*pow(max(1.-vU.y,0.),1.6)*smoothstep(0.,.02,vU.y);o=vec4(vC*a*.17,0.);}`

// ---------- instancias con recorte por cámara y dos niveles ----------
/** Malla de un nivel; varios tipos pueden compartirla (mismo modelo, otra semilla). */
interface Cubeta { im: THREE.InstancedMesh; a: Float32Array; n: number }
interface Tipo { n: number; m: Float32Array; y0: number; y1: number; r: number; L: number; lo: Cubeta | null; l2: Cubeta | null; L2: number; ralo: boolean; hi: THREE.InstancedMesh; far: number }
function piezas(e: Engine, v: WorldView, w: World, mat: THREE.Material) {
  const ti: Tipo[] = [], cu: Cubeta[] = [], comp: Record<string, Cubeta> = {}, tier = e.q.tier, kL = [.3, .62, 1, 1.35][tier]; let ins = (w.meta.ins ?? {}) as Record<string, number[]>
  // en la calidad más baja, menos variantes: menos llamadas
  if (!tier) { const m: Record<string, number[]> = {}; for (const n in ins) { const f = n.replace(/\d+$/, ''), d = n.slice(f.length), c = f === 't' ? 't' + d[0] + '0' : f === 'band' || f === 'puesto' ? f + +d % 4 : f === 'casa' || f === 'gradaA' || f === 'gradaB' ? f + +d % 2 : f === 'zoc' || f === 'guir' || f === 'ast' ? f + '0' : n; (m[ins[c] ? c : n] ??= []).push(...ins[n]) } ins = m }
  // lo lejano se comparte entre variantes de la misma silueta
  const clave = (n: string) => /^t[^3]\d$/.test(n) ? n.slice(0, 2) : n.startsWith('puesto') ? 'puesto' + +n.slice(6) % 2 : n
  for (const n in ins) {
    const a = ins[n], N = a.length / 13, pa = w.parts.find(p => p.name === `proto:${n}:a`), pb = w.parts.find(p => p.name === `proto:${n}:b`), pc = w.parts.find(p => p.name === `proto:${n}:c`); if (!pa) continue
    const m = new Float32Array(N * 16); for (let i = 0; i < N; i++) { const o = i * 13, k = i * 16; m.set([a[o], a[o + 4], a[o + 8], a[o + 12], a[o + 1], a[o + 5], a[o + 9], (i * .618) % 1, a[o + 2], a[o + 6], a[o + 10], 0, a[o + 3], a[o + 7], a[o + 11], 1], k) }
    const mk = (g: THREE.BufferGeometry, n2 = N) => { const im = new THREE.InstancedMesh(g, mat, n2); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.matrixAutoUpdate = false; im.name = n; v.group.add(im); im.updateMatrixWorld(); v.own(im); return im }
    const b = pa.geo.boundingBox!, r = Math.hypot(Math.max(Math.abs(b.min.x), Math.abs(b.max.x)), Math.max(Math.abs(b.min.z), Math.abs(b.max.z)))
    const fam = n.replace(/\d+$/, ''), L = ({ t: tier ? 120 : 45, zoc: 90, band: 150, puesto: tier ? 46 : 30, casa: tier ? 80 : 20, pilar: 60, ast: tier ? 150 : 0, guir: tier ? 60 : 12 } as Record<string, number>)[fam] ?? 1e9, far = ({ zoc: 260, band: 260, puesto: 190, guir: 150, farola: 170, casa: 420, pantV: 420, pantH: 420, pilar: 380, gradaA: 330, gradaB: 280 } as Record<string, number>)[fam] ?? 1e9
    const solo = (g: THREE.BufferGeometry) => { const im = mk(g), c: Cubeta = { im, a: im.instanceMatrix.array as Float32Array, n: 0 }; cu.push(c); return c }
    const cub = (g: THREE.BufferGeometry, key: string) => { if (comp[key]) return comp[key]; let t = 0; for (const o in ins) if (clave(o) === key.slice(1)) t += ins[o].length / 13; const im = mk(g, t), c: Cubeta = { im, a: im.instanceMatrix.array as Float32Array, n: 0 }; cu.push(c); return comp[key] = c }
    ti.push({ ralo: !tier && fam === 't', n: N, m, y0: b.min.y, y1: b.max.y, r, L: pb ? L * kL : 1e9, hi: mk(pa.geo), lo: pb ? (fam === 'puesto' ? cub(pb.geo, 'b' + clave(n)) : solo(pb.geo)) : null, l2: pc ? cub(pc.geo, 'c' + clave(n)) : null, L2: pc ? [55, 200, 330, 620][tier] : 1e9, far: Math.min(far * (tier ? 1 : .72), tier ? 1e9 : ({ casa: 150, ast: 380, puesto: 100, guir: 80 } as Record<string, number>)[fam] ?? 1e9) })
  }
  const pv = new THREE.Matrix4(), fr = new THREE.Frustum(), f = (im: THREE.InstancedMesh, n: number) => { im.count = n; im.visible = n > 0; if (n) { const t = im.instanceMatrix; t.clearUpdateRanges(); t.addUpdateRange(0, n * 16); t.needsUpdate = true } }
  v.update2.push(() => {
    const c = e.cam, C = c.position; c.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const P = fr.planes; for (let q = 0; q < cu.length; q++) cu[q].n = 0
    for (let q = 0; q < ti.length; q++) {
      const T = ti[q], m = T.m, A = T.hi.instanceMatrix.array as Float32Array, B = T.lo, D = T.l2; let a = 0
      for (let i = 0; i < T.n; i++) {
        const o = i * 16, x = m[o + 12], z = m[o + 14], sy = m[o + 5], r = T.r * sy, y1 = m[o + 13] + T.y1 * sy, y0 = Math.min(y1, Math.max(-105, m[o + 13] + T.y0 * sy)), dx = x - C.x, dz = z - C.z, yy = Math.max(y0, Math.min(y1, C.y)) - C.y, d = Math.sqrt(dx * dx + dz * dz + yy * yy) - r
        if (d > T.far || T.ralo && (d > 170 && i % 2 || d > 400 && i % 4)) continue; const pad = r + 1.5 + Math.max(d, 0) * .03; let ok = true
        for (let k = 0; k < 4; k++) { const n = P[k].normal; if (n.x * x + n.z * z + P[k].constant + Math.max(n.y * y0, n.y * y1) < -pad) { ok = false; break } } if (!ok) continue
        const Q = D && d > T.L2 ? D : B && d > T.L ? B : null; if (Q) { const w = Q.a, j = Q.n++ * 16; for (let k = 0; k < 16; k++) w[j + k] = m[o + k] } else { for (let k = 0; k < 16; k++) A[a * 16 + k] = m[o + k]; a++ }
      }
      f(T.hi, a)
    }
    for (let q = 0; q < cu.length; q++) f(cu[q].im, cu[q].n)
  })
}
const uNe = { value: [MAG, CYA, AMB, VIO].map(lin) }, uPano = { value: null as THREE.Texture | null }, uPs = { value: new THREE.Vector3(2.5, 700, 0) }, uAds = { value: null as THREE.Texture | null }
export const kuiper: Theme = {
  atajo: { base: '#1B1830', luz: '#FF3D9A', filo: '#2BE4FF' },
  ruina: { dentro: [.10,.08,.16], brasa: [2.9,.35,1.7] },
  mood: { sun: [-0.42, 0.78, 0.46], sunCol: [.95, .95, 1.75], ambUp: [.07, .085, .26], ambHor: [.12, .075, .25], ambDn: [.24, .055, .24], fog: [.024, .02, .092], fogSun: [.03, .025, .11], fogP: [.0013, -46, .036, .8], env: 1.2, exp: 1.12, sat: 1.06, con: .2, lift: [.002, .003, .012], gain: [1, 1, 1], bloom: .07, vig: .32 },
  sky: { zen: [.003, .004, .018], mid: [.007, .008, .042], hor: [.026, .022, .10], nad: [.05, .018, .11], neb: [[.012, .014, .09], [.34, .02, .20], [.01, .13, .34], [.55, .06, .32]], nebAmt: .5, nebScale: 1.5, sunSize: .00016, sunCol: [1.2, 1.2, 1.9], stars: 8000, planets: [] },
  road: ['#3E3F55', '#191A26', '#FFB347', '#F2ECFF', '#8A5CFF', '#D9D2F2'], wet: 1, water: ['#4FE0C8', '#12A0A8', '#07505E', '#F4FBF6'], pad: [CYA, '#FF2E93'], macro: false, crowd: [],
  mats(e) {
    uAds.value = lienzo(e.q.anis); const u = { uAds, uNe, uPano, uPs }, ci = e.shader(CI_V, CI_F, u), inst = e.shader(CI_V, CI_F, u, { defines: { INST: 1 } })
    return { world: ci, ciudad: e.shader(CI_V, CI_F, u), inst, road: e.shader(RO_V, RO_F(), { uRC: { value: kuiper.road.map(lin) }, uLen: { value: 1 }, uWet: { value: 1 }, ...u }), cristal: e.shader(RO_V, CR_F, u, { transparent: true, side: THREE.DoubleSide, depthWrite: true }), rampa: e.shader(RA_V, RA_F, u), vidrio: e.shader(VI_V, VI_F, u, { transparent: true, side: THREE.DoubleSide, depthWrite: false }), holo: e.shader(HO_V, HO_F, u, SUMA) }
  },
  extra(e, v, w) {
    const tr = v.tr, tier = e.q.tier, find = (n: string) => w.parts.find(p => p.name === n)!, hijo = (n: string) => v.group.children.find(o => o.name === n) as THREE.Mesh | undefined; v.own(uAds.value!)
    // panorama horneado
    { const p = w.meta.pano; if (p) { const s = atob(p.b64), d = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i); const t = new THREE.DataTexture(d, p.w, p.h, THREE.RGBAFormat); t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; uPano.value = t; uPs.value.set(p.step, p.h, 1); v.own(t) } }
    const matDe = (n: string) => (v.group.children as THREE.Mesh[]).find(o => (o.material as THREE.Material)?.userData?.k === n)?.material; void matDe
    const road = (v.group.children as THREE.Mesh[]).find(o => o.name.startsWith('road:r'))?.material as THREE.ShaderMaterial | undefined; if (road) road.uniforms.uLen.value = tr.length
    const inst = e.shader(CI_V, CI_F, { uAds, uNe }, { defines: { INST: 1 } }); v.own(inst); piezas(e, v, w, inst)
    // niveles de detalle por celda
    { const D = [12, 80, 125, 170][tier], Dp = [40, 170, 195, 320][tier], sp = (o: THREE.Mesh) => { const s = o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld); return s }, l: { o: THREE.Mesh; s: THREE.Sphere; k: number }[] = []
      for (const o of v.group.children as THREE.Mesh[]) { const k = o.name.startsWith('hi:') ? 0 : o.name.startsWith('lo:') ? 1 : o.name.startsWith('pr:') ? 2 : -1; if (k >= 0) l.push({ o, s: sp(o), k }) }
      for (const q of l) if (q.k === 0) { const m = l.find(x => x.k === 1 && x.o.name === q.o.name.replace('hi:', 'lo:').replace(/:s$/, '')); if (m) q.s = m.s }
      v.update2.push((_t, _d, c) => { for (let i = 0; i < l.length; i++) { const q = l[i], d = q.s.center.distanceTo(c) - q.s.radius; q.o.visible = q.k === 0 ? d <= D : q.k === 1 ? d > D : d < Dp } }) }
    // público: solo el que se distingue
    { const l = (v.group.children as THREE.Mesh[]).filter(o => o.geometry?.getAttribute('aBody')), D = [30, 170, 260, 380][tier]; v.update2.push((_t, _d, c) => { for (let i = 0; i < l.length; i++) { const s = l[i].geometry.boundingSphere!; l[i].visible = s.center.distanceTo(c) - s.radius < D } }) }
    // mar de niebla
    { const g = new THREE.PlaneGeometry(5200, 5200, 1, 1), m = e.shader(`out vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, MA_F), o = new THREE.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.set(-25, -96, -486); o.frustumCulled = false; v.group.add(o); v.own(g, m) }
    // planeta helado con anillo habitado
    { const D = 5000, dir = new THREE.Vector3(.62, .30, -.74).normalize(), R = .30 * D, g = new THREE.SphereGeometry(R, 96, 64), ct = dir.clone().multiplyScalar(D), sd = new THREE.Vector3(-.75, .55, .35).normalize(), vs = `out vec3 vN,vP,vL;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*position);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*w.xyz,1.);}`
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: PL_F, uniforms: { uL: { value: sd }, uC: { value: dir.clone().negate().add(new THREE.Vector3(-.18, .12, 0)).normalize() } }, depthTest: false, depthWrite: false }), o = new THREE.Mesh(g, m); o.position.copy(ct); o.frustumCulled = false; o.renderOrder = -90
      const G = new THREE.Group(); G.position.copy(ct); G.rotation.set(.32, 0, -.36); G.updateMatrixWorld(); const inv = G.quaternion.clone().invert(), tc = dir.clone().negate().applyQuaternion(inv), az = Math.atan2(tc.z, tc.x)
      for (const half of [0, 1]) { const n = 120, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const a = az + (half ? -1 : 1) * Math.PI / 2 + i / n * Math.PI; for (const k of [0, 1]) { const r = R * (1.42 + k * .20); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); uv.push(a / 6.2832, k) } if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1) } } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(ix); const rm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { uTime: e.u.uTime }, vertexShader: `out vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*w.xyz,1.);}`, fragmentShader: AN_F }), rr = new THREE.Mesh(rg, rm); rr.frustumCulled = false; rr.renderOrder = half ? -88 : -91; G.add(rr); v.own(rg, rm) }
      v.sky.group.add(o, G); v.own(g, m) }
    // fuegos artificiales
    { const B = tier ? 13 : 7, P = tier ? 130 : 70, a = new Float32Array(B * P * 4), d = new Float32Array(B * P * 4); let s = 5; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      for (let i = 0; i < B; i++) { const an = i / B * 6.283 + .4, x = -25 + Math.cos(an) * 520, z = -486 + Math.sin(an) * 740, y = 130 + R() * 70, w0 = R(); for (let j = 0; j < P; j++) { const k = (i * P + j) * 4, u = R() * 2 - 1, t = R() * 6.283, q = Math.sqrt(1 - u * u); a.set([x, y, z, w0], k); d.set([Math.cos(t) * q, u, Math.sin(t) * q, R()], k) } }
      const g = new THREE.BufferGeometry(), uH = { value: 900 }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B * P * 3), 3)); g.setAttribute('aB', new THREE.BufferAttribute(a, 4)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4)); const m = e.shader(FU_V, FU_F, { uNe, uH }, SUMA), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; v.group.add(o); v.own(g, m); v.update2.push(() => { uH.value = e.h }) }
    // focos que barren el cielo
    if (tier) { const S = [[-330, 20, -120, 0], [285, 30, -480, 1], [-340, 40, -640, 0], [40, 10, -1080, 1], [-100, 25, 130, 3], [300, 30, -70, 0]], n = 14, pos: number[] = [], B: number[] = [], D: number[] = [], ix: number[] = []; S.forEach((q, i) => { const b = pos.length / 3; for (let j = 0; j <= n; j++) { const a = j / n * 6.283; for (const h of [0, .35, 1]) { pos.push(Math.cos(a), h, Math.sin(a)); B.push(q[0], q[1], q[2], q[3]); D.push(i * 1.7, .11 + i * .017, .28 + (i % 3) * .12, 5) } if (j) { const k = b + j * 3; for (const t of [0, 1]) ix.push(k + t - 3, k + t, k + t + 1, k + t - 3, k + t + 1, k + t - 2) } } })
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(ix); const m = e.shader(FO_V, FO_F, { uNe }, { ...SUMA, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; v.group.add(o); v.own(g, m) }
    // hologramas: primero su profundidad, para que no se sumen las caras de detrás
    { const pm = e.shader(HO_V, `layout(location=0) out vec4 o;void main(){o=vec4(0.);}`, {}, { colorWrite: false, side: THREE.DoubleSide }); v.own(pm); for (const o of [...v.group.children] as THREE.Mesh[]) if (o.name.startsWith('holo:')) { const b = new THREE.Mesh(o.geometry, pm); b.matrixAutoUpdate = false; b.matrix.copy(o.matrix); b.renderOrder = 7; o.renderOrder = 8; if (!tier) { const s = o.geometry.boundingSphere!.clone().applyMatrix4(o.matrix); v.update2.push((_t, _d, c) => { o.visible = b.visible = s.center.distanceTo(c) < 330 }) } o.geometry.boundingSphere!.radius *= 1.35; pm.transparent = true; v.group.add(b); b.updateMatrixWorld() } }
    // ---------- cosas que se mueven ----------
    const flota = (n: string, N: number) => { const im = new THREE.InstancedMesh(find('proto:' + n).geo, inst, N); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.matrixAutoUpdate = false; im.name = n; v.group.add(im); im.updateMatrixWorld(); v.own(im); return im }
    // pone en la matriz i una pieza en p mirando a f (sin alabeo) con escala k
    const pon = (A: Float32Array, i: number, x: number, y: number, z: number, fx: number, fy: number, fz: number, k: number, tint: number) => { const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const h = Math.hypot(fx, fz) || 1, rx = fz / h, rz = -fx / h, ux = -rz * fy * -1, o = i * 16; void ux; const uy = h, Ux = -fx * fy / h, Uz = -fz * fy / h; A[o] = rx * k; A[o + 1] = 0; A[o + 2] = rz * k; A[o + 3] = 0; A[o + 4] = Ux * k; A[o + 5] = uy * k; A[o + 6] = Uz * k; A[o + 7] = -tint - .01; A[o + 8] = fx * k; A[o + 9] = fy * k; A[o + 10] = fz * k; A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1 }
    { // tráfico: dos carriles aéreos sobre la pista y cuatro que la cruzan por los vacíos
      const nv = tier ? 26 : 4, a = flota('x_nave0', nv * 2), b = flota('x_nave1', nv), f = Track.frame(), K = Math.floor(tr.length / 6), cy = new Float32Array(K * 3); for (let i = 0; i < K; i++) { tr.at(i / K * tr.length, f); cy.set([f.px, f.py, f.pz], i * 3) }
      for (let it = 0; it < 10; it++) { const o = cy.slice(); for (let i = 0; i < K; i++) for (const c of [0, 1, 2]) cy[i * 3 + c] = (o[((i + K - 1) % K) * 3 + c] + o[i * 3 + c] * 2 + o[((i + 1) % K) * 3 + c]) / 4 }
      const carril = (A: Float32Array, i: number, t: number, sp: number, lat: number, y: number, k: number) => { let u = ((t * sp / tr.length + i * .61803) % 1 + 1) % 1 * K; const q = Math.floor(u) % K, r = (q + 1) % K; u -= Math.floor(u); const x0 = cy[q * 3], z0 = cy[q * 3 + 2], dx = cy[r * 3] - x0, dy = cy[r * 3 + 1] - cy[q * 3 + 1], dz = cy[r * 3 + 2] - z0, l = Math.hypot(dx, dz) || 1, s = Math.sign(sp); pon(A, i, x0 + dx * u - dz / l * lat, cy[q * 3 + 1] + dy * u + y + Math.sin(t * .9 + i) * .5, z0 + dz * u + dx / l * lat, dx * s, dy * s, dz * s, k, (i * .37) % 1) }
      const X = [w.meta.gA, w.meta.gB].flatMap((p: number[] | undefined, g) => { if (!p) return []; const gp = tr.gaps[g]; tr.at((gp.s0 + gp.s1) / 2, f); const l = Math.hypot(f.rx, f.rz) || 1; return [-1, 1].map(q => [p[0] + f.fx * q * 9, p[1] + (g ? -11 : -17) + q * 2.5, p[2] + f.fz * q * 9, f.rx / l * q, f.rz / l * q]) })
      v.update2.push(t => { const A = a.instanceMatrix.array as Float32Array, B = b.instanceMatrix.array as Float32Array; for (let i = 0; i < nv; i++) { carril(A, i, t, 31, 5.5, 25, 1); carril(B, i, t, -25, -6, 31, 1.15) } for (let i = 0; i < nv; i++) { const q = X[i % X.length]; if (!q) continue; const u = ((t * 34 + i * 173.3) % 520) - 260; pon(A, nv + i, q[0] + q[3] * u, q[1] + Math.sin(i * 3.1) * 1.2, q[2] + q[4] * u, q[3], 0, q[4], 1, (i * .51) % 1) } a.instanceMatrix.needsUpdate = true; b.instanceMatrix.needsUpdate = true }) }
    { // monorraíl: dos trenes
      const P = w.meta.mono as number[]; if (P?.length) { const n = P.length / 3, C = tier ? 6 : 4, T2 = 2, im = flota('x_vagon', C * T2), cum = new Float32Array(n + 1); for (let i = 0; i < n; i++) { const j = (i + 1) % n; cum[i + 1] = cum[i] + Math.hypot(P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]) } const L = cum[n], q = new Float32Array(3), pt = (s: number) => { s = ((s % L) + L) % L; let i = Math.min(n - 1, Math.floor(s / L * n)); while (cum[i + 1] < s) i++; while (cum[i] > s) i--; const u = (s - cum[i]) / (cum[i + 1] - cum[i]), j = (i + 1) % n; for (let c = 0; c < 3; c++) q[c] = P[i * 3 + c] + (P[j * 3 + c] - P[i * 3 + c]) * u }
        v.update2.push(t => { const A = im.instanceMatrix.array as Float32Array; for (let k = 0; k < T2; k++) for (let i = 0; i < C; i++) { const s = t * 24 + k * L / T2 - i * 11.3; pt(s + 4); const x = q[0], y = q[1], z = q[2]; pt(s - 4); pon(A, k * C + i, (x + q[0]) / 2, (y + q[1]) / 2 + .35, (z + q[2]) / 2, x - q[0], y - q[1], z - q[2], 1, .4) } im.instanceMatrix.needsUpdate = true }) } }
    if (tr.hazards.length) { // carrito de tacos: la posición la manda la carrera si la publica en la vista
      const im = flota('x_carrito', tr.hazards.length), f = Track.frame(); v.update2.push(t0 => { const t = (v as unknown as { raceT?: number }).raceT ?? t0, A = im.instanceMatrix.array as Float32Array; for (let i = 0; i < tr.hazards.length; i++) { const h = tr.hazards[i]; tr.at(h.s, f); const la = tr.hazardLat(h, t), y = .15 + Math.sin(t0 * 3) * .06, o = i * 16; A.set([f.rx, f.ry, f.rz, 0, f.ux, f.uy, f.uz, 0, -f.fx, -f.fy, -f.fz, 0, f.px + f.rx * la + f.ux * y, f.py + f.ry * la + f.uy * y, f.pz + f.rz * la + f.uz * y, 1], o) } im.instanceMatrix.needsUpdate = true }) }
    void hijo; void DET
  },
}
