import { describe, expect, it } from 'vitest';
import { chooseGuests, distinctNames, missingStartAcknowledgements, resolveGuestStart, resolveSnapshotStart, unconfirmedSlots } from '../../src/net/team-start';

const start = {
  gid: 'game-1', li: 0, seed: 42,
  slots: ['host-peer', 'guest-b', 'guest-c'],
  names: ['Host', 'B', 'C'],
  metas: [{ valid: true }, { valid: true }, { valid: true }]
};
const ready = (metas: unknown[]) => metas.every(meta => (meta as { valid?: boolean }).valid === true);

describe('team start delivery and snapshot recovery', () => {
  it('accepts the normal start event for the guest assigned to its peer slot', () => {
    expect(resolveGuestStart(start, 'host-peer', 'guest-b', null, '', false, ready))
      .toEqual({ kind: 'initialize', slot: 1 });
  });

  it('recovers a missed start event from the authoritative snapshot payload', () => {
    expect(resolveSnapshotStart('game-1', start, 'host-peer', 'guest-b', null, '', false, ready))
      .toEqual({ kind: 'initialize', slot: 1 });
  });

  it('initializes once when the snapshot arrives before the start event', () => {
    let initialized = 0;
    const accept = (decision: ReturnType<typeof resolveGuestStart>) => {
      if (decision.kind === 'initialize') initialized++;
      return decision;
    };
    accept(resolveSnapshotStart('game-1', start, 'host-peer', 'guest-b', null, '', false, ready));
    accept(resolveGuestStart(start, 'host-peer', 'guest-b', 'host-peer', 'game-1', true, ready));
    expect(initialized).toBe(1);
  });

  it('does not reinitialize a guest already in the same team game', () => {
    let initialized = 0;
    const decision = resolveSnapshotStart('game-1', start, 'host-peer', 'guest-b', 'host-peer', 'game-1', true, ready);
    if (decision.kind === 'initialize') initialized++;
    expect(decision).toEqual({ kind: 'duplicate' });
    expect(initialized).toBe(0);
  });

  it('rejects unknown peers, wrong senders, and invalid team metadata', () => {
    expect(resolveGuestStart(start, 'host-peer', 'unknown-peer', null, '', false, ready)).toEqual({ kind: 'reject' });
    expect(resolveGuestStart(start, 'unknown-host', 'guest-b', null, '', false, ready)).toEqual({ kind: 'reject' });
    expect(resolveGuestStart(start, 'host-peer', 'guest-b', null, '', false, () => false)).toEqual({ kind: 'reject' });
  });

  it('rejects a snapshot whose header game ID differs from its start payload', () => {
    expect(resolveSnapshotStart('other-game', start, 'host-peer', 'guest-b', null, '', false, ready))
      .toEqual({ kind: 'reject' });
  });

  it('resends while an expected guest is absent or has not acknowledged this game', () => {
    expect(missingStartAcknowledgements(['host-peer', 'guest-b'], [], 'game-1')).toBe(true);
    expect(missingStartAcknowledgements(
      ['host-peer', 'guest-b'], [{ peer: 'guest-b', presence: { gid: 'old-game' } }], 'game-1'
    )).toBe(true);
    expect(missingStartAcknowledgements(
      ['host-peer', 'guest-b'], [{ peer: 'guest-b', presence: { gid: 'game-1' } }], 'game-1'
    )).toBe(false);
  });
});

describe('a guest coming from an earlier battle', () => {
  it('accepts a new battle once the last one is over (it stays on the screen, but is not active)', () => {
    expect(resolveGuestStart(start, 'host-peer', 'guest-b', null, '', false, ready)).toEqual({ kind: 'initialize', slot: 1 });
    expect(resolveGuestStart(start, 'host-peer', 'guest-b', null, 'finished-game', false, ready)).toEqual({ kind: 'initialize', slot: 1 });
  });
  it('refuses another battle while one is still being fought', () => {
    expect(resolveGuestStart(start, 'host-peer', 'guest-b', null, 'other-game', true, ready)).toEqual({ kind: 'reject' });
  });
  it('never starts the same battle twice, also after it ended, however often the start is repeated', () => {
    for (let i = 0; i < 5; i++) {
      expect(resolveGuestStart(start, 'host-peer', 'guest-b', 'host-peer', 'game-1', true, ready)).toEqual({ kind: 'duplicate' });
      expect(resolveSnapshotStart('game-1', start, 'host-peer', 'guest-b', 'host-peer', 'game-1', false, ready)).toEqual({ kind: 'duplicate' });
    }
  });
  it('refuses a start from someone who is not this team\'s host', () => {
    expect(resolveGuestStart(start, 'host-peer', 'guest-b', 'another-host', '', false, ready)).toEqual({ kind: 'reject' });
  });
  it('rejects broken rosters', () => {
    for (const bad of [{ slots: ['host-peer', 'guest-b', 'guest-b'] }, { slots: ['host-peer'] }, { slots: ['host-peer', 'guest-b', ''] }, { names: ['Host', 'B'] }, { metas: [] }, { slots: ['host-peer', 'guest-b', 'c', 'd'] }, { gid: '' }])
      expect(resolveGuestStart({ ...start, ...bad }, 'host-peer', 'guest-b', null, '', false, ready)).toEqual({ kind: 'reject' });
  });
});

