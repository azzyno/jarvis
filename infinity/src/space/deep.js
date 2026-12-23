/* TIEFER RAUM: Schwarzes Loch, Emissionsnebel, Milchstrasse. Jedes Bild entsteht je Bildpunkt aus einem Sehstrahl, nichts ist gemalt.
   Schwarzes Loch: Lichtbahnen als Nullgeodäten der Schwarzschild-Metrik (a = -3/2 h² r / r⁵, Schwarzschildradius = 1), Scheibe ab der innersten stabilen Bahn (3), Dopplereffekt und Rotverschiebung.
   Nebel und Galaxie: Volumen mit Leuchten und Staub. Struktur nachempfunden, nicht vermessen; das steht auch in der Beschriftung.
   Gerechnet wird in halber Auflösung in ein eigenes Ziel (stage.fx), darum bleibt der Aufwand auf dem Handy begrenzt. */
import * as THREE from '../../vendor/three.module.min.js';
import { volume } from './phenomena.js';

const HEAD = `varying vec2 v; uniform vec3 uRo,uRx,uRy,uRz; uniform float uTan,uAsp,uT,uShow; uniform sampler3D uVol;
float hash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ return texture(uVol,p).r; }
const mat3 RO=mat3(.80,.36,-.48,-.60,.48,-.64,0.,.80,.60);   /* jede Oktave gedreht, sonst sieht man das Raster */
float fb(vec3 p){ return n3(p)*.52+n3(RO*p*2.17+.31)*.29+n3(RO*RO*p*4.61+.73)*.19; }
vec3 ray(){ vec2 q=(v*2.-1.)*uTan; return normalize(uRz+uRx*q.x*uAsp+uRy*q.y); }
float jit(){ return fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23))+fract(uT)*7.1)*43758.5); }
/* Sternfeld in Blickrichtung d: drei Dichten, echte Farbtemperaturen grob von Rot bis Blauweiss */
vec3 stars(vec3 d){ vec3 c=vec3(0.); for(int l=0;l<2;l++){ float k=l==0?70.:150.; vec3 a=abs(d),q; q=a.x>a.y&&a.x>a.z?vec3(d.yz/a.x,sign(d.x)):a.y>a.z?vec3(d.xz/a.y,sign(d.y)*2.):vec3(d.xy/a.z,sign(d.z)*3.); vec2 g=q.xy*k*.5,i=floor(g),f=fract(g)-.5; float h=hash(vec3(i,q.z*7.+float(l)*31.)); if(h>.86){ vec2 o=vec2(hash(vec3(i,3.+q.z)),hash(vec3(i,9.+q.z)))-.5; float r=length(f-o*.7); float m=pow((h-.86)/.14,7.); c+=mix(vec3(1.,.72,.5),vec3(.66,.8,1.),hash(vec3(i,17.)))*exp(-r*r*(l==0?120.:120.))*(.10+2.6*m); } } return c; }
vec3 band(vec3 d){ float y=dot(d,normalize(vec3(.35,.88,.31))); float n=fb(d*.55+.2); float b=exp(-y*y*22.); return mix(vec3(.20,.17,.15),vec3(.30,.24,.18),n)*b*smoothstep(.30,.75,n)*.10; }
`;
const HOLE = HEAD + `
void main(){ vec3 rd=ray(),p=uRo,d=rd; float h2=dot(cross(p,d),cross(p,d)); vec3 col=vec3(0.); float tr=1.; bool in_=false; float j=jit();
  for(int i=0;i<STEPS;i++){ float r2=dot(p,p),r=sqrt(r2); if(r<1.02){ in_=true; break; } if(r>28.&&dot(p,d)>0.) break;
    float rho=length(p.xz); float st=clamp(r*.085,.035,2.2); if(r>16.) st=max(st,(r-14.)*.5); float ay=abs(p.y); if(rho<13.5&&ay<2.4) st=min(st,.05+ay*.42); if(i==0) st*=j;
    d+=-1.5*h2*p/(r2*r2*r)*st; p+=d*st;
    rho=length(p.xz); if(rho>2.7&&rho<13.){ float H=.040+.022*rho; float y=p.y/H; float g=exp(-y*y*2.2); if(g>.02){
      float om=.7/pow(rho,1.5); float a=atan(p.z,p.x); float lw=uT*1.0; 
      /* Schlieren: Gas läuft innen schneller als aussen. Zwei Phasen, damit nichts ins Unendliche verwickelt */
      float w=0.; for(int k=0;k<2;k++){ float ph=fract(lw*.045+float(k)*.5); float aa=a-om*(ph-.5)*22.*1.6-float(k)*2.1; float n=fb(vec3(cos(aa)*rho*.055,rho*.23+p.y*.4,sin(aa)*rho*.055)+float(k)*.37); float fi=n3(vec3(rho*1.15,cos(aa)*.12+.5,sin(aa)*.12+.5)); float ff=n3(vec3(rho*3.1,cos(aa)*.22+.5,sin(aa)*.22+.5)); w+=(1.-abs(ph*2.-1.))*(smoothstep(.34,.70,n)*.55+smoothstep(.30,.72,fi)*.62+smoothstep(.35,.75,ff)*.34); }
      float edge=smoothstep(2.75,3.35,rho)*smoothstep(13.,6.5,rho); float den=g*edge*(.03+pow(w,2.6)*1.15);
      float T=pow(3.2/rho,.75); vec3 tang=normalize(vec3(-p.z,0.,p.x)); float be=sqrt(.5/max(rho-1.,.6)); float co=dot(tang,-normalize(d)); float ga=1./sqrt(1.-be*be); float D=sqrt(1.-1./rho)/(ga*(1.-be*co)); float I=pow(D,3.6);
      float te=clamp(T*D,0.,1.6); vec3 bb=mix(vec3(1.,.22,.045),vec3(1.,.60,.27),smoothstep(.20,.62,te)); bb=mix(bb,vec3(1.,.90,.78),smoothstep(.58,1.15,te)); 
      float ab=den*st*2.6; col+=tr*bb*I*pow(T,3.3)*den*st*10.; tr*=exp(-ab); if(tr<.01) break; } } }
  if(!in_&&tr>.01){ vec3 n=normalize(d); col+=tr*(stars(n)*.9+band(n)); }
  gl_FragColor=vec4(col*uShow,1.); }`;

