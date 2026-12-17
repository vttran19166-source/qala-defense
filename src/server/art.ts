// Art Lab: AI-made character pictures that replace the drawn ones in the game.
// - Pictures are generated on Cloudflare Workers AI (FLUX.2 klein, up to 4 reference images), right from this Worker:
//   no outside service or key is needed, and the daily free Workers AI allowance covers normal use.
// - The chosen picture (background already removed in the browser) is kept in one Durable Object (SQLite storage)
//   and served to every player; the game then draws it instead of the drawn character and animates it.
// - Any signed-in account can generate and choose pictures (Dec 2026: the owner rule was dropped); the daily allowance is shared.
import { DurableObject } from 'cloudflare:workers';
import { cleanName, nameKey } from './accounts';

export interface ArtEnv { ARTS: DurableObjectNamespace<ArtStore>; ACCOUNTS: DurableObjectNamespace; AI?: { run(model: string, input: unknown): Promise<any> } }

const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const MAX_PER_DAY = 150;                 // generations per UTC day (well inside the free Workers AI allowance)
const MAX_PNG = 1_400_000;               // characters of base64 for one saved picture (~1 MB)
const MAX_REF = 700_000;                 // characters of base64 for one reference picture
const ID_RE = /^[a-z0-9_]{2,24}$/;

const json = (d: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });
const err = (m: string, status = 400) => json({ ok: false, error: m }, status);
const b64ToBytes = (b: string) => Uint8Array.from(atob(b.replace(/^data:image\/\w+;base64,/, '')), ch => ch.charCodeAt(0));
const sniff = (b: string) => b.replace(/^data:image\/\w+;base64,/, '').startsWith('/9j/') ? 'image/jpeg' : 'image/png';

/** who is asking: the account name if its sign-in token is valid, checked with that account's own Durable Object */
async function whoIs(req: Request, env: ArtEnv): Promise<string | null> {
  let name = req.headers.get('x-qala-acct'); const auth = req.headers.get('authorization');
  if (!name || !auth) return null;
  try { name = decodeURIComponent(name); } catch { return null; }
  const clean = cleanName(name); if (!clean) return null;   // the game's own name rule: spaces, - and any letters are fine
  const stub = env.ACCOUNTS.get(env.ACCOUNTS.idFromName('acct:' + nameKey(clean)));
  const r = await stub.fetch(new Request('https://acct/api/me', { method: 'GET', headers: { authorization: auth, 'x-qala-acct': name } }));
  if (r.status !== 200) return null;
  const d: any = await r.json().catch(() => null);
  return d && d.ok && d.name ? String(d.name) : null;
}

// Sample designs: four characters made once with the picture model so the owner can judge the look before the
// Art Lab is used for real. Each picture is made on the first visit and then kept (8 sample makes a day at most).
const SAMPLE_STYLE = 'Single character for a cute, polished mobile tower defense game in the style of Lucky Defense and Brawl Stars: chunky chibi proportions, '
  + 'thick dark outline, clean cel shading with at most 3 or 4 shades per part, bright saturated colours, full body, standing on nothing, centred, three-quarter view facing right, '
  + 'plain flat pure white background, no ground, no shadow, no text, no logo, no frame. Strict rules: the character has NO eyes anywhere (the upper face '
  + 'is hidden as described, or simply blank), no horns, no halo, no wings on people. ';
