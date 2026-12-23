import * as THREE from 'three'
import type { Theme, WorldView } from '../world'
import type { Engine } from '../engine'
import type { World } from '../load'
import { LIGHT_PARS, NOISE, s2l } from '../shaders'
import { DET } from '../textures'
import * as M from '../mats'
// Cometa Glacial: amanecer frío sobre un cometa que se acerca a su estrella

const VIENTO = /* glsl */`
// ventisca rasante: jirones que corren con el viento, en planta
float ventisca(vec2 p,float t){vec2 w=vec2(p.x*.8+p.y*.6,-p.x*.6+p.y*.8);w.x-=t*11.;w.y+=sin(w.x*.05+t*.4)*1.6;float a=vn(w*vec2(.045,.42)),b=vn(w*vec2(.12,1.15)+7.),c=vn(p*.028+vec2(-t*.16,0.));return smoothstep(.5,.92,a*.62+b*.38+(c-.5)*.55);}
`
// hielo: capas refractadas bajo la superficie + vetas + luz que lo atraviesa. nieve: difusa envolvente, sombra azul, destellos
const HIELO = /* glsl */`
vec4 tri(vec3 q,vec3 w,float l){
#if DETQ>1
  return texture(uDet,vec3(q.zy,l))*w.x+texture(uDet,vec3(q.xz,l))*w.y+texture(uDet,vec3(q.xy,l))*w.z;
#else
  vec2 u=w.y>max(w.x,w.z)?q.xz:w.x>w.z?q.zy:q.xy;return texture(uDet,vec3(u,l));
#endif
}
vec3 hielo(vec3 tint,vec3 P,vec3 N,vec3 Ng,vec3 V,float ro,float ao,float sh,float em){
  vec3 w=pow(abs(Ng),vec3(6.));w/=w.x+w.y+w.z;
  vec3 T=refract(-V,N,.8);
  vec3 p1=P+T*.55,p2=P+T*1.9;
  vec3 wa=vec3(vn3(P*.23),vn3(P*.23+9.),vn3(P*.23+31.))*2.6;float mk=smoothstep(.42,.72,vn3(P*.13+4.));float v0=tri(P*.105+wa*.1,w,${DET.WATER}.).z*mk,v1=tri(p1*.062+.31+wa*.12,w,${DET.WATER}.).z*(.25+.75*mk);
  #if DETQ>1
  float v2=tri(p2*.04+.7+wa*.1,w,${DET.WATER}.).z*(1.-.7*mk);
  #else
  float v2=0.;
  #endif
  float n=vn3(p2*vec3(.3,.22,.3))*.62+vn3(p1*vec3(.95,.6,.95))*.38;
  vec3 deep=tint*tint*vec3(.32,.55,.8)+vec3(.0,.006,.03),body=mix(deep,tint,smoothstep(.22,.74,n));
  body+=(tint*.5+vec3(.05,.12,.14))*(v1*.42+v2*.24);
  float wr=dot(N,uSunDir)*.5+.5,bk=pow(max(dot(-V,uSunDir),0.),3.),shs=mix(.22,1.,sh);
  vec3 Li=(ambient(N)*.75+ambient(-V)*.35)*mix(.25,1.,ao)+uSunCol*(wr*wr*.42*sh+(.1+.9*bk)*(.3+.7*n)*.55*shs*mix(.35,1.,ao));
  vec3 c=body*Li;
  c+=vec3(.5,.62,.7)*v0*.09*Li;
  c+=mix(tint,tint*tint*1.3+tint*.3,.5)*em*em*(2.+7.5*n*n+2.2*(v1*.7+v2*.5))*(.42+1.05*smoothstep(-.75,.95,dot(N,vec3(.27,.36,-.89))))*mix(.3,1.,ao);
  // cristal de gema: planos internos que cambian al moverse y filo encendido
  float ge=smoothstep(.5,.62,em);if(ge>0.){vec3 q=T*4.5+Ng*7.+P*.11;float a=vn3(q),b=vn3(T*10.-Ng*11.+P*.27);float pl=smoothstep(.36,.46,a)*.5+smoothstep(.52,.56,b)*.5;float up=.5+.5*dot(T,vec3(.25,.55,-.8));
    vec3 g=tint*(.16+1.05*n*n)*(.45+1.*up)+tint*tint*.35*ambient(N)+mix(tint,vec3(1.),.12)*pl*(.26+.62*up);g+=mix(tint,vec3(1.),.4)*pow(1.-max(dot(N,V),0.),2.6)*.75+uSunCol*tint*(wr*wr*.34*sh);c=mix(c,g*mix(.45,1.,ao),ge);}
  // superficie
  float nv=max(dot(N,V),0.),f=.035+.965*pow(1.-nv,5.);vec3 R=reflect(-V,N);
  float ci=smoothstep(.18,.42,em)*(1.-ge*.75);vec3 rf=mix(envS(R,ro)*mix(.4,1.,ao)*mix(.6,1.,sh),tint*em*em*(4.+7.*vn3(P*.4+R*2.))+vec3(.02,.08,.1),ci);c=mix(c,rf,clamp(f*(1.-ro*.6),0.,1.)*mix(1.,.75,ci));
  vec3 H=normalize(uSunDir+V);float nh=max(dot(N,H),0.);c+=uSunCol*mix(vec3(1.),tint,ge*.6)*(pow(nh,260.)*5.+pow(nh,34.)*.28)*(1.-.86*ge)*sh*step(0.,dot(Ng,uSunDir));
  return c;
}
vec3 nieve(vec3 alb,vec3 P,vec3 N,vec3 V,float ao,float sh,float dist){
  float nl=dot(N,uSunDir),df=max((nl+.22)/1.22,0.);float s2=min(sh,1.);
  vec3 aoc=pow(vec3(clamp(ao,.02,1.)),vec3(1.05,.86,.62));
  alb=min(alb,vec3(.75));vec3 S=uSunCol*df*s2;S/=1.+.3*max(S.r,S.g);
  vec3 c=alb*(S+ambient(N)*aoc+vec3(.17,.18,.22)*(1.-abs(N.y))*(.35+.65*ao));   // rebote de la nieve de alrededor en lo vertical
  // la luz se cuela por debajo en el borde de la sombra
  c+=alb*vec3(.2,.1,.07)*uSunCol*smoothstep(-.3,.1,nl)*smoothstep(.5,.0,nl)*s2*ao;
  float fz=pow(1.-max(dot(N,V),0.),4.);c+=uSunCol*alb*fz*pow(max(dot(-V,uSunDir),0.),2.)*.55*s2;
  #if DETQ>1
  // destellos: granos que se encienden con el ángulo
  float fd=smoothstep(34.,6.,dist);if(fd>0.){vec3 q=P*13.;vec3 id=floor(q);vec3 h=h33(id);float d=length(fract(q)-.5);float g=step(.965,h.x)*smoothstep(.42,.1,d);vec3 m=normalize(h.yzx*2.-1.+N*1.1);float sp=pow(max(dot(m,normalize(uSunDir+V)),0.),46.);c+=(uSunCol*s2+vec3(.12,.2,.4))*g*sp*fd*7.;}
  #endif
  return c;
}
`
// cueva: luz de las claraboyas (difusa + mancha bajo el haz) y reflejo analítico del interior; aurora reflejada en las placas
const CUEVA = /* glsl */`
uniform vec4 uCla[3],uClD[3],uPis[2];uniform vec2 uCv;
// huellas de esquí: tres bajadas por pista, con la ondulación de las puertas
float huella(vec2 p,float dist){float h=0.,ap=smoothstep(170.,60.,dist);if(ap<=0.)return 0.;float w=.17+dist*.0035;for(int i=0;i<2;i++){vec2 d=uPis[i].zw-uPis[i].xy;float n=max(length(d),1.);d/=n;vec2 q=p-uPis[i].xy;float t=dot(q,d),l=q.y*d.x-q.x*d.y;if(t<-4.||t>n+8.||abs(l)>9.)continue;
  for(int j=0;j<3;j++){float k=float(j)-1.,x=l-sin(t*.22+k*.25)*(4.1+k*.9)*smoothstep(-6.,10.,t)*smoothstep(n+6.,n-8.,t)-k*.5;h=max(h,smoothstep(w,w*.35,abs(abs(x)-.4)));}}return h*ap;}
vec3 luzCl(vec3 P,vec3 N){vec3 s=vec3(0.);for(int i=0;i<3;i++){vec3 q=P-uCla[i].xyz,d=uClD[i].xyz;float r=uCla[i].w,l=length(q),t=dot(q,d);
  s+=vec3(.95,.9,.78)*r*r/(l*l+r*r*.7)*(.2+.8*max(-dot(N,q)/max(l,.1),0.))*.8;
  float e=length(q-d*t)/r;s+=vec3(2.3,1.72,1.08)*smoothstep(1.02,.66,e+(vn(P.xz*.9)-.5)*.16)*step(0.,t)*(.12+.88*max(-dot(N,d),0.));}return s;}
vec3 refCu(vec3 P,vec3 R,float ro){float f=vn3(R*6.+P*.13),g=vn3(R*15.+P*.2);vec3 c=mix(vec3(.008,.045,.1),vec3(.035,.27,.42),smoothstep(-.25,.75,R.y))*(.35+1.3*smoothstep(.35-ro*.3,.62+ro*.3,f*.7+g*.3));
  for(int i=0;i<3;i++){float t=(uCla[i].y+2.-P.y)/max(R.y,.02);vec2 h=P.xz+R.xz*t-uCla[i].xz;float r=uCla[i].w;c+=vec3(.75,1.25,1.3)*pow(smoothstep(r*(1.7+ro*4.),0.,length(h)),1.5)*(.55+.9*f)*exp(-max(t-60.,0.)*.03);}return c;}
// suelo de la cueva: el techo facetado, reflejado donde toca (celdas fijas en el mundo)
vec3 refSu(vec3 P,vec3 R,float ro){float t=9.5/max(R.y,.03);vec2 h=(P.xz+R.xz*t)*.2,i=floor(h),f=h-i;float a=9.,b=9.;vec2 id=i;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=g+h22(i+g)-f;float d=dot(q,q);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}
  float e=sqrt(b)-sqrt(a),w=fwidth(e)*1.5+.02+ro*.35,k=h21(id+3.),fa=smoothstep(95.,30.,t)*(1.-ro);k=mix(.45,k,fa*.8);
  vec3 c=mix(vec3(.008,.05,.12),vec3(.06,.4,.56),k*k)*(.55+.45*smoothstep(0.,w+.03,e))+vec3(.05,.3,.38)*smoothstep(w+.05,w,abs(e-.02))*fa*.28*step(.55,h21(id+9.));
  for(int j=0;j<3;j++){float u=(uCla[j].y+2.-P.y)/max(R.y,.03);float r=uCla[j].w;c+=vec3(.4,.85,.95)*smoothstep(r*(1.9+ro*3.),0.,length(P.xz+R.xz*u-uCla[j].xz))*exp(-max(u-50.,0.)*.04);}return c;}
vec3 aurR(vec3 R){float d=length(R.xz)+1e-3,e=R.y/d,q=atan(R.z,R.x);vec3 c=vec3(0.);
  for(int i=0;i<3;i++){vec3 k=i==0?vec3(-.6,2.6,.2):i==1?vec3(1.1,2.9,.36):vec3(2.7,2.4,.18);float u=mod(q-k.x+6.2832,6.2832)/k.y,v=(e-k.z)/.6,x=u*40.+float(i)*31.;float ry=vn(vec2(x*.9+uTime*.22,float(i)))*.6+vn(vec2(x*3.6-uTime*.4,float(i)+5.))*.4;
    float b=smoothstep(-.12,.08,v)*exp(-max(v,0.)*3.6)*smoothstep(0.,.06,u)*smoothstep(1.,.94,u)*(.25+1.7*ry*ry);c+=mix(vec3(.06,.95,.5),vec3(.8,.18,.62),smoothstep(.12,.55,v))*b;}
  return c*smoothstep(-.02,.06,R.y);}
// planos de fractura rectos dentro del hielo, solo a ratos
float plf(vec3 p,vec3 d,float u){float a=dot(p,d)+vn3(p*.7)*.35;return (smoothstep(.0,.05,fract(a))*smoothstep(.34,.05,fract(a)))*smoothstep(u-.12,u+.1,vn3(p*.33+d*20.));}
// hielo tallado: caras planas y limpias, planos de fractura dentro, canto claro y grietas encendidas
vec3 tallado(vec4 tx,vec3 tint,vec3 P,vec3 N,vec3 V,float ro,float ao,float sh,float em,float dist){
  vec3 T=refract(-V,N,.76),p1=P+T*.6,p2=P+T*2.3;float n2=vn3(p2*vec3(.27,.15,.27)+9.),lo=smoothstep(140.,20.,dist);
  float r0=max(dot(N,V),0.);r0=smoothstep(.12,.45,r0);float v1=plf(p1,vec3(.42,.31,-.36),.62)*lo*r0,v2=plf(p2,vec3(-.3,.22,.38),.58)*lo*r0,fr=smoothstep(.5,.98,em+(vn3(P*1.7)-.5)*.16),e0=min(em,.6);
  vec3 lz=luzCl(P,N)+uSunCol*max(dot(N,uSunDir),0.)*sh*.8;
  vec3 am=vec3(.10,.2,.33)*(1.1+.5*N.y)+vec3(.05,.12,.16)*(1.-abs(N.y));
  vec3 c=tint*(.42+.75*smoothstep(.25,.75,n2))*(am+lz*.62)*mix(.35,1.,ao);
  c+=tint*(tint*.6+.4)*e0*e0*(3.4+4.2*n2)*mix(.45,1.,ao);
  // escarcha: cristales finos en la cara y nieve posada en las repisas
  float ec=smoothstep(.5,.85,vn3(P*.8)*.55+tx.z*.75-.12)*.32*(1.-fr),re=smoothstep(.28,.62,N.y+(tx.z-.5)*.9)*(1.-fr);c=c*(.86+.42*(tx.w-.5)*2.+.14)+vec3(.3,.45,.52)*ec*(am*1.2+lz*.6+e0*.5);c=mix(c,vec3(.55,.66,.76)*(am*1.35+lz*.8)*mix(.4,1.,ao),re*.85);
  c+=(tint*.6+vec3(.1,.2,.24))*(v1*.5+v2*.4)*(am*1.6+lz*.5+e0*1.1);
  float nv=max(dot(N,V),0.),f=.045+.955*pow(1.-nv,5.);c=mix(c,refCu(P,reflect(-V,N),ro),f*.85);
  c*=1.-.45*smoothstep(0.,.35,fr)*smoothstep(.75,.35,fr);c+=vec3(.03,.42,.62)*fr*fr*1.3+vec3(.25,.95,1.)*pow(fr,4.)*3.+vec3(.7,.9,1.)*pow(fr,12.)*2.2;
  return c;}
`
const GL_V = /* glsl */`in vec4 aCol;in vec4 aMat;out vec3 vP,vN;out vec4 vC;out vec4 vM;
#ifdef INST
in vec4 aTint;flat out float vFd;
#endif
${s2l}
void main(){vec3 p=position,n=normal;vC=vec4(s2l(aCol.rgb),aCol.a);vM=aMat;
#ifdef INST
mat3 m=mat3(instanceMatrix);vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));p=(instanceMatrix*vec4(p,1.)).xyz;n=m*(n/s);vC.rgb*=aTint.y;vFd=aTint.w;
#endif
vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`
const GL_F = /* glsl */`
#ifdef INST
flat in float vFd;
#endif
in vec3 vP,vN;in vec4 vC;in vec4 vM;layout(location=0) out vec4 o;uniform sampler2DArray uDet;${LIGHT_PARS}${NOISE}${VIENTO}${HIELO}
#ifndef INST
${CUEVA}
#endif
void main(){
  #ifdef INST
  if(vFd<1.){float q=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(vFd>=0.?q>vFd:q<=-vFd)discard;}
  #endif
  vec3 Ng=normalize(vN),V=normalize(uCam-vP);float dist=length(uCam-vP),ice=vM.y,lod=smoothstep(170.,30.,dist);
  vec3 w=pow(abs(Ng),vec3(5.));w/=w.x+w.y+w.z;
  #ifndef INST
  if(abs(vM.w*255.-40.)<.5){vec4 a=tri(vP*.21,w,${DET.SNOW}.),r=tri(vP*.1,w,${DET.ROCK}.);vec2 e=((a.xy*2.-1.)*.05+(r.xy*2.-1.)*.05)*lod;vec3 N=normalize(Ng+vec3(0.,e.y,e.x)*w.x+vec3(e.x,0.,e.y)*w.y+vec3(e.x,e.y,0.)*w.z);o=vec4(fogIt(tallado(vec4(a.xyz,r.z+.12),vC.rgb,vP,N,V,vM.x,vC.a,shadow(vP,Ng),vM.z,dist),vP),1.);return;}
  #endif
  float br=vn3(vP*1.7)*.6+vn3(vP*.5)*.4;ice=smoothstep(.36,.64,ice+(br-.5)*.5*step(.02,ice)*step(ice,.98));
  float sh=shadow(vP,Ng);vec3 c=vec3(0.);
  if(ice<.995){
    vec4 a=tri(vP*.17,w,${DET.SNOW}.),b=tri(vP*.043+.4,w,${DET.SAND}.);
    vec2 e=(a.xy*2.-1.)*.55*lod+(b.xy*2.-1.)*.75;vec3 N=normalize(Ng+(vec3(0.,e.y,e.x)*w.x+vec3(e.x,0.,e.y)*w.y+vec3(e.x,e.y,0.)*w.z)*.62);
    vec3 alb=vC.rgb*(.8+.2*vn(vP.xz*.05))*(.86+.28*a.z);
    #ifndef INST
    if(Ng.y>.5){float hu=huella(vP.xz,dist);alb*=1.-vec3(.42,.32,.18)*hu;}
    #endif
    c=nieve(alb,vP,N,V,vC.a,sh,dist);float mn=min(vC.r,min(vC.g,vC.b));c+=max(vC.rgb-mn*.9,0.)*vM.z*1.5*mix(.5,1.,vC.a);
    #ifndef INST
    if(Ng.y>.6){float vt=ventisca(vP.xz,uTime)*smoothstep(150.,20.,dist)*.34;c=mix(c,vec3(.78,.84,.92)*(uSunCol*.34*sh+ambient(vec3(0.,1.,0.))),vt);}
    #endif
  }
  if(ice>.005){
    vec4 r=tri(vP*.12,w,${DET.ROCK}.),a=tri(vP*.3,w,${DET.SNOW}.);vec2 e=(r.xy*2.-1.)*.34*mix(.35,1.,lod)+(a.xy*2.-1.)*.1*lod;
    e*=1.-.94*smoothstep(.5,.6,vM.z);vec3 N=normalize(Ng+vec3(0.,e.y,e.x)*w.x+vec3(e.x,0.,e.y)*w.y+vec3(e.x,e.y,0.)*w.z);
    vec3 h=hielo(vC.rgb,vP,N,Ng,V,clamp(vM.x,.04,1.),vC.a,sh,vM.z);
    // escarcha en lo que mira arriba
    float es=smoothstep(.35,.8,Ng.y+(a.z-.5)*.8)*.45*step(.5,1.-vM.z);h=mix(h,nieve(vec3(.72,.8,.9),vP,N,V,vC.a,sh,99.),es);
    c=mix(c,h,ice);
  }
  o=vec4(fogIt(c,vP),1.);}`

