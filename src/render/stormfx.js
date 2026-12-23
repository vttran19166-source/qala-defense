/* Eye of the Storm (Tempest Dragon): his own dark cloud, grown huge over the road. Painted puffs turn round each other, rain slants
   down, wind draws dust and streaks over the ground towards the middle (that is where the raiders are pulled), and lightning strikes the
   moment the rules do damage: a painted zigzag, and the flash lights up cloud and road. Drawn by the light engine of prismfx.js.
   Only a picture: where the storm stands and when it strikes comes from core (Combat.ts, eyeStorm). */
import { Prism } from './prismfx.js';
const N = 16, HEAD = 'precision highp float;varying vec2 v;float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
// the cloud: puffs P (x, y, radius, depth 0 far .. 1 near), far ones first; q in units of the square, y down. f: flash
const CLOUD = HEAD + `uniform vec4 P[${N}];uniform float t,al,f;uniform vec2 fp;
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float u=9.;vec3 c=vec3(0.);float A=0.;q+=(vec2(ns(q*5.+vec2(t*.25,0.)),ns(q*5.+vec2(7.,t*.25)))-.5)*.05;
 for(int i=0;i<${N};i++){vec2 d=q-P[i].xy;float k=float(i),r=P[i].z,an=atan(d.y,d.x)+k*1.7+t*.10;r*=.90+.17*abs(sin(an*3.));float l=length(d);u=min(u,l-r);
  if(l<r){float near=P[i].w,w=(ns(q*11.+k*3.)-.5)*.16,m=length(d/r-vec2(-.20,-.26))+w,h=length((d/r-vec2(-.22,-.50))*vec2(.80,1.12))+w,g=length((d/r-vec2(-.26,-.70))*vec2(.62,1.25))+w;        // round patches of light, up and to the left, like the painted cloud he sits in
   vec3 s=vec3(.120,.112,.185);s=mix(s,vec3(.178,.170,.262),smoothstep(.86,.80,m));s=mix(s,vec3(.250,.244,.358),smoothstep(.56,.50,h));s=mix(s,vec3(.315,.312,.445),smoothstep(.36,.28,g));s*=.70+.42*near;
   float up=smoothstep(.25,-.45,d.y/r);s=mix(s,vec3(.055,.048,.105),smoothstep(r-.013,r-.005,l)*up*.85);float edge=smoothstep(0.,-.05*(1.-up)-.001,l-r);c=A>.5?mix(c,s,edge):s;A=1.;}}   // line only along the top, the underside melts into the next puff
 c*=1.-.30*smoothstep(-.10,.42,q.y);float ink=smoothstep(.018,.012,u);if(A<.5){c=vec3(.050,.040,.095)*ink;A=ink;}else c=mix(c,vec3(.05,.04,.095),smoothstep(-.010,-.004,u));
 float b=exp(-length((q-fp)*vec2(1.,1.6))*3.6);c+=A*f*(vec3(.30,.70,1.)*b*.85+vec3(.40,.52,1.)*.10)*(.55+.9*ns(q*7.+t));
 c+=A*vec3(.22,.48,1.)*pow(ns(q*2.6+vec2(t*.9,9.)),6.)*.9*step(.66,ns(vec2(floor(t*8.),3.)));                                      // sheet lightning inside
 gl_FragColor=vec4(c,A)*al;}`;
// under it: shadow, streaks of wind that wind inwards, rain. Middle of the square is the middle of the storm on the ground, 1 = its reach
const GROUND = HEAD + `uniform float t,al,f;
void main(){vec2 q=(v-.5)*vec2(2.,-2.),g=q*vec2(1.,1.9);float r=length(g),an=atan(g.y,g.x);vec3 c=vec3(0.);float A=.36*smoothstep(1.,.45,r);c=vec3(.03,.035,.10)*A;
 if(r<1.){float s=0.;for(int i=0;i<2;i++){float k=float(i),tw=an+log(r+.06)*(2.1+.5*k)+t*(3.0-.8*k);float n=ns(vec2(cos(tw)*2.6+k*9.,sin(tw)*2.6+r*(5.+k*3.)))*ns(vec2(r*17.+k*4.,tw*.7+40.));s+=smoothstep(.40,.56,n);}
  s=min(1.,s)*smoothstep(.98,.45,r)*smoothstep(.10,.26,r)*smoothstep(.30,.62,ns(vec2(an*1.6+t*2.2,r*3.)));c+=vec3(.70,.84,1.)*s*.42;A=max(A,s*.42);}
 vec2 w=vec2(q.x+q.y*.20,q.y);float cx=floor(w.x*44.),h=h1(vec2(cx,2.)),yy=w.y*2.1+t*(5.4+2.2*h)*-1.+h*20.,on=step(.42,h);float dr=smoothstep(.72,.98,fract(yy*.62))*smoothstep(1.,.985,fract(yy*.62))*(1.-smoothstep(.10,.30,abs(fract(w.x*44.)-.5)));
 float reach=.80*sqrt(max(0.,1.-w.x*w.x*1.35));dr*=on*smoothstep(-.78,-.55,q.y)*smoothstep(reach*.55,reach*.35,q.y)*smoothstep(.86,.70,abs(w.x));c+=vec3(.66,.86,1.)*dr*.62;A=max(A,dr*.62);
 c+=(vec3(.34,.72,1.)*exp(-r*r*9.)*.42+vec3(.38,.45,1.)*exp(-r*2.2)*.30)*f*smoothstep(1.,.8,r);                                    // the flash on the road
 gl_FragColor=vec4(c,A)*al;}`;