const NEBEL = HEAD + `
float rid(vec3 p){ return 1.-abs(n3(p)*2.-1.)*1.6; }
float dens(vec3 p,out float fil){ vec3 q=p*.23+vec3(.37,.11,.52); vec3 w=vec3(n3(q*1.1+.1),n3(q*1.1+.43),n3(q*1.1+.77))-.5; vec3 w2=vec3(n3(q*4.3+w),n3(q*4.3+.4+w),n3(q*4.3+.8+w))-.5; q+=w*.42+w2*.085+vec3(0.,uT*.0005,0.); float a=n3(q)*.50+n3(q*2.3+.3)*.30+n3(q*5.3+.6)*.20; fil=rid(RO*q*3.1+.2)*.5+rid(RO*RO*q*6.7+.6)*.3+rid(q*14.)*.2; float b=n3(RO*q*9.)*.62+n3(RO*RO*q*19.)*.38;
  float R=length(p*vec3(1.05,.92,1.)); float cav=length((p-vec3(.15,.30,.45))*vec3(1.,1.2,.8)); float d=smoothstep(.455,.66,a+.16*(fil-.5)+.12*(b-.5)); d*=.35+1.3*smoothstep(.30,.72,b*.6+fil*.4); d*=smoothstep(2.9,1.5,R+.9*(a-.5)); return d*smoothstep(.22,.80,cav+.9*(a-.5)); }
void main(){ vec3 rd=ray(); vec3 ro=uRo; float b=dot(ro,rd),c=dot(ro,ro)-8.6; float h=b*b-c; vec3 col=vec3(0.); float tr=1.; vec3 S0=vec3(.15,.30,.25);
  if(h>0.){ h=sqrt(h); float t0=max(0.,-b-h),t1=-b+h; float st=(t1-t0)/float(STEPS); float t=t0+st*jit(); for(int i=0;i<STEPS;i++){ vec3 p=ro+rd*t; float fil; float de=dens(p,fil); vec3 L=S0-p; float l2=dot(L,L); float l=sqrt(l2); vec3 un=L/l;
      if(de>.004){ float f2; float sh=dens(p+un*.16,f2)+dens(p+un*.42,f2)*1.6; float li=exp(-sh*1.5)/(.42+l2*.62); float front=exp(-de*2.2);
        /* Sauerstoff nahe den Sternen, Wasserstoff in der Fläche, Schwefel an den dichten Rändern */
        vec3 e=mix(vec3(1.,.36,.30),vec3(.42,.86,.92),smoothstep(1.35,.45,l)*front); e=mix(e,vec3(1.,.68,.42),smoothstep(.35,1.25,de)*.6); col+=tr*e*e*li*li*de*st*3.7*(.25+1.5*smoothstep(.35,.85,fil)); col+=tr*vec3(.05,.045,.06)*de*st*.10; tr*=exp(-de*st*(2.2+5.*smoothstep(.45,1.1,de))); }
      col+=tr*vec3(.30,.44,.50)*exp(-l*3.6)*st*.20; if(tr<.02) break; t+=st; } }
  vec3 n=rd; col+=tr*(stars(n)*.8+band(n)*.6);
  /* Trapez: vier junge Riesensterne */
  for(int i=0;i<4;i++){ vec3 s=S0+vec3(float(i==0)*.05-float(i==1)*.045,float(i==2)*.055-float(i==3)*.03,float(i)*.02-.03); vec3 q=s-ro; float z=dot(q,rd); float m=length(q-rd*z)/z; col+=vec3(.80,.90,1.)*(exp(-m*m*2.6e6)*5.+ .0000035/(m*m+.000006))*exp(-max(0.,1.-tr)*1.2); }
  gl_FragColor=vec4(col*uShow,1.); }`;

