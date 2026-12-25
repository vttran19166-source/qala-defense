/* World Fracture (Worldbreaker): the road really breaks open under the boss. He is left standing on a pillar of rock in a deep pit with
   jade light at the bottom, cracks run out through the stones, and four slabs of basalt hold him; each hammer blow breaks one of them, throws
   up stones and opens the pit a little wider. At the end the road closes. Same colours as his hammer: charcoal basalt and jade.
   Two parts: the pit is a mesh on the ground layer of the PixiJS renderer, so the boss stands in it and is never covered; stones, slabs,
   dust and light are drawn over it by the light engine of prismfx.js. Only a picture: holding, blows and damage are in core (fracture). */
import { Prism } from './prismfx.js';
import { Shared } from '../state/shared';
import { bossAt, bossGeo, bossKey } from './boss.js';
const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';
const HEAD = 'precision highp float;varying vec2 v;' + NOISE, VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
const SIZE = 92, FOOT = 15;   // half the width of the pit's square in board units; how far the boss' feet stand below the middle of the road
const PV = 'in vec2 aPosition;out vec2 q;uniform mat3 uProjectionMatrix;uniform mat3 uWorldTransformMatrix;uniform mat3 uTransformMatrix;void main(){q=aPosition;gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.);}';
// q: -1..1 across, y down; g: the same on the ground (seen from above at a slant). hole < 0: no ground there
const PF = 'precision highp float;in vec2 q;uniform float t,o,ck,wd,hot,sd,al;' + NOISE + `
float hole(vec2 p){vec2 g=vec2(p.x,p.y*2.45);float r=length(g),an=atan(g.y,g.x);vec2 n=g/max(r,.001);
 float R=wd*o*(.84+.34*ns(n*2.3+sd)+.16*abs(fract(an*2.06901+sd)-.5)*2.);float d=r-R;
 for(int i=0;i<8;i++){float f=float(i),a=f*.7854+(h1(vec2(f,sd))-.5)*.55,L=(.66+.34*h1(vec2(sd,f+3.)))*ck,z=(abs(fract(r*5.5+f*.37)-.5)-.25)*.17;float da=an-a+z*(1.-.4*r);da=abs(mod(da+3.14159,6.28318)-3.14159);
  float w=.055*(1.-r/max(L,.01));d=min(d,max(da*r-w,r-L));}
 return max(d,(.205+.15*ns(n*2.6+9.+sd)+.05*abs(fract(an*1.59155+sd)-.5))*step(.02,o)-r);}
void main(){if(abs(q.y)>.62)discard;float s=hole(q);vec3 c=vec3(0.);float A=0.;
 if(s<0.){float H=1.;for(int i=1;i<9;i++){float h=float(i)*.0165;if(hole(q-vec2(0.,h))>0.){H=float(i)/9.;break;}}A=1.;
  vec2 g=vec2(q.x,q.y*2.45);float r=length(g);
  if(H<1.){float x=q.x*15.+ns(vec2(q.x*9.,sd))*2.2,k=floor(x),e=abs(fract(x)-.5),to=h1(vec2(k,sd+4.));                               // the wall of the back edge: columns of basalt, lit from below
   c=mix(vec3(.150,.160,.180),vec3(.330,.350,.375),to);c=mix(c,c*1.35,step(H,.23));c=mix(c,vec3(.05,.055,.07),smoothstep(.40,.46,e));c=mix(c,vec3(.05,.055,.07),step(.90,fract(H*1.3+to*3.))*.6);
   c*=1.-.45*H;c+=vec3(.06,.62,.30)*smoothstep(.30,1.,H)*(.45+.45*hot)+vec3(.35,1.,.55)*smoothstep(.80,.92,H)*.35*hot;}
  else{float a=ns(g*4.2+vec2(t*.22,-t*.16)+sd),b=ns(g*8.5-vec2(t*.3,t*.12)+sd*3.),m=1.-abs(a*.65+b*.35-.5)*2.;                       // the bottom: dark plates that drift on jade light
   c=mix(vec3(.02,.17,.11),vec3(.05,.42,.24),smoothstep(.55,.66,m));c=mix(c,vec3(.16,.86,.46),smoothstep(.76,.80,m));c=mix(c,vec3(.72,1.,.78),smoothstep(.90,.93,m+.05*hot));c*=.72+.5*hot;}
  c=mix(c,vec3(.035,.04,.055),smoothstep(-.016,-.007,s));}
 else{float ed=smoothstep(.020,.013,s);c=vec3(.035,.04,.055)*ed;A=ed;float li=smoothstep(.030,.024,s)*(1.-ed)*.55;c+=vec3(.98,.90,.70)*li;A=max(A,li);                               // ink line, then a light broken edge
  float sh=exp(-s*9.)*.34*o*(1.-A);c+=vec3(.03,.05,.05)*sh;A+=sh;float gl=exp(-s*6.5)*(.16+.20*hot)*o;c+=vec3(.16,.92,.46)*gl*(1.-ed);}
 gl_FragColor=vec4(c,A)*al;}`;
