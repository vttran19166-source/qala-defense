/* Orbital Lockdown (Aegis Orbital Array): the three-second scene that plays while the battle stands still.
   It takes one photo of the board, moves a camera over it, turns the sky to space, and lights everything in WebGL: the tower itself
   high above (its own picture, tools/art/orbital-parts.py), its four crystals that fly out and focus the light, the beam, shock waves
   that bend the picture, sparks, stone, and a real glow (blurred light added on top). The owner's rule: no magic circles.
   Purely a picture: the rules are in core (g.lock).
   Lockdown.play(...) starts it, Lockdown.frame(now) draws it; without WebGL play() returns false and the caller draws a plain beam. */
import { MANIFEST } from '../assets/AssetManifest';
import { LOCK } from '../core/data';
const LOCK_END = 4.1, LOCK_HIT = LOCK.hit;   // last ember, the beam strikes (seconds); the battle resumes at LOCK.t
const HEAD = 'precision highp float;varying vec2 v;';
const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
// space, and the board seen through the camera, lit by the beam. S: stage size, x right, y down, in CSS pixels
const SCENE = HEAD + `uniform vec2 S,B0,B1;uniform float T,N,Z,L,C,X;uniform sampler2D snap;` + NOISE + `
float stars(vec2 p,float k,float d){vec2 g=floor(p/k),f=fract(p/k)-.5;float h=h1(g);vec2 o=(vec2(h1(g+3.1),h1(g+7.7))-.5)*.7;float r=length(f-o);return step(d,h)*exp(-r*r*k*k*(.35+.5*h1(g+1.7)))*(.6+.4*sin(T*(3.+9.*h)+h*40.));}
void main(){vec2 p=vec2(v.x*S.x,(1.-v.y)*S.y);
 vec2 q=p/S.x;float y=p.y/S.y;
 vec3 sp=mix(vec3(.012,.014,.06),vec3(.10,.045,.23),smoothstep(0.,1.,y));
 float a=fbm(q*2.6+vec2(T*.03,0.)),b=fbm(q*4.3+a*2.2+vec2(3.,T*.05));
 sp+=vec3(.42,.12,.85)*pow(b,2.6)*1.05*smoothstep(1.,.1,y)+vec3(.05,.42,.68)*pow(a,3.2)*1.5;
 sp+=vec3(.75,.28,.5)*pow(max(0.,fbm(q*3.1-4.)-.38),2.)*2.2;
 vec2 dr=vec2(0.,T*14.);
 sp+=vec3(.8,.9,1.)*(stars(p+dr,23.,.72)+1.5*stars(p*.9+dr*1.8+50.,61.,.62));
 sp+=vec3(.35,.6,1.)*L*.22*exp(-abs(p.x-B1.x)/(S.x*.22));
 vec2 s=B0+(p-B1)/Z;vec4 bd=vec4(0.);vec2 u=s/S;
 if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)bd=texture2D(snap,u);
 bd*=1.-min(1.,N*1.15)*smoothstep(.60,.40,y+.05*(a-.5));   // over the boss the board dissolves into space
 vec2 dl=(p-B1)*vec2(1.,1.35);float d=length(dl);
 float hold=exp(-d*d/(S.x*S.x*.022));
 vec3 c=bd.rgb;float g=dot(c,vec3(.3,.6,.1));
 vec3 nt=mix(vec3(g)*vec3(.55,.62,1.),c,.62)*vec3(.40,.42,.70);
 c=mix(c,nt*(1.+1.0*hold),N);
 float fl=.86+.14*sin(T*61.)*sin(T*37.);
 vec3 lt=vec3(.45,.80,1.)*exp(-d/(S.x*.17))*1.25+vec3(.62,.38,1.)*exp(-d/(S.x*.50))*1.05;
 c+=(bd.rgb*.9+.12*bd.a)*lt*L*fl;
 c+=bd.rgb*vec3(.3,.75,1.)*C*exp(-d/(S.x*.2))*.55;
 float under=smoothstep(0.,60.,s.y-u.y);
 vec3 o=sp*N*(1.-bd.a)+c;gl_FragColor=vec4(o,max(N,bd.a*X));}`;