// ---------- calzada: nieve prensada con roderas, placas de hielo que reflejan la aurora, chapa escarchada y hielo de cueva ----------
const RD_F = /* glsl */`in vec4 vR;in float vAo;in vec3 vP,vN;layout(location=0) out vec4 o;uniform sampler2DArray uDet;${LIGHT_PARS}${NOISE}${VIENTO}${HIELO}${CUEVA}
uniform vec3 uRC[6];uniform float uLen;
float la(float x,float c,float w,float a){return 1.-smoothstep(w-a,w+a,abs(x-c));}
float ln(float x,float c,float w){return la(x,c,w,fwidth(x)*.8);}
// rodera: x = surco (0..1), y = pendiente lateral
vec2 rod(float x,float w){float q=x/w,g=exp(-q*q);return vec2(g,2.*q*g);}
void main(){
  float lat=vR.x,s=vR.y,hw=vR.z,sf=floor((vR.w+50.)/100.),rl=vR.w-sf*100.,al=abs(lat),dist=length(uCam-vP),lodf=smoothstep(160.,40.,dist),near=smoothstep(55.,12.,dist);
  vec3 Ng=normalize(vN),N=Ng,V=normalize(uCam-vP);vec2 uv=vec2(lat,s);float fl=fwidth(lat)*.8+1e-4,fs=fwidth(s)*.8+1e-4;
  vec3 Fw=normalize(cross(Ng,vec3(0.,0.,1.))),Bt=normalize(dFdx(vP)*dFdy(s)-dFdy(vP)*dFdx(s));if(dot(Bt,Bt)<.5)Bt=Fw;Bt*=sign(dot(Bt,dFdx(vP))*dFdx(lat)+dot(Bt,dFdy(vP))*dFdy(lat)+1e-9);vec3 Bx=normalize(cross(Ng,Bt));float sh=shadow(vP,Ng);
  float cv=smoothstep(uCv.x-3.,uCv.x+7.,s)*smoothstep(uCv.y+3.,uCv.y-7.,s);
  float big=vn(uv*vec2(.22,.045))*.6+vn(uv*vec2(.6,.13)+9.)*.4;
  vec4 d2=texture(uDet,vec3(uv*.035,${DET.CONCRETE}.)),sn=texture(uDet,vec3(uv*.16,${DET.SNOW}.));
  // roderas: dos pares sobre la trazada y pasadas sueltas a los lados
  float x=lat-rl+.35*sin(s*.045)+.18*sin(s*.13+1.);vec2 ro1=rod(abs(x)-.92,.36),ro2=rod(abs(x-2.5-.5*sin(s*.031))-.86,.26)*smoothstep(.35,.6,vn(vec2(s*.022,4.))),ro3=rod(abs(x+2.7+.6*sin(s*.027+2.))-.86,.26)*smoothstep(.4,.62,vn(vec2(s*.026,11.)));
  float su=max(ro1.x,max(ro2.x,ro3.x)*.75),pe=ro1.y*sign(x)+ro2.y*sign(x-2.5-.5*sin(s*.031))*.7+ro3.y*sign(x+2.7+.6*sin(s*.027+2.))*.7;
  float tr=exp(-pow((lat-rl)/2.7,2.));
  // nieve suelta: banco en los bordes con frente irregular, lenguas hacia dentro, barrida en la trazada
  float bn=(vn(uv*vec2(.5,.16))-.5)*3.2+(vn(uv*vec2(1.7,.6)+5.)-.5)*1.1,bor=smoothstep(hw-2.5,hw+.9,al+bn);
  float lx=lat+2.2*vn(vec2(s*.045,3.))+s*.06;float len2=smoothstep(.62,.93,vn(vec2(lx*.95,s*.028)+3.)*.72+vn(vec2(lx*2.6,s*.09))*.28+(sn.z-.5)*.75)*(.35+.65*smoothstep(1.5,hw-1.,al));
  float nv=clamp(bor*.96+len2*(.6-.55*tr),0.,1.)*(1.-.5*su*(1.-bor));
  vec3 c;float vt=ventisca(vP.xz,uTime)*lodf*(1.-cv);
  if(sf>1.5&&sf<2.5){
    nv*=smoothstep(.0,1.,bor);
    vec2 e=(sn.xy*2.-1.)*.05*lodf;N=normalize(N+Bt*e.x+Bx*e.y-Bt*pe*.05*near);
    float sc=0.;for(int i=0;i<4;i++){float k=float(i);sc=max(sc,la(lat,(2.2+k*.9)*sin(s*(.021+k*.006)+k*2.1)+k*.4-.6,.028,fl)*smoothstep(.42,.6,vn(vec2(s*.05,k*7.))));}sc*=lodf;
    // hielo con fondo: burbujas y planos a dos profundidades
    vec3 T=refract(-V,N,.76);vec2 du=vec2(dot(T,Bt),dot(T,Bx))/max(-dot(T,Ng),.25),u1=uv+du*.35,u2=uv+du*1.3;
    float n2=vn(u2*vec2(.4,.16)+3.),v1=texture(uDet,vec3(u1*.085,${DET.WATER}.)).z,v2=texture(uDet,vec3(u2*.05+.4,${DET.WATER}.)).z,ma=smoothstep(.4,.62,vn(uv*vec2(.2,.07)+7.));
    vec3 t=mix(vec3(.014,.1,.18),vec3(.04,.21,.31),smoothstep(.2,.85,n2));
    vec3 Li=mix(uSunCol*max(dot(N,uSunDir),0.)*sh+ambient(N),vec3(.12,.24,.36)+luzCl(vP,Ng),cv)*mix(.5,1.,vAo);
    c=t*Li*1.5+vec3(.4,.62,.7)*(v1*.32*ma+v2*.12)*Li*lodf;
    // escarcha rayada en la trazada: se lee clara sobre el hielo oscuro
    float ra=vn(vec2(lat*7.,s*.09))*.6+vn(vec2(lat*17.,s*.16))*.4,fz=clamp(tr*smoothstep(.34,.75,ra)*.5+su*.5*smoothstep(.1,.5,ra+.12),0.,1.)*(.4+.6*lodf);c=mix(c,vec3(.44,.56,.64)*Li,fz*.62);
    float nvw=max(dot(N,V),0.),f=.04+.96*pow(1.-nvw,5.),rr=.05+.3*fz;vec3 R=reflect(-V,N);R.y=abs(R.y);
    vec3 rf=mix(envS(R,rr)*mix(.5,1.,sh)+aurR(R)*.75,refSu(vP,R,rr),cv);c+=rf*clamp((f*1.25+.05*cv)*(1.-.55*fz),0.,1.);
    vec3 H=normalize(uSunDir+V);c+=uSunCol*min(pow(max(dot(N,H),0.),220.)*3.,3.)*sh*(1.-cv);
    c=mix(c,vec3(.6,.74,.82)*Li,sc*.3);
    float gd=ln(al,hw-.45,.13);c=mix(c,uRC[2]*(Li*.55+vec3(.24)),gd*.9);
  } else if(sf>.5&&sf<1.5){
    // chapa clara escarchada: valor medio frío, flechas cálidas
    vec4 d1=texture(uDet,vec3(uv*.21,${DET.PANEL}.));vec3 a=uRC[5]*(.6+d1.z*.8);float ro=.42+.3*(d1.w-.5),me=.25,e=smoothstep(hw-1.25,hw-1.2,al),ch=step(fract((s+al)/1.8),.5);
    float gr=step(.5,fract(s*2.2)),fro=smoothstep(.42,.7,vn(uv*vec2(.7,.2)+4.)*.6+sn.z*.5)*(1.-.75*tr);a*=1.-.16*gr*lodf;ro+=.12*gr*lodf;a=mix(a,a*.55,tr*.45);a=mix(a,vec3(.55,.62,.7),fro*.55);me*=1.-fro;
    a=mix(a,mix(vec3(.035,.04,.055),uRC[2],ch),e);me=mix(me,0.,e);float ar=step(fract((s+al*.8)/7.),.28)*step(al,2.6);a=mix(a,uRC[2],ar*.94);me=mix(me,.0,ar);
    vec2 e2=(d1.xy*2.-1.)*lodf*.2;N=normalize(N+Bt*e2.x+Bx*e2.y);nv=max(len2*.55,smoothstep(.55,1.,bor)*.6)*(1.-.6*e);c=shade(a,N,V,clamp(ro,.05,1.),me,vAo,sh)+a*ambient(N)*.5*(1.-min(sh,1.))*vAo;
  } else {
    vec4 d1=texture(uDet,vec3(uv*.21,${DET.ASPHALT}.)),fi=texture(uDet,vec3(uv*vec2(.42,.3)+.3,${DET.SNOW}.));
    // nieve prensada, con el peinado de la pisanieves lejos de la trazada
    float pei=sin(lat*20.)*smoothstep(38.,14.,dist)*(1.-tr)*(1.-su)*smoothstep(.3,.6,vn(vec2(lat*.25,s*.02)+8.));
    vec3 a=uRC[0]*(.72+.4*big)*(.8+.4*fi.z)*(.84+.32*d2.z)*(1.+.07*pei);float ro=.6;
    // trazada: hielo pulido más oscuro, con estrías de neumático
    float st=vn(vec2(lat*5.5,s*.06))*.6+vn(vec2(lat*13.,s*.11))*.4,rub=smoothstep(.12,.75,tr)*smoothstep(.0,.5,st+.32)*.93;a=mix(a,uRC[1]*(.75+.5*big),rub);ro=mix(ro,.54,rub);
    a=mix(a,uRC[1]*vec3(.52,.62,.72),su*.78);ro=mix(ro,.46,su*.8);
    // placas de hielo: borde escarchado, vetas dentro y aurora encima
    float pm=vn(uv*vec2(.3,.085)+21.)*.6+vn(uv*vec2(1.1,.42)+3.)*.24+(sn.z-.5)*.7+.075,pl=smoothstep(.625,.655,pm)*(1.-smoothstep(.15,.6,nv)),pb=smoothstep(.585,.625,pm)*(1.-pl);
    a=mix(a,vec3(.62,.7,.78),pb*.55);vec3 T=refract(-V,Ng,.76);vec2 du=vec2(dot(T,Bt),dot(T,Bx))/max(-dot(T,Ng),.25);float vv=texture(uDet,vec3((uv+du*.4)*.11,${DET.WATER}.)).z;
    vec3 hp=mix(vec3(.03,.12,.2),vec3(.08,.27,.36),vn(uv*vec2(.5,.2)))+vec3(.3,.42,.48)*vv*.42*lodf*smoothstep(.35,.7,vn(uv*.35+11.));a=mix(a,hp,pl*.93);ro=mix(ro,.09,pl);
    float wear=smoothstep(.14,.42,vn(uv*vec2(3.,1.6))*.62+d1.z*.5);
    float ye=max(ln(lat,-hw+.42,.11),ln(lat,-hw+.80,.11)),wh=ln(lat,hw-.45,.14),lx2=max(ln(lat,-hw*.33,.09),ln(lat,hw*.33,.09))*step(fract(s/9.),.36);
    vec3 p=mix(uRC[2],uRC[3]*.8,wh);p=mix(p,vec3(.02,.13,.5),lx2);float pa=max(ye,max(wh,lx2)),s2=s>uLen*.5?s-uLen:s;
    if(abs(s2)<1.8&&al<hw){vec2 q=floor(vec2(lat/.9+40.,s2/.9+40.));p=mod(q.x+q.y,2.)<.5?vec3(.75):vec3(.02);pa=1.;nv*=.2;pl=0.;su*=.2;}
    for(int i=0;i<8;i++){float gs=-7.-float(i)*5.2+1.6,g2=(i%2==1?1.:-1.)*3.4;vec2 q=vec2(lat-g2,s2-gs);float bx=max(la(q.y,0.,.09,fs)*step(abs(q.x),1.25),max(la(q.x,1.25,.08,fl),la(q.x,-1.25,.08,fl))*step(-1.5,q.y)*step(q.y,.09));bx*=step(abs(s2),60.);p=mix(p,vec3(.02,.1,.42),bx);pa=max(pa,bx);}
    pa*=wear*.94;a=mix(a,p*(.86+.2*d2.z),pa);ro=mix(ro,.46,pa);nv*=1.-.6*pa;
    if(al>hw){float k=al-hw,kb=1.-smoothstep(.82,.88,k),ch=step(fract(s/2.4),.5);a=mix(uRC[0]*1.1*(.7+d1.z*.62),mix(uRC[4],uRC[3]*.8,ch)*(.75+.4*d2.z),kb);ro=mix(.66,.42,kb);pl=0.;su=0.;pe=0.;nv=mix(max(nv,.85),smoothstep(.42,.8,vn(uv*vec2(.8,.3))+(sn.z-.5))*.8,kb);}
    vec2 e=((d1.xy*2.-1.)*.16+(fi.xy*2.-1.)*.3)*lodf*(1.-nv)*(1.-pl*.93)*(1.-.75*rub);N=normalize(N+Bt*e.x+Bx*e.y-Bt*pe*.2*lodf*(1.-pl)*(1.-nv)+Bt*cos(lat*20.)*.1*abs(pei));c=shade(a,N,V,clamp(ro,.05,1.),0.,vAo,sh)+a*ambient(N)*.5*(1.-min(sh,1.))*vAo;
    if(pl>.01){vec3 R=reflect(-V,N);R.y=abs(R.y);float f=.05+.95*pow(1.-max(dot(N,V),0.),4.);c+=aurR(R)*f*2.1*pl*vAo;}
  }
  if(nv>.01){vec2 e=(sn.xy*2.-1.)*lodf*.34;float sm=smoothstep(.2,.55,nv+(sn.z-.5)*1.1),em=smoothstep(.0,.35,sm)*(1.-sm);vec3 nn=normalize(Ng+Bt*(e.x+sign(lat)*-em*.45)+Bx*e.y),al2=vec3(.58,.66,.76)*(.84+.3*sn.z);
    vec3 ns=nieve(al2,vP,nn,V,vAo,sh,dist);if(cv>0.)ns=mix(ns,al2*(vec3(.13,.25,.37)+luzCl(vP,nn))*mix(.5,1.,vAo),cv);c=mix(c,ns,sm*.95);}
  c=mix(c,vec3(.68,.75,.85)*(uSunCol*.3*sh+ambient(Ng)),vt*.42);
  o=vec4(fogIt(c,vP),1.);}`

