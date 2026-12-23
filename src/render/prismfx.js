/* Prismatic Bloom (Prism Crystal Dragon): how the crystals look and how they burst. Everything is 2D and painted in the style of the
   Crystal Dragons (public/assets/fx/prism.webp, tools/art/prism-crystals.mjs), lit in WebGL with a real glow (blurred light on top).
   Two ways, on one canvas over the board:
   - burst(): the battle goes on. Crystals break out of the road, shatter into splinters that fall and bounce, light splits into colours.
   - play(): Perfect Spectrum, a three-second scene while the battle stands still (g.lock in core), once a wave: the sky fills with
     northern lights, the Dragon flies in, his white beam enters the middle crystal, leaves it as five colours, and all five burst.
   Only a picture: the rules are in core (Combat.ts, bloom). Without WebGL both return false and the caller keeps the simple drawing. */
import { MANIFEST } from '../assets/AssetManifest';
import { LOCK } from '../core/data';
import { FINAL as LAST, nameTex, photograph } from './lockdown.js';
const AW = 1000, AH = 1700, LIFE = 1.5, BIG = 2.1, END = 4.1, HIT = LOCK.hit;
export const COLS = [[1, .30, .42], [1, .68, .20], [.25, .92, .45], [.28, .72, 1], [.66, .38, 1]];
const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}';
const HEAD = 'precision highp float;varying vec2 v;';
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
// many textured pictures in one go: place, picture place, colour and how white, strength
const SVS = 'attribute vec2 p;attribute vec2 u;attribute vec4 c;attribute float a;uniform vec2 S;varying vec2 v;varying vec4 k;varying float al;void main(){v=u;k=c;al=a;gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);}';
const SFS = HEAD + 'uniform sampler2D s;varying vec4 k;varying float al;void main(){vec4 t=texture2D(s,v);if(t.a<.01)discard;vec3 q=t.rgb/t.a;vec3 c=q*k.rgb;c=mix(c,vec3(1.),k.a);gl_FragColor=vec4(c*t.a,t.a)*al;}';
// the light of one burst, in a square around it. q: place from the middle in burst radii, y down
const LFS = HEAD + `uniform float t,b,sd,ex;uniform vec3 C;` + NOISE + `
void main(){vec2 q=(v-.5)*vec2(5.2,-5.2);q.y+=.0;float d=length(q),an=atan(q.y,q.x);vec3 c=vec3(0.);
 float f=exp(-t*(b>.5?4.2:6.));
 vec2 g=q*vec2(1.,1.9);float gd=length(g);c+=C*exp(-gd*1.55)*f*1.15+C*exp(-gd*gd*3.)*exp(-t*2.4)*.55;                             // coloured light on the ground
 vec2 m=q+vec2(0.,.22);float md=length(m);c+=vec3(1.)*exp(-md*md*(9.+t*90.))*exp(-t*9.)*2.6+mix(C,vec3(1.),.35)*exp(-md*3.6)*f*1.1;  // the flash
 float a2=atan(m.y,m.x),n=ns(vec2(a2*4.+sd*9.,t*1.5+sd)),n2=ns(vec2(a2*11.-sd*5.,sd*3.+t));                                          // rays, each split into colours
 for(int i=0;i<3;i++){float o=(float(i)-1.)*.055;float w=pow(ns(vec2((a2+o)*5.5+sd*9.,sd*7.)),5.)*2.6+pow(ns(vec2((a2+o)*13.+sd*4.,sd)),7.)*2.;
  vec3 sp=i==0?vec3(1.,.25,.2):(i==1?vec3(.25,1.,.4):vec3(.3,.4,1.));c+=(sp*.75+C*.45)*w*exp(-md*(1.25+t*1.6))*smoothstep(.02,.30,md)*exp(-t*5.2)*step(m.y,.35)*(1.05+b*.5);}
 float up=exp(-abs(q.x)*(9.+t*16.))*smoothstep(.25,-.1,q.y)*exp(q.y*(b>.5?.55:1.15));c+=mix(C,vec3(1.),.45)*up*exp(-t*6.5)*(1.+b*.7);          // light shooting up
 float r=.35+1.55*(1.-exp(-t*6.)),e=gd-r,br=smoothstep(.42,.75,ns(vec2(atan(g.y,g.x)*7.+sd*6.,sd*2.)));                                   // the pressure front, in splinters
 c+=(vec3(1.,.4,.35)*exp(-pow((e-.045)*24.,2.))+vec3(.4,1.,.5)*exp(-pow(e*24.,2.))+vec3(.4,.5,1.)*exp(-pow((e+.045)*24.,2.)))*br*exp(-t*7.5)*.9;
 c*=smoothstep(2.6,1.9,max(abs(q.x),abs(q.y)));gl_FragColor=vec4(1.-exp(-c*ex),0.);}`;
