import { LIGHT_PARS, NOISE, s2l } from './shaders'
import { DET } from './textures'
const VSTD = (ins: string, body: string) => /* glsl */`${ins}
out vec3 vP,vN;uniform float uTime;
void main(){vec3 p=position,n=normal;vec4 w=modelMatrix*vec4(p,1.);vec3 wn=normalize(mat3(modelMatrix)*n);${body}
vP=w.xyz;vN=wn;gl_Position=projectionMatrix*viewMatrix*w;}`
const FHEAD = /* glsl */`in vec3 vP,vN;layout(location=0) out vec4 o;uniform sampler2DArray uDet;${LIGHT_PARS}${NOISE}${s2l}`

export const ROAD_V = VSTD('in vec4 aRoad;in vec4 aCol;out vec4 vR;out float vAo;', 'vR=aRoad;vAo=aCol.a;')
export const ROAD_F = /* glsl */`in vec4 vR;in float vAo;${FHEAD}
uniform vec3 uRC[6];   // asfalto, goma, línea A, línea B, bordillo A, bordillo B
uniform float uLen,uWet;
float ln(float x,float c,float w){float a=fwidth(x)*.8;return 1.-smoothstep(w-a,w+a,abs(x-c));}
void main(){
  float lat=vR.x,s=vR.y,hw=vR.z,sf=floor((vR.w+50.)/100.),rl=vR.w-sf*100.;
  vec3 N=normalize(vN),V=normalize(uCam-vP);float al=abs(lat);
  vec2 uv=vec2(lat,s);
  float dist=length(uCam-vP),lodf=smoothstep(160.,40.,dist);
  vec4 d1=texture(uDet,vec3(uv*.21,sf<.5?${DET.ASPHALT}.:sf<1.5?${DET.PANEL}.:sf<2.5?${DET.SNOW}.:${DET.PAINT}.)),d2=texture(uDet,vec3(uv*.035,${DET.CONCRETE}.));
  if(sf<.5||sf>3.5){vec4 dn=texture(uDet,vec3(uv.yx*.63+.37,${DET.ASPHALT}.));d1=mix(vec4(d1.xy*.35+.325,d1.zw),dn,.72);}
  float big=vn(uv*vec2(.22,.045))*.6+vn(uv*vec2(.6,.13)+9.)*.4;
  float ro=.62,me=0.;vec3 c=uRC[0]*(.78+.44*big);c*=mix(1.,d1.z*2.1,.8);c*=.8+.4*d2.z;
  vec3 T=normalize(dFdx(vP)*dFdy(lat)-dFdy(vP)*dFdx(lat));
  float gl=0.;vec3 em=vec3(0.);
  if(sf<.5||sf>3.5){
    // parches de reasfaltado y juntas selladas
    vec2 pc=vec2(floor(lat/3.1+.5),floor(s/14.));float ph=h21(pc);c*=.93+.14*ph;ro+=.07*(ph-.5);
    float jn=max(ln(fract(s/14.)*14.,.0,.045),ln(fract(lat/3.1+.5)*3.1,.0,.03))*lodf*.55;jn*=.6+.4*vn(uv*2.);c=mix(c,vec3(.018),jn*.8);ro=mix(ro,.32,jn);
    // goma en la trazada: estrías a lo largo
    float g=exp(-pow((lat-rl)/2.6,2.));float st=vn(vec2(lat*5.5,s*.06))*.6+vn(vec2(lat*13.,s*.11))*.4;float rub=g*smoothstep(.25,.8,st+g*.25)*.75;
    float sk=smoothstep(.72,.8,vn(vec2(lat*2.6+sin(s*.05)*2.,s*.022)))*smoothstep(.4,.7,vn(vec2(lat*.4,s*.03)+31.))*.6;
    rub=max(rub,sk);c=mix(c,uRC[1],rub);ro=mix(ro,.44,rub*.8);
    // pintura
    float wear=smoothstep(.14,.42,vn(uv*vec2(3.,1.6))*.62+d1.z*.5);
    float ye=max(ln(lat,-hw+.42,.11),ln(lat,-hw+.80,.11)),wh=ln(lat,hw-.45,.14);
    float ds=step(fract(s/9.),.36);float la=max(ln(lat,-hw*.33,.075),ln(lat,hw*.33,.075))*ds*.85;
    vec3 pc2=c;float pa=0.;pc2=uRC[2];pa=ye;pc2=mix(pc2,uRC[3],max(wh,la));pa=max(pa,max(wh,la));
    // meta: damero y parrilla
    float ss2=s>uLen*.5?s-uLen:s;
    if(abs(ss2)<1.8&&al<hw){vec2 q=floor(vec2(lat/.9+40.,ss2/.9+40.));pc2=mod(q.x+q.y,2.)<.5?vec3(.86,.84,.78):vec3(.02);pa=1.;}
    for(int i=0;i<8;i++){float gs=-7.-float(i)*5.2+1.6,gl2=(i%2==1?1.:-1.)*3.4;vec2 q=vec2(lat-gl2,ss2-gs);float bx=max(ln(q.y,0.,.09)*step(abs(q.x),1.25),max(ln(q.x,1.25,.08),ln(q.x,-1.25,.08))*step(-1.5,q.y)*step(q.y,.09))*step(abs(ss2),70.);pc2=mix(pc2,vec3(.86,.84,.78),bx);pa=max(pa,bx);}
    pa*=wear*.94;c=mix(c,pc2*(.86+.2*d2.z),pa);ro=mix(ro,.46,pa);
  } else if(sf<1.5){ // metal de rampa
    c=uRC[5]*(.5+d1.z*.9);ro=.36+.3*(d1.w-.5);me=.85;float e=smoothstep(hw-1.25,hw-1.2,al);float ch=step(fract((s+al)/1.8),.5);c=mix(c,mix(vec3(.02),uRC[2],ch),e);me=mix(me,0.,e);
    float ar=step(fract((s+al*.8)/7.),.28)*step(al,2.6);c=mix(c,uRC[2],ar*.85);me=mix(me,.1,ar);
    float gr=step(.5,fract(s*2.2));N=normalize(N+T*0.);ro+=.12*gr*lodf;c*=1.-.18*gr*lodf;
  } else if(sf<2.5){ // hielo
    float cr=smoothstep(.05,.0,abs(vn(uv*.55)-.5))*.5+smoothstep(.04,.0,abs(vn(uv*1.3+5.)-.5))*.35;float sn=smoothstep(.45,.75,big+.25*smoothstep(hw-3.,hw,al));
    c=mix(uRC[4]*(.7+.5*vn(uv*.12)),vec3(.85,.95,1.),cr*.7);c=mix(c,vec3(.82,.88,.95),sn);ro=mix(.1,.55,sn);
    c=mix(c,uRC[2],max(ln(al,hw-.45,.12),0.)*.8);
  } else { // vidrio
    vec2 gq=abs(fract(uv/vec2(2.,4.))-.5);float gd=max(smoothstep(.475,.49,gq.x),smoothstep(.485,.495,gq.y));c=vec3(.015,.02,.045);ro=.07;me=.2;em=uRC[4]*gd*1.3;em+=uRC[2]*ln(al,hw-.4,.16)*5.;
    float pu=smoothstep(.0,.06,fract(s/24.-uTime*1.4))*smoothstep(.16,.06,fract(s/24.-uTime*1.4));em+=uRC[3]*pu*gd*3.;
  }
  // arcén: bordillo rojiblanco y pintura
  if(al>hw){
    float k=al-hw,kw=.85;vec3 ap=uRC[0]*1.12*(.7+d1.z*.62)*(.85+.3*big);
    if(sf>.5&&sf<1.5)ap=c;if(sf>1.5&&sf<2.5)ap=vec3(.78,.86,.95);
    float kb=1.-smoothstep(kw-.03,kw+.03,k);float ch=step(fract(s/2.4),.5);vec3 kc=mix(uRC[4],uRC[3],ch);kc*=.75+.4*d2.z;c=mix(ap,kc,kb*(sf>1.5&&sf<3.5?0.:1.));ro=mix(.66,.42,kb);
    // chevrones pintados en la escapatoria ancha
    float ex=step(kw+.35,k)*step(fract((s+k*1.1)/6.),.22);if(sf<.5)c=mix(c,uRC[5]*(.8+.3*d2.z),ex*.6*smoothstep(.2,.4,d2.z+vn(uv)*.2));em=vec3(0.);me=0.;
  }
  vec2 n2=(d1.xy*2.-1.)*lodf;vec3 B=normalize(cross(N,vec3(0.,0.,1.)));vec3 bx=normalize(cross(N,B));N=normalize(N+(B*n2.x+bx*n2.y)*(sf<.5?.42:.2));
  ro=mix(ro,.07,uWet*smoothstep(.45,.7,big+.1));
  float sh=shadow(vP,normalize(vN));
  vec3 r=shade(c,N,V,clamp(ro,.05,1.),me,vAo,sh)+em;o=vec4(fogIt(r,vP),1.);
}`