// ---------- cielo: auroras, cola del cometa y estrellas bajo el horizonte ----------
const DIRV = 'gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*p,1.)).xyww;'
const AUR_V = `in vec4 aA;out vec4 vA;out vec3 vD;uniform float uTime;void main(){vA=aA;vec3 p=position;float t=uTime*.055,a=aA.x*9.+aA.z*4.;vec2 r=normalize(p.xz);float d=length(p.xz);d*=1.+.16*sin(a*.8+t*2.)+.07*sin(a*2.1-t*3.1);float q=atan(r.y,r.x)+.09*sin(a*1.3+t*1.7)+.03*sin(a*3.7-t*4.);p.xz=vec2(cos(q),sin(q))*d;vD=normalize(p);${DIRV}}`
const AUR_F = `in vec4 vA;in vec3 vD;out vec4 o;uniform float uTime;${NOISE}
void main(){float u=vA.x,v=vA.y,id=vA.z,t=uTime;float x=u*52.+id*31.;
  float r1=vn(vec2(x*1.1+t*.22,id)),r2=vn(vec2(x*4.7-t*.5,id+5.)),r3=vn(vec2(x*17.+t*.8,id+9.));float ray=r1*.55+r2*.3+r3*.15;
  float env=smoothstep(.22,.75,vn(vec2(u*7.+id*3.-t*.035,id+t*.02)));
  float top=.35+.65*r1;float b=smoothstep(0.,.035,v)*exp(-v*4.6/top)*(1.+2.2*exp(-v*24.));
  float al=b*(.3+1.25*ray*ray*1.6)*env*smoothstep(0.,.08,u)*smoothstep(1.,.92,u)*vA.w;
  vec3 g=vec3(.06,.95,.46),c=vec3(.08,.6,.95),m=vec3(.95,.16,.62),k=mix(g,c,smoothstep(.05,.3,v)*step(2.5,id)*.7);k=mix(k,m,smoothstep(.16,.6,v+(r1-.5)*.25));
  k=mix(k,vec3(.95,.25,.5),smoothstep(.03,.0,v)*.5);
  o=vec4(k*al*1.25*smoothstep(-.02,.09,vD.y),0.);}`
