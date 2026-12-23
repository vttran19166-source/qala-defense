/* Four design directions for the raiders (A bandits, B army, C big mouths, D caravan), drawn as SVG for the owner to choose from (22 Dec 2026).
   node tools/raider-designs.js  -> sheet.html in the current folder. No eyes, no horns. */
const O='#1d1522', SW=6; let uid=0;
const P=(d,f,o={})=>`<path d="${d}" fill="${f}" stroke="${o.s||O}" stroke-width="${o.w??SW}" stroke-linejoin="round" stroke-linecap="round" ${o.x||''}/>`;
const E=(x,y,a,b,f,o={})=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${o.s||O}" stroke-width="${o.w??SW}" ${o.r?`transform="rotate(${o.r} ${x} ${y})"`:''} ${o.x||''}/>`;
const L=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const limb=(d,c,w=15)=>L(d,O,w+SW*1.9)+L(d,c,w);
// a shape with shading: darker on the lower left, a light on the upper right
const sh=(d,base,dark,light,inner='',o={})=>{const i='c'+uid++;return `<clipPath id="${i}"><path d="${d}"/></clipPath>`+P(d,base,{w:0})+`<g clip-path="url(#${i})">${o.under||''}<path d="${d}" fill="none" stroke="${dark}" stroke-width="26" transform="translate(${o.dx??7} ${o.dy??-7})" opacity=".9"/>${inner}<ellipse cx="${o.lx??24}" cy="${o.ly??-32}" rx="${o.la??11}" ry="${o.lb??6}" fill="${light}" transform="rotate(35 ${o.lx??24} ${o.ly??-32})"/></g>`+P(d,'none');};
const leaf=(x,y,r,l=30,c='#4fae3d',w=10)=>`<g transform="translate(${x} ${y}) rotate(${r})">${P(`M0 0C${-w} ${-l*.4} ${-w*.8} ${-l*.8} 0 ${-l}C${w} ${-l*.8} ${w} ${-l*.4} 0 0Z`,c)}${L(`M0 -5L0 ${-l*.65}`,'#2f7f2b',2.5)}</g>`;
const F={
 tomato:{r:44,b:'#ee4335',d:'#c52a28',l:'#ff9d8b',path:'M0 -44C32 -48 52 -24 50 4C48 34 26 46 0 46C-26 46 -48 34 -50 4C-52 -24 -32 -48 0 -44Z',top:()=>leaf(0,-40,-75,26)+leaf(0,-40,75,26)+leaf(0,-40,-38,28)+leaf(0,-40,38,28)+leaf(0,-40,0,24),in:''},
 carrot:{r:46,b:'#f58a27',d:'#d2661a',l:'#ffc27a',path:'M0 -48C28 -52 42 -36 38 -10C35 16 18 46 4 56C1 58 -3 58 -6 56C-20 44 -36 16 -39 -10C-42 -36 -26 -52 0 -48Z',top:()=>leaf(-2,-46,-28,42)+leaf(2,-46,28,42)+leaf(0,-46,0,50),in:L('M-34 6L-20 9M30 20L16 22M-22 32L-10 34M37 -8L26 -6','#c25a14',4)},
 pumpkin:{r:52,b:'#f59a2f',d:'#cf6f1c',l:'#ffd08a',path:'M0 -44C18 -52 60 -46 64 -4C66 32 40 48 0 46C-40 48 -66 32 -64 -4C-60 -46 -18 -52 0 -44Z',top:()=>P('M-8 -42C-6 -54 -12 -62 -4 -68L10 -66C6 -58 8 -50 10 -42Z','#6b8a35')+leaf(8,-46,70,28),in:L('M-24 -46C-40 -20 -40 22 -24 46M24 -46C40 -20 40 22 24 46','#cf6f1c',5)},
 melon:{r:58,b:'#43a848',d:'#2c7f37',l:'#a8e08a',path:'M0 -58C38 -58 62 -32 62 0C62 36 36 58 0 58C-36 58 -62 36 -62 0C-62 -32 -38 -58 0 -58Z',top:()=>L('M0 -58C-2 -68 8 -72 14 -68',O,13)+L('M0 -58C-2 -68 8 -72 14 -68','#6b8a35',5),in:'<g fill="none" stroke="#1f6a2e" stroke-width="9" stroke-linejoin="round"><path d="M-40 -50L-48 -26L-40 -4L-48 20L-38 48M-12 -60L-18 -32L-10 -6L-18 22L-10 60M18 -60L12 -32L20 -6L12 22L20 60M46 -48L42 -24L50 0L42 24L46 46"/></g>'},
 rock:{r:54,b:'#a9a4a0',d:'#7d7774',l:'#d9d5cf',path:'M-22 -54L20 -56L50 -32L60 2L48 38L16 54L-24 52L-54 32L-60 -4L-46 -36Z',top:()=>P('M-34 -42C-40 -58 -14 -62 -8 -56C0 -68 26 -64 26 -54C38 -54 38 -42 28 -42C18 -34 8 -44 0 -40C-10 -34 -24 -34 -34 -42Z','#6fae45'),in:L('M-44 14L-28 20L-32 34M36 10L26 22L34 32M8 40L14 30','#6a6462',4)}
};
const K=['tomato','carrot','pumpkin','melon','rock'];
const mouth=(t,x=10,y=14,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">`+({
 grin:P('M-20 -5C-8 0 10 0 22 -8C22 10 8 17 -2 16C-12 15 -19 6 -20 -5Z','#5a1420',{w:4.5})+`<path d="M-17 -3.500C-8 1 10 1 19.500 -5L18.500 1.500C8 6 -8 6 -15 3Z" fill="#fff"/>`,
 grit:P('M-18 -7L20 -9C24 -8 24 8 20 9L-16 10C-21 9 -22 -6 -18 -7Z','#fff',{w:4.5})+L('M-19 1.500L22 0M-9 -7L-8 9M2 -8L2 9M12 -8L12 9',O,2.6),
 frown:P('M-15 -4L16 -6C20 -5 20 6 16 7L-13 8C-18 7 -19 -3 -15 -4Z','#fff',{w:4.5})+L('M-5 -4L-4 7M6 -5L7 7',O,2.6), smirk:L('M-14 2C-4 10 12 8 20 -5',O,5.5)+L('M16 -9L24 -2',O,4.5)})[t]+'</g>';
