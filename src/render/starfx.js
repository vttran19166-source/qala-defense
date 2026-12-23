/* Solar Corona (Dwarf Star Dragon): the star he carries on his chest, let loose on the road. He throws it down, it rolls along with a tail
   of blue and violet flames, the road behind it keeps burning in the same fire, and at the end the star bursts. Painted flat like the
   characters (ink line, bands of colour) with real light on top; the battle goes on. Drawn by the light engine of prismfx.js.
   Only a picture: where the star rolls and what burns comes from the cast in core (Combat.ts, corona). */
import { Prism } from './prismfx.js';
const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){return .55*ns(p)+.29*ns(p*2.1+5.)+.16*ns(p*4.3+9.);}'
  // his fire from the rim (k 0) to the heart (k 1): ink, violet, blue, light blue, pale yellow, white; e: how soft the steps are
  + 'vec4 fire(float k,float e){vec3 c=vec3(.10,.05,.22);c=mix(c,vec3(.40,.20,.80),smoothstep(.07-e,.07+e,k));c=mix(c,vec3(.52,.32,.96),smoothstep(.17-e,.17+e,k));c=mix(c,vec3(.24,.48,.98),smoothstep(.29-e,.29+e,k));c=mix(c,vec3(.36,.74,1.),smoothstep(.43-e,.43+e,k));c=mix(c,vec3(.72,.95,1.),smoothstep(.58-e,.58+e,k));c=mix(c,vec3(1.,.93,.55),smoothstep(.72-e,.72+e,k));c=mix(c,vec3(1.,1.,.96),smoothstep(.86-e,.86+e,k));return vec4(c,smoothstep(-e,e,k));}';
const HEAD = 'precision highp float;varying vec2 v;' + NOISE, VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
// the star in a square of 2 x 2, its ball .30 wide; D: the way it rolls on the screen (y down)
const STAR = HEAD + `uniform float t,al;uniform vec2 D;
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float r=length(q);if(r>1.)discard;vec2 n=q/max(r,.001);float R=.30;
 float back=max(0.,dot(q,-D)),side=dot(q,vec2(-D.y,D.x));                                      // flames blow back along its path, and up
 float rr=length(q+D*back*.50+vec2(0.,max(0.,-q.y)*.16));
 // tongues that stream outwards: two flows that take turns, so that they never wind up
 float a=0.,b=0.;for(int i=0;i<2;i++){float g=t*1.15+float(i)*.5,e=fract(g),w=1.-abs(e*2.-1.),o=floor(g)*3.7+float(i)*11.;a+=w*fbm(n*1.9+q*2.2-n*e*1.7+o);b+=w*fbm(n*4.2+q*4.5-n*e*3.0+o+30.);}
 float len=.07+.95*pow(max(0.,a-.18),1.35)+.20*(b-.35)+back*.34;float k=1.-(rr-R*.96)/max(.05,len);k=min(k,.92);
 vec4 f=fire(k*.60+max(0.,b-.52)*k*.85,.016);f.a*=step(R*.8,r)*(1.-smoothstep(.90,1.,r));vec3 c=f.rgb*f.a;float A=f.a;
 for(int i=0;i<3;i++){float s=float(i)*2.1+floor(t*.9+float(i)*.37)*1.7,e=fract(t*.9+float(i)*.37);vec2 o=vec2(cos(s),sin(s))*R*.98;float w=R*(.20+.26*e),l=abs(length((q-o)*vec2(1.,1.))-w);  // loops of fire that leap off its edge
  float g=(1.-smoothstep(.010,.018,l))*step(R,r)*sin(e*3.14);c=mix(c,mix(vec3(1.,.92,.60),vec3(.45,.75,1.),e),g);A=max(A,g);}
 if(r<R+.02){float z=sqrt(max(0.,1.-r*r/(R*R)));vec2 u=q/R/(.55+z)-D*t*1.9;float g=fbm(u*2.6),h=fbm(u*5.7+t*.35);                                                                               // the ball: boiling cells that roll with it
  vec3 s=mix(vec3(.60,.88,1.),vec3(.93,.99,1.),smoothstep(.40,.46,g));s=mix(s,vec3(.42,.76,1.),smoothstep(.60,.63,h)*.8);s=mix(s,vec3(1.,.96,.72),smoothstep(.66,.70,g)*.9);
  s=mix(vec3(.22,.34,.90),s,smoothstep(.12,.50,z));s=mix(s,vec3(1.),smoothstep(.34,.10,length(q/R-vec2(-.34,-.40)))*.70);
  s=mix(vec3(.11,.07,.30),s,smoothstep(R-.004,R-.022,r));float m=1.-smoothstep(R-.004,R+.008,r);c=mix(c,s,m);A=max(A,m);}
 vec3 gl=(vec3(.30,.55,1.)*exp(-max(0.,r-R)*5.2)*.16+vec3(.55,.28,1.)*exp(-max(0.,r-R)*2.6)*.24)*(1.-smoothstep(.72,1.,r));
 gl_FragColor=vec4(c+gl*(1.-A*.6),A)*al;}`;