export const SAMPLES: Record<string, string> = {
  knight: 'Desert Knight: a stocky knight in a plain rounded steel helmet with a full face guard that covers the whole face (no slits, no eyes), steel armour under a sand-coloured tabard with a dark red border, a dark red cape, a round steel shield on his left arm and a straight longsword in his right hand. No green, no crescent.',
  cresca: 'Crescent Blademaster, a proud legendary desert swordsman: a tall white turban with a golden crescent pin, pulled low so it covers the upper face, a long flowing green cape, a white robe with gold trim and a green sash, holding a huge crescent-moon shaped scimitar with a golden edge in both hands.',
  crescb: 'Crescent Guardian, a proud legendary desert guardian: a tall rounded silver helmet with a small golden crescent on top and a chain-mail veil that covers the whole face, a long green cape, a white tabard with a golden crescent emblem, holding a long golden halberd whose blade is shaped like a crescent moon.',
  // batch 1 (Blade family): redrawn from their current in-game drawing (uploaded as the reference), keeping every item they have
  // batch 2: Shot family (the Stone Thrower is the simplest and sets the family style)
  stone: 'Stone Thrower: a small friendly goblin with smooth green skin, big long pointy ears, a round button nose and a cheeky smile (cute, not scary: no horns, no fangs, no claws), a scruffy little goblin with a big mop of dark brown curly hair that falls over the top of his face and covers where the eyes are, '
    + 'a cheeky grin, a plain sand-coloured tunic with a rope belt, a small brown leather pouch of pebbles on his hip, brown trousers and simple sandals, '
    + 'holding one round grey stone in his right hand at his side.',
  xbow: 'Crossbowman: a small friendly goblin with smooth green skin, big long pointy ears, a round button nose and a cheeky smile (cute, not scary: no horns, no fangs, no claws), a sturdy goblin soldier in a round steel kettle helmet with a wide brim pulled down low over his eyes (the brim hides the upper face), messy brown hair at the sides, '
    + 'a blue quilted padded tunic with a cream collar, a brown leather belt with a small quiver of bolts, brown trousers and boots, '
    + 'holding a wooden crossbow with both hands, pointed forward to the right at chest height.',
  musket: 'Musketeer: a small friendly goblin with smooth green skin, big long pointy ears, a round button nose and a cheeky smile (cute, not scary: no horns, no fangs, no claws), a proud goblin soldier in a black three-cornered hat pulled low over his eyes (the hat hides the upper face), a thick brown moustache, a short brown ponytail, '
    + 'a navy blue long coat with gold buttons and gold shoulder pads, a red sash across the chest, white trousers and black boots, '
    + 'holding a long wooden musket with a steel barrel with both hands, pointed forward to the right at hip level.',
  rifle: 'Heavy Rifleman: a small friendly goblin with smooth green skin, big long pointy ears, a round button nose and a cheeky smile (cute, not scary: no horns, no fangs, no claws), a big broad goblin marksman in a dark maroon long coat with gold trim and a short dark cape, long white hair down his back, '
    + 'a wide-brimmed dark brown hat pulled low over his eyes (the brim hides the upper face), a leather bandolier of gold bullets across his chest, dark trousers and heavy boots, '
    + 'holding a huge heavy long-barrelled dark rifle with both hands, pointed forward to the right at hip level.',
  sword: 'Bandit: a cheeky bald desert bandit with a black cloth band tied over his eyes (the band covers where the eyes are), a cocky little grin, a plain cream tunic with a small patch, brown trousers and boots, a small curved dagger in his right hand.',
  twin: 'Twin Blade: a quick fighter in a rounded dark navy hood with a soft cloth flap at the back (nothing pointed on top, no ears, no horns), the hood shadow hides the upper face but a small calm mouth shows, a dark teal scarf, dark navy clothes with a belt and crossed straps, and TWO short curved blades, one held in each hand, both clearly visible.',
  master: 'Samurai: a samurai in a very dark navy, almost black kabuto helmet with a gold-and-red crest and a small dark red banner flag on his back, a dark red face guard grille covering his face, very dark navy armour with deep dark red lacing, a katana held out in his right hand.',
  lance: 'Crescent Knight: a noble knight with a round silver helmet topped by a small golden crescent, white and gold armour, a green cape, a round green shield with a golden crescent on his left arm, and a long lance with a golden tip in his right hand; his face shows only a small mouth, no eyes.',
  breaker: 'Mountain Breaker, the show-off: a short stocky desert strongman with huge bare muscular arms with visible veins, a tiny head and short legs, '
    + 'a big confident grin showing teeth, short messy black hair whose thick fringe falls over and completely hides the upper half of his face, thick black beard, '
    + 'sleeveless dark-brown leather vest and stone-grey trousers, a giant stone war hammer resting on one shoulder like a toy while he flexes his other bicep.',
  // second design (the first looked too much like an ordinary villager)
  mtnbreaker: 'Mountain Breaker, the show-off strongman of the mountains: short and very broad, a tiny head on huge shoulders. Both forearms are covered by '
    + 'giant stone gauntlets made of rough grey mountain rock, with glowing orange cracks like cooling lava running through them. A big boulder sits on one '
    + 'shoulder as armour, strapped on with thick rope. He wears a sleeveless vest of overlapping slate stone plates and a wide red sash belt with a gold buckle. '
    + 'Wild black hair tied up in a tall topknot with a gold ring and a thick shaggy fringe that falls over his eyes and completely hides the upper half of his '
    + 'face (no eyes visible at all), a thick black beard and a big confident grin. He grips a huge two-handed war hammer with BOTH hands in front of his '
    + 'belly, the handle held diagonally across his body and the hammer head raised up in front of him to the right, ready to strike (not on his back): '
    + 'its head is a chunk of dark mountain rock with the same glowing orange cracks, bound to a thick wooden handle with rope and gold bands.',
  chef: 'Grand Chef, the crying one: a round-bellied chef sitting on a wooden crate, a tall white chef hat pulled down so its brim covers the upper half of his face, '
    + 'curly brown hair sticking out at the sides, a thick moustache, mouth wobbling as if crying, big comic tears running down his round cheeks from under the hat, '
    + 'white apron and red neck scarf, stirring a big steaming copper pot with a ladle, half-chopped onions next to the pot.',
  astro: 'Star Astronomer, the sleepy one: a big round fluffy old owl sitting on a small wooden stool next to a brass telescope on a tripod, deep blue feathers '
    + 'with little gold star patterns, a floppy dark-blue sleeping cap with a gold star tassel that has slipped down over the top of its face and covers where the eyes would be, '
    + 'small yellow beak open in a big yawn, little "zzz" stars floating up.',
  colossus: 'Iron Colossus, the grumpy giant: a massive bulky steam-powered iron golem, much wider than it is tall, huge shoulders, barrel chest, giant riveted fists, '
    + 'thick stumpy legs, a tiny round iron helmet head sunk between the shoulders with a flat dark face plate that has only a horizontal vent grille (no eyes, no lights on the face), '
    + 'steel grey with rust-orange patches and rivets, two chimneys on its back puffing white steam, arms crossed grumpily.',
};