const GALAXIE = HEAD + `
/* Scheibe mit Balken und vier Armen (Steigung rund 13 Grad), Staub an der Innenkante der Arme. Einheit: 1 = Rand der Scheibe */
void arms(vec2 q,out float arm,out float dust){ float r=length(q); float a=atan(q.y,q.x); float ph=a*2.-log(max(r,.02)/.14)*4.70-1.; float w=.5+.5*cos(ph); float w2=.5+.5*cos(ph*2.+.9); arm=pow(w,3.2)+pow(w2,5.)*.55; dust=pow(.5+.5*cos(ph+.75),9.)+.4*pow(.5+.5*cos(ph*2.+1.9),12.); }
void main(){ vec3 rd=ray(),ro=uRo; vec3 col=vec3(0.); float tr=1.; float H=.16; float t0=(sign(-rd.y)*-H-ro.y)/rd.y,t1=(sign(-rd.y)*H-ro.y)/rd.y; float A=min(t0,t1),B=max(t0,t1); float b=dot(ro,rd),c=dot(ro,ro)-1.25,h=b*b-c; if(h>0.){ h=sqrt(h); A=max(max(A,-b-h),0.); B=min(B,-b+h); if(B>A){ float st=(B-A)/float(STEPS); float t=A+st*jit(); for(int i=0;i<STEPS;i++){ vec3 p=ro+rd*t; float r=length(p.xz); float th=.012+.016*r; float arm,du; vec2 wq=p.xz+(vec2(fb(vec3(p.xz*.9,.1)),fb(vec3(p.xz*.9,.6)))-.5)*.10; arms(wq,arm,du); float y=p.y/th; float n=fb(vec3(p.xz*2.3,p.y*2.+.3)),m=fb(RO*vec3(p.x*3.4,p.y*4.,p.z*3.4)),m2=n3(RO*vec3(p.x*13.,p.y*9.,p.z*13.)); n=n*.55+m*.32+m2*.13; float disc=exp(-y*y)*exp(-r*2.9)*smoothstep(1.06,.72,r);
        vec3 pb=p; float cb=cos(.62),sb=sin(.62); pb.xz=mat2(cb,sb,-sb,cb)*pb.xz; float bu=exp(-length(pb*vec3(3.4,9.5,7.4))*3.4)*4.2; float ha=exp(-length(p*vec3(1.,1.9,1.))*9.)*.26;
        float mask=smoothstep(.07,.26,r); vec3 e=vec3(1.,.70,.42)*(bu+ha); e+=vec3(.92,.74,.55)*disc*1.0; e+=vec3(.50,.64,1.)*disc*arm*mask*(.18+4.2*smoothstep(.43,.64,n))*3.4; e+=vec3(1.,.30,.34)*disc*arm*mask*smoothstep(.60,.76,m2)*smoothstep(.44,.56,n)*26.;
        float ab=exp(-y*y*5.)*mask*(du*.95+.35*arm)*smoothstep(.40,.60,m)*exp(-r*.9)*(90.+110.*smoothstep(.45,.7,m2)); col+=tr*e*st*2.3; tr*=exp(-ab*st); t+=st; } } }
  /* Einzelsterne in den Armen, von oben auf die Scheibe gelegt */
  float tp=-ro.y/rd.y; if(tp>0.){ vec2 q=ro.xz+rd.xz*tp; float r=length(q); if(r<1.1){ float arm,du; arms(q,arm,du); for(int l=0;l<2;l++){ float k=l==0?150.:320.; vec2 g=q*k,i=floor(g),f=fract(g)-.5; float s=hash(vec3(i,float(l)+1.)); float z=length(f-(vec2(hash(vec3(i,5.)),hash(vec3(i,6.)))-.5)*.6); float br=step(1.-(.05+.42*arm)*exp(-r*1.6),s); col+=mix(vec3(1.,.8,.6),vec3(.7,.82,1.),hash(vec3(i,8.)))*br*exp(-z*z*26.)*(.05+.55*pow(hash(vec3(i,9.)),9.))*smoothstep(3.4,.8,length(ro)); } } }
  col+=tr*stars(rd)*.5; gl_FragColor=vec4(col*uShow,1.); }`;