export const WATER_V = VSTD('in vec2 aW;out vec2 vW;', 'vW=aW;w.y+=(sin(w.x*.21+uTime*1.1)+sin(w.z*.27-uTime*.9))*.035*smoothstep(0.,1.5,aW.x);')
export const WATER_F = /* glsl */`in vec2 vW;${FHEAD}
uniform vec3 uWC[4]; // orilla, medio, fondo, espuma
uniform vec2 uFlow;
void main(){
  vec3 V=normalize(uCam-vP);float dep=max(vW.x,0.),riv=vW.y;vec2 u=vP.xz;float dist=length(uCam-vP);
  vec2 fl=uFlow*riv*uTime*4.5;
  vec4 a=texture(uDet,vec3((u-fl)*.055+vec2(uTime*.012,uTime*.008),14.)),b=texture(uDet,vec3((u-fl*1.1)*.13-vec2(uTime*.021,-uTime*.017),14.)),c0=texture(uDet,vec3((u-fl*.9)*.021+vec2(-uTime*.004,uTime*.006),14.));
  vec2 n=(a.xy*2.-1.)*.55+(b.xy*2.-1.)*.4+(c0.xy*2.-1.)*.5;float fall=1./(1.+dist*.012);vec3 N=normalize(vec3(-n.x*.34*fall,1.,-n.y*.34*fall));
  float nv=max(dot(N,V),0.),fr=.02+.98*pow(1.-nv,5.);
  vec3 body=mix(uWC[0],uWC[1],smoothstep(.1,1.5,dep));body=mix(body,uWC[2],smoothstep(1.2,4.2,dep));
  // cáusticas en la zona clara
  float ca=(a.z+b.z)*smoothstep(2.6,.2,dep)*smoothstep(.0,.25,dep);
  float sh=shadow(vP,vec3(0.,1.,0.));
  vec3 L=uSunCol*max(uSunDir.y,0.)*sh+ambient(vec3(0.,1.,0.))*1.1;
  vec3 col=body*L*.9+uWC[0]*ca*.55*L;
  // dispersión en crestas
  col+=uWC[0]*uSunCol*pow(max(dot(-V,uSunDir)*.5+.5,0.),3.)*max(n.x+n.y,0.)*.35*sh;
  vec3 R=reflect(-V,N);R.y=abs(R.y);col=mix(col,envS(R,.03),fr*.85);
  vec3 H=normalize(uSunDir+V);float sp=pow(max(dot(N,H),0.),420.)*18.+pow(max(dot(N,H),0.),90.)*.7;col+=uSunCol*sp*sh*.6;
  // espuma: orilla que respira + estelas del río
  float nz=vn(u*1.3+vec2(uTime*.12,0.))*.55+vn(u*3.1-uTime*.1)*.45;
  float wv=sin(dep*5.2+uTime*1.1+vn(u*.25)*5.)*.5+.5;float f=smoothstep(.55,.0,dep+nz*.45-.2)+wv*smoothstep(1.4,.15,dep)*smoothstep(.45,.68,nz)*.85;
  float rf=riv*smoothstep(.52,.74,vn((u-fl)*vec2(1.1))*.5+vn((u-fl)*2.7)*.5+riv*.14);f=clamp(max(f,rf),0.,1.);
  col=mix(col,uWC[3]*L*.92,f*.88);
  o=vec4(fogIt(col,vP),1.);
}`