// attack poses: made from the chosen sample (version 1) as the reference picture, so it stays the same character
export const SAMPLE_ATTACKS: Record<string, string> = {
  knight: 'Now hitting: the longsword slashed down in front of him, a white slash arc, shield held up.',
  cresca: 'Now hitting: the big crescent scimitar slashed down in front of him, a white slash arc.',
  crescb: 'Now hitting: the crescent halberd thrust forward to the right, a small flash at the blade.',
  stone: 'Now hitting: his right arm stretched forward after the throw, hand open and empty, the stone just flying away from his hand to the right with small speed lines.',
  sword: 'Now hitting: stabbing the dagger forward at full stretch, a small white slash spark at the dagger tip.',
  twin: 'Now hitting: both blades slashing forward in a big X, two white slash streaks in front of him.',
  master: 'Now hitting: the katana slashed down in front of him in a fast diagonal cut, a white slash arc.',
  lance: 'Now hitting: the same long lance (golden spear tip, dark wooden shaft) fully thrust forward to the right, a burst of golden light at its tip; he still holds the round green shield with the golden crescent on his other arm, and the small golden crescent still sits on top of his silver helmet.',
  breaker: 'Now in the middle of his attack: both hands gripping the giant stone war hammer, smashing it down onto the ground in front of him to the right, body leaning forward, rocks and dust bursting up where the hammer hits.',
  mtnbreaker: 'Now in the middle of his attack: both stone-gauntleted hands gripping the huge rock war hammer, smashing it down onto the ground in front of him to the right, body leaning forward, rocks, dust and orange sparks bursting up where the hammer hits.',
  chef: 'Now in the middle of his attack: leaning forward from his crate and swinging his big ladle in a wide arc to the right, a splash of hot soup flying off the ladle, tears still on his cheeks.',
  astro: 'Now in the middle of its attack: the owl spreads its wings wide and flings a glowing golden star to the right, a burst of little stars shooting out, its cap still covering the top of its face.',
  colossus: 'Now in the middle of its attack: both giant iron fists raised and slammed down onto the ground in front of it, cracked ground and a ring of dust, steam blasting from its chimneys.',
};
// wind-up poses (before the hit), made from the same picture the game uses for that character
export const SAMPLE_WINDUP: Record<string, string> = {
  cresca: 'Now charging: the crescent scimitar raised high over his head with both hands.',
  crescb: 'Now charging: the halberd pulled back at his side, ready to thrust.',
  stone: 'Now charging: leaning back a little, his right arm raised up and back beside his head, the round grey stone clearly visible in his right hand above his shoulder (not hidden behind his head), the brown leather pouch still on his hip, ready to throw.',
  sword: 'Now charging: crouching low and pulling the dagger back behind him, ready to lunge.',
  twin: 'Now charging: crouched, both blades crossed in front of his chest, ready to strike.',
  lance: 'Now charging: the lance pulled back at his side, shield raised, leaning back ready to thrust.',
  colossus: 'Now winding up for its attack: both giant iron fists raised high above its helmet head, ready to slam them down, one heavy foot lifted off the ground, steam puffing from its chimneys.',
  astro: 'Now winding up for its attack: still sitting on its wooden stool next to the brass telescope, both wings raised high, a glowing golden star gathering above its wings.',
};
// swing poses (between the wind-up and the hit): the middle of the motion
export const SAMPLE_SWING: Record<string, string> = {
  cresca: 'Now swinging: the crescent scimitar coming down in front of him, motion lines.',
  crescb: 'Now swinging: stepping forward, the halberd thrusting forward halfway, motion lines.',
  stone: 'Now throwing: stepping forward, his right arm swinging forward over his shoulder, still holding the round grey stone, motion lines.',
  sword: 'Now swinging: lunging forward, the dagger sweeping in front of him, motion lines.',
  twin: 'Now swinging: spinning, both blades sweeping out to the sides, motion lines.',
  lance: 'Now swinging: stepping forward with the lance thrusting forward halfway, motion lines.',
  colossus: 'Now in the middle of its attack swing: both giant iron fists coming down hard in front of its chest, halfway between raised high and hitting the ground, the body bent forward, steam blasting from its chimneys, speed lines behind the fists.',
  astro: 'Now in the middle of its attack: still sitting on its wooden stool next to the brass telescope, one wing swinging forward to throw a glowing golden star, the star just leaving the wing tip, speed lines behind the wing.',
};
// the same picture with the weapon taken out: the game cuts the weapon out of the main picture by comparing the two,
// so the weapon that swings is exactly the one in the main picture
export const SAMPLE_NOWEAP: Record<string, string> = {
  knight: 'the longsword (keep the shield)',
  cresca: 'the big crescent scimitar',
  crescb: 'the crescent halberd',
  master: 'the katana',
  xbow: 'the crossbow',
  musket: 'the musket',
  rifle: 'the big rifle',
  lance: 'the long lance (golden spear tip and dark wooden shaft); keep the shield, the cape and the golden crescent on the helmet',
  breaker: 'the giant stone war hammer',
  mtnbreaker: 'the huge rock war hammer with its wooden handle (keep the stone gauntlets on his arms)',
  chef: 'the ladle',
};
const noWeapPrompt = (w: string) => 'Edit this picture: remove ' + w + ' completely and fill the space it covered with the plain white background. '
  + 'Everything else stays exactly the same: the same character, same pose, same position and size in the picture, same colours and art style. '
  + 'The hands stay exactly where they are, now gripping nothing. The upper face stays hidden exactly as before, no eyes. Plain flat pure white background.';