// one burning spot of the road: scorched ground and three flames. The square is 2 wide, its foot .72 down
const ROAD = HEAD + `uniform float t,al,sd;
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float y=.62-q.y;vec3 c=vec3(0.);float A=0.;vec2 g=(q-vec2(0.,.62))*vec2(1.,2.5);float gd=length(g);
 A=.42*smoothstep(.80,.35,gd+.16*ns(q*7.+sd));c=vec3(.07,.05,.16)*A;float cr=pow(1.-abs(fbm(g*3.4+sd*7.)-.5)*2.,9.);c+=(vec3(.35,.70,1.)*cr*1.1+vec3(.45,.28,1.)*.30)*smoothstep(.85,.1,gd);
 for(int i=0;i<3;i++){float f=float(i),x0=(f-1.)*.42+(h1(vec2(sd,f))-.5)*.2,h=(i==1?1.25:.90)*(.8+.35*h1(vec2(f,sd)))*(.90+.10*sin(t*7.+f*2.+sd*9.)),yy=y+(i==1?-.05:.08),e=yy/h;
  if(e>-.12&&e<1.15){float n=fbm(vec2(q.x*3.1+sd*13.+f*5.,yy*2.3-t*3.1)),x=q.x-x0+(n-.5)*.62*max(0.,e)+sin(t*4.+f*3.+yy*3.+sd*6.)*.07*max(0.,e);
   float w=.27*(1.-.86*max(0.,e))*smoothstep(-.12,.16,e)+.012,k=(1.-abs(x)/w)*.95-max(0.,e)*.30-(fbm(vec2(q.x*6.+f*9.,yy*5.-t*5.))-.5)*.75*max(0.,e);vec4 o=fire(k*(.55+.45*al),.030);c=mix(c,o.rgb,o.a);A=max(A,o.a);}}
 c+=vec3(.34,.42,1.)*exp(-length(q-vec2(0.,.30))*2.7)*.30*(1.-smoothstep(.75,1.,length(q)));
 gl_FragColor=vec4(c,A)*al;}`;
const BLUE = [.42, .62, 1], VIOLET = [.62, .36, 1], GOLD = [1, .85, .45], R = Math.random, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
let list = [], paths = null; const ends = [], RAD = 58, THROW = .30;