describe('who is confirmed in the battle', () => {
  const at = (peer: string, presence?: Record<string, unknown>) => ({ peer, presence });
  it('needs the battle id and the assigned slot from every guest', () => {
    expect(unconfirmedSlots(start.slots, [at('guest-b', { gid: 'game-1', slot: 1 }), at('guest-c', { gid: 'game-1', slot: 2 })], 'game-1')).toEqual([]);
    expect(unconfirmedSlots(start.slots, [at('guest-b', { gid: 'game-1', slot: 1 }), at('guest-c', { gid: 'game-1', slot: 1 })], 'game-1')).toEqual([2]);
    expect(unconfirmedSlots(start.slots, [at('guest-b', { gid: 'old' }), at('guest-c')], 'game-1')).toEqual([1, 2]);
  });
  it('a guest who drops during the start is open again until they return with their confirmation', () => {
    const b = at('guest-b', { gid: 'game-1', slot: 1 }), c = at('guest-c', { gid: 'game-1', slot: 2 });
    expect(unconfirmedSlots(start.slots, [b], 'game-1')).toEqual([2]);
    expect(unconfirmedSlots(start.slots, [b, c], 'game-1')).toEqual([]);
  });
  it('takes a player on an older version, who reports no slot', () => {
    expect(unconfirmedSlots(['h', 'b'], [at('b', { gid: 'game-1' })], 'game-1')).toEqual([]);
  });
});

describe('guest seats', () => {
  const p = (peer: string, nm: string, updatedAt = 0, more = {}) => ({ peer, updatedAt, presence: { nm, ok: true, ...more } as Record<string, any> });
  const ok = (x: { presence: Record<string, any> }) => !!x.presence.ok, none = new Set<string>();
  const order = new Map([['a', 0], ['b', 1], ['c', 2]]);
  const ids = (l: { peer: string }[]) => l.map(x => x.peer);
  it('gives two players with the same name a seat each', () => {
    expect(ids(chooseGuests([p('a', 'Sam'), p('b', 'sam ')], ok, order, none))).toEqual(['a', 'b']);
  });
  it('keeps seats in joining order while profiles update', () => {
    expect(ids(chooseGuests([p('a', 'A', 1), p('b', 'B', 9)], ok, order, none))).toEqual(['a', 'b']);
    expect(ids(chooseGuests([p('b', 'B', 1), p('a', 'A', 9)], ok, order, none))).toEqual(['a', 'b']);
  });
  it('seats one player once, never a host, and prefers players who are synced and answering', () => {
    expect(ids(chooseGuests([p('a', 'A'), p('a', 'A'), p('b', 'B', 0, { host: 1 })], ok, order, none))).toEqual(['a']);
    expect(ids(chooseGuests([p('a', 'A', 9, { ok: false }), p('b', 'B', 1), p('c', 'C', 2)], ok, order, none, 2))).toEqual(['b', 'c']);
    expect(ids(chooseGuests([p('a', 'A', 9), p('b', 'B', 1), p('c', 'C', 2)], ok, order, new Set(['a']), 2))).toEqual(['b', 'c']);
  });
  it('seats up to five guests, and takes a start for six players but not seven', () => {
    const many = Array.from({ length: 7 }, (_, k) => p('g' + k, 'G' + k, 10 - k)), joined = new Map(many.map((x, k) => [x.peer, k]));
    expect(ids(chooseGuests(many, ok, joined, none))).toEqual(['g0', 'g1', 'g2', 'g3', 'g4']);
    const big = (n: number) => { const slots = ['host-peer', ...Array.from({ length: n - 1 }, (_, k) => 'g' + k)]; return { ...start, slots, names: slots.map(String), metas: slots.map(() => ({ valid: true })) }; };
    for (const n of [4, 5, 6]) expect(resolveGuestStart(big(n), 'host-peer', 'g' + (n - 2), null, '', false, ready)).toEqual({ kind: 'initialize', slot: n - 1 });
    expect(resolveGuestStart(big(7), 'host-peer', 'g5', null, '', false, ready)).toEqual({ kind: 'reject' });
  });
  it('tells equal names apart without going over 12 characters', () => {
    expect(distinctNames(['Player', 'Player', 'player'])).toEqual(['Player', 'Player 2', 'player 3']);
    expect(distinctNames(['Abcdefghijkl', 'Abcdefghijkl'])).toEqual(['Abcdefghijkl', 'Abcdefghij 2']);
    expect(distinctNames(['Sam', 'Sam 2', 'Sam'])).toEqual(['Sam', 'Sam 2', 'Sam 3']);
  });
});

describe('bot seats (admin)', () => {
  it('never wait for a bot to confirm, but still for every real guest', async () => {
    const { isBot } = await import('../../src/net/team-start');
    expect(isBot('bot:1')).toBe(true); expect(isBot('guest-b')).toBe(false);
    expect(unconfirmedSlots(['h', 'b', 'bot:1', 'bot:2'], [{ peer: 'b', presence: { gid: 'g', slot: 1 } }], 'g')).toEqual([]);
    expect(unconfirmedSlots(['h', 'bot:1', 'c'], [], 'g')).toEqual([2]);
  });
});