// the simple style (the owner's reference: small chunky random-defense unit sprites), made from version 1 so it stays the same character
const SIMPLE = 'Redraw this exact character as a small mobile game unit sprite in a very simple, chunky chibi style: a big head and a short stubby body '
  + '(about two heads tall), a very thick solid black outline around every shape, flat bright colours with only one darker shade for shadows, '
  + 'no texture, no fine detail, no gradients, a bold silhouette that reads at a tiny size, like the cute unit sprites of random-defense mobile games. '
  + 'Simplify busy details (armour plates, lacing, rivets, patterns, grilles) into a few big clean shapes, with at most 3 or 4 shades per part (an arm, a leg, the helmet, the weapon). '
  + 'Keep the same character: same colours, outfit, weapon and personality. Full body, facing right, plain flat pure white background, no ground, no shadow, '
  + 'no text. Keep the face exactly as in the reference: the same beard, moustache, mouth and expression, the same headwear, helmet or face plate. '
  + 'No eyes anywhere: the upper face stays covered exactly as in the reference (by the hair fringe, hat, cap or helmet); if the reference shows eyes, '
  + 'let the hair fringe or headwear fall over them instead. Never leave a blank, empty face. No horns. ';
// redraw from the current in-game drawing (reference picture uploaded once per character)
const FROM_REF = 'Redraw the character in the reference picture as a polished mobile game unit in a simple, chunky cartoon style: a big head and a short '
  + 'stubby body, a thick solid black outline, flat bright colours with one darker shade, a little more detail and charm than the reference, full body, '
  + 'facing right, plain flat pure white background, no ground shadow, no text. Keep everything the reference has and add nothing new: the same headwear, '
  + 'the same face covering, the same clothes and colours, the same weapon(s) in the same hands. No eyes anywhere: keep the face exactly as covered or '
  + 'blank as in the reference. No horns. ';