// everything made of light, added on top
const LIGHT = HEAD + `uniform vec2 S,H,A;uniform float T,I,R,W,O,U,D;` + NOISE + `
const vec3 CY=vec3(.32,.84,1.),VI=vec3(.60,.28,1.),GO=vec3(1.,.74,.30);
void main(){vec2 p=vec2(v.x*S.x,(1.-v.y)*S.y);vec3 c=vec3(0.);float M=S.x;
 float dx=p.x-A.x,ad=abs(dx);
 if(O>0.){float r=length((p-A)*vec2(1.,1.05));c+=(vec3(1.)*exp(-r*r/(M*M*.0005*O+1.))*1.6+CY*exp(-r/(M*.040))*.7+VI*exp(-r/(M*.11))*.42)*O;                    // light gathers in the middle
  float fx=exp(-abs(p.y-A.y)/2.2)*exp(-ad/(M*.26*O+1.));c+=CY*fx*O*.9;}
 if(D>0.&&p.y>A.y&&p.y<H.y)c+=(CY*exp(-ad*ad/3.)+CY*.25*exp(-ad/7.))*D*(.6+.4*sin(p.y*.22-T*70.));                                  // the aiming line
 if(W>0.){float top=smoothstep(A.y-R-6.,A.y-R+16.,p.y),bot=1.-smoothstep(H.y-2.,H.y+M*.035,p.y);float m=top*bot;
  float n=fbm(vec2(dx*.035,p.y*.011+T*7.5)),n2=fbm(vec2(dx*.09+9.,p.y*.03+T*13.));
  float low=smoothstep(M*.24,0.,H.y-p.y),w=M*.066*W*(1.+.45*low*low)*(1.+.42*(n-.5));
  float thin=mix(.42,1.,smoothstep(A.y-R,A.y+8.,p.y));w*=thin;
  float x=ad/w;vec3 b=vec3(.9,1.,1.)*exp(-pow(x*3.4,2.))*1.9+vec3(.10,.62,1.)*exp(-pow(x*1.02,4.))*(.45+.75*n)+vec3(.42,.16,1.)*exp(-pow(x*.70,3.))*.62+VI*.10*exp(-x*.45)+vec3(.35,.75,1.)*exp(-pow((x-.93)*7.,2.))*.7;
  b+=vec3(.7,.95,1.)*smoothstep(.52,.80,n2)*exp(-pow(x*1.05,4.))*1.5;b*=.92+.08*sin(p.y*.07+T*52.);
  for(int i=0;i<3;i++){float f=float(i)*2.0944,ph=p.y*.040+T*19.+f,sx=sin(ph)*w*2.0,z=.5+.5*cos(ph);b+=mix(VI,GO,z)*(exp(-pow((dx-sx)/(1.2+1.9*z),2.))*2.4+.35*exp(-abs(dx-sx)/6.))*(.15+z)*W;}
  float e=abs(dx+(fbm(vec2(p.y*.028+T*9.,T*3.))-.5)*M*.42);b+=vec3(.8,.9,1.)*exp(-e/1.3)*.75*step(.35,ns(vec2(T*24.,1.)));
  c+=b*m;}
 if(I>0.){vec2 q=(p-H)*vec2(1.,1.9);float d=length(q),an=atan(q.y,q.x);
  float gl=W;c+=(vec3(1.)*exp(-d*d/(M*M*.0016))*1.5+vec3(.12,.62,1.)*exp(-d/(M*.075))*.95+vec3(.45,.18,1.)*exp(-d/(M*.16))*.55)*gl;
  float ry=pow(ns(vec2(an*5.5,T*5.)),3.)+.7*pow(ns(vec2(an*13.+4.,-T*8.)),4.);c+=mix(CY,vec3(1.),.4)*ry*exp(-d/(M*.24))*gl*1.35*smoothstep(M*.10,-M*.02,q.y);
  for(int i=0;i<3;i++){float t=I-float(i)*.13;if(t>0.){float r=M*(1.15*(1.-exp(-t*2.7))),f=exp(-t*3.4),dd=length((p-H)*vec2(1.,2.35))-r;float wob=(fbm(vec2(an*3.,t*4.))-.5)*M*.03;dd+=wob;
   c+=mix(CY,i==1?GO:VI,.45)*(exp(-dd*dd/(9.+260.*t*t))+.10*exp(dd/(M*.07))*step(dd,0.))*f*1.7;}}}
 if(U>0.){vec2 q=(p-H)*vec2(1.,2.35);float d=length(q),cr=pow(1.-abs(fbm(q*.05)-.5)*2.,14.);c+=(CY*cr*1.3+VI*.35)*exp(-d/(M*.10))*U;}   // cracks that still glow
 gl_FragColor=vec4(1.-exp(-c*1.05),0.);}`;