// a piece of basalt: planes cut it to shape, the nearest one gives the facet its shade. asp: how tall; cut: where the ground hides it
const STONE = HEAD + `uniform float rot,sd,asp,cut,al,w,road;
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float cs=cos(rot),sn=sin(rot);vec2 p=vec2(q.x*cs+q.y*sn,-q.x*sn+q.y*cs);p.x*=asp;float d=-9.,e=-9.;vec2 N=vec2(0.);
 for(int i=0;i<7;i++){float f=float(i),a=f*.8976+(h1(vec2(sd,f))-.5)*.62;vec2 n=vec2(cos(a),sin(a));float k=dot(p,n)-(.60+.26*h1(vec2(f,sd+2.)));if(k>d){e=d;d=k;N=n;}else e=max(e,k);}
 float px=.014;if(d>px||q.y>cut)discard;vec2 W=vec2(N.x*cs-N.y*sn,N.x*sn+N.y*cs);float li=dot(W,vec2(-.45,-.80));vec3 top=mix(vec3(.330,.350,.375),vec3(.80,.66,.45),road),c=top;
 float bev=.20+.10*h1(vec2(sd,9.));if(d>-bev){c=top*(li>.45?1.42:li>0.?1.12:li>-.5?.66:.46);c=mix(c,top*.30,smoothstep(.030,.012,d-e)*.75);}c=mix(c,top*.30,smoothstep(.016,.006,abs(d+bev))*.6);
 float m=1.-abs(ns(p*3.1+sd*7.)-.5)*2.;c=mix(c,vec3(.10,.72,.38),smoothstep(.86,.89,m)*(1.-road));c=mix(c,vec3(.74,1.,.80),smoothstep(.94,.96,m)*(1.-road));
 c=mix(c,vec3(.75,1.,.82),w);c=mix(c,vec3(.035,.04,.055),smoothstep(-.085,-.060,d));float A=smoothstep(px,-px,d);gl_FragColor=vec4(c*A,A)*al;}`;
// dust: a painted puff that is eaten away
const PUFF = HEAD + `uniform float sd,k,al;uniform vec3 C;
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float an=atan(q.y,q.x)+sd*9.,r=length(q)/(.80+.13*abs(sin(an*2.5)));if(r>1.)discard;float n=ns(q*3.2+sd*9.)*.65+ns(q*7.+sd*5.)*.35;if(n<k*1.05-.12+.25*(r-.6)*k)discard;
 float m=length(q-vec2(-.20,-.26))+(n-.5)*.24;vec3 c=C*.62;c=mix(c,C*.84,smoothstep(.88,.82,m));c=mix(c,C,smoothstep(.56,.50,m));c=mix(c,C*.20,smoothstep(.90,.94,r));gl_FragColor=vec4(c,1.)*al;}`;
// light that stands up out of the pit
const RAYS = HEAD + `uniform float t,a,sd;
void main(){vec2 q=(v-.5)*vec2(2.,-2.);float h=(.55-q.y)/1.5;if(h<0.)discard;float x=q.x/(.52+.30*h),s=ns(vec2(x*5.+sd,t*.5))*.6+ns(vec2(x*12.-t*.4,sd+3.))*.4;float b=pow(max(0.,1.-h),1.7)*smoothstep(1.,.30,abs(x))*smoothstep(0.,.10,h)*smoothstep(.34,.80,s);gl_FragColor=vec4(vec3(.16,.95,.48)*b*a,0.);}`;

const JADE = [.30, 1, .55], R = Math.random, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ez = x => 1 - (1 - cl(x)) ** 3;
const SLABS = [[-47, -3, 30, -.10], [47, -4, 29, .10], [-29, 13, 23, -.16], [30, 13, 24, .16]];   // place round the boss, height, lean: never in front of him
let list = [], place = null, mesh = null, bad = 0; const stones = [], puffs = [], hits = [];