export const FALL_V = VSTD('in vec4 aF;out vec4 vF;', 'vF=aF;w.xyz+=wn*sin(aF.x*19.+uTime*5.-aF.y*30.)*.16*aF.y;')
export const FALL_F = /* glsl */`in vec4 vF;${FHEAD}uniform vec3 uWC[4];
void main(){
  float u=vF.x*vF.z,t=vF.y,y=t*vF.w;float v=y-uTime*(13.+t*10.);
  float a=vn(vec2(u*1.5+sin(y*.12)*.6,v*.16)),b=vn(vec2(u*4.2,v*.34)+7.),c=vn(vec2(u*9.,v*.8)+3.);float s=a*.5+b*.32+c*.18;
  float ed=smoothstep(0.,.14,vF.x+.07*(b-.5))*smoothstep(1.,.86,vF.x-.07*(b-.5));
  float foam=smoothstep(.36,.66,s+t*.24+smoothstep(.07,.0,t)*.1);
  float al=ed*mix(.94,smoothstep(.3+t*.3,.62+t*.2,s),smoothstep(.12,.75,t))*(1.-smoothstep(.62,1.,t));
  vec3 N=normalize(vN+vec3((b-.5)*.8,0.,(c-.5)*.8));float sh=shadow(vP,N);vec3 L=uSunCol*(.35+.65*max(dot(N,uSunDir),0.))*sh+ambient(N)*1.35;
  vec3 col=mix(mix(uWC[1],uWC[0],.5+.5*b),uWC[3],foam)*L;
  o=vec4(fogIt(col,vP),al);
}`
export const FENCE_V = VSTD('in vec2 aUv;out vec2 vU;', 'vU=aUv;')
export const FENCE_F = /* glsl */`in vec2 vU;${FHEAD}
void main(){vec2 q=vU*vec2(7.,7.);vec2 r=vec2(q.x+q.y,q.x-q.y)*.7;vec2 f=abs(fract(r)-.5),w=fwidth(r);float px=max(w.x,w.y);
  vec2 l=smoothstep(.5-.055-w*1.,vec2(.5-.055)+w*.6,f);float a=max(l.x,l.y);float av=.17;a=mix(a,av,smoothstep(.35,1.1,px));if(a<.03)discard;
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 V=normalize(uCam-vP);vec3 c=shade(vec3(.55,.55,.56),N,V,.4,.8,1.,shadow(vP,N));o=vec4(fogIt(c,vP),a*.85);}`
export const DECAL_V = VSTD('in vec3 aDec;in vec4 aCol;out vec3 vD;out float vAo;', 'vD=aDec;vAo=aCol.a;w.xyz+=wn*.006;')
export const DECAL_F = /* glsl */`in vec3 vD;in float vAo;${FHEAD}uniform sampler2D uAtlas;
void main(){float id=floor(vD.z+.5);vec2 g=vec2(mod(id,4.),floor(id/4.));vec2 u=(g+clamp(vD.xy*vec2(1.,-1.)+vec2(0.,1.),.004,.996))/vec2(4.,4.);
  vec4 t=textureGrad(uAtlas,u,dFdx(vD.xy)*.25,dFdy(vD.xy)*.25);if(t.a<.35)discard;vec3 N=normalize(vN),V=normalize(uCam-vP);
  vec3 c=shade(s2l(t.rgb),N,V,.45,0.,vAo,shadow(vP,N));o=vec4(fogIt(c,vP),1.);}`