const COLA_V = `in vec2 aT;out vec2 vT;out vec3 vD;void main(){vT=aT;vec3 p=position;vD=normalize(p);${DIRV}}`
const COLA_F = `in vec2 vT;in vec3 vD;out vec4 o;uniform float uTime;${NOISE}
// vT.x: ángulo desde el punto de fuga (rad), vT.y: ángulo alrededor
void main(){float a=max(vT.x,.004),f=vT.y,l=1./tan(min(a,3.0)*.5),t=uTime*.05;
  float g=log(l+.3);float w=f+.05*sin(g*2.2-t*4.)+(vn(vec2(g*1.6-t*2.,2.))-.5)*.1;
  float s1=vn(vec2(w*9.,g*1.1-t*3.)),s2=vn(vec2(w*27.+3.,g*1.7-t*5.)),s3=vn(vec2(w*74.,g*2.3-t*7.));float st=s1*.5+s2*.32+s3*.18;
  float ion=exp(-pow((w-.16)/.2,2.)),pol=exp(-pow((w+.3)/.42,2.));
  float fade=smoothstep(2.5,.5,a)*smoothstep(.0,.05,a),nuc=exp(-a*5.);
  vec3 c=vec3(.16,.42,1.)*ion*(.25+1.9*st*st)+vec3(1.,.62,.36)*pol*(.18+1.1*st*st)*.62;
  c=c*fade*.95+vec3(.75,.85,1.)*nuc*.22*(ion+pol);
  o=vec4(c*smoothstep(-.12,.12,vD.y),0.);}`

