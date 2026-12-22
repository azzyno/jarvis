/* ERDE · gemeinsame Rechnung für die Erde im Raum (space) und in der World Engine (globe), damit der Übergang nicht auffällt.
   Lufthülle: Einfachstreuung nach Rayleigh und Mie, Lichtweg zur Sonne mit der Chapman-Näherung nach Schüler. Skalenhöhe 3,5-fach überhöht, sonst wäre der Saum auf dem Handy dünner als ein Bildpunkt.
   Wolken: Satellitenkarte. Sie treibt langsam weiter (Windfeld in zwei Phasen); die Drift ist gestaltet, die Lage der Wolken echt.
   Alle Richtungen im selben Bezugssystem: N Normale, V zum Auge, L zur Sonne, A Nordachse. Erdradius = 1. */
export const ERDE = `
uniform sampler2D uCloud; uniform float uLive,uCT;
const float AH=.0045; const vec3 TR=vec3(.046,.108,.265); const float TM=.022;
float chap(float X,float c){ float k=sqrt(1.5707963*X); if(c>=0.) return k/((k-1.)*c+1.); float x0=sqrt(max(0.,1.-c*c))*X; return 2.*sqrt(1.5707963*x0)*exp(min(60.,X-x0))-k/((1.-k)*c+1.); }
vec3 sunAt(float mu){ return exp(-(TR+TM)*min(400.,chap(1./AH,mu))); }
/* Streulicht entlang des Blicks. o: Auge (Einheiten Erdradius), d: Richtung, b: Weglänge bis zur Oberfläche oder <0 */
vec3 luft(vec3 o,vec3 d,vec3 L,float b,out vec3 T){ float Ra=1.+AH*7.; float q=dot(o,d),h=q*q-dot(o,o)+Ra*Ra; T=vec3(1.); if(h<0.) return vec3(0.); h=sqrt(h); float t0=max(0.,-q-h),t1=-q+h; if(b>0.) t1=min(t1,b); if(t1<=t0) return vec3(0.); const int K=10; float st=(t1-t0)/float(K); float od=0.; vec3 s=vec3(0.),m=vec3(0.); for(int i=0;i<K;i++){ vec3 p=o+d*(t0+(float(i)+.5)*st); float r=length(p); float de=exp(-(r-1.)/AH)*st/AH; od+=de*.5; float os=exp(-(r-1.)/AH)*min(4e3,chap(r/AH,dot(p,L)/r)); vec3 tr=exp(-(TR+TM*1.1)*(od+os)); s+=tr*de; m+=tr*de; od+=de*.5; } float c=dot(d,L); float pr=.0597*(1.+c*c),g=.76; float pm=.1194*((1.-g*g)*(1.+c*c))/((2.+g*g)*pow(max(1e-3,1.+g*g-2.*g*c),1.5)); T=exp(-(TR+TM*1.1)*od); return (s*TR*pr+m*TM*pm)*6.2; }
vec2 wind(vec2 u){ float la=(u.y-.5)*3.14159; return vec2(cos(la*3.)*-.55+.65*sin(abs(la)*3.),.10*sin(u.x*37.7+la*5.)+.06*sin(u.x*81.7-la*9.))*vec2(.010,.012); }
float roh(vec2 u){ vec2 w=wind(u); float a=fract(uCT*.0045),b=fract(uCT*.0045+.5); return mix(texture2D(uCloud,u+w*(a-.5)).r,texture2D(uCloud,u+w*(b-.5)).r,abs(a*2.-1.)); }
/* Infrarot zeigt auch kaltes Eis hell: zu den Polen hin steigt darum die Schwelle */
float wolke(vec2 u){ float v=roh(u),la=abs(u.y-.5)*2.; float lo=mix(mix(.07,.30,smoothstep(.70,.92,la)),mix(.34,.86,smoothstep(.42,.80,la)),uLive),hi=lo+mix(.72,.58,uLive); return smoothstep(lo,hi,v)*(1.-smoothstep(.90,.985,la)); }
vec2 weg(vec2 u,vec3 d,vec3 N,vec3 A){ vec3 E=normalize(cross(A,N)+1e-6),No=cross(N,E); float cl=max(.12,cos((u.y-.5)*3.14159)); return u+vec2(dot(d,E)/(6.28318*cl),dot(d,No)/3.14159); }
/* Wolkenlicht: Dicke Richtung Sonne ergibt Relief und Selbstschatten */
vec3 wolkenlicht(vec2 u,vec3 N,vec3 V,vec3 L,vec3 A,float c){ vec3 t=L-N*dot(L,N); float mu=dot(N,L); float lo=1.6-smoothstep(0.,.5,mu)*1.0; float c1=wolke(weg(u,t*.0045*lo,N,A)),c2=wolke(weg(u,t*.011*lo,N,A)); float sh=clamp(1.-(c1-c)*1.7-(c2-c)*1.2,.16,1.5); vec3 s=sunAt(max(.0,mu)+.012)*smoothstep(-.06,.05,mu); return vec3(.93,.95,.98)*(s*(.16+.84*max(0.,mu))*sh*1.25+vec3(.10,.15,.24)*smoothstep(-.12,.35,mu)*.55); }
float wolkenschatten(vec2 u,vec3 N,vec3 L,vec3 A){ vec3 t=L-N*dot(L,N); return wolke(weg(u,t*.0055/max(.22,dot(N,L)),N,A)); }
`;
/** Aktuelle Wolken laden (Matt Eason, live-cloud-maps, CC0, EUMETSAT-Daten, alle drei Stunden neu). Klappt das nicht, bleibt die mitgelieferte NASA-Karte. */
export const WOLKEN_URL = 'https://clouds.matteason.co.uk/images/2048x1024/clouds.jpg';
let memo = null;
export function aktuelleWolken() { return memo ??= (async () => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000); try { const r = await fetch(WOLKEN_URL, { signal: ac.signal, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('HTTP ' + r.status); const lm = r.headers.get('last-modified'), b = await r.blob(); if (!/^image\//.test(b.type) || b.size < 2e4 || b.size > 6e6) throw new Error('unerwartete Antwort'); const bild = await createImageBitmap(b, { imageOrientation: 'flipY' }); if (bild.width !== 2048 || bild.height !== 1024) throw new Error('unerwartete Grösse'); const at = lm ? new Date(lm) : null; if (at && Date.now() - at > 2 * 864e5) throw new Error('Karte ist veraltet'); return { bild, stand: at }; } catch (e) { setTimeout(() => { memo = null; }, 6e5); return { fehler: e.message }; } finally { clearTimeout(t); } })(); }