const BRIGHT = HEAD + 'uniform sampler2D s;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(s,v+o*px).rgb;}c*=.25;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.72,1.2,m),1.);}';
const BLUR = HEAD + 'uniform sampler2D s;uniform vec2 px;void main(){vec3 c=texture2D(s,v).rgb*.227;c+=(texture2D(s,v+px*1.385).rgb+texture2D(s,v-px*1.385).rgb)*.316;c+=(texture2D(s,v+px*3.231).rgb+texture2D(s,v-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}';
export const FINAL = HEAD + `uniform sampler2D s,b1,b2;uniform vec2 S,H;uniform float I,N,F,Q,BAR,E;
void main(){vec2 p=vec2(v.x*S.x,(1.-v.y)*S.y);vec2 d=(p-H)*vec2(1.,1.5);float l=length(d)+.01;vec2 off=vec2(0.);
 if(I>0.){for(int i=0;i<2;i++){float t=I-float(i)*.16;if(t>0.){float r=S.x*1.25*(1.-exp(-t*2.5)),w=S.x*(.035+.10*t),k=(l-r)/w;off+=d/l*exp(-k*k)*S.x*.050*exp(-t*3.2);}}}
 vec2 u=v-vec2(off.x,-off.y)/S;vec2 ca=(v-.5)*Q+vec2(off.x,-off.y)/S*.35;
 vec4 m=texture2D(s,u);vec3 c=vec3(texture2D(s,u+ca).r,m.g,texture2D(s,u-ca).b);
 vec3 gl=texture2D(b1,u).rgb*vec3(.20,.30,.36)+texture2D(b2,u).rgb*vec3(.26,.32,.46);c+=gl*E;
 float vg=1.-.62*N*smoothstep(.42,1.05,length((v-.5)*vec2(1.05,1.15))*1.35);c*=vg;c=mix(c,vec3(.93,.97,1.),F);
 float br=BAR*S.y;float a=max(m.a,F);if(p.y<br||p.y>S.y-br){c=vec3(0.);a=1.;}
 gl_FragColor=vec4(c,a);}`;
const QVS = 'attribute vec2 p;uniform vec2 S,c,h;uniform vec4 uv;uniform float r;varying vec2 v;void main(){vec2 q=p*h;float a=cos(r),b=sin(r);q=vec2(q.x*a-q.y*b,q.x*b+q.y*a)+c;v=mix(uv.xy,uv.zw,p*.5+.5);gl_Position=vec4(q.x/S.x*2.-1.,1.-q.y/S.y*2.,0,1);}';
const QFS = HEAD + 'uniform sampler2D s;uniform vec4 tint;uniform float al;void main(){vec4 t=texture2D(s,v);t.rgb=t.rgb*tint.rgb+tint.a*t.a*vec3(.55,.85,1.);gl_FragColor=t*al;}';
// sparks (0 drawn in, 1 thrown out, 2 rising embers) and stone (3)
const PVS = `attribute vec4 a;uniform vec2 S,H,A;uniform float T,I,m,k,px;varying vec4 c;varying float rot;varying float kind;
void main(){vec2 p;float z=1.,al=1.;float M=S.x;vec3 col=mix(vec3(.45,.88,1.),vec3(.72,.42,1.),step(.55,a.z));rot=a.x*6.28+T*(a.y*14.-7.);kind=m;
 if(m<.5){float f=fract(a.x+T*(1.1+a.w));float an=a.y*6.283+f*2.6;float r=(1.-f*f)*M*(.35+.35*a.z);p=A+vec2(cos(an)*r,sin(an)*r*.72);z=(1.5+3.*a.w)*(.4+f);al=smoothstep(0.,.25,f)*k;}
 else if(m<1.5){float t=max(0.,I-a.w*.42);float an=-1.5708+(a.x-.5)*3.5;float sp=M*(.55+1.5*a.y*a.y);p=H+vec2(cos(an),sin(an)*1.15)*sp*(1.-exp(-t*2.6))/2.6+vec2(0.,M*.85*t*t);z=(2.+4.*a.z)*(1.-t*.9);al=step(.001,t)*max(0.,1.-t*1.05);col=mix(col,vec3(1.,.78,.36),step(.62,a.y));}
 else if(m<2.5){float t=fract(a.x+T*(.35+.4*a.w));p=H+vec2((a.y-.5)*M*.62+sin(T*3.+a.z*20.)*7.,M*.05-t*M*(.35+.35*a.z));z=(1.5+2.5*a.w)*(1.-t);al=k*sin(t*3.14);}
 else{float t=max(0.,I);float an=-1.5708+(a.x-.5)*2.5;float sp=M*(.45+.75*a.y);p=H+vec2(cos(an),sin(an)*1.5)*sp*t+vec2(0.,M*1.5*t*t);z=(5.+9.*a.z)*step(.001,t);al=1.-smoothstep(.62,.85,t);col=mix(vec3(.80,.62,.40),vec3(.56,.40,.26),a.w);}
 c=vec4(col,al);gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);gl_PointSize=max(0.,z*px*(m>2.5?1.6:3.2));}`;