export const PAD_V = VSTD('in vec4 aPad;out vec4 vA;', 'vA=aPad;w.xyz+=wn*.02;')
export const PAD_F = /* glsl */`in vec4 vA;${FHEAD}uniform vec3 uPC[2];
void main(){vec2 u=vec2(vA.x*2.-1.,vA.y*vA.z);float e=min(min(vA.x,1.-vA.x)*vA.w,min(vA.y,1.-vA.y)*vA.z);
  float ch=fract((u.y-abs(u.x)*1.5)/2.2-uTime*2.4);float c=smoothstep(.0,.05,ch)*smoothstep(.55,.42,ch);float wv=fract(u.y/vA.z-uTime*1.3);float g=pow(1.-abs(wv-.5)*2.,3.);
  float bd=smoothstep(.16,.1,e);float fl=.75+.25*sin(uTime*18.+vP.x);vec3 col=mix(uPC[0]*.08,uPC[0]*(2.6+g*3.5)*fl,c*smoothstep(.12,.2,e))+uPC[1]*bd*4.;
  col+=uPC[1]*g*.5;o=vec4(fogIt(col,vP),1.);}`
export const CROWD_V = /* glsl */`in vec3 aBody;in vec4 iPos;out vec3 vP,vN;out vec3 vC;uniform float uTime,uCheer;${NOISE}${s2l}
uniform vec3 uPal[8];
void main(){vec3 p=position,n=normal;float id=float(gl_InstanceID),h=h11(id*1.37+iPos.x),h2=h11(id*3.1+iPos.z),h3=h11(id*7.7);
  float wv=pow(max(sin(uTime*1.35-iPos.x*.045-iPos.z*.045),0.),10.);float en=clamp(uCheer*step(.25,h)+wv,0.,1.);float t=uTime*(5.5+h*4.)+h*6.28;
  float j=abs(sin(t))*(.08+.26*en);float up=mix(step(.72,h2)*.8,1.,en);
  if(aBody.x>.5){float sd=sign(p.x);vec3 q=p-vec3(sd*.17,.62,0.);float a=mix(-.35,2.5+.35*sin(t+sd),up)*sd;q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy;p=q+vec3(sd*.17,.62,0.);}
  p.x+=sin(t*.5)*.05*p.y;p*=vec3(.95+.2*h3,.88+.26*h,.95);p.y+=j;
  float c=cos(iPos.w),s=sin(iPos.w);p.xz=mat2(c,-s,s,c)*p.xz;n.xz=mat2(c,-s,s,c)*n.xz;
  vec3 sk=mix(vec3(.95,.72,.52),mix(vec3(.42,.25,.16),vec3(.45,.8,.55),step(.8,h3)),step(.45,h2));vC=aBody.y>.5?s2l(sk):uPal[int((h2<.62?h21(floor(iPos.xz/7.5)+.5):h)*7.99)];if(aBody.y>1.5)vC=uPal[int(h2*7.99)];vC*=.75+.5*h3;vC*=mix(.45,1.,smoothstep(0.,.7,position.y));
  vP=p+iPos.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const CROWD_F = /* glsl */`in vec3 vC;${FHEAD}void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float sh=shadow(vP,vec3(0.,1.,0.));vec3 c=vC*(uSunCol*(max(dot(N,uSunDir),0.)*.8+.12)*sh+ambient(N));o=vec4(fogIt(c,vP),1.);}`
/** Público con forma (gama media y alta). aBody = [pieza, parámetro, lado]; todo el azar sale de la posición del asiento, así cada persona es la misma en los tres niveles */
export const GENTE_V = /* glsl */`in vec3 aBody;in vec4 iPos;out vec3 vP,vN,vH;out vec3 vC;out vec2 vB;flat out vec4 vK;flat out vec3 vT;flat out float vFd;uniform float uTime,uCheer;uniform vec3 uCam;${NOISE}${s2l}
uniform vec3 uPal[8];uniform vec4 uLod; // entra desde, entra hasta, sale desde, sale hasta (m)
vec3 rz(vec3 q,float a){float c=cos(a),s=sin(a);return vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z);}
vec3 rx(vec3 q,float a){float c=cos(a),s=sin(a);return vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);}
void main(){vec3 p=position,n=normal;vec2 sd0=iPos.xz;
  float h=h21(sd0*1.37),h2=h21(sd0.yx*2.11+3.7),h3=h21(sd0*3.3+iPos.y),h4=h21(sd0.yx*.93+11.);
  float dc=distance(uCam,iPos.xyz);float fi=smoothstep(uLod.x,uLod.y,dc),fo=1.-smoothstep(uLod.z,uLod.w,dc);vFd=fi<1.?fi-1.:fo;
  if(fi<=0.||fo<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  // peñas: manchas de un mismo color con el borde deshilachado
  vec2 z=floor((sd0+(vec2(h2,h3)-.5)*3.2)/7.5);float zh=h21(z+.5);int tm=int(zh*7.99),own=int(h*7.99);bool fan=h4<.62;int ci=fan?tm:own;
  bool ali=h3>.8;float kid=step(.88,h2)*.24;
  vec3 sk=ali?(h4<.33?vec3(.45,.8,.5):h4<.66?vec3(.62,.5,.88):vec3(.42,.72,.86)):h2<.3?vec3(.96,.76,.6):h2<.55?vec3(.85,.6,.42):h2<.78?vec3(.6,.38,.25):vec3(.36,.22,.15);sk=s2l(sk);
  float wv=pow(max(sin(uTime*1.35-iPos.x*.045-iPos.z*.045),0.),10.);float en=clamp(uCheer*step(.25,h)+wv,0.,1.);float ph=h*6.283+h4*17.,t=uTime*(5.5+h*4.)+ph;
  // ánimo: 0 sentado mirando, 1 aplaude, 2 brazos en alto
  float mood=fract(h2*7.31+floor(uTime*.11+h3*5.)*.37);float alto=max(smoothstep(.66,.72,mood),en),apl=smoothstep(.36,.42,mood)*(1.-alto);
  float j=abs(sin(t))*(.015+.27*max(en,alto*.3)*step(.2,h4)+.025*apl);
  // brazos: cuelgan de y=.6; hombro y codo
  if(aBody.x>.5&&aBody.x<1.5){float s=aBody.z;vec3 sh=vec3(s*.185,.605,0.),el=vec3(s*.2,.375,0.);float cl=sin(uTime*(9.+h*3.)+ph);
    float codo=mix(mix(-.75,-1.75,apl),-.25-.3*(.5+.5*sin(t*1.3+s)),alto),hx=mix(mix(-.32,-.7,apl),-.12,alto),hz=s*mix(.12,2.62+.3*sin(t+s*(.6+h3)),alto);
    if(aBody.y>.5){p=rx(p-el,codo)+el;n=rx(n,codo);float gz=s*mix(.4,.5+.28*cl,apl)*(1.-alto),c=cos(gz),q=sin(gz);p-=el;p.xz=vec2(c*p.x-q*p.z,q*p.x+c*p.z);p+=el;n.xz=vec2(c*n.x-q*n.z,q*n.x+c*n.z);}
    p=rx(p-sh,hx);n=rx(n,hx);p=rz(p,hz)+sh;n=rz(n,hz);}
  bool cab=aBody.x>1.5&&aBody.x<2.5;vH=vec3(0.);vB=vec2(position.x,position.y);
  // antenas u orejas: solo algunos marcianos
  if(aBody.x>2.5){if(!ali||h4<.33)p=vec3(0.,.8,0.);else p.x+=.03*sin(t*.7+aBody.z)*step(1.1,position.y);}
  if(cab){vH=(position-vec3(0.,.835,.01));float g=(h-.5)*.9+.35*sin(uTime*(.35+h*.4)+ph);vec3 q=p-vec3(0.,.7,0.);q*=ali?vec3(1.12,1.06,1.1):vec3(1.);float c=cos(g),s=sin(g);q.xz=mat2(c,-s,s,c)*q.xz;n.xz=mat2(c,-s,s,c)*n.xz;p=q+vec3(0.,.7,0.);}
  float an=.92+.24*h3;p.x+=sin(t*.5)*.05*p.y;p*=vec3(an,.94+.26*h-kid,an)*(1.-kid*.5);if(aBody.x>1.5)p.y-=0.;p.y+=j;
  float c=cos(iPos.w+(h4-.5)*.4),s=sin(iPos.w+(h4-.5)*.4);n.xz=mat2(c,-s,s,c)*n.xz;if(uLod.w>1e6){vec2 v=normalize(uCam.xz-iPos.xz);c=v.y;s=v.x;}p.xz=mat2(c,-s,s,c)*p.xz;
  vec3 ropa=uPal[ci]*(.72+.4*h3),pant=mix(s2l(vec3(.17,.19,.32)),s2l(vec3(.5,.42,.36)),step(.6,h));
  bool manga=h<.55; // manga corta: antebrazo de piel
  vC=aBody.x<.5?(aBody.y>.5?ropa:pant):aBody.x<1.5?(aBody.y>1.5||(aBody.y>.5&&manga)?sk:ropa):sk;
  vT=h4<.45?uPal[fan?tm:int(h2*7.99)]*.9:s2l(h2<.35?vec3(.16,.1,.09):h2<.6?vec3(.42,.24,.13):h2<.8?vec3(.86,.62,.3):vec3(.8,.32,.16));
  vK=vec4(cab?1.:aBody.x<.5&&aBody.y>.5?2.:0.,h4<.45?1.:ali?2.:0.,h*.999,max(en,alto));
  vC*=mix(.42,1.,smoothstep(-.05,.62,position.y));if(uLod.w>1e6)vC*=.85;if(aBody.x<.5)vC*=mix(1.,.7,smoothstep(.6,.7,position.y));
  vP=p+iPos.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const GENTE_F = /* glsl */`in vec3 vC,vH;in vec2 vB;flat in vec4 vK;flat in vec3 vT;flat in float vFd;${FHEAD}
float el(vec2 p,vec2 r,float w){float d=length(p/r);return 1.-smoothstep(1.-w,1.+w,d);}
void main(){if(vFd<1.){float q=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(vFd>=0.?q>vFd:q<=-vFd)discard;}
  vec3 N=normalize(vN),V=normalize(uCam-vP),c=vC;
  if(vK.x>1.5){ // ropa: lisa, rayas o dorsal
    vec2 u=vB;float w=fwidth(u.y)*6.;vec3 k=dot(c,vec3(.3,.6,.1))>.35?c*.35:mix(c,vec3(.82,.78,.7),.8);
    if(vK.z<.3)c=mix(c,k,smoothstep(-w,w,sin(u.y*52.))*.8*(1.-smoothstep(1.,3.,w)));else if(vK.z<.5)c=mix(c,k,smoothstep(.09,.07,abs(u.y-.46)));else if(vK.z<.65)c=mix(c,k,smoothstep(.05,.035,abs(u.x)));
  }else if(vK.x>.5){ // cabeza: pelo o gorra, ojos y boca
    vec3 q=normalize(vH);float w=clamp(length(fwidth(vH))*4.,.04,.6),fr=smoothstep(-.1,.1,q.z);
    float top=vK.y>.5&&vK.y<1.5?q.y-.22:q.y-.38*q.z-.02-.12*vK.z;float pe=vK.y>1.5?0.:smoothstep(-w*.4,w*.4,top);
    vec2 e=vec2(abs(q.x)-(vK.y>1.5?.42:.34),q.y-.02);float big=vK.y>1.5?1.55:1.;
    float ojo=el(e,vec2(.15,.21)*big,w)*fr;c=mix(c,vK.y>1.5?vec3(.015,.015,.03):vec3(.85),ojo);c=mix(c,vK.y>1.5?vec3(.9):vec3(.015),el(e+vec2(.02,vK.y>1.5?-.1:0.),vK.y>1.5?vec2(.06):vec2(.085,.13),w)*fr);
    float ab=mix(.05,.18,vK.w);c=mix(c,vec3(.13,.015,.02),el(q.xy+vec2(0.,.45+.03*vK.w-q.x*q.x*1.5*(1.-vK.w*.6)),vec2(.3-.08*vK.w,ab),w)*fr);
    c=mix(c,vT,pe);if(vK.y>.5&&vK.y<1.5)c*=1.-.45*smoothstep(.1,.0,abs(top+.06))*step(top,0.);
  }
  float sh=shadow(vP,vec3(0.,1.,0.));float nl=dot(N,uSunDir);vec3 r=c*(uSunCol*(max(nl*.85+.15,0.)*.86)*sh+ambient(N));r+=c*uSunCol*pow(1.-max(dot(N,V),0.),3.)*max(dot(-V,uSunDir)*.5+.5,0.)*.35*sh;o=vec4(fogIt(r,vP),1.);}`
export const FLAG_V = /* glsl */`in vec4 iPos;in vec3 iCol;out vec3 vP,vN,vC;out vec2 vU;uniform float uTime;${s2l}
void main(){vec2 u=uv;float a=uTime*5.+iPos.x+iPos.z;float w=u.x;vec3 p=vec3(u.x*2.1,(u.y-.5)*1.3-w*w*.12,0.);float ph=u.x*5.5-a;p.z=sin(ph)*.24*w+sin(ph*1.7+u.y*2.)*.07*w;p.y+=cos(ph)*.05*w;float dz=(cos(ph)*5.5*.24*w+sin(ph)*.24)/2.1;vec3 n=normalize(vec3(-dz,0.,1.));vC=s2l(iCol);vU=u;vP=p*iPos.w+iPos.xyz;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const FLAG_F = /* glsl */`in vec3 vC;in vec2 vU;${FHEAD}void main(){vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(uCam-vP);vec3 a=vC;float st=step(.36,vU.y)*step(vU.y,.64);a=mix(a,vec3(.92,.86,.74),st);float sh=shadow(vP,N);vec3 c=shade(a,N,V,.7,0.,1.,sh);c+=a*uSunCol*max(-dot(N,uSunDir),0.)*.35*sh;o=vec4(fogIt(c,vP),1.);}`
export const GRASS_V = /* glsl */`in vec4 aCol;in vec4 aTint;out vec3 vP,vN,vC;uniform float uTime,uWind;uniform vec3 uCam;uniform float uGR;${s2l}
void main(){vec3 ip=instanceMatrix[3].xyz;float d=distance(ip,uCam);float k=1.-smoothstep(uGR*.65,uGR,d);vec3 p=position*k;vec3 w=(instanceMatrix*vec4(p,1.)).xyz;float h=position.y;float g=sin(uTime*1.7+ip.x*.22+ip.z*.31)*.5+sin(uTime*3.9+ip.x*.7)*.22;w.xz+=vec2(.8,.5)*g*h*h*.32*uWind*k;vP=w;vN=vec3(0.,1.,0.);vC=s2l(aCol.rgb)*aTint.rgb*mix(.55,1.12,clamp(h*1.8,0.,1.));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export const GRASS_F = /* glsl */`in vec3 vC;${FHEAD}void main(){float sh=shadow(vP,vec3(0.,1.,0.));vec3 V=normalize(uCam-vP);vec3 c=vC*(uSunCol*(uSunDir.y*.72+.45*pow(max(dot(-V,uSunDir),0.),3.))*sh+ambient(vec3(0.,1.,0.)));o=vec4(fogIt(c,vP),1.);}`