/* Das Zentrum der Milchstrasse. Einheit: grob 1 Lichtjahr. Sternhaufen mit nach innen steigender Dichte, die Gasspirale um Sagittarius A*, davor Staub.
   S2: Bahn mit echter Exzentrizität (0.884) und Neigung, stark vergrössert und beschleunigt. Gas und Staub sind gestaltet. */
const ZENTRUM = HEAD + `
vec3 bahn(float t,float e,float a,float inc,float om,float w){ float M=t,E=M+e*sin(M); for(int i=0;i<4;i++) E-=(E-e*sin(E)-M)/(1.-e*cos(E)); vec2 q=a*vec2(cos(E)-e,sqrt(1.-e*e)*sin(E)); q=mat2(cos(w),sin(w),-sin(w),cos(w))*q; vec3 p=vec3(q.x,q.y*sin(inc),q.y*cos(inc)); return vec3(p.x*cos(om)-p.z*sin(om),p.y,p.x*sin(om)+p.z*cos(om)); }
float punkt(vec3 ro,vec3 rd,vec3 s,out float z){ vec3 q=s-ro; z=dot(q,rd); return length(q-rd*z); }
void main(){ vec3 rd=ray(),ro=uRo,col=vec3(0.); float tr=1.; float b=dot(ro,rd); float t0=0.,t1=-b+26.; float j=jit();
  /* Gas und Licht: feine Schritte nahe der Mitte, weite aussen */
  float t=.05; for(int i=0;i<STEPS;i++){ vec3 p=ro+rd*t; float r=length(p); float st=clamp(r*.13,.035,1.7); if(i==0) st*=j; 
    float rho=length(p.xz),a=atan(p.z,p.x); float y=p.y+.16*sin(a+.6)*rho*.35;
    /* Minispirale: drei Gasarme, die in die Mitte fallen */
    float ph=a*3.-log(max(rho,.05))*3.3+uT*.05; float arm=pow(.5+.5*cos(ph),5.)*smoothstep(4.6,.7,rho)*smoothstep(.10,.5,rho); float n=fb(p*vec3(.62,1.3,.62)+vec3(0.,uT*.004,0.)),f=1.-abs(n3(RO*p*1.9+.4)*2.-1.)*1.7; float gas=arm*exp(-y*y*26./(.25+rho*.35))*smoothstep(.34,.72,n*.62+f*.38);
    col+=tr*mix(vec3(1.,.34,.16),vec3(1.,.74,.46),smoothstep(2.4,.3,rho))*gas*st*.50; 
    /* verschmolzenes Licht von Millionen alter Sterne */
    col+=tr*vec3(1.,.70,.42)*st*(.0017/(.05+r*r*.75)+.00055*exp(-r*.20)*exp(-abs(p.y)*.45));
    /* Staubwolken zwischen uns und der Mitte */
    float d=fb(p*.105+vec3(.2,.55,.1)),d2=fb(RO*p*.31+.3); float du=smoothstep(.47,.66,d*.68+d2*.32)*smoothstep(1.6,4.5,r)*exp(-abs(p.y)*.20)*smoothstep(17.,9.,r); col+=tr*vec3(.16,.06,.03)*du*st*.045*(1.+4./(1.+r)); tr*=exp(-du*st*1.15-gas*st*.7);
    t+=st; if(tr<.02||t>t1) break; }
  /* Sterne des Haufens, jeder an seinem Platz im Raum: Schichten senkrecht zum Blick, darum gleiten sie beim Flug aneinander vorbei */
  for(int l=0;l<LAGEN;l++){ float R=.22*pow(1.42,float(l)); vec3 c=vec3(0.); float bb=dot(ro,rd),cc=dot(ro,ro)-R*R,h=bb*bb-cc; if(h<0.) continue; h=sqrt(h); for(int s=0;s<2;s++){ float z=s==0?-bb-h:-bb+h; if(z<.02) continue; vec3 d=(ro+rd*z)/R; float wi=float(l)*1.7; d.xz=mat2(cos(wi),sin(wi),-sin(wi),cos(wi))*d.xz; float la=asin(clamp(d.y,-1.,1.)),k=22.+float(l)*3.; float ri=floor(la*k),nl=max(4.,floor(6.2832*cos((ri+.5)/k)*k)); float lo=atan(d.z,d.x)/6.2832+.5; float ci=floor(lo*nl); float h1=hash(vec3(ci,ri,float(l)+1.)); if(h1<.60) continue; vec2 o=vec2(hash(vec3(ci,ri,float(l)+5.)),hash(vec3(ci,ri,float(l)+9.)))*.5+.25; vec2 fr=vec2(fract(lo*nl),fract(la*k)); float q=length((fr-o)*vec2(1.,1.))/k*R/z; float m=pow((h1-.60)/.40,8.); float w=max(uTan*.0016,.0011); float g=exp(-q*q/(w*w)); vec3 te=mix(vec3(1.,.55,.30),vec3(1.,.90,.76),hash(vec3(ci,ri,3.))); if(hash(vec3(ci,ri,7.))>.90) te=vec3(.68,.82,1.); float vis=mix(1.,tr,smoothstep(1.,5.,z)); col+=vis*te*g*(.035+2.6*m)*smoothstep(.02,.35,z)*(1.-.55*smoothstep(.0,.9,1.-R/3.))+vis*te*m*m*.0000008/(q*q+.000004); } }
  /* Die S-Sterne: junge, blaue Riesen auf engen Bahnen */
  for(int i=0;i<5;i++){ float fi=float(i); vec3 s=i==0?bahn(uT*.42,.884,.62,2.33,3.98,1.16):bahn(uT*(.30-.035*fi)+fi*2.1,.35+.12*fi,.42+.17*fi,.7+fi*.9,fi*1.9,fi*2.7); float z,q=punkt(ro,rd,s,z); if(z>.02){ float an=q/z; float hell=i==0?1.7:.8; col+=vec3(.62,.80,1.)*(exp(-an*an/(uTan*uTan*.0000105))*3.2+uTan*uTan*.0000105/(an*an+uTan*uTan*.000010))*hell; } }
  /* Sagittarius A*: der Schatten im hellen Ring. Der Ring ist vergrössert, sonst sähe man ihn nie */
  { float z,q=punkt(ro,rd,vec3(0.),z); if(z>0.){ float R=.011; float x=q/R; float an=atan(dot(ro+rd*z,vec3(0.,1.,0.)),dot(ro+rd*z,normalize(cross(vec3(0.,1.,0.),ro)))); float u=x-1.12; float ring=(exp(-u*u*420.)*1.5+exp(-pow(max(0.,x-1.16),1.)*3.2)*step(1.16,x)*(.10+.55*fb(vec3(cos(an-uT*.10),sin(an-uT*.10),x*.9)*1.4)))*(1.+.82*cos(an-2.4)); col*=smoothstep(1.02,1.10,x); col+=mix(vec3(1.,.42,.13),vec3(1.,.80,.55),exp(-u*u*60.))*ring*1.25+vec3(1.,.50,.22)*.018/(1.+x*x*.05)*smoothstep(1.05,1.4,x); } }
  col+=tr*stars(rd)*.25; gl_FragColor=vec4(col*uShow,1.); }`;