const PFS = `precision highp float;varying vec4 c;varying float rot;varying float kind;void main(){vec2 q=gl_PointCoord-.5;
 if(kind>2.5){float a=cos(rot),b=sin(rot);q=vec2(q.x*a-q.y*b,q.x*b+q.y*a);float d=max(abs(q.x)*1.25+abs(q.y)*.55,abs(q.y)*1.1+q.x*.3);float e=1.-smoothstep(.40,.45,d);if(e<=0.||c.a<=0.)discard;vec3 k=mix(c.rgb*(q.x+q.y<0.?1.15:.72),vec3(.10,.06,.09),smoothstep(.29,.33,d));k+=vec3(.2,.5,.65)*smoothstep(.1,-.4,q.y)*.35;gl_FragColor=vec4(k,1.)*e*c.a;}
 else{float d=length(q);float g=exp(-d*d*42.)*1.5+exp(-abs(q.x)*34.)*exp(-abs(q.y)*7.)*.8*(1.-smoothstep(.3,.5,d))+exp(-abs(q.y)*34.)*exp(-abs(q.x)*7.)*.8*(1.-smoothstep(.3,.5,d));gl_FragColor=vec4((c.rgb*g+vec3(1.)*exp(-d*d*190.))*c.a,0.);}}`;

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const back = x => { x = cl(x) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
let R = null, state = 0;   // state: 0 not tried, 1 ready, -1 this device cannot
let run = null;

function build() {
  const el = document.createElement('canvas'); el.id = 'lockcv'; el.setAttribute('aria-hidden', 'true');
  const gl = el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const prog = (vs, fs) => {
    const P = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
    gl.bindAttribLocation(P, 0, vs === PVS ? 'a' : 'p'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(P, i).name; u[k] = gl.getUniformLocation(P, k); } return { P, u };
  };
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const o = { el, gl, quad: buf([-1, -1, 1, -1, -1, 1, 1, 1]), pts: buf(Array.from({ length: 260 * 4 }, rnd)), fb: [], w: 0, h: 0,
    scene: prog(VS, SCENE), light: prog(VS, LIGHT), bright: prog(VS, BRIGHT), blur: prog(VS, BLUR), final: prog(VS, FINAL), spr: prog(QVS, QFS), part: prog(PVS, PFS) };
  o.tex = src => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (src) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } return t; };
  o.size = (w, h) => {
    if (o.w === w && o.h === h) return; o.w = el.width = w; o.h = el.height = h;
    for (const f of o.fb) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
    o.fb = [1, 4, 4, 12, 12].map(k => { const f = { w: Math.max(1, Math.round(w / k)), h: Math.max(1, Math.round(h / k)), t: o.tex(), f: gl.createFramebuffer() }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, f.w, f.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0); return f; });
  };
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); console.warn('[lockdown] graphics context lost'); stop(); R = null; state = 0; });
  return o;
}
function stop() { if (run) { run = null; if (R) { R.el.remove(); if (R.snap) { R.gl.deleteTexture(R.snap); R.snap = null; } } } }
/** a photo of the board as it stands on the screen, frame and all, for a scene that moves a camera over it. layers: canvases back to front; above: the strip over the board where a tall boss's head shows */
export function photograph(stage, layers, board, above) {
  const W = stage.clientWidth, H = stage.clientHeight, box = stage.getBoundingClientRect(), k = Math.min(2, Math.max(1, window.devicePixelRatio || 1), 1500 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d'); g.scale(k, k);
  const main = board.getBoundingClientRect(), rr = (e, q) => { g.beginPath(); g.roundRect(main.left - box.left - e, main.top - box.top - e, main.width + e * 2, main.height + e * 2, q); };
  g.fillStyle = '#8a6a3b'; rr(8, 24); g.fill(); g.fillStyle = '#c9a66b'; rr(4, 21); g.fill(); rr(0, 18); g.save(); g.clip();
  const lay = l => { const b = l.getBoundingClientRect(); if (b.width) try { g.drawImage(l, b.left - box.left, b.top - box.top, b.width, b.height); } catch (e) { console.warn('[lockdown] photo of the board', e); } };
  layers.forEach(lay); g.restore(); if (above) lay(above);   // above: the strip over the board where a tall boss's head shows
  return c;
}
export function nameTex(s = 'ORBITAL LOCKDOWN', cols = ['#ffffff', '#a9ecff', '#5cc4ff', '#9a6bff'], at = [0, .45, .55, 1], side = 0) {   // the name of the move, drawn once
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = '900 88px Rubik, sans-serif';
  const k = Math.min(1, 960 / g.measureText(s).width); g.translate(512, 80); g.scale(k, k); g.lineWidth = 22; g.strokeStyle = '#150b2b'; g.strokeText(s, 0, 0);
  const f = side ? g.createLinearGradient(-side, 0, side, 0) : g.createLinearGradient(0, -40, 0, 44); cols.forEach((q, i) => f.addColorStop(at[i], q)); g.fillStyle = f; g.fillText(s, 0, 0); return c;
}
function linkTex() { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 64); f.addColorStop(0, 'rgba(120,120,255,0)'); f.addColorStop(.38, 'rgba(110,190,255,.35)'); f.addColorStop(.5, 'rgba(255,255,255,1)'); f.addColorStop(.62, 'rgba(110,190,255,.35)'); f.addColorStop(1, 'rgba(120,120,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 8, 64); return c; }

export const Lockdown = {
  /** get everything ready ahead of time (shaders and pictures take a moment on a phone) */
  warm() {
    if (state) return state > 0; state = -1;
    try { R = build(); if (!R) return false; state = 1; const im = new Image(); im.src = MANIFEST.basePath + 'fx/lock_aegis.webp'; im.decode().then(() => { if (R) R.art = R.tex(im); }).catch(e => console.error('[lockdown] picture', e));
      R.name = R.tex(nameTex()); R.link = R.tex(linkTex()); }
    catch (e) { console.error('[lockdown] could not start', e); R = null; state = -1; }
    return state > 0;
  },
  get on() { return !!run; },
  /** the scene hides the whole board right now: nothing under it needs drawing */
  covers(now) { if (!run) return false; const T = this.still ?? now - run.t0; return T > 0.34 && T < 2.74; },
  /** stage: element; layers: canvases to photograph, back to front; boss, tower: [x, y] inside the stage; r: the boss's size there;
      from: seconds already played (someone who comes back in the middle); calm: less movement */
  play({ stage, layers, main: board, above, boss, r, now, from = 0, calm = false }) {
    if (!this.warm()) return false; stop();
    const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return false;
    const c = photograph(stage, layers, board, above);
    const q = Math.min(1.5, window.devicePixelRatio || 1, 1150 / Math.max(W, H));
    R.size(Math.round(W * q), Math.round(H * q)); R.snap = R.tex(c);
    R.el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:6;pointer-events:none;border-radius:18px'; stage.appendChild(R.el);
    run = { t0: now - from, W, H, b0: boss, r: r || 20, calm, q }; return true;
  },
  stop,
  frame(now) {
    if (!run) return; const T = this.still ?? now - run.t0;   // still: a fixed moment, for pictures
    if (T >= LOCK_END || T < -1) return stop();
    const { gl, fb } = R, { W, H, calm } = run, u1 = (l, v) => gl.uniform1f(l, v), u2 = (l, a) => gl.uniform2f(l, a[0], a[1]);
    // ---- the timeline
    const N = sm(0, .3, T) * (1 - sm(2.8, 3, T)), cam = sm(.04, 1, T) * (1 - sm(2.46, 2.84, T)), I = T > LOCK_HIT ? T - LOCK_HIT : 0;
    const beam = T < LOCK_HIT - .05 ? 0 : cl((T - LOCK_HIT + .05) / .07) * (T < 2.42 ? 1 + .38 * Math.exp(-I * 9) + .05 * Math.sin(T * 47) : 1 - sm(2.42, 2.6, T)), charge = sm(1.1, 1.8, T) * (1 - sm(2.38, 2.56, T));
    const shake = calm ? 0 : I > 0 ? 11 * Math.exp(-I * 3.4) + (beam > .5 ? 2.2 : 0) : charge * 1.6, sx = Math.sin(T * 91) * shake, sy = Math.cos(T * 77) * shake * .8;
    const aim = [W / 2, H * .735], z = 1 + (.55 + .04 * T) * cam, B1 = [run.b0[0] + (aim[0] - run.b0[0]) * cam + sx, run.b0[1] + (aim[1] - run.b0[1]) * cam + sy], hit = [B1[0], B1[1] + run.r * .55 * z];
    const size = Math.min(H * .47, W * .92), come = back((T - .16) / .62), gone = sm(2.46, 2.8, T), hero = [W / 2 + sx * .4, H * .235 - (1 - come) * H * .55 - gone * H * .5 + Math.sin(T * 2.6) * 3 - (beam > 0 ? 5 * Math.exp(-I * 6) : 0)];
    const nose = hero[1] + size * .30, focus = [W / 2 + sx * .4, nose + H * .055], ring = sm(.8, 1.4, T) * (1 - gone);
    // ---- drawing helpers
    const full = P => { gl.useProgram(P.P); gl.bindBuffer(gl.ARRAY_BUFFER, R.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return P.u; };
    const bind = (i, t, l) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); }, go = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const into = f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, f ? f.w : R.w, f ? f.h : R.h); };
    const add = () => gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE), over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const sprite = (t, uv, x, y, w, h, rot, tint, al) => { const u = full(R.spr); bind(0, t, u.s); u2(u.S, [W, H]); u2(u.c, [x, y]); u2(u.h, [w / 2, -h / 2]); gl.uniform4f(u.uv, uv[0], uv[3], uv[2], uv[1]); u1(u.r, rot); gl.uniform4f(u.tint, tint[0], tint[1], tint[2], tint[3]); u1(u.al, al); go(); };
    const dots = (m, n, k) => { gl.useProgram(R.part.P); const u = R.part.u; gl.bindBuffer(gl.ARRAY_BUFFER, R.pts); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); u2(u.S, [W, H]); u2(u.H, hit); u2(u.A, focus); u1(u.T, T); u1(u.I, I); u1(u.m, m); u1(u.k, k); u1(u.px, run.q); gl.drawArrays(gl.POINTS, 0, n); };
    // ---- the scene
    into(fb[0]); gl.disable(gl.BLEND);
    let u = full(R.scene); bind(0, R.snap, u.snap); u2(u.S, [W, H]); u2(u.B0, run.b0); u2(u.B1, B1); u1(u.T, T); u1(u.N, N); u1(u.Z, z); u1(u.L, Math.min(1.25, beam)); u1(u.C, sm(.3, .8, T) * (1 - cl(beam))); u1(u.X, 1);
    if (T >= LOCK.t) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } else go();
    gl.enable(gl.BLEND);
    // the crystals leave the tower, circle its muzzle and send their light to the middle; far: the ones behind the beam
    const crystal = far => { if (!R.art || come < .02) return; for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + .6 + T * 1.7 + 1.1 * charge * T, d = Math.sin(a), out = back((T - .75) / .6) * (1 - gone); if (ring > .05 ? d < 0 !== far : !far) continue;
      const hx = hero[0] + [-.227, .22, -.228, .23][i] * size, hy = hero[1] + [-.146, -.15, .122, .115][i] * size, rx = focus[0] + Math.cos(a) * W * .285, ry = focus[1] + d * W * .084, x = hx + (rx - hx) * out, y = hy + (ry - hy) * out, s = size * (.25 + .10 * out * (1 + .35 * d));
      sprite(R.art, [.8, i / 4, 1, (i + 1) / 4], x, y, s, s, Math.sin(a * 2) * .15 * out, [1 + .25 * d * out, 1 + .25 * d * out, 1.05 + .2 * d * out, .16 * charge], cl(come * 3)); run['c' + i] = [x, y]; } };
    const link = p => { const q = [focus[0] - p[0], focus[1] - p[1]], l = Math.hypot(q[0], q[1]); sprite(R.link, [0, 0, 1, 1], p[0] + q[0] / 2, p[1] + q[1] / 2, l, 18 * charge, Math.atan2(q[1], q[0]), [.6, .95, 1, 0], charge * .7); };
    over(); if (T < LOCK.t) crystal(true);
    if (T < LOCK.t && R.art) { const f = .93 + charge * .07 + (beam > 0 ? .12 * Math.exp(-I * 5) : 0); sprite(R.art, [0, 0, .8, 1], hero[0], hero[1], size, size, Math.sin(T * 1.7) * .018, [f, f, f * 1.04, beam > 0 ? .22 * Math.exp(-I * 6) : .03 * charge], cl(come * 3)); }
    if (I > 0 && I < .9) dots(3, 30, 1);
    add(); u = full(R.light); u2(u.S, [W, H]); u2(u.H, hit); u2(u.A, focus); u1(u.T, T); u1(u.I, I); u1(u.R, focus[1] - nose + 4); u1(u.W, beam); u1(u.O, charge * (beam > 0 ? .75 : 1)); u1(u.U, I > 0 ? sm(0, .2, I) * (1 - sm(1.2, 1.95, I)) : 0); u1(u.D, beam > 0 || T > LOCK_HIT ? 0 : sm(1.2, 1.32, T)); go();
    if (charge > 0 && T < 2.5) { dots(0, 130, charge); for (let i = 0; i < 4; i++) if (run['c' + i]) link(run['c' + i]); }
    if (I > 0) dots(1, 220, 1); if (T > 2.1) dots(2, 60, sm(2.1, 2.5, T) * (1 - sm(3.3, 4.05, T)));
    over(); if (T < LOCK.t) crystal(false);
    const tk = sm(.14, .36, T) * (1 - sm(1.78, 1.88, T)); if (tk > 0) sprite(R.name, [0, 0, 1, 1], W / 2, H * .925, W * .9 * (1.18 - .18 * tk), W * .9 * .156, 0, [1, 1, 1, 0], tk);
    // ---- glow: the bright parts, blurred twice
    gl.disable(gl.BLEND);
    const blur = (a, b) => { for (const [s, d, x, y] of [[a, b, 1, 0], [b, a, 0, 1]]) { into(d); const q = full(R.blur); bind(0, s.t, q.s); u2(q.px, [x / s.w, y / s.h]); go(); } };
    into(fb[1]); u = full(R.bright); bind(0, fb[0].t, u.s); u2(u.px, [1 / fb[0].w, 1 / fb[0].h]); go(); blur(fb[1], fb[2]);
    into(fb[3]); u = full(R.blur); bind(0, fb[1].t, u.s); u2(u.px, [1 / fb[1].w, 0]); go(); blur(fb[3], fb[4]); blur(fb[3], fb[4]);
    into(null); u = full(R.final); bind(0, fb[0].t, u.s); bind(1, fb[1].t, u.b1); bind(2, fb[3].t, u.b2); u2(u.S, [W, H]); u2(u.H, hit); u1(u.I, T < LOCK.t ? I : 0); u1(u.N, N); u1(u.F, calm ? 0 : I > 0 ? .75 * Math.exp(-I * 17) : 0); u1(u.Q, calm ? 0 : .012 * Math.exp(-I * 5) * (I > 0 ? 1 : 0) + .0016 * N); u1(u.BAR, .045 * N); u1(u.E, 1); go();
    gl.activeTexture(gl.TEXTURE0);
  },
};