/** claraboyas de la cueva: se rellenan en extra() con lo que trae el .o5 */
let CV: Record<string, THREE.IUniform> = {}
export const glacial: Theme = {
  atajo: { base: '#24364E', luz: '#FF8A1F', filo: '#7DE8FF' },
  ruina: { dentro: [.16,.34,.50], brasa: [.35,1.5,3.2] },
  mood: { sun: [0.3, 0.38, -1], sunCol: [2.5, 1.68, 1.02], ambUp: [0.44, 0.52, 0.68], ambHor: [0.41, 0.45, 0.58], ambDn: [0.27, 0.28, 0.42], fog: [0.1, 0.13, 0.31], fogSun: [1.35, 0.78, 0.46], fogP: [0.0016, -30, 0.012, 0.6], env: 0.95, exp: 0.92, sat: 1.12, con: 0.15, lift: [0.004, 0.006, 0.02], gain: [1, 0.995, 1], bloom: 0.06, vig: 0.28 },
  sky: { zen: [0.004, 0.007, 0.04], mid: [0.014, 0.022, 0.11], hor: [0.05, 0.08, 0.31], nad: [0.012, 0.01, 0.05], neb: [[0.02, 0.03, 0.16], [0.08, 0.05, 0.3], [0.02, 0.16, 0.3], [0.2, 0.12, 0.36]], nebAmt: 0.34, nebScale: 1.5, sunSize: 0.0024, sunCol: [3.4, 2.1, 1.1], stars: 0,
    planets: [
      { dir: [-1, 0.3, 0.12], r: 0.15, kind: 0, c: [[0.1, 0.34, 0.75], [0.24, 0.6, 1.0], [0.55, 0.85, 1.2], [0.2, 0.2, 0.85], [0.5, 0.35, 1.1]], tilt: -0.5, ring: { in: 1.4, out: 2.1, c: [[0.35, 0.5, 1.0], [0.6, 0.8, 1.2], [0.4, 0.35, 0.95]] }, spin: 0.003 },
      { dir: [0.9, 0.55, 0.55], r: 0.04, kind: 2, c: [[0.5, 0.52, 0.62], [0.78, 0.8, 0.88], [0, 0, 0], [0.5, 0.5, 0.6]], spin: 0.003 },
    ] },
  road: ['#9AAAC0', '#4B6382', '#FFA51F', '#F1F5FA', '#F0432A', '#8296AE'], wet: 0, water: ['#9FEFFF', '#2A9BD0', '#123A8A', '#F4FBFF'], pad: ['#FF8A1F', '#FFE14A'], macro: true, crowd: [],

  mats(e: Engine, v: WorldView) {
    const rc = { uRC: { value: glacial.road.map(h => new THREE.Vector3(...[1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }) as [number, number, number])) }, uLen: { value: v.tr.length } }
    CV = { uCla: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -1e4, 0, 1)) }, uClD: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -1, 0, 0)) }, uCv: { value: new THREE.Vector2(1e6, 1e6) }, uPis: { value: [0, 1].map(() => new THREE.Vector4(1e6, 1e6, 1e6 + 1, 1e6)) } }
    return { terrain: e.shader(GL_V, GL_F, CV), lejos: e.shader(GL_V, GL_F, CV), glinst: e.shader(GL_V, GL_F, {}, { defines: { INST: 1 } }), road: e.shader(M.ROAD_V, RD_F, { ...rc, ...CV }) }
  },

  extra(e: Engine, v: WorldView, w: World) {
    { const c = (w.meta.claras ?? []) as number[]; for (let i = 0; i < 3 && i * 8 < c.length; i++) { CV.uCla.value[i].fromArray(c, i * 8); CV.uClD.value[i].fromArray(c, i * 8 + 4) } if (w.meta.cueva) CV.uCv.value.fromArray(w.meta.cueva); const p = (w.meta.pistas ?? []) as number[]; for (let i = 0; i < 2 && i * 4 < p.length; i++) CV.uPis.value[i].fromArray(p, i * 4) }
    const add: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide }, sky = { ...add, depthTest: false }
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, ord: number, p: THREE.Object3D = v.group) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = ord; q.matrixAutoUpdate = false; p.add(q); v.own(g, m); return q }
    { // nivel de detalle por caja: las celdas del cometa son muy altas y su esfera engaña a la distancia
      for (const o of v.group.children) if (o.name.startsWith('road')) o.userData.off = true   // la losa ya da la misma sombra
      if (!e.q.tier) for (const o of v.group.children as THREE.Mesh[]) { if (o.name === 'frag') o.visible = false; if ((o as any).isInstancedMesh && (o.geometry.boundingSphere?.radius ?? 9) < 2.6) o.userData.off = true }
      const by = new Map(v.group.children.map(o => [o.name, o as THREE.Mesh])), P: [THREE.Mesh, THREE.Mesh, THREE.Box3][] = []; for (const [n, b] of by) if (n.endsWith('~1')) { const a = by.get(n.slice(0, -2)); if (a) { P.push([a, b, new THREE.Box3().setFromObject(a)]); e.addCaster(b, 's', true, false) } }
      const tx = v.group.children.filter(o => o.name.startsWith('txt')).map(o => ({ o, c: new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()) })), T2 = [48, 130, 220, 320][e.q.tier] ** 2; for (const t of tx) t.o.userData.off = true
      const gente = e.q.tier ? [] : v.group.children.filter(o => (o as THREE.Mesh).geometry?.attributes.aBody).map(o => ({ o, c: (o as THREE.Mesh).geometry.boundingSphere!.center }))
      const D = [13, 45, 95, 120][e.q.tier] ** 2, q = new THREE.Vector3(); v.update2.push((_t, _d, cam) => { for (let i = 0; i < P.length; i++) { const p = P[i], x = p[2].clampPoint(cam, q).distanceToSquared(cam) > D; p[0].visible = !x; p[1].visible = x } for (let i = 0; i < tx.length; i++) tx[i].o.visible = tx[i].c.distanceToSquared(cam) < T2; for (let i = 0; i < gente.length; i++) gente[i].o.visible = gente[i].c.distanceToSquared(cam) < 12500 })
    }
    const F32 = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n)
    { // auroras: cortinas que rodean el cielo
      const pos: number[] = [], aA: number[] = [], idx: number[] = [], N = e.q.tier ? 110 : 64, H = e.q.tier ? 9 : 5, cur: [number, number, number, number, number, number][] = [[-0.6, 2.6, 1, 0.2, 0.62, 1], [1.1, 2.9, 1.35, 0.42, 0.6, 0.8], [2.7, 2.2, 0.8, 0.16, 0.8, 1], [-2.6, 1.9, 1.7, 0.62, 0.5, 0.65], [0.2, 2.4, 0.62, 0.3, 0.5, 0.7]]
      cur.forEach(([a0, da, r, y0, h, k], id) => { const o = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= H; j++) { const u = i / N, t = (j / H) ** 1.5, a = a0 + da * u; pos.push(Math.cos(a) * r, y0 * r + t * h * r, Math.sin(a) * r); aA.push(u, t, id, k) } for (let i = 0; i < N; i++) for (let j = 0; j < H; j++) { const b = o + i * (H + 1) + j; idx.push(b, b + 1, b + H + 2, b, b + H + 2, b + H + 1) } })
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(pos, 3)); g.setAttribute('aA', F32(aA, 4)); g.setIndex(idx); mesh(g, e.shader(AUR_V, AUR_F, {}, sky), -94, v.sky.group)
    }
    { // cola del cometa: rayos que huyen de la estrella y convergen en el punto opuesto
      const ax = new THREE.Vector3(0.3, 0.38, -1).normalize().negate(); ax.y = 0.16; ax.normalize(); const up = new THREE.Vector3(0.12, 1, 0).addScaledVector(ax, -ax.dot(new THREE.Vector3(0.12, 1, 0))).normalize(), sd = new THREE.Vector3().crossVectors(ax, up), pos: number[] = [], aT: number[] = [], idx: number[] = [], N = 40, K = 20
      for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const a = 0.01 + (i / N) ** 1.4 * 2.5, f = (j / K * 2 - 1) * 1.35, p = ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a) * Math.cos(f)).addScaledVector(sd, Math.sin(a) * Math.sin(f)); pos.push(p.x, p.y, p.z); aT.push(a, f) }
      for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const b = i * (K + 1) + j; idx.push(b, b + 1, b + K + 2, b, b + K + 2, b + K + 1) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(pos, 3)); g.setAttribute('aT', F32(aT, 2)); g.setIndex(idx); mesh(g, e.shader(COLA_V, COLA_F, {}, sky), -96, v.sky.group)
    }
    let sd = 77; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 }
    { // estrellas por todo el cielo, también debajo: el cometa flota
      const n = 7500, pos: number[] = [], a: number[] = []; for (let i = 0; i < n; i++) { const y = R() * 2 - 1, t = R() * 6.283, q = Math.sqrt(1 - y * y); pos.push(Math.cos(t) * q, y, Math.sin(t) * q); a.push(0.3 + R() ** 8 * 6, R()) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(pos, 3)); g.setAttribute('a', F32(a, 2)); const m = e.shader(`in vec2 a;out vec3 vC;uniform float uTime;void main(){vec3 p=position;${DIRV}float tw=.75+.25*sin(uTime*(1.+a.y*2.)+a.y*90.);vC=mix(vec3(.7,.82,1.),vec3(1.,.85,.7),step(.75,a.y))*a.x*tw*smoothstep(.0,.07,abs(position.y+.03));gl_PointSize=1.5+min(a.x,2.5)*.9;}`, `in vec3 vC;out vec4 o;void main(){vec2 u=gl_PointCoord*2.-1.;o=vec4(vC*exp(-dot(u,u)*4.),0.);}`, {}, sky)
      const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = -98; v.sky.group.add(p); v.own(g, m)
    }
    { // nevada: copos en una caja que sigue a la cámara
      const n = Math.floor(2600 * Math.min(1, e.q.particles)), pos: number[] = [], a: number[] = []; for (let i = 0; i < n; i++) { pos.push(R(), R(), R()); a.push(R(), R()) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(pos, 3)); g.setAttribute('a', F32(a, 2)); const px = { value: 1 }, cub = { value: 1 }
      const m = e.shader(`in vec2 a;out vec4 vC;uniform float uTime,px,cub;uniform vec3 uCam,uSunCol,uAmbUp,uSunDir;const vec3 B=vec3(46.,26.,46.);void main(){vec3 q=position*B;float t=uTime;q.y-=t*(1.1+a.x*1.4);q.x+=t*2.6+sin(t*.9+a.y*40.)*.7;q.z+=t*1.7+cos(t*.7+a.x*40.)*.7;vec3 c=uCam;q=mod(q-c,B)-B*.5;vec3 w=q+c;vec4 vp=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*vp;float d=length(q);float f=smoothstep(22.,13.,d)*smoothstep(1.2,3.,d)*cub;gl_PointSize=min(px*(.034+.05*a.y*a.y)/max(-vp.z,.1),14.);float s=pow(max(dot(normalize(q),uSunDir),0.),4.);vC=vec4(uAmbUp*1.6+uSunCol*(.22+.9*s),f*(.55+.35*a.x));}`, `in vec4 vC;out vec4 o;void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);float a=vC.a*smoothstep(1.,.15,d);if(a<.01)discard;o=vec4(vC.rgb,a);}`, { px, cub }, { transparent: true, depthWrite: false })
      const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 12; v.group.add(p); v.own(g, m); const hx: THREE.Vector3[] = []
      const zc = v.tr.zones.filter(z => z.name === 'cueva'), s0 = zc[0].s0 + 20, s1 = zc[1].s1 - 18; for (let s = s0; s < s1; s += 12) { const q = v.tr.point(s, 0, 2); hx.push(new THREE.Vector3(q.x, q.y, q.z)) }
      v.update2.push((_t, dt, cam) => { px.value = e.h / (2 * Math.tan(e.cam.fov * Math.PI / 360)) * 2; let d = 1e9; for (let i = 0; i < hx.length; i++) d = Math.min(d, hx[i].distanceToSquared(cam)); const g2 = d < 190 ? 0 : 1; cub.value += (g2 - cub.value) * Math.min(1, dt * 5) })
    }
    { // géiseres, haces de sol en la cueva y bruma del abismo: un solo dibujado instanciado
      const P: number[] = [], D: number[] = [], K: number[] = [], ge = w.meta.geis ?? [], ra = w.meta.rayos ?? [], ni = w.meta.niebla ?? []
      const ng = Math.round(26 * Math.max(.5, Math.min(1, e.q.particles))); for (let i = 0; i < ge.length; i += 4) for (let j = 0; j < ng; j++) { P.push(ge[i], ge[i + 1], ge[i + 2], ge[i + 3]); D.push(R() * 2 - 1, R() * 2 - 1, j / ng, R()); K.push(0) }
      for (let i = 0; i < ni.length; i += 4) { P.push(ni[i], ni[i + 1], ni[i + 2], ni[i + 3]); D.push(R(), R(), R(), R()); K.push(2) }
      for (let i = 0; i < ra.length; i += 8) for (let j = 0; j < 3; j++) { P.push(ra[i] + (R() - .5) * 3, ra[i + 1], ra[i + 2] + (R() - .5) * 3, ra[i + 6]); D.push(ra[i + 3], ra[i + 4], ra[i + 5], ra[i + 7] * (.45 + R() * .5)); K.push(1) }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', F32([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(D), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(K), 1)); g.instanceCount = K.length
      const m = e.shader(`in vec4 iP,iD;in float iK;out vec2 vU;out vec3 vP;out vec4 vI;uniform float uTime;uniform vec3 uCam;
void main(){vec2 u=position.xy;vU=u;vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 p;
  if(iK<.5){float per=6.5,ph=fract(iP.x*.137),cy=fract(uTime/per+ph),l=fract(uTime*.42+iD.z);float bu=smoothstep(.0,.06,cy)*smoothstep(.62,.4,cy);float h=(1.-exp(-l*2.6))*(5.+11.*bu)*iP.w,r=(.5+l*3.1)*(.7+.5*bu)*iP.w;p=iP.xyz+vec3(iD.x*l*1.5+l*l*3.4,h,iD.y*l*1.5+l*l*2.4)*vec3(iP.w,1.,iP.w);p+=(X*u.x+Y*u.y)*r;vI=vec4(smoothstep(0.,.08,l)*smoothstep(1.,.45,l)*(.16+.5*bu),iD.w*50.+floor(uTime*.42+iD.z)*7.,l,0.);}
  else if(iK<1.5){vec3 d=normalize(iD.xyz),v=normalize(iP.xyz+d*iP.w*.5-uCam),s=normalize(cross(d,v));float t=u.y*.5+.5;p=iP.xyz+d*iP.w*t+s*u.x*iD.w*(.7+.7*t);vI=vec4(1.-abs(dot(d,v))*.6,iP.x+iD.w*9.,t,1.);}
  else{p=iP.xyz+vec3(sin(uTime*.05+iD.x*6.)*7.,0.,cos(uTime*.04+iD.y*6.)*7.)+X*u.x*iP.w+normalize(vec3(Y.x*.4,1.,Y.z*.4))*u.y*iP.w*.42;float d=length(iP.xyz-uCam);vI=vec4(.2*smoothstep(18.,70.,d),iD.z*40.,0.,2.);}
  vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `in vec2 vU;in vec3 vP;in vec4 vI;layout(location=0) out vec4 o;${LIGHT_PARS}${NOISE}
void main(){float a;vec3 c;float r=length(vU);
  if(vI.w<.5){float n=vn(vU*1.6+vI.y)*.6+vn(vU*3.7+vI.y*1.7-uTime*.3)*.4;a=smoothstep(1.,.25,r+(n-.5)*.9)*vI.x;float s=pow(max(dot(normalize(vP-uCam),uSunDir),0.),3.);c=vec3(.85,.9,1.)*(uAmbUp*1.25+uSunCol*(.2+.55*s+.12*vU.y));}
  else if(vI.w<1.5){float n=vn(vec2(vU.x*3.5+vI.y,vI.z*.7+uTime*.06)),d2=vn(vec2(vU.x*11.+vI.y,uTime*.1));a=smoothstep(1.,.1,abs(vU.x))*smoothstep(0.,.1,vI.z)*smoothstep(1.,.25,vI.z)*(.35+.9*n*d2*1.6)*vI.x*.3;a*=smoothstep(2.,9.,length(vP-uCam));c=uSunCol*.5+vec3(.12,.3,.36);}
  else{float n=vn(vU*vec2(1.7,1.1)+vI.y+uTime*.02)*.6+vn(vU*3.4+vI.y*2.)*.4;a=smoothstep(1.,.15,r+(n-.5)*.7)*vI.x;c=vec3(.16,.2,.62)+vec3(.05,.35,.4)*n;}
  if(a<.004)discard;o=vec4(fogIt(c,vP),a);}`, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide })
      mesh(g, m, 8)
    }
  },
}