const boot=(x,y,c,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r})">${P('M-11 -10L9 -10C10 -4 22 -4 22 6C22 10 20 11 16 11L-10 11C-14 11 -14 8 -13 4Z',c)}</g>`;
const legs=(f,c,b,back)=>{const y=f.r*.86; return back?limb(`M-16 ${y-6}L-26 ${y+20}`,c)+boot(-32,y+26,b,24):limb(`M16 ${y-6}L22 ${y+22}`,c)+boot(24,y+30,b,-4);};
const fist=(x,y,c,r=12)=>E(x,y,r,r*.95,c)+L(`M${x+1} ${y-3}L${x+r-4} ${y-3}M${x+1} ${y+3}L${x+r-5} ${y+3}`,O,2.4);
const G=(x,y,r,s)=>`<g transform="translate(${x} ${y}) rotate(${r})">${s}</g>`;
const W={
 dagger:P('M-4 -6L-6 -34C0 -44 8 -44 10 -46C10 -30 8 -16 5 -6Z','#dfe6ee',{w:5})+P('M-10 -6L11 -6L11 0L-10 0Z','#e9b13a',{w:4.5})+P('M-4 0L5 0L5 12L-4 12Z','#7a4b2a',{w:4.5}),
 club:P('M-5 14L-12 -46C-12 -62 14 -62 14 -46L6 14Z','#9a6235')+L('M-3 -46L-1 -30M6 -50L5 -38','#6d4122',3.5),
 spear:P('M-3.500 40L-3.500 -58L3.500 -58L3.500 40Z','#9a6235',{w:4.5})+P('M-10 -56L0 -84L10 -56Z','#dfe6ee',{w:5}),
 hammer:P('M-4 22L-4 -44L4 -44L4 22Z','#9a6235',{w:4.5})+P('M-26 -66L26 -66L28 -40L-28 -40Z','#8b939c')+L('M-16 -58L14 -58','#c9d1d8',4),
 staff:L('M0 40L0 -52C0 -68 20 -68 20 -56C20 -48 12 -48 11 -53',O,13)+L('M0 40L0 -52C0 -68 20 -68 20 -56C20 -48 12 -48 11 -53','#a9703d',6),
 sack:P('M-6 -22C-34 -14 -38 22 -14 28L16 28C40 20 34 -14 10 -22Z','#c99a5b')+P('M-10 -20L-12 -34L-2 -30L6 -36L14 -30L12 -20Z','#c99a5b',{w:5})+L('M-11 -20L13 -20','#7a4b2a',6)+P('M-8 4L6 2L8 14L-6 16Z','#e4bd80',{w:3.5}),
 shield:E(0,0,27,30,'#3b5fae')+E(0,0,18,20,'#5d86d8',{w:0})+E(0,0,8,8,'#f0b93a',{w:4}),
 lantern:P('M-10 -10L10 -10L13 14L-13 14Z','#ffd566',{w:5})+P('M-13 -10L0 -22L13 -10Z','#6b5a4a',{w:5})+P('M-14 14L14 14L14 19L-14 19Z','#6b5a4a',{w:4.5})};