/* Andromeda: eng gewickelte Arme, heller Staubring, grosser alter Kern, kein Balken. Dreiecksgalaxie: flockige Arme, kaum Kern, viele Sternentstehungsgebiete. Form nachempfunden. */
const wandle = (s, L) => L.reduce((x, [a, b]) => { if (!x.includes(a)) throw new Error('Galaxie: ' + a.slice(0, 30)); return x.replace(a, b); }, s), MITTE = 'exp(-length(pb*vec3(3.4,9.5,7.4))*3.4)*4.2';
const ANDROMEDA = wandle(GALAXIE, [['/.14)*4.70-1.', '/.14)*8.20-1.'], ['dust=pow(.5+.5*cos(ph+.75),9.)', 'float ring=exp(-pow((r-.50)*13.,2.)); arm=arm*.62+ring*1.15; dust=ring*.55+pow(.5+.5*cos(ph+.75),7.)'], [MITTE, 'exp(-length(pb*vec3(4.3,6.6,4.3))*3.1)*4.6'], ['vec3(.50,.64,1.)*disc*arm*mask*(.18+4.2', 'vec3(.56,.68,1.)*disc*arm*mask*(.16+3.0']]);
const DREIECK = wandle(GALAXIE, [['/.14)*4.70-1.', '/.14)*2.90-1.'], [MITTE, 'exp(-length(pb*vec3(8.,12.,8.))*3.4)*1.5'], ['smoothstep(.43,.64,n))*3.4', 'smoothstep(.46,.60,n))*4.6'], ['smoothstep(.44,.56,n)*26.', 'smoothstep(.42,.54,n)*60.']]);
const SRC = { loch: [HOLE, 150, 84], nebel: [NEBEL, 60, 36], galaxie: [GALAXIE, 44, 28], andromeda: [ANDROMEDA, 44, 28], dreieck: [DREIECK, 44, 28], zentrum: [ZENTRUM, 62, 40] };
export function createDeep({ fine = true } = {}) {
  const mats = {};
  const mat = id => mats[id] ??= new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: SRC[id][0], defines: { STEPS: SRC[id][fine ? 1 : 2], LAGEN: fine ? 11 : 8 }, depthTest: false, depthWrite: false, uniforms: { uRo: { value: new THREE.Vector3() }, uRx: { value: new THREE.Vector3() }, uRy: { value: new THREE.Vector3() }, uRz: { value: new THREE.Vector3() }, uTan: { value: 1 }, uAsp: { value: 1 }, uT: { value: 0 }, uShow: { value: 0 }, uVol: { value: volume() } } });
  return { ids: Object.keys(SRC), mat,
    /** Kamera in den Raum des Objekts legen: at und Drehung des Objekts, scale = Grösse einer Objekteinheit in der Welt */
    aim(id, cam, { inv = null, t = 0, show = 1 } = {}) { const m = mat(id), U = m.uniforms; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; U.uRx.value.set(e[0], e[1], e[2]); U.uRy.value.set(e[4], e[5], e[6]); U.uRz.value.set(-e[8], -e[9], -e[10]); U.uRo.value.set(e[12], e[13], e[14]); if (inv) { U.uRo.value.applyMatrix4(inv); [U.uRx, U.uRy, U.uRz].forEach(u => u.value.applyMatrix3(rot.setFromMatrix4(inv)).normalize()); } U.uTan.value = Math.tan(cam.fov * Math.PI / 360); U.uAsp.value = cam.aspect; U.uT.value = t; U.uShow.value = show; return m; },
    dispose() { Object.values(mats).forEach(m => m.dispose()); } };
}
const rot = new THREE.Matrix3();