// the scene: northern lights over a skyline of crystals, and the board seen through the camera, lit by every crystal in its own colour
const SCENE = HEAD + `uniform vec2 S,B0,B1,H;uniform vec3 P[5];uniform vec3 K[5];uniform float T,N,Z,I;uniform sampler2D snap;` + NOISE + `
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float star(vec2 p,float k,float d){vec2 g=floor(p/k),f=fract(p/k)-.5;float h=h1(g);vec2 o=(vec2(h1(g+3.1),h1(g+7.7))-.5)*.7;float r=length(f-o);return step(d,h)*exp(-r*r*k*k*(.35+.5*h1(g+1.7)))*(.6+.4*sin(T*(3.+9.*h)+h*40.));}
float peaks(float x,float k,float sd,out float side){float c=floor(x*k),f=fract(x*k),h=h1(vec2(c,sd)),m=.30+.4*h1(vec2(c,sd+3.));side=step(m,f);float t=f<m?f/m:(1.-f)/(1.-m);return (.35+.65*h)*t;}
void main(){vec2 p=vec2(v.x*S.x,(1.-v.y)*S.y),q=p/S.x;float y=p.y/S.y;
 vec3 sp=mix(vec3(.020,.018,.085),vec3(.10,.07,.28),smoothstep(0.,.75,y));
 sp+=vec3(.85,.92,1.)*(star(p+T*3.,21.,.72)+1.4*star(p*.9+50.+T*5.,59.,.62))*smoothstep(.62,.2,y);
 for(int i=0;i<3;i++){float f=float(i),w=q.x*2.4+f*1.7,yc=.20+.11*f+.055*sin(w*1.7+T*.9+f*2.)+(fbm(vec2(w,T*.25+f*5.))-.5)*.20,e=y-yc;
  float cur=e>0.?exp(-e*30.):exp(e*(6.5+f*2.));float st=.45+.75*ns(vec2(q.x*34.+f*9.+sin(T*.7)*2.,T*1.1+f))*ns(vec2(q.x*9.-T*.4,f*3.));
  vec3 co=mix(mix(vec3(.25,.95,.85),vec3(.98,.45,.85),smoothstep(-.02,-.16,e)),vec3(.55,.50,1.),.25+.5*ns(vec2(w,f)));sp+=co*cur*st*(.62-.10*f);}
 float sd;float pk=.60-.17*peaks(q.x+.07,5.,1.,sd);if(y>pk)sp=mix(vec3(.13,.10,.34),vec3(.20,.17,.46),sd)*(1.-.5*(y-pk)*3.)+vec3(.45,.6,.9)*exp(-(y-pk)*160.)*.5;
 pk=.67-.15*peaks(q.x,7.,5.,sd);if(y>pk)sp=mix(vec3(.065,.05,.20),vec3(.11,.085,.29),sd)+vec3(.55,.45,.95)*exp(-(y-pk)*190.)*.55;
 if(I>0.){vec2 m=p-H;float an=atan(m.x,-m.y),l=length(m)/S.x;vec3 fan=hue(clamp(an/2.5+.5,0.,1.)*.84);float r=.35+.9*pow(ns(vec2(an*8.+3.,2.)),2.)+.5*pow(ns(vec2(an*23.,7.+T*.8)),3.);sp+=fan*r*smoothstep(1.45,.9,abs(an))*exp(-l*.95)*(exp(-I*2.0)*1.05)*smoothstep(0.,.03,I);}
 vec2 s=B0+(p-B1)/Z;vec4 bd=vec4(0.);vec2 u=s/S;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)bd=texture2D(snap,u);
 bd*=1.-min(1.,N*1.15)*smoothstep(.62,.46,y+.04*(ns(q*9.)-.5));
 vec3 c=bd.rgb;float g=dot(c,vec3(.3,.6,.1));vec3 nt=mix(vec3(g)*vec3(.66,.62,1.),c,.62)*vec3(.44,.42,.70);c=mix(c,nt,N);
 vec3 li=vec3(0.);for(int i=0;i<5;i++){float d=length((p-P[i].xy)*vec2(1.,1.5))/S.x;li+=K[i]*P[i].z*(exp(-d*9.)*1.25+exp(-d*3.6)*.22);}
 c+=(bd.rgb*.9+.05*bd.a)*(1.-exp(-li*.9))*1.25;
 gl_FragColor=vec4(sp*N*(1.-bd.a)+c,max(N,bd.a));}`;