// group style: copy the look of a reference character of the same family, so a family looks like one set
const GROUP_STYLE = 'Draw a character in EXACTLY the art style of the first reference picture: the same cute chibi proportions: a very big round head as big as the whole body, only about two heads tall in total, '
  + 'a short stubby body and short stubby legs, small hands, exactly as small and round as the character in the first reference picture (a strong rare character is NOT taller, it keeps the same chibi build), '
  + 'the same thick black outline, the same flat colours with only 3 or 4 shades per part, the same small amount of detail. Full body, facing right, plain flat '
  + 'pure white background, no ground shadow, no text. No eyes anywhere (the face is blank or covered), no horns. ';
const GROUP_SAME = 'The same character in the same simple chibi style as the reference picture: same big head and short stubby body (about two heads tall), same outline, flat colours, same face (no eyes), same clothes and weapon. ';
const SIMPLE_SAME = 'The same character in the same simple chunky style as the reference picture: same thick black outline, flat colours, same face '
  + '(upper face still hidden, no eyes), same clothes and weapon. ';
const SAMPLE_SAME = 'The same character as in the reference picture: same body, same face (the upper face still hidden exactly as in the reference, no eyes), same clothes, colours and art style. ';

export async function handleArt(req: Request, env: ArtEnv, path: string): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  const store = env.ARTS.get(env.ARTS.idFromName('art'));
  // public: the list of chosen pictures and the pictures themselves
  if (path === 'list' && req.method === 'GET') return store.fetch(new Request('https://art/list'));
  const m = /^img\/([a-z0-9_]{2,24})\/(\d{1,16})$/.exec(path);
  if (m && req.method === 'GET') return store.fetch(new Request('https://art/img/' + m[1] + '/' + m[2]));
  if (path === 'status' && req.method === 'GET') return json({ ok: true, ai: !!env.AI, model: MODEL, samples: await (await store.fetch(new Request('https://art/sample-info'))).json() });
  const rm = /^sample-ref\/([a-z0-9]{2,16})$/.exec(path);
  if (rm && req.method === 'POST') {   // the character's current drawing, uploaded once, used as the reference for version 1
    if (!SAMPLES[rm[1]]) return err('Unknown sample', 404);
    const buf = await req.arrayBuffer(); if (buf.byteLength < 200 || buf.byteLength > 900_000) return err('Bad picture');
    const r = await store.fetch(new Request('https://art/ref-put/' + rm[1], { method: 'POST', body: buf })); return r;
  }
  const sm = /^sample\/([a-z0-9]{2,16})\/([12]|atk|noweap|s1|satk|snoweap|wup|swup|swg|sswg|g1|gatk|gnoweap|gwup|gswg)$/.exec(path);
  if (sm && req.method === 'GET') {
    const id = sm[1], k = sm[2]; if (!SAMPLES[id]) return err('Unknown sample', 404);
    const redo = new URL(req.url).searchParams.get('redo') === '1';   // make it again (replaces the kept picture)
    const have = redo ? null : await store.fetch(new Request('https://art/sample-get/' + id + '/' + k));
    if (have && have.status === 200) return have;
    const okR = await store.fetch(new Request('https://art/sample-ok', { method: 'POST', body: '{}' })); if (okR.status !== 200) return okR;
    if (!env.AI) return err('Workers AI is not connected on this server', 503);
    const form = new FormData();
    if ((k === 'noweap' || k === 'snoweap') && !SAMPLE_NOWEAP[id]) return err('No weapon to take out', 404);
    if ((k === 'wup' || k === 'swup') && !SAMPLE_WINDUP[id]) return err('No wind-up pose for this one', 404);
    if ((k === 'swg' || k === 'sswg') && !SAMPLE_SWING[id]) return err('No swing pose for this one', 404);
    const q = new URL(req.url).searchParams;
    if (k[0] === 'g') {   // group style: drawn exactly in the style of the family's simplest member (the Bandit by default)
      const pic = async (sid: string, key: string) => { const r = await store.fetch(new Request('https://art/sample-get/' + sid + '/' + key)); return r.status === 200 ? new Blob([await r.arrayBuffer()], { type: r.headers.get('content-type') || 'image/png' }) : null; };
      if (k === 'g1') {
        const style = await pic(q.get('style') || 'sword', q.get('skey') || '1'); if (!style) return json({ ok: false, error: 'No style picture' });
        form.append('input_image_0', style, 'style.png');
        const ident = q.get('noid') === '1' ? null : (await pic(id, 's1')) || (await pic(id, '1'));
        if (ident) form.append('input_image_1', ident, 'who.png');
        form.append('prompt', GROUP_STYLE + (ident ? 'Draw the character from the second reference picture (keep all of its items and colours). ' : '') + SAMPLES[id]);
      } else {
        const base = await pic(id, 'g1'); if (!base) return json({ ok: false, error: 'Make g1 first' });
        form.append('input_image_0', base, 'ref.png');
        const what = k === 'gatk' ? SAMPLE_ATTACKS[id] : k === 'gwup' ? SAMPLE_WINDUP[id] : k === 'gswg' ? SAMPLE_SWING[id] : null;
        if (k === 'gnoweap') { if (!SAMPLE_NOWEAP[id]) return err('No weapon to take out', 404); form.append('prompt', noWeapPrompt(SAMPLE_NOWEAP[id])); }
        else { if (!what) return err('No pose for this one', 404); form.append('prompt', GROUP_SAME + what + ' Plain flat pure white background, full body, facing right.'); }
      }
    } else if (k !== '1' && k !== '2') {   // made from another picture: version 1 (atk, noweap, wup, s1) or the simple picture (satk, snoweap, swup)
      const from = k === 'satk' || k === 'snoweap' || k === 'swup' || k === 'sswg' ? 's1' : '1';
      const base = await store.fetch(new Request('https://art/sample-get/' + id + '/' + from));
      if (base.status !== 200) return json({ ok: false, error: 'Make ' + from + ' first' });
      form.append('input_image_0', new Blob([await base.arrayBuffer()], { type: base.headers.get('content-type') || 'image/png' }), 'ref.png');
      form.append('prompt', k === 'swg' || k === 'sswg' ? (k === 'sswg' ? SIMPLE_SAME : SAMPLE_SAME) + SAMPLE_SWING[id] + ' Plain flat pure white background, full body, facing right.' : k === 'wup' || k === 'swup' ? (k === 'swup' ? SIMPLE_SAME : SAMPLE_SAME) + SAMPLE_WINDUP[id] + ' Plain flat pure white background, full body, facing right.' : k === 'noweap' || k === 'snoweap' ? noWeapPrompt(SAMPLE_NOWEAP[id]) : k === 's1' ? SIMPLE : k === 'satk' ? SIMPLE_SAME + SAMPLE_ATTACKS[id] + ' Plain flat pure white background, full body, facing right.' : SAMPLE_SAME + SAMPLE_ATTACKS[id] + ' ' + SAMPLE_STYLE);
    } else {
      const ref = new URL(req.url).searchParams.get('noref') === '1' ? null : await store.fetch(new Request('https://art/ref-get/' + id));   // ?noref=1: from the description only
      if (ref && ref.status === 200) { form.append('input_image_0', new Blob([await ref.arrayBuffer()], { type: 'image/png' }), 'ref.png'); form.append('prompt', FROM_REF + SAMPLES[id]); }
      else form.append('prompt', SAMPLE_STYLE + SAMPLES[id]);
    }
    form.append('width', '768'); form.append('height', '768'); form.append('seed', String(Number(new URL(req.url).searchParams.get('s')) || (k === '1' ? 1234 : 98765)));   // ?s= tries another seed (the model sometimes refuses one)
    const ser = new Response(form);
    try {
      const out = await env.AI.run(MODEL, { multipart: { body: ser.body, contentType: ser.headers.get('content-type') } });
      const image = out && (out.image || (out.result && out.result.image));
      if (!image) return json({ ok: false, error: 'The picture model gave no picture', keys: out ? Object.keys(out).slice(0, 8) : [] });
      await store.fetch(new Request('https://art/sample-put/' + id + '/' + k, { method: 'POST', body: JSON.stringify({ image }) }));
      return new Response(b64ToBytes(image), { headers: { 'content-type': sniff(image), 'cache-control': 'public, max-age=3600' } });
    } catch (e: any) { const m = 'Picture model error: ' + String(e && e.message || e).slice(0, 400); await store.fetch(new Request('https://art/sample-err', { method: 'POST', body: JSON.stringify({ m }) })); return json({ ok: false, error: m }); }   // 200 so the samples page shows the reason
  }
  // everything else needs a signed-in account
  const who = await whoIs(req, env);
  if (!who) return err('Sign in first', 401);
  const body: any = req.method === 'POST' ? await req.json().catch(() => null) : {};
  if (!body) return err('Bad request');
  const ask = (op: string, extra: unknown = {}) => store.fetch(new Request('https://art/' + op, { method: 'POST', body: JSON.stringify({ who, ...(extra as object) }) }));
  if (path === 'me') return ask('me');
  if (path === 'claim') return ask('claim');
  if (path === 'save') return ask('save', { unit: body.unit, png: body.png });
  if (path === 'use') return ask('use', { unit: body.unit, v: body.v });
  if (path === 'gen') {
    const okR = await ask('gen-ok'); if (okR.status !== 200) return okR;
    if (!env.AI) return err('Workers AI is not connected on this server', 503);
    const prompt = String(body.prompt || '').slice(0, 2400);
    if (prompt.length < 10) return err('Describe the character first');
    const all: unknown[] = Array.isArray(body.refs) ? body.refs : [];
    // never drop a reference silently: without it the model draws a different character
    if (all.some(r => typeof r !== 'string' || r.length >= MAX_REF)) return err('A reference picture is too large (at most ' + MAX_REF + ' characters). Use a smaller picture', 413);
    const refs = (all as string[]).slice(0, 4);
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('width', '768'); form.append('height', '768');
    form.append('seed', String((Number(body.seed) >>> 0) || Math.floor(Math.random() * 1e9)));
    refs.forEach((r, k) => form.append('input_image_' + k, new Blob([b64ToBytes(r.replace(/^data:image\/\w+;base64,/, ''))], { type: 'image/png' }), 'ref' + k + '.png'));
    const ser = new Response(form);
    try {
      const out = await env.AI.run(MODEL, { multipart: { body: ser.body, contentType: ser.headers.get('content-type') } });
      const image = out && (out.image || (out.result && out.result.image));
      if (!image) return err('The picture model gave no picture', 502);
      return json({ ok: true, image });
    } catch (e: any) { return err('Picture model error: ' + String(e && e.message || e).slice(0, 200), 502); }
  }
  return err('Unknown Art Lab request', 404);
}