const wOf={tomato:0,carrot:1,pumpkin:2,melon:3,rock:4};
function raider(dir,k){
 const f=F[k],i=wOf[k],r=f.r,w=k==='carrot'?40:k==='tomato'?50:k==='pumpkin'?64:k==='melon'?62:58; let s='',skin=k==='melon'?'#43a848':f.b, yT=-r*.55,yB=-r*.02;
 const body=()=>f.top()+sh(f.path,f.b,f.d,f.l,f.in,{lx:r*.55,ly:-r*.6});
 if(dir==='A'){ // desert bandits: cloth over the eyes, loot, simple weapons
  const col=['#2f4d9e','#8d2f4b','#5b3a8c','#c0392b','#2f7f86'][i], bk=['sack','','sack','','sack'][i], wp=['dagger','dagger','club','club','hammer'][i];
  s+=limb(`M${-w*.75} 4L${-w-10} ${bk?-6:16}`,skin)+(bk?G(-w-14,-22,-14,W.sack):'')+fist(-w-11,bk?-8:18,skin)+(k==='carrot'?G(-w-13,14,200,W.dagger)+fist(-w-11,18,skin):'')+legs(f,skin,'#7a4b2a',1);
  s+=legs(f,skin,'#7a4b2a')+body();
  s+=P(`M${-w+2} ${yT+4}L${-w-26} ${yT-14}L${-w-20} ${yT+8}L${-w-30} ${yT+22}L${-w+1} ${yB-4}Z`,col);
  s+=P(`M${-w*.95} ${yT}C${-w*.3} ${yT-12} ${w*.4} ${yT-12} ${w*.93} ${yT-2}L${w*1.0} ${yB-2}C${w*.4} ${yB-9} ${-w*.3} ${yB-7} ${-w*1.0} ${yB}Z`,col)+L(`M${-w*.6} ${(yT+yB)/2-4}L${-w*.6+.1} ${(yT+yB)/2-4}M${-w*.15} ${(yT+yB)/2-7}l.1 0M${w*.3} ${(yT+yB)/2-7}l.1 0M${w*.7} ${(yT+yB)/2-5}l.1 0`,'#fff3d6',6.5);
  s+=k==='pumpkin'||k==='melon'?P(`M${-w*.86} ${r*.5}C${-w*.3} ${r*.66} ${w*.3} ${r*.66} ${w*.86} ${r*.5}L${w*.72} ${r*.74}C${w*.3} ${r*.86} ${-w*.3} ${r*.86} ${-w*.72} ${r*.74}Z`,'#8a5630',{w:5})+P(`M-2 ${r*.58}L16 ${r*.57}L16 ${r*.84}L-2 ${r*.84}Z`,'#f0b93a',{w:4}):'';
  s+=mouth(['smirk','grit','grin','grit','frown'][i],k==='carrot'?-3:2,r*.27,k==='carrot'?.8:.95)+limb(`M${w*.92} ${r*.42}L${w+14} 14`,skin)+G(w+17,8,wp==='dagger'?50:28,W[wp])+fist(w+17,12,skin);
 } else if(dir==='B'){ // the harvest army: helmets, shields, one uniform
  const st='#aab4be',st2='#76818c',tr='#f0b93a',re='#c8382f', big=i>=2;
  s+=limb(`M${-w*.75} 4L${-w-10} -4`,st2)+G(-w-12,big?-2:-2,10,W[i===1?'spear':i===4?'hammer':i===0?'spear':'spear'])+fist(-w-11,-4,st)+legs(f,skin,st2,1);
  s+=legs(f,skin,st2)+body();
  s+=P(`M${-w*.8} ${r*.42}C${-w*.3} ${r*.54} ${w*.3} ${r*.54} ${w*.8} ${r*.42}L${w*.6} ${r*.82}C${w*.2} ${r*1.0} ${-w*.2} ${r*1.0} ${-w*.6} ${r*.82}Z`,k==='carrot'?re:re)+E(3,r*.72,8,8,tr,{w:4});
  const top=-r*1.08; if(i!==4) s+=P(`M-4 ${top+2}C-14 ${top-34} -40 ${top-34} -54 ${top-14}C-40 ${top-16} -30 ${top-4} -22 ${top+8}Z`,re);
  s+=sh(`M${-w*1.02} ${yB+2}C${-w*1.1} ${top+8} ${-w*.5} ${top-6} 2 ${top-6}C${w*.6} ${top-6} ${w*1.12} ${top+10} ${w*1.02} ${yB+2}C${w*.4} ${yB-8} ${-w*.4} ${yB-8} ${-w*1.02} ${yB+2}Z`,st,st2,'#eef3f7','',{lx:w*.45,ly:top+16});
  s+=P(`M${-w*1.08} ${yB-7}C${-w*.4} ${yB-17} ${w*.4} ${yB-17} ${w*1.08} ${yB-7}L${w*1.06} ${yB+6}C${w*.4} ${yB-5} ${-w*.4} ${yB-5} ${-w*1.06} ${yB+6}Z`,tr,{w:5});
  s+=mouth(['grin','grit','frown','grit','frown'][i],k==='carrot'?-4:0,r*.2,k==='carrot'?.72:.85)+limb(`M${w*.9} 18L${w+10} 22`,st2)+G(w+18,22,0,`<g transform="scale(${big?1.15:.92})">${W.shield}</g>`);
 } else if(dir==='C'){ // big mouths: nearly all mouth, leaves as wild hair over the upper face, tiny feet
  const c1=k==='rock'?'#6fae45':'#4fae3d', bk=r*.05;
  s+=limb(`M${-w*.8} 6L${-w-16} ${i%2?26:-18}`,skin,13)+fist(-w-19,i%2?28:-22,skin,11)+legs(f,skin,f.d,1)+legs(f,skin,f.d)+sh(f.path,f.b,f.d,f.l,f.in,{lx:r*.7,ly:-r*.2});
  const mw=w*.66,my=r*.3,mh=r*.42; const m=`M${6-mw} ${my-mh*.55}C${6-mw*.3} ${my-mh*.3} ${6+mw*.4} ${my-mh*.3} ${6+mw} ${my-mh*.7}C${6+mw} ${my+mh*.8} ${6+mw*.4} ${my+mh*1.05} 4 ${my+mh}C${6-mw*.6} ${my+mh*.95} ${6-mw} ${my+mh*.4} ${6-mw} ${my-mh*.55}Z`; const id='c'+uid++;
  s+=`<clipPath id="${id}"><path d="${m}"/></clipPath>`+P(m,'#5a1420',{w:0})+`<g clip-path="url(#${id})">${E(8,my+mh*.9,mw*.6,mh*.5,'#f0697a',{w:0})}<path d="M${6-mw} ${my-mh*.9}L${6+mw} ${my-mh*.9}L${6+mw} ${my-mh*.22}C${6+mw*.4} ${my+mh*.1} ${6-mw*.3} ${my+mh*.1} ${6-mw} ${my-mh*.12}Z" fill="#fff"/>${L([-.5,-.17,.17,.5].map(q=>`M${6+mw*q} ${my-mh}L${6+mw*q} ${my+mh*.02}`).join(''),O,2.6)}</g>`+P(m,'none',{w:5});
  const n=k==='carrot'?5:7; for(let q=0;q<n;q++){const a=-1+2*q/(n-1); s+=leaf(a*w*.55,-r*.86,a*62,r*(.62-.12*Math.abs(a)),c1,11);}
  let fr=`M${-w*.9} ${-r*.5}C${-w*.7} ${-r*1.1} ${w*.7} ${-r*1.12} ${w*.92} ${-r*.5}`; const z=6; for(let q=0;q<z;q++){const x=w*.9-(q+.5)*(w*1.8/z), x2=w*.9-(q+1)*(w*1.8/z); fr+=`L${x} ${-r*(q%2?.02:.12)}L${x2} ${-r*.3}`;} s+=sh(fr+'Z',c1,'#3a8a30','#9fdc7c','',{lx:w*.35,ly:-r*.75});
  s+=limb(`M${w*.82} 6L${w+16} ${i%2?-20:20}`,skin,13)+fist(w+19,i%2?-24:22,skin,11);
 } else { // D caravan of the dunes: hooded cloaks, a leaf through the hood, staff, lantern and packs
  const col=[['#d8b26a','#b18742'],['#7f9fb8','#577a95'],['#b5654a','#8a4531'],['#6c5a93','#4c3e70'],['#8b7d5c','#665a3e']][i], top=-r*1.12, wp=['lantern','staff','staff','club','hammer'][i];
  if(i>=2) s+=G(-w-4,-6,-8,`<g transform="scale(${i===4?1:1.15})">${W.sack}</g>`);
  s+=legs(f,skin,'#5b4636',1)+legs(f,skin,'#5b4636')+body();
  const cl=`M4 ${top-12}C${w*.7} ${top-8} ${w*1.12} ${-r*.5} ${w*1.02} ${-r*.12}C${w*.6} ${-r*.26} ${w*.1} ${-r*.2} ${-w*.22} ${r*.02}C${-w*.3} ${r*.4} ${-w*.05} ${r*.7} ${w*.1} ${r*1.02}L${-w*.35} ${r*.98}L${-w*.7} ${r*1.16}L${-w*.95} ${r*.96}L${-w*1.32} ${r*1.06}C${-w*1.2} ${r*.4} ${-w*1.3} ${-r*.4} ${-w*.8} ${top+16}C${-w*.5} ${top-4} ${-w*.2} ${top-10} 4 ${top-12}Z`;
  s+=sh(cl,col[0],col[1],'#ffffff66',L(`M${-w*.55} ${r*.2}C${-w*.7} ${r*.5} ${-w*.7} ${r*.8} ${-w*.68} ${r}`,col[1],5),{lx:w*.45,ly:top+14});
  s+=P(`M${w*1.02} ${-r*.12}C${w*.6} ${-r*.26} ${w*.1} ${-r*.2} ${-w*.22} ${r*.02}L${-w*.14} ${r*.1}C${w*.2} ${-r*.08} ${w*.6} ${-r*.1} ${w*.98} ${r*.02}Z`,'#fff0cf',{w:4.5});
  if(k!=='rock') s+=leaf(-4,top-8,-24,30)+leaf(4,top-8,16,34); else s+=leaf(0,top-8,10,20,'#6fae45');
  s+=mouth(['smirk','frown','grit','smirk','frown'][i],w*.36,r*.3,k==='carrot'?.66:.85);
  s+=limb(`M${w*.92} ${r*.5}L${w+13} 12`,col[1])+(wp==='lantern'?L(`M${w+15} 12L${w+15} 20`,O,4)+G(w+15,44,0,W.lantern):G(w+16,8,wp==='staff'?4:26,W[wp]))+fist(w+15,10,skin);
 }
 return s;
}
const N={A:['A. Desert bandits','Bandanas, loot sacks, daggers and clubs'],B:['B. Harvest army','Helmets, shields and spears, one red uniform'],C:['C. Big mouths','No weapons: wild leaf hair and a huge mouth'],D:['D. Caravan raiders','Hooded cloaks, staffs, lanterns and packs']};
const cw=235,rh=290,top=64; let o='';
Object.keys(N).forEach((d,j)=>{const y=top*0+j*(rh+62); o+=`<rect x="0" y="${y}" width="1250" height="${rh+50}" rx="22" fill="#cfe3b4"/><rect x="0" y="${y+205}" width="1250" height="80" fill="#dcbd84"/><text x="28" y="${y+44}" font="" font-family="Rubik,Arial" font-weight="800" font-size="32" fill="#1d1522">${N[d][0]}</text><text x="28" y="${y+330}" font-family="Rubik,Arial" font-weight="500" font-size="23" fill="#1d1522">${N[d][1]}</text>`;
 K.forEach((k,i)=>{const s=[.92,.98,1.02,1.05,1.05][i],x=125+i*cw-(i===0?5:0),gy=y+252; const fy=F[k].r*.86+41; o+=`<ellipse cx="${x}" cy="${gy}" rx="${F[k].r*1.15}" ry="11" fill="#7a5a2c" opacity=".35"/><g transform="translate(${x} ${gy-fy*s}) scale(${s})">${raider(d,k)}</g>`; const z=.17; o+=`<g transform="translate(${1010+i*48} ${y+318-0}) scale(${z*s*1.1}) translate(0 ${-fy+40})">${raider(d,k)}</g>`;});
 o+=`<text x="975" y="${y+330}" text-anchor="end" font-family="Rubik,Arial" font-size="19" fill="#1d1522">In the game:</text>`;});
import('node:fs').then(fs => fs.writeFileSync('sheet.html',`<body style="margin:0;background:#0f4c5c"><svg xmlns="http://www.w3.org/2000/svg" width="1290" height="${4*(rh+62)+30}" viewBox="-20 -20 1290 ${4*(rh+62)+30}">${o}</svg>`));
