/* LICHT DER STADT · gemeinsame Rechnung für Boden, Häuser, Bäume und Umland. Alle Grössen in Metern und linearem Licht. */
export const LICHT = `
uniform vec3 uL,uSun,uZen,uHor,uGlut,uMondL,uMondC; uniform float uNacht,uSicht,uT,uWolk,uNass; uniform highp sampler2D uSch; uniform mat4 uSM; uniform vec4 uSI; uniform sampler2D uFl; uniform vec4 uOrt;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); } float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float rausch(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
/* Himmel in einer Richtung, ohne Sonnenscheibe */
vec3 himmel(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-y*3.6)); float m=max(0.,dot(d,normalize(vec3(uL.x,max(uL.y,.02),uL.z)))); c+=uGlut*(pow(m,5.)*.34+pow(m,48.)*.7)*exp(-y*2.2); return c; }
/* Sonnenschatten, weich gefiltert */
float schatten(vec3 P,vec3 N){ if(uSI.w<.5) return 1.; vec4 q=uSM*vec4(P+N*uSI.y*1.6,1.); vec3 s=q.xyz*.5+.5; if(s.x<.004||s.y<.004||s.x>.996||s.y>.996||s.z>1.) return 1.; float a=h21(gl_FragCoord.xy)*6.283,r=0.; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); for(int i=0;i<9;i++){ float k=(float(i)+.5)/9.,w=float(i)*2.3999; vec2 o=R*vec2(cos(w),sin(w))*sqrt(k)*uSI.x*1.9; r+=step(s.z-uSI.z,texture2D(uSch,s.xy+o).r); } vec2 e=smoothstep(vec2(0.),vec2(.12),s.xy)*smoothstep(vec2(0.),vec2(.12),1.-s.xy); return mix(1.,r/9.,e.x*e.y); }
vec2 flUV(vec2 p){ return vec2(p.x/uOrt.x+.5,.5-p.y/uOrt.y); }
/* Luft: Ferne wird heller und blauer, zur Sonne hin warm */
vec3 luft(vec3 c,vec3 P){ vec3 v=P-cameraPosition; float d=length(v); v/=d; float hq=exp(-max(0.,min(cameraPosition.y,P.y))/1400.); float f=1.-exp(-d/uSicht*mix(.45,1.,hq)); vec3 l=himmel(normalize(vec3(v.x,max(v.y,.015),v.z))); vec3 ex=exp(-d/uSicht*vec3(.72,1.,1.45)*mix(.45,1.,hq)); return c*ex+l*(1.-ex)*mix(1.,.92,f); }
/* alb: Eigenfarbe, N: Richtung der Fläche, ao: Himmelssicht 0..1 */
vec3 beleuchte(vec3 alb,vec3 N,vec3 P,float ao,float sh){ float nl=max(0.,dot(N,uL)); vec3 amb=mix(uHor*.42+uGlut*.05,uZen*.80+uHor*.22,N.y*.5+.5)*(ao*.86+.14); amb=mix(amb,vec3(dot(amb,vec3(.33,.45,.22))),.42)*1.72; vec3 rueck=(uSun*max(0.,uL.y)*.16+uHor*.18)*vec3(.30,.27,.22)*(1.-N.y)*.5*mix(.5,1.,ao); vec3 c=alb*(uSun*nl*sh+amb+rueck); c+=alb*uMondC*max(0.,dot(N,uMondL))*mix(.35,1.,ao); c+=alb*vec3(.056,.044,.040)*uNacht*(.35+.65*ao)*.8+alb*vec3(.030,.044,.085)*uNacht*ao*(.4+.6*max(0.,N.y)); return c; }
vec3 lampe(vec2 p){ float l=texture2D(uFl,flUV(p)).b; return vec3(1.,.60,.27)*l*l*l*1.2; }
`;
export const KRUMM = 'P.y-=dot(P.xz-cameraPosition.xz,P.xz-cameraPosition.xz)*6.8e-8;';