function puff(x, y, vx, vy, s, life, c) { if (puffs.length < 40) puffs.push({ x, y, vx, vy, s, life, t: 0, sd: R(), c: c || [.86, .75, .57] }); }
function stone(x, y, vx, vz, s, road) { if (stones.length < 46) stones.push({ x, y, z: 2, vx, vy: (R() - .35) * 34, vz, s, rot: R() * 6.28, w: (R() - .5) * 13, sd: R() * 50, t: 0, life: 1.1 + .5 * R(), road }); }
function open(s) {   // the ground gives way
  hits.push({ s, t0: s._t0, big: 1, sd: R() }); const { _x: x, _y: y } = s;
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283 + R() * .3, c = Math.cos(a), e = Math.sin(a); stone(x + c * 40, y + e * 15, c * (50 + 90 * R()), 150 + 170 * R(), 4 + 6.5 * R(), i % 5 < 2 ? 1 : 0); }
  for (let i = 0; i < 18; i++) { const l = i % 2 ? 1 : -1, a = (R() - .5) * 2.2, c = Math.cos(a) * l, e = Math.sin(a), v = .35 + R() * R() * 1.3; puff(x + c * (26 + 22 * R()), y + e * 13 + 2, c * 190 * v, e * 50 * v - 34 * R(), 6 + 13 * R() * R() + (i < 6 ? 5 : 0), .45 + .6 * R(), i % 3 ? null : [.60, .60, .58]); }   // to both sides, uneven: a cloud, not a wreath
}
function crack(s, now) {   // one of his blows: a slab breaks
  hits.push({ s, t0: now, big: 0, sd: R() }); const [dx, dy, h] = SLABS[(s._n - 1) % 4], x = s._x + dx, y = s._y + dy;
  for (let i = 0; i < 9; i++) stone(x + (R() - .5) * 14, y - 4 - R() * h * .7, (dx > 0 ? 1 : -1) * (20 + 100 * R()) - 20, 90 + 170 * R(), 4 + 5.5 * R(), 0);
  for (let i = 0; i < 7; i++) { const a = -1 + R() * 5; stone(s._x + Math.cos(a) * 34, s._y + Math.sin(a) * 13, Math.cos(a) * 80, 150 + 130 * R(), 3 + 5 * R(), i % 2); }
  for (let i = 0; i < 7; i++) puff(x + (R() - .5) * 18, y - 4 + (R() - .5) * 8, (R() - .5) * 90 + dx * .8, -10 - 20 * R(), 9 + 8 * R(), .6 + .35 * R(), i % 3 ? [.52, .55, .58] : null);
  for (let i = 0; i < 18; i++) { const a = -3.14 * R(); Prism.dust({ x: x - dx * .3, y: y - 8, vx: Math.cos(a) * 150 * R(), vy: Math.sin(a) * 190 * R(), s: 4 + 7 * R(), c: R() < .7 ? JADE : [.85, 1, .9], t: 0, life: .4 + .5 * R() }); }
}
const wide = (s, now) => { const n = s._n + ez((now - (s._nt ?? -9)) / .25) - 1; return .50 + .052 * Math.max(0, n); }, shut = s => ez(s.t / .42), hot = (s, now) => .45 + .12 * s._n + .10 * Math.sin(now * 3.1) + .9 * hits.reduce((a, h) => h.s === s ? Math.max(a, Math.exp(-(now - h.t0) * 4.5)) : a, 0);