// lightning: a zigzag of 9 points and two branches of 4, painted: ink, colour, white
const BOLT = HEAD + `uniform vec2 Z[9];uniform vec2 B1[4];uniform vec2 B2[4];uniform vec3 C;uniform float a,k;
float sg(vec2 p,vec2 a,vec2 b,out float h){vec2 d=b-a;h=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);return length(p-a-d*h);}
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float m=9.,g=9.,h;for(int i=0;i<8;i++){float d=sg(q,Z[i],Z[i+1],h);float w=mix(.040,.018,(float(i)+h)/8.);m=min(m,d-w);g=min(g,d);}
 for(int i=0;i<3;i++){float w=.017*(1.-(float(i))/3.4);float d=sg(q,B1[i],B1[i+1],h);m=min(m,d-w*(1.-h*.3));g=min(g,d);d=sg(q,B2[i],B2[i+1],h);m=min(m,d-w*(1.-h*.3));g=min(g,d);}
 m+=(1.-k)*.022;vec3 c=vec3(.045,.045,.15);float A=smoothstep(.017,.012,m);c=mix(c,C,smoothstep(.006,.001,m));c=mix(c,vec3(1.),smoothstep(-.004,-.010,m));c*=A;
 c+=C*(exp(-g*13.)*.55+exp(-g*4.6)*.20)*(1.-A)*(1.-smoothstep(.7,1.,length(q)));gl_FragColor=vec4(c,A)*a;}`;
const R = Math.random, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ICE = [.38, .84, 1], GOLD = [1, .80, .30], VIO = [.55, .55, 1];
let list = [], place = null; const bolts = [], H = 104;   // H: how high the cloud hangs over the road