// a beam from A to B in a flat strip: u along it 0..1, y across -1..1
const BVS = 'attribute vec2 p;uniform vec2 S,A,B;uniform float w;varying vec2 v;void main(){vec2 d=normalize(B-A),n=vec2(-d.y,d.x);vec2 q=mix(A,B,p.x*.5+.5)+n*p.y*w;v=vec2(p.x*.5+.5,p.y);gl_Position=vec4(q.x/S.x*2.-1.,1.-q.y/S.y*2.,0,1);}';
const BFS = HEAD + 'uniform vec3 C;uniform float t,al,len;' + NOISE + 'void main(){float y=abs(v.y),x=v.x*len;float n=ns(vec2(x*.05-t*16.,v.y*2.));float w=.55+.45*n;vec3 c=vec3(1.)*exp(-pow(y/(.13*w),2.))*1.3+C*exp(-pow(y/(.30*w),2.))*1.2+C*exp(-y*4.2)*.5*(1.-y);c*=smoothstep(0.,.02,v.x)*al;c+=C*pow(ns(vec2(x*.11+t*9.,v.y*5.)),6.)*2.*(1.-y)*al;gl_FragColor=vec4(1.-exp(-c),0.);}';
const PVS = 'attribute vec4 d;attribute vec4 c;uniform vec2 S;uniform float px;varying vec4 k;void main(){k=vec4(c.rgb,d.w);gl_Position=vec4(d.x/S.x*2.-1.,1.-d.y/S.y*2.,0,1);gl_PointSize=max(0.,d.z*px);}';
const PFS = 'precision highp float;varying vec4 k;void main(){vec2 q=gl_PointCoord-.5;float d=length(q),e=1.-smoothstep(.3,.5,d);float g=exp(-d*d*60.)*1.3+(exp(-abs(q.x)*46.)*exp(-abs(q.y)*7.)+exp(-abs(q.y)*46.)*exp(-abs(q.x)*7.))*e;gl_FragColor=vec4((k.rgb*g+vec3(1.)*exp(-d*d*260.))*k.a,0.);}';
const BRIGHT = HEAD + 'uniform sampler2D s;uniform vec2 px;uniform float lo;void main(){vec4 a=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);a+=texture2D(s,v+o*px);}vec3 c=a.rgb*.25;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(lo,lo+.5,m),1.);}';
const BLUR = HEAD + 'uniform sampler2D s;uniform vec2 px;void main(){vec3 c=texture2D(s,v).rgb*.227;c+=(texture2D(s,v+px*1.385).rgb+texture2D(s,v-px*1.385).rgb)*.316;c+=(texture2D(s,v+px*3.231).rgb+texture2D(s,v-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}';
const FINAL = HEAD + 'uniform sampler2D s,b1,b2;uniform float dim;void main(){vec4 m=texture2D(s,v);vec3 g=texture2D(b1,v).rgb*.26+texture2D(b2,v).rgb*.34;gl_FragColor=vec4(m.rgb+g,max(m.a,dim));}';

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const back = x => { x = cl(x) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; }, R = Math.random;
let G = null, state = 0, pic = null;
const live = [], bits = [], dust = [], fly = [];
let dimT = -9, last = 0, cine = null, wings = null;
const others = [];

const load = () => { if (pic) return; pic = new Image(); pic.src = MANIFEST.basePath + 'fx/prism.webp'; pic.decode().then(() => { pic.ok = 1; if (G) G.art = G.tex(pic); }).catch(e => console.error('[prism] picture', e));
  // the Dragon in 8 of his poses (0 to 7 of his motion strip), side by side twice four, so that it fits on every phone
  const a = new Image(), b = new Image(), P = MANIFEST.basePath + 'units/jewel/jewel_lb'; a.src = P + '.webp'; b.src = P + '_act.webp';
  Promise.all([a.decode(), b.decode()]).then(() => { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) if (i) g.drawImage(b, (i - 1) * 512, 0, 512, 512, i % 4 * 512, (i >> 2) * 512, 512, 512); else g.drawImage(a, 0, 0, 512, 512); wings = c; if (G) G.dragon = G.tex(c); }).catch(e => console.error('[prism] dragon', e)); };
function build() {
  const el = document.createElement('canvas'); el.id = 'prismcv'; el.setAttribute('aria-hidden', 'true');
  const gl = el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) return null;
  const prog = (vs, fs, at) => {
    const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
    at.forEach((n, i) => gl.bindAttribLocation(P, i, n)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(P, i).name; u[k] = gl.getUniformLocation(P, k); } return { P, u };
  };
  const o = { el, gl, prog, fb: [], w: 0, h: 0, quad: gl.createBuffer(), dyn: gl.createBuffer(), spr: prog(SVS, SFS, ['p', 'u', 'c', 'a']), light: prog(VS, LFS, ['p']), beam: prog(BVS, BFS, ['p']), pts: prog(PVS, PFS, ['d', 'c']), bright: prog(VS, BRIGHT, ['p']), blur: prog(VS, BLUR, ['p']), final: prog(VS, FINAL, ['p']), scene: prog(VS, SCENE, ['p']), last: prog(VS, LAST, ['p']) };
  gl.bindBuffer(gl.ARRAY_BUFFER, o.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  o.tex = src => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (src) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } return t; };
  o.size = (w, h) => { if (o.w === w && o.h === h) return; o.w = el.width = w; o.h = el.height = h; for (const f of o.fb) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
    o.fb = [1, 3, 3, 9, 9].map(k => { const f = { w: Math.max(1, Math.round(w / k)), h: Math.max(1, Math.round(h / k)), t: o.tex(), f: gl.createFramebuffer() }; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, f.w, f.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.t, 0); return f; }); };
  o.name = o.tex(nameTex('PERFECT SPECTRUM', ['#ff8fa3', '#ffd37a', '#9df5b4', '#8fdcff', '#d3a8ff'], [0, .27, .5, .73, 1], 470));
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); console.warn('[prism] graphics context lost'); el.remove(); G = null; state = 0; cine = null; live.length = bits.length = dust.length = 0; });
  return o;
}