export const Rift = {
  /** once per frame, before the engine draws; at(d): place on the road; pit: the renderer that can show the pit is running. Marks what it draws (_gl) */
  sync(G, at, now, pit) {
    place = at; this.now = now; const L = G.casts.filter(s => s.k === 'fracture' && s.e); if (!L.length) { list = []; return; }
    if (!pit || bad || !Prism.warm(false)) { for (const s of L) s._gl = 0; list = []; return; }
    list = L; for (const s of L) {
      s._gl = 1; const e = s.e, r = 18 * (1 + Shared.FTH * .05) * (e.mini ? .66 : e.split ? 1.1 : 1), bk = e.boss && bossKey(e, Shared.FTH), p = place(e.d), [x, y] = bk ? bossAt(bk, p[0], p[1], r) : p; s._x = x; s._y = y + (bk ? bossGeo(bk, r).feet - 3 : FOOT); if (s._t0 == null) { const late = s.d - s.t > .8 && !s.net; s._t0 = now - (late ? 9 : 0); s._n = s.n || 0; s._sd = R() * 40; if (!late) open(s); }
      while (s._n < (s.n || 0)) { s._n++; s._nt = now; crack(s, now); }
    }
    for (const f of G.fx) if (f.rift && f._gl == null) f._gl = 1;
  },
  /** the pit itself, on the ground layer of the PixiJS renderer (hd.js, every frame) */
  pit(PIXI, ground) {
    const s = list[0]; if (!s) { if (mesh) mesh.visible = false; return; }   // one Worldbreaker holds one boss at a time; a second pit would only be a second mesh
    try {
      if (!mesh || mesh.destroyed) { const geometry = new PIXI.MeshGeometry({ positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), uvs: new Float32Array(8), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) }), f = v => ({ value: v, type: 'f32' });
        mesh = new PIXI.Mesh({ geometry, shader: PIXI.Shader.from({ gl: { vertex: PV, fragment: PF }, resources: { u: { t: f(0), o: f(0), ck: f(0), wd: f(.5), hot: f(.5), sd: f(1), al: f(1) } } }) }); }
      if (mesh.parent !== ground) ground.addChild(mesh); const u = mesh.shader.resources.u.uniforms, now = this.now, a = now - s._t0;
      mesh.visible = true; mesh.position.set(s._x, s._y); mesh.scale.set(SIZE); u.t = now % 97; u.o = ez((a - .05) / .28) * shut(s); u.ck = ez(a / .16) * (.78 + .055 * s._n) * cl(s.t / .3); u.wd = wide(s, now); u.hot = cl(hot(s, now), 0, 1.5); u.sd = s._sd; u.al = cl(s.t * 8);
    } catch (e) { bad = 1; console.error('[rift] the pit cannot be drawn', e); if (mesh) mesh.visible = false; }
  },
  get on() { return list.length + stones.length + puffs.length + hits.length > 0; },
  clear() { list = []; stones.length = puffs.length = hits.length = 0; if (mesh) mesh.visible = false; },
  draw(E) {
    const { gl, G, X, Y, s, now, dt, full, over, add, square, burstLight } = E; if (!G.stone) { G.stone = G.prog(VS, STONE, ['p']); G.puff = G.prog(VS, PUFF, ['p']); G.rays = G.prog(VS, RAYS, ['p']); }
    const rock = (x, y, h, rot, sd, asp, cut, al, w, road) => { const u = full(G.stone); gl.uniform1f(u.rot, rot); gl.uniform1f(u.sd, sd); gl.uniform1f(u.asp, asp); gl.uniform1f(u.cut, cut); gl.uniform1f(u.al, al); gl.uniform1f(u.w, w); gl.uniform1f(u.road, road); square(X(x), Y(y), h * s); };
    add(); for (const o of list) { const u = full(G.rays), k = shut(o) * ez((now - o._t0) / .3); gl.uniform1f(u.t, now % 97); gl.uniform1f(u.a, (.10 + .22 * hot(o, now)) * k); gl.uniform1f(u.sd, o._sd); square(X(o._x), Y(o._y - 38), 76 * s); }
    over(); for (const o of list) {
      SLABS.forEach(([dx, dy, h, lean], i) => { if (i < o._n) return; const a = now - o._t0 - .10 - i * .05, up = a < .22 ? 1.12 * ez(a / .22) : 1 + .12 * Math.exp(-(a - .22) * 14), k = up * shut(o); if (k < .05) return; const x = o._x + dx * (.98 + .055 * o._n), y = o._y + dy + Math.sin(now * 40 + i) * .5 * Math.exp(-a * 5);   // they push up out of the ground, and lean towards him
        rock(x, y + h * (.8 - 1.35 * k), h, -lean, i * 3.7 + Math.floor(o._sd), 1.75, 1.35 * k - .8, 1, 0, 0); });
      if (R() < dt * 16 && o.t > .6) { const a = R() * 6.28; Prism.dust({ x: o._x + Math.cos(a) * 36, y: o._y + Math.sin(a) * 12, vx: (R() - .5) * 20, vy: -50 - 50 * R(), s: 3 + 4 * R(), c: JADE, t: 0, life: .7 + .5 * R() }); }
    }
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; if (p.t > p.life) { puffs.splice(i, 1); continue; } const e = Math.exp(-4 * dt); p.vx *= e; p.vy = p.vy * e - 10 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = p.t / p.life, u = full(G.puff); gl.uniform1f(u.sd, p.sd); gl.uniform1f(u.k, k); gl.uniform1f(u.al, 1); gl.uniform3f(u.C, ...p.c); square(X(p.x), Y(p.y), p.s * (.55 + .75 * ez(k * 1.6)) * s); }
    stones.sort((a, b) => a.y - b.y); for (let i = stones.length - 1; i >= 0; i--) { const p = stones[i]; p.t += dt; if (p.t > p.life) { stones.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 520 * dt; p.z += p.vz * dt; p.rot += p.w * dt; if (p.z < 0) { p.z = 0; p.vz *= -.32; p.vx *= .5; p.vy *= .4; p.w *= .4; if (Math.abs(p.vz) < 26) p.vz = p.w = p.vx = p.vy = 0; } }
    for (const p of stones) rock(p.x, p.y - p.z, p.s * (1 + p.z * .003), p.rot, p.sd, 1, 1, cl((p.life - p.t) * 5), .35 * Math.exp(-p.t * 9), p.road);
    add(); for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i], a = now - h.t0; if (a > 1) { hits.splice(i, 1); continue; } burstLight(X(h.s._x), Y(h.s._y - 4), (h.big ? 105 : 78) * s, a, h.sd, JADE, h.big ? .22 : .16); }
  },
};
Prism.add(Rift);