export class ArtStore extends DurableObject<ArtEnv> {
  private get<T>(k: string) { return this.ctx.storage.get<T>(k); }
  private put(k: string, v: unknown) { return this.ctx.storage.put(k, v); }
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), op = url.pathname.slice(1);
    if (op === 'list') return json({ ok: true, active: (await this.get<Record<string, number>>('active')) || {} }, 200, { 'cache-control': 'public, max-age=30' });
    if (op.startsWith('img/')) {
      const [, unit, v] = op.split('/');
      const b = await this.get<string>('img:' + unit + ':' + v);
      if (!b) return new Response('Not found', { status: 404 });
      return new Response(b64ToBytes(b), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' } });
    }
    if (op.startsWith('ref-get/')) { const b = await this.get<ArrayBuffer>('ref:' + op.slice(8)); return b ? new Response(b, { headers: { 'content-type': 'image/png' } }) : new Response('none', { status: 404 }); }
    if (op.startsWith('ref-put/')) { const k = 'ref:' + op.slice(8); if (await this.get(k)) return err('A reference is already kept for this character', 409); await this.put(k, await req.arrayBuffer()); return json({ ok: true }); }
    if (op.startsWith('sample-get/')) {
      const b = await this.get<string>('sample:' + op.slice(11));
      return b ? new Response(b64ToBytes(b), { headers: { 'content-type': sniff(b), 'cache-control': 'public, max-age=3600' } }) : new Response('Not made yet', { status: 404 });
    }
    if (op.startsWith('sample-put/')) { const d: any = await req.json().catch(() => ({})); if (typeof d.image === 'string' && d.image.length < 4_000_000) await this.put('sample:' + op.slice(11), d.image); return json({ ok: true }); }
    if (op === 'sample-info') { const keys = [...(await this.ctx.storage.list({ prefix: 'sample:' })).keys()]; return json({ made: keys, used: await this.get('samples'), lastError: await this.get('sampleErr') }); }
    if (op === 'sample-err') { const d: any = await req.json().catch(() => ({})); await this.put('sampleErr', String(d.m || '').slice(0, 500)); return json({ ok: true }); }
    if (op === 'sample-ok') {
      const day = new Date().toISOString().slice(0, 10), u = (await this.get<{ day: string; n: number }>('samples')) || { day, n: 0 };
      const n = u.day === day ? u.n : 0; if (n >= 120) return err('No more sample pictures today', 429);
      await this.put('samples', { day, n: n + 1 }); return json({ ok: true });
    }
    const body: any = await req.json().catch(() => ({}));
    const who = String(body.who || ''), admin = await this.get<string>('admin');
    const isAdmin = !!admin && admin.toLowerCase() === who.toLowerCase();
    if (op === 'me') return json({ ok: true, admin: true, claimed: true, owner: admin || null, left: MAX_PER_DAY - (await this.used()) });   // every signed-in account may use it
    if (op === 'claim') { if (admin && !isAdmin) return err('The Art Lab already belongs to another account', 403); await this.put('admin', who); return json({ ok: true, admin: true, claimed: true }); }
    void isAdmin;   // no owner check any more: signing in is enough
    if (op === 'gen-ok') {
      const day = new Date().toISOString().slice(0, 10), u = (await this.get<{ day: string; n: number }>('gens')) || { day, n: 0 };
      const n = u.day === day ? u.n : 0;
      if (n >= MAX_PER_DAY) return err('That is enough pictures for today: ' + MAX_PER_DAY + ' a day', 429);
      await this.put('gens', { day, n: n + 1 }); return json({ ok: true });
    }
    if (op === 'save') {
      const unit = String(body.unit || ''), png = String(body.png || '').replace(/^data:image\/png;base64,/, '');
      if (!ID_RE.test(unit)) return err('Unknown character');
      if (png.length < 100 || png.length > MAX_PNG || !/^[A-Za-z0-9+/=]+$/.test(png)) return err('Bad picture');
      const v = Date.now(), active = (await this.get<Record<string, number>>('active')) || {};
      await this.put('img:' + unit + ':' + v, png);
      const old = active[unit]; active[unit] = v; await this.put('active', active);
      if (old) await this.ctx.storage.delete('img:' + unit + ':' + old);   // keep only the picture in use
      return json({ ok: true, active });
    }
    if (op === 'use') {
      const unit = String(body.unit || ''); if (!ID_RE.test(unit)) return err('Unknown character');
      const active = (await this.get<Record<string, number>>('active')) || {};
      if (!body.v) { const old = active[unit]; delete active[unit]; await this.put('active', active); if (old) await this.ctx.storage.delete('img:' + unit + ':' + old); }
      return json({ ok: true, active });
    }
    return err('Unknown', 404);
  }
  private async used() { const day = new Date().toISOString().slice(0, 10), u = await this.get<{ day: string; n: number }>('gens'); return u && u.day === day ? u.n : 0; }
}