function strike(s, now) {
  const x = s._x + (R() - .5) * 34, y = s._y + (R() - .5) * 12, top = [s._x + (R() - .5) * 70, s._y - H + 22], z = [];
  for (let i = 0; i <= 8; i++) { const k = i / 8, j = i && i < 8 ? (i % 2 ? 1 : -1) * (6 + 10 * R()) : 0; z.push([top[0] + (x - top[0]) * k + j, top[1] + (y - top[1]) * k + (i && i < 8 ? (R() - .5) * 5 : 0)]); }
  const branch = (i, d) => { const o = [z[i]]; for (let k = 0; k < 3; k++) { const p = o[k]; o.push([p[0] + d * (7 + 8 * R()), p[1] + 5 + 9 * R()]); } return o; };
  bolts.push({ s, x, y, z, b1: branch(2 + Math.floor(R() * 2), 1), b2: branch(3 + Math.floor(R() * 3), -1), t0: now, C: (s._n = (s._n || 0) + 1) % 3 === 0 ? GOLD : ICE, sd: R() });
  for (let i = 0; i < 16; i++) { const a = -3.14 * R(), v = 60 + 150 * R(); Prism.dust({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8, s: 4 + 7 * R(), c: R() < .6 ? ICE : R() < .5 ? GOLD : [1, 1, 1], t: 0, life: .25 + .4 * R() }); }
}
export const Storm = {
  /** once per frame, before the engine draws; at(d): place on the road. Marks what it draws (_gl): the cast, its lightning and its first cloud */
  sync(G, at, now) {
    place = at; const L = G.casts.filter(s => s.k === 'eyestorm'); if (!L.length) { list = []; return; }
    if (!Prism.warm(false)) { for (const s of L) s._gl = 0; list = []; return; }
    list = L; for (const s of L) { s._gl = 1; if (s._t0 == null) { s._t0 = now - (s.d - s.t > .5 ? 9 : 0); [s._x, s._y] = place(s.pos); } }
    for (const f of G.fx) if (f.eye && f._gl == null) { f._gl = 1; if (f.k === 'sky') { const s = L.find(q => Math.hypot(q._x - f.x, q._y - f.y) < 3); if (s) strike(s, now); } }
  },
  get on() { return list.length + bolts.length > 0; },
  clear() { list = []; bolts.length = 0; },
  draw(E) {
    const { gl, G, X, Y, s, now, dt, full, over, add, square, burstLight } = E; if (!G.cloud) { G.cloud = G.prog(VS, CLOUD, ['p']); G.wind = G.prog(VS, GROUND, ['p']); G.bolt = G.prog(VS, BOLT, ['p']); }
    for (let i = bolts.length - 1; i >= 0; i--) if (now - bolts[i].t0 > .75) bolts.splice(i, 1);
    const lit = o => bolts.reduce((a, b) => b.s === o ? Math.max(a, (now - b.t0 < .06 ? 1 : now - b.t0 < .10 ? .35 : .9) * Math.exp(-(now - b.t0) * 6)) : a, 0);
    over(); for (const o of list) { const a = now - o._t0, al = cl(a * 2.6) * cl(o.t * 2.2), u = full(G.wind); gl.uniform1f(u.t, now % 97); gl.uniform1f(u.al, al); gl.uniform1f(u.f, lit(o)); square(X(o._x), Y(o._y + 4), o.r * s);
      if (R() < dt * 22 && al > .8) { const q = R() * 6.28, r = o.r * (.55 + .4 * R()), c = Math.cos(q), e = Math.sin(q); Prism.dust({ x: o._x + c * r, y: o._y + e * r * .52, vx: (-c * .8 - e) * 150, vy: (-e * .8 + c) * 80, s: 3 + 4 * R(), c: [.62, .74, .95], t: 0, life: .5 + .3 * R() }); } }
    // lightning comes out of the cloud: first the bolt, then the cloud over its upper end
    const big = 74; for (const b of bolts) { const a = now - b.t0; if (a > .30) continue; const u = full(G.bolt), cx = (b.z[0][0] + b.x) / 2, cy = (b.z[0][1] + b.y) / 2, to = L => L.flatMap(([x, y]) => [(x - cx) / big, (y - cy) / big]); gl.uniform2fv(u['Z[0]'], to(b.z)); gl.uniform2fv(u['B1[0]'], to(b.b1)); gl.uniform2fv(u['B2[0]'], to(b.b2)); gl.uniform3f(u.C, ...b.C); gl.uniform1f(u.k, cl(1.25 - a * 3)); gl.uniform1f(u.a, a > .07 && a < .10 ? .3 : cl((.30 - a) * 9)); square(X(cx), Y(cy), big * s); }
    for (const o of list) { const a = now - o._t0, up = cl(a / .55), e = 1 - (1 - up) ** 3, out = cl(o.t / .45), P = [], W = 112;
      for (let i = 0; i < N; i++) { const ring = i < 10 ? 1 : i < 15 ? .52 : 0, n = i < 10 ? 10 : 5, q = i / n * 6.283 + now * (ring === 1 ? .85 : 1.5) + i * 1.3 * (ring === 1 ? .12 : 1), z = Math.sin(q), sz = [.23, .30, .34][ring === 1 ? 0 : ring ? 1 : 2] * (.80 + .40 * ((i * 7) % 5) / 4) * (1 + .05 * Math.sin(now * 2.3 + i));
        const far = 1 + (1 - e) * .7 + (1 - out) * .5; P.push([Math.cos(q) * ring * .66 * far, z * ring * .20 * far - (ring === 1 ? 0 : .10) - (1 - ring) * .05, Math.max(.001, sz * e * out), .5 + .5 * z * ring]); }
      // over the board he stays see-through: the defenders under it must be readable
      P.sort((x, y) => x[3] - y[3]); const u = full(G.cloud), b = bolts.filter(q => q.s === o).pop(); gl.uniform4fv(u['P[0]'], P.flat()); gl.uniform1f(u.t, now % 97); gl.uniform1f(u.al, cl(a * 14) * cl(o.t * 14) * (o._y - H > 40 ? .58 : 1)); gl.uniform1f(u.f, lit(o)); gl.uniform2f(u.fp, b ? (b.z[0][0] - o._x) / W : 0, .12); square(X(o._x), Y(o._y - H), W * s); }
    add(); for (const b of bolts) { const a = now - b.t0; if (a < .5) burstLight(X(b.x), Y(b.y), 62 * s, a, b.sd, b.C === GOLD ? GOLD : VIO, .13); }
  },
};
Prism.add(Storm);