export const Star = {
  /** once per frame, before the engine draws: the running casts; at(d): place on the road. Marks the casts it draws (s._gl) */
  sync(G, at, now) {
    paths = at; list = G.casts.filter(s => s.k === 'corona'); if (!list.length) return;
    if (!Prism.warm(false)) { for (const s of list) s._gl = 0; return; }
    for (const s of list) { s._gl = 1; if (s._t0 == null) s._t0 = s.t < s.d - .5 ? now - 9 : now; const U = s.u.ult; if (s.t <= U.trail && !s._end) { s._end = 1; if (now - s._t0 < 60 && s.t > U.trail - .5) { const [x, y] = at(s.pos); ends.push({ x, y, t0: now, sd: R() }); for (let i = 0; i < 46; i++) spark(x, y - 10, 60 + 190 * R(), R() < .5 ? BLUE : R() < .6 ? VIOLET : GOLD, 6 + 9 * R(), .5 + .6 * R()); } } }
  },
  get on() { return list.length + ends.length > 0; },
  clear() { list = []; ends.length = 0; },
  draw(E) {
    const { gl, G, X, Y, s, now, full, over, add, square, burstLight, dt } = E; if (!G.star) { G.star = G.prog(VS, STAR, ['p']); G.road = G.prog(VS, ROAD, ['p']); }
    const put = []; for (const c of list) {
      const U = c.u.ult; c.fire.forEach(f => { if (f.sd == null) f.sd = (f.d * .0137) % 1; const [x, y] = paths(f.d); put.push({ y, x, f }); });
      if (c.t > U.trail) { const age = now - c._t0, [x1, y1] = paths(c.pos), [x2, y2] = paths(c.pos - 5), l = Math.hypot(x2 - x1, y2 - y1) || 1, q = cl(age / THROW), fly = c.x0 != null && q < 1, e = q * q * (3 - 2 * q); if (!c._D) c._D = [0, 1];
        const k = 1 - Math.exp(-7 * dt); c._D = [c._D[0] + ((x2 - x1) / l - c._D[0]) * k, c._D[1] + ((y2 - y1) / l - c._D[1]) * k];
        const x = fly ? c.x0 + (x1 - c.x0) * e : x1, y = (fly ? c.y0 - 14 + (y1 - c.y0 + 14) * e - Math.sin(q * 3.14) * 34 : y1) - 8, out = cl((c.t - U.trail) / .25);
        put.push({ y: y + 60, x, star: c, sy: y, r: RAD * (fly ? .35 + .65 * e : 1) * (out < 1 ? .35 + .65 * out : 1 + .03 * Math.sin(now * 9)) }); if (!E.still && R() < dt * 34) spark(x + (R() - .5) * 34, y + (R() - .5) * 26, 14 + 40 * R(), R() < .55 ? BLUE : R() < .5 ? GOLD : VIOLET, 4 + 6 * R(), .4 + .6 * R()); }
    }
    put.sort((a, b) => a.y - b.y); over(); for (const p of put) {
      if (p.f) { const { f } = p, al = cl(f.t * 1.6) * cl((p.f.age = (p.f.age || 0) + dt) * 6), u = full(G.road), h = 30; gl.uniform1f(u.t, (now + f.sd * 40) % 97); gl.uniform1f(u.sd, f.sd); gl.uniform1f(u.al, al); square(X(p.x), Y(p.y + 6) - .62 * h * s, h * s); }
      else { const u = full(G.star), D = p.star._D, l = Math.hypot(...D) || 1; gl.uniform1f(u.t, now % 97); gl.uniform1f(u.al, 1); gl.uniform2f(u.D, D[0] / l, D[1] / l); square(X(p.x), Y(p.sy), p.r * s); }
    }
    for (const o of ends) { const a = now - o.t0; if (a > .5) continue; const u = full(G.star); gl.uniform1f(u.t, (now * 1.6 + o.sd * 30) % 97); gl.uniform1f(u.al, 1 - (a / .5) ** 2); gl.uniform2f(u.D, 0, 1); square(X(o.x), Y(o.y - 8), RAD * s * (.55 + 1.35 * (1 - Math.exp(-a * 9)))); }   // it flares up once more
    add(); for (const c of list) { const a = now - c._t0; if (c.x0 != null && a < .6) burstLight(X(c.x0), Y(c.y0 - 10), 60 * s, a, .3, VIOLET, .5); }
    for (let i = ends.length - 1; i >= 0; i--) { const o = ends[i], a = now - o.t0; if (a > 1.2) { ends.splice(i, 1); continue; } burstLight(X(o.x), Y(o.y), 135 * s, a, o.sd, [.30, .45, 1], .40); }
  },
};
function spark(x, y, v, c, s, life) { const a = R() * 6.2832; Prism.dust({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - 30, s, c, t: 0, life }); }
Prism.add(Star);