export const Prism = {
  /** other effects that this engine lights: {on, draw(tools), clear()} (starfx.js) */
  add(p) { others.push(p); },
  dust(p) { if (dust.length < 260) dust.push(p); },
  /** get ready ahead of time (called when a Dragon that needs it stands on the board). pics: the crystals and the Prism Dragon too */
  warm(pics = true) { if (pics) load(); if (state) return state > 0; state = -1; try { G = build(); if (G) { state = 1; if (pic && pic.ok) G.art = G.tex(pic); if (wings) G.dragon = G.tex(wings); } } catch (e) { console.error('[prism] could not start', e); G = null; state = -1; } return state > 0; },
  /** a crystal bursts at (x, y) on the board, r wide, colour n; big: Perfect Spectrum, from: the Dragon [x, y] (his beam enters the middle crystal).
      Returns false when this device cannot show it */
  burst(x, y, r, n, big, now, from) {
    if (!this.warm() || !G.art) return false; if (big) dimT = now;
    const d = big ? .20 : 0; live.push({ x, y, r, n: n % 5, big: big ? 1 : 0, t0: now + d, sd: R(), from, done: 0,
      sp: Array.from({ length: big ? 9 : 7 }, (_, i, N = big ? 9 : 7) => { const q = (i + .5) / N * 2 - 1; return { q, k: (i + n) % 2, h: (1.05 - .45 * Math.abs(q)) * (.8 + .4 * R()), z: (i % 2 ? 1 : -1) * (.3 + .5 * R()), d: Math.abs(q) * .05 + R() * .03 }; }) }); return true;
  },
  /** Perfect Spectrum: the scene. pts: the five crystals [x, y, quarters filled] on the board; stage, layers, board, above: see photograph; s: CSS pixels per board unit */
  play({ stage, layers, board, above, pts, s, now, from = 0, calm = false }) {
    if (!this.warm() || !G.art) return false; this.clear(); const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return false;
    const a = stage.getBoundingClientRect(), b = board.getBoundingClientRect(); G.snap = G.tex(photograph(stage, layers, board, above));
    cine = { t0: now - from, pts, ox: b.left - a.left, oy: b.top - a.top, s, calm, done: from > HIT }; last = now; return true;
  },
  covers(now) { if (!cine) return false; const T = this.still ?? now - cine.t0; return T > .34 && T < 2.74; },
  get on() { return !!cine || live.length + bits.length + dust.length > 0 || others.some(p => p.on); },
  clear() { live.length = bits.length = dust.length = fly.length = 0; cine = null; for (const p of others) p.clear(); if (G) { G.el.remove(); if (G.snap) { G.gl.deleteTexture(G.snap); G.snap = null; } } },
  /** draws the crystal that still stands on the road (on the board's own canvas): ch 0..1 full, grow 0..1 coming up. false: not loaded yet */
  stand(c, x, y, n, ch, grow, t) {
    load(); if (!pic.ok) return false; const h = (30 + 24 * ch) * grow, w = h, q = .5 + .5 * Math.sin(t * 5 + n * 1.3), [r, g, b] = COLS[n % 5].map(v => Math.round(v * 255));
    c.save(); c.translate(x, y + 9); const gl = c.createRadialGradient(0, -h * .1, 1, 0, -h * .1, h * .8); gl.addColorStop(0, `rgba(${r},${g},${b},${.35 + .4 * ch})`); gl.addColorStop(1, `rgba(${r},${g},${b},0)`); c.save(); c.scale(1, .5); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, h * .8, 0, 7); c.fill(); c.restore();
    c.imageSmoothingQuality = 'high'; c.drawImage(pic, 0, (n % 5) * 340, 340, 340, -w / 2, -h * .955, w, h);
    if (ch > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = ch * (.22 + .3 * q * (ch >= 1 ? 1.4 : .6)); c.drawImage(pic, 0, (n % 5) * 340, 340, 340, -w / 2, -h * .955, w, h); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    for (let i = 0; i < 4; i++) { c.fillStyle = i < Math.round(ch * 4) ? `rgb(${r},${g},${b})` : '#23263f'; c.strokeStyle = '#12132a'; c.lineWidth = 1.1; c.save(); c.translate((i - 1.5) * 7, 6); c.rotate(.7854); c.beginPath(); c.rect(-2, -2, 4, 4); c.fill(); c.stroke(); c.restore(); }
    c.restore(); return true;
  },
  /** once per frame. stage: element; board: its canvas; s: CSS pixels per board unit */
  frame(now, stage, board, s) {
    let dt = Math.min(.05, Math.max(0, now - last)); last = now; if (!G || !this.on) { if (G && G.el.parentNode) G.el.remove(); return; }
    const { gl } = G, W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
    const q = Math.min(1.5, window.devicePixelRatio || 1, 1000 / Math.max(W, H)); G.size(Math.round(W * q), Math.round(H * q));
    if (G.el.parentNode !== stage) { G.el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;border-radius:18px'; stage.appendChild(G.el); } G.el.style.zIndex = cine ? 6 : 3;
    const a = stage.getBoundingClientRect(), b = board.getBoundingClientRect(), ox = b.left - a.left, oy = b.top - a.top, { fb } = G; let X = x => ox + x * s, Y = y => oy + y * s;
    // ---- Perfect Spectrum: the timeline and the camera (from here on X, Y and s look through it)
    let V = null; if (cine) {
      const T = this.still ?? now - cine.t0; if (T >= END || T < -1) { this.clear(); return; }
      if (T < LOCK.t) {
        const I = Math.max(0, T - HIT), cam = sm(.04, 1, T) * (1 - sm(2.46, 2.84, T)), xs = cine.pts.map(p => p[0]), ys = cine.pts.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2, wide = Math.max(Math.max(...xs) - Math.min(...xs) + 70, 130) * cine.s, tall = (Math.max(...ys) - Math.min(...ys)) * cine.s;
        const z = 1 + (cl(Math.min(W / wide, H * .34 / Math.max(1, tall)), 1, 1.5) - 1 + .05 * T) * cam, B0 = [cine.ox + mx * cine.s, cine.oy + my * cine.s], aim = [W / 2, H * (.80 - Math.min(.12, tall * z / H * .5))], pre = sm(1.3, HIT, T) * (I > 0 ? 0 : 1);
        const k = cine.calm ? 0 : I > 0 ? 11 * Math.exp(-I * 3.6) : pre * 2, B1 = [B0[0] + (aim[0] - B0[0]) * cam + Math.sin(T * 91) * k, B0[1] + (aim[1] - B0[1]) * cam + Math.cos(T * 77) * k * .8], w = cine;
        V = { T, I, z, B0, B1, pre, N: sm(0, .3, T) * (1 - sm(2.8, 3, T)) }; s = w.s * z;
        // on a road that runs up the screen or round a corner they would stand in each other's way: there they come up in a row in front of the camera
        w.show = w.pts; if (tall > 24 * w.s) { const g = sm(.30, .55, T) * (1 - sm(2.46, 2.8, T)), dir = w.pts[4][0] - w.pts[0][0] < -8 ? -1 : 1; w.show = w.pts.map((p, n) => [p[0] + ((W * (.5 + (n - 2) * .19 * dir) - B1[0]) / z + B0[0] - w.ox - p[0] * w.s) / w.s * g, p[1] + ((H * .80 - B1[1]) / z + B0[1] - w.oy - p[1] * w.s) / w.s * g, p[2]]); }
        X = x => B1[0] + (w.ox + x * w.s - B0[0]) * z; Y = y => B1[1] + (w.oy + y * w.s - B0[1]) * z;
        if (I > 0 && !w.done) { w.done = 1; w.show.forEach(([x, y], n) => this.burst(x, y, 100, n, 0, now, null)); live.forEach(o => { o.big = 1; o.cut = .30; }); for (let i = 0; i < 26; i++) fly.push({ n: i % 5, k: Math.floor(R() * 9), a: -1.57 + (R() - .5) * 3.6, v: .25 + .75 * R(), r: R() * 6.28, w: (R() - .5) * 9, d: R() * .22 }); }
        if (I > 0) dt *= .62;   // the splinters fall a little slower than life
      }
    }
    const shards = [], ONE = [1, 1, 1], pic4 = (cx, cy, w, h, rot, u0, v0, uw, vh, col, wh, al, foot = .5, vb = shards) => {   // one picture; foot: which height of it stands on (cx, cy)
      const ca = Math.cos(rot), sa = Math.sin(rot), P = [[-.5, -foot], [.5, -foot], [-.5, 1 - foot], [.5, 1 - foot]].map(([i, j]) => [cx + i * w * ca - j * h * sa, cy + i * w * sa + j * h * ca]), U = [[u0, v0], [u0 + uw, v0], [u0, v0 + vh], [u0 + uw, v0 + vh]];
      for (const k of [0, 1, 2, 2, 1, 3]) vb.push(P[k][0], P[k][1], U[k][0] / AW, U[k][1] / AH, col[0], col[1], col[2], wh, al); };
    // ---- the bursts: spikes come up, then break
    const later = []; for (const o of live) {
      const t = now - o.t0, u = o.r * s / 100 * (o.big ? 1.12 : 1), cx = X(o.x), cy = Y(o.y) + 6 * s, brk = o.cut || (o.big ? .34 : .24); o.t = t;
      if (t < 0) { const k = 1 + t * 5; pic4(cx, cy, 52 * s * (1 + .1 * k), 52 * s * (1 + .1 * k), Math.sin(now * 70) * .03 * k, 0, o.n * 340, 340, 340, ONE, .55 * k, 1, .955); continue; }   // the full crystal trembles and turns white
      if (t < brk) { for (const e of [...o.sp].sort((p, w) => p.z - w.z)) { const g = back((t - e.d) / .11), h = 78 * u * e.h * g; if (t < e.d) continue; pic4(cx + e.q * 30 * u, cy + e.z * 9 * u, h * .47, h, e.q * .95, 340 + e.k * 160, o.n * 340, 160, 340, ONE, .45 * Math.exp(-t * 16) + .6 * sm(brk - .07, brk, t), 1, .96); } }
      else if (!o.done) { o.done = 1; shatter(o, u / s); }
      if (t > (o.big ? BIG : LIFE)) o.end = 1; later.push(o);
    }
    for (let i = live.length - 1; i >= 0; i--) if (live[i].end) live.splice(i, 1);
    // ---- shards: thrown out, fall, bounce once, fade (board units, z up)
    for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.t += dt; if (p.t > p.life) { bits.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 420 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -.38; p.vx *= .5; p.vy *= .5; p.w *= .5; } p.f += p.w * dt; p.rot += p.w * .16 * dt;
      const al = 1 - sm(p.life * .72, p.life, p.t), g = p.s * s * (1 + p.z * .004), f = Math.cos(p.f), q2 = Math.abs(f); pic4(X(p.x), Y(p.y - p.z), g * (.22 + .78 * q2), g, p.rot, 660 + p.k % 3 * 113, p.n * 340 + Math.floor(p.k / 3) * 113, 113, 113, ONE, .5 * Math.exp(-p.t * 11) + (q2 > .95 ? .35 : 0), al); }
    const db = []; for (let i = dust.length - 1; i >= 0; i--) { const p = dust[i]; p.t += dt; if (p.t > p.life) { dust.splice(i, 1); continue; } if (p.t < 0) continue; const e = Math.exp(-3.2 * dt); p.vx *= e; p.vy = p.vy * e + 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt; db.push(X(p.x), Y(p.y), p.s * s * (1 - p.t / p.life * .6), (1 - p.t / p.life) * (.55 + .45 * Math.sin(now * 28 + p.x)), ...p.c, 1); }
    // ---- draw
    const at = (n, ...L) => { let o = 0; const st = L.reduce((x, y) => x + y, 0) * 4; for (let i = 0; i < 4; i++) if (i < L.length) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, L[i], gl.FLOAT, false, st, o); o += L[i] * 4; } else gl.disableVertexAttribArray(i); };
    const full = P => { gl.useProgram(P.P); gl.bindBuffer(gl.ARRAY_BUFFER, G.quad); at(0, 2); return P.u; }, go = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4), bind = (i, t, l) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); };
    const into = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, f ? f.w : w, f ? f.h : h); };
    into(fb[0]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA), add = () => gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    const sprites = (vb, t) => { if (!vb.length || !t) return; const P = G.spr; gl.useProgram(P.P); gl.bindBuffer(gl.ARRAY_BUFFER, G.dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vb), gl.DYNAMIC_DRAW); at(0, 2, 2, 4, 1); bind(0, t, P.u.s); gl.uniform2f(P.u.S, W, H); gl.drawArrays(gl.TRIANGLES, 0, vb.length / 9); };
    const beam = (A, B, w, C, al) => { const u = full(G.beam); gl.uniform2f(u.S, W, H); gl.uniform2f(u.A, ...A); gl.uniform2f(u.B, ...B); gl.uniform1f(u.w, w); gl.uniform3f(u.C, ...C); gl.uniform1f(u.t, now % 50); gl.uniform1f(u.al, al); gl.uniform1f(u.len, Math.hypot(B[0] - A[0], B[1] - A[1])); go(); };
    if (V) stageSet(V, { W, H, X, Y, s, now, pic4, ONE, sprites, beam, full, go, bind, add, over });
    sprites(shards, G.art);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    for (const o of later) if (o.t < 1.2) { const u = full(G.light), h = o.r * s * .62 * 2.6 * (o.big ? 1.2 : 1), cx = X(o.x), cy = Y(o.y); gl.viewport(Math.round((cx - h) * q), Math.round((H - cy - h) * q), Math.round(h * 2 * q), Math.round(h * 2 * q)); gl.uniform1f(u.t, o.t); gl.uniform1f(u.b, o.big); gl.uniform1f(u.ex, V ? .40 : .46); gl.uniform1f(u.sd, o.sd); gl.uniform3f(u.C, ...COLS[o.n]); go(); }
    if (!cine) {
      const square = (cx, cy, h) => { gl.viewport(Math.round((cx - h) * q), Math.round((H - cy - h) * q), Math.round(h * 2 * q), Math.round(h * 2 * q)); go(); };
      const burstLight = (cx, cy, h, t, sd, C, ex) => { const u = full(G.light); gl.uniform1f(u.t, t); gl.uniform1f(u.b, 0); gl.uniform1f(u.sd, sd); gl.uniform1f(u.ex, ex); gl.uniform3f(u.C, ...C); square(cx, cy, h); };
      for (const p of others) if (p.on) p.draw({ gl, G, X, Y, s, W, H, now, dt, full, over, add, square, burstLight }); add();
    }
    gl.viewport(0, 0, G.w, G.h);
    // Perfect Spectrum: white light in, five colours out
    const S5 = live.filter(o => o.big), mid = S5.find(o => o.n === 2); if (mid && mid.from && !cine) { const T = now - dimT, e = sm(0, .10, T) * (1 - sm(.42, .75, T)); if (e > 0) {
      const m = [X(mid.x), Y(mid.y) - 20 * s]; beam([X(mid.from[0]), Y(mid.from[1]) - 16 * s], m, 17 * s, [.75, .92, 1], e * 1.2); if (T > .10) for (const o of S5) if (o !== mid) { const k = sm(.10, .18, T), B = [X(o.x), Y(o.y) - 20 * s]; beam(m, [m[0] + (B[0] - m[0]) * k, m[1] + (B[1] - m[1]) * k], 13 * s, COLS[o.n], e); } } }
    if (db.length) { const P = G.pts; gl.useProgram(P.P); gl.bindBuffer(gl.ARRAY_BUFFER, G.dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(db), gl.DYNAMIC_DRAW); at(0, 4, 4); gl.uniform2f(P.u.S, W, H); gl.uniform1f(P.u.px, q); gl.drawArrays(gl.POINTS, 0, db.length / 8); }
    if (V) {   // splinters that fly past the camera, and the name
      const f = [], m = [X(cine.show[2][0]), Y(cine.show[2][1]) - 20 * s]; for (const p of fly) { const t = V.I - p.d; if (t <= 0 || t > .95) continue; const e = t / .95, l = W * (.15 + 1.25 * p.v) * e * (.6 + .7 * e), g = W * (.06 + .34 * p.v * e * e); pic4(m[0] + Math.cos(p.a) * l, m[1] + Math.sin(p.a) * l * 1.15 + W * .5 * e * e, g * (.35 + .65 * Math.abs(Math.cos(p.r + p.w * t))), g, p.r + p.w * t * .5, 660 + p.k % 3 * 113, p.n * 340 + Math.floor(p.k / 3) * 113, 113, 113, ONE, .35 * Math.exp(-t * 6), 1 - sm(.6, .95, t), .5, f); }
      over(); sprites(f, G.art); const tk = sm(.14, .36, V.T) * (1 - sm(1.78, 1.88, V.T)), n = []; if (tk > 0) { const w = W * .9 * (1.18 - .18 * tk); pic4(W / 2, H * .925, w, w * .156, 0, 0, 0, AW, AH, ONE, 0, tk, .5, n); sprites(n, G.name); }
    }
    // ---- glow
    gl.disable(gl.BLEND); const blur = (A, B) => { for (const [f, d, x, y] of [[A, B, 1, 0], [B, A, 0, 1]]) { into(d); const u = full(G.blur); bind(0, f.t, u.s); gl.uniform2f(u.px, x / f.w, y / f.h); go(); } };
    into(fb[1]); let u = full(G.bright); bind(0, fb[0].t, u.s); gl.uniform2f(u.px, 1 / fb[0].w, 1 / fb[0].h); gl.uniform1f(u.lo, V ? .80 : .72); go(); blur(fb[1], fb[2]); into(fb[3]); u = full(G.blur); bind(0, fb[1].t, u.s); gl.uniform2f(u.px, 1 / fb[1].w, 0); go(); blur(fb[3], fb[4]);
    into(null, G.w, G.h);
    if (V) { const { I, N } = V, U = full(G.last), c = cine.calm; bind(0, fb[0].t, U.s); bind(1, fb[1].t, U.b1); bind(2, fb[3].t, U.b2); gl.uniform2f(U.S, W, H); gl.uniform2f(U.H, X(cine.show[2][0]), Y(cine.show[2][1])); gl.uniform1f(U.I, I); gl.uniform1f(U.N, N); gl.uniform1f(U.F, c || !I ? 0 : .62 * Math.exp(-I * 17)); gl.uniform1f(U.Q, c ? 0 : .013 * Math.exp(-I * 4) * (I > 0 ? 1 : 0) + .0016 * N); gl.uniform1f(U.BAR, .045 * N); gl.uniform1f(U.E, .85); go(); gl.activeTexture(gl.TEXTURE0); return; }
    u = full(G.final); bind(0, fb[0].t, u.s); bind(1, fb[1].t, u.b1); bind(2, fb[3].t, u.b2); const T = now - dimT; gl.uniform1f(u.dim, .58 * sm(0, .12, T) * (1 - sm(.55, 1.15, T))); go(); gl.activeTexture(gl.TEXTURE0);
  },
};
/** the scene behind the splinters: sky and board, the grown crystals, the Dragon, his beam and its five colours */
function stageSet(V, { W, H, X, Y, s, now, pic4, ONE, sprites, beam, full, go, bind, add, over }) {
  const { gl } = G, { T, I, pre } = V, P = cine.show, u = full(G.scene), at = P.map(([x, y]) => [X(x), Y(y) + 7 * s]), gone = I > 0, up = n => back((T - .5 - n * .11) / .4) * (gone ? 0 : 1);
  const come = back((T - .14) / .72), away = sm(2.42, 2.8, T), size = Math.min(W * 1.06, H * .66), flap = Math.sin(T * 7.5), dr = [W * .5 - (1 - come) * W * .5 + away * W * .7, H * .285 - (1 - come) * H * .5 - away * H * .55 + flap * H * .008 - (gone ? H * .02 * Math.exp(-I * 6) : 0)], mouth = [dr[0] + size * .092, dr[1] - size * .135];
  const split = sm(1.42, 1.56, T), ray = gone ? 1 - sm(0, .10, I) : sm(1.24, 1.34, T), lit = n => gone ? 1.5 * Math.exp(-I * 2.4) : .42 * cl(up(n)) + (n === 2 ? 1 : split) * pre * .55;
  gl.disable(gl.BLEND); bind(0, G.snap, u.snap); gl.uniform2f(u.S, W, H); gl.uniform2f(u.B0, ...V.B0); gl.uniform2f(u.B1, ...V.B1); gl.uniform2f(u.H, ...at[2]); gl.uniform1f(u.T, T); gl.uniform1f(u.N, V.N); gl.uniform1f(u.Z, V.z); gl.uniform1f(u.I, I);
  gl.uniform3fv(u['P[0]'], at.flatMap((p, n) => [p[0], p[1], lit(n)])); gl.uniform3fv(u['K[0]'], COLS.flat()); go(); gl.enable(gl.BLEND); over();
  // the Dragon: gliding, then leaning into his breath
  if (G.dragon && T < LOCK.t) { const pose = T < 1.05 ? [0, 1, 2, 3, 2, 1][Math.floor(T * 8) % 6] : T < 1.16 ? 4 : T < 1.26 ? 5 : T < 1.32 ? 6 : gone && I > .3 ? [0, 1, 2, 3, 2, 1][Math.floor(T * 8) % 6] : 7, d = []; pic4(dr[0], dr[1], size, size * (1 + .012 * flap), -.05 * (1 - come) + away * .22 + .015 * flap, pose % 4 * AW / 4, (pose >> 2) * AH / 2, AW / 4, AH / 2, [.90, .88, .93], gone ? .25 * Math.exp(-I * 7) : 0, cl(come * 3), .5, d); sprites(d, G.dragon); }
  // the crystals, from their size on the road to giants
  const c = []; if (!gone) at.map((p, n) => [p, n]).sort((a, b) => a[0][1] - b[0][1] || (a[1] === 2 ? -1 : 1)).forEach(([p, n]) => { const h0 = 30 + 6 * P[n][2], h = (h0 + ((n === 2 ? 158 : 88) - h0) * up(n)) * s, sh = cine.calm ? 0 : pre * 2.2 * s * Math.sin(now * 83 + n * 2); pic4(p[0] + sh, p[1], h, h * (1 + .02 * Math.sin(T * 5 + n)), 0, 0, n * 340, 340, 340, [.97, .97, .97], (n === 2 ? 1 : split) * (pre * .22 + .5 * sm(HIT - .10, HIT, T)), 1, .955, c); }); sprites(c, G.art);
  add(); if (ray > 0) {
    const m = [at[2][0], at[2][1] - 128 * s], k = sm(1.24, 1.36, T); beam(mouth, [mouth[0] + (m[0] - mouth[0]) * k, mouth[1] + (m[1] - mouth[1]) * k], W * .050 * (1 + .12 * Math.sin(now * 60)), [.60, .84, 1], ray);
    if (split > 0) at.forEach((p, n) => { if (n !== 2) beam(m, [m[0] + (p[0] - m[0]) * split, m[1] + (p[1] - 58 * s - m[1]) * split], W * .046, COLS[n], ray * 1.1); });
    for (let i = 0; i < 2; i++) dust.push({ x: P[2][0], y: P[2][1] - 30, vx: (R() - .5) * 190, vy: (R() - .7) * 150, s: 5 + 8 * R(), c: COLS[Math.floor(R() * 5)], t: 0, life: .3 + .4 * R() });
  }
  over();
}
/** the spikes break: shards and glittering dust (u: size against a normal burst) */
function shatter(o, u) {
  const many = bits.length > 150 ? .5 : 1, k = (o.big ? 1.25 : 1);
  for (let i = 0, n = Math.round((o.big ? 30 : 24) * many); i < n; i++) { const a = R() * 6.2832, v = (45 + 165 * R() * R()) * u * k, e = R(), n2 = o.big && R() < .3 ? Math.floor(R() * 5) : o.n;
    bits.push({ x: o.x + Math.cos(a) * 14 * e, y: o.y + 4 + Math.sin(a) * 6 * e, z: 8 + 46 * R() * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, vz: (60 + 150 * R()) * k, s: (12 + 20 * R() * R()) * u * 1.15, k: Math.floor(R() * 9), n: n2, f: R() * 6.28, w: (R() - .5) * 26, rot: R() * 6.28, t: 0, life: .75 + .55 * R() }); }
  for (let i = 0, n = Math.round((o.big ? 46 : 30) * many); i < n; i++) { const a = R() * 6.2832, v = (30 + 210 * R()) * u * k; dust.push({ x: o.x, y: o.y - 22 * R(), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - 50, s: 5 + 9 * R(), c: R() < .3 ? [1, 1, 1] : R() < .3 ? COLS[Math.floor(R() * 5)] : COLS[o.n], t: -R() * .06, life: .5 + .8 * R() }); }
}
