/** the most players in one team battle (the same as MAX_TEAM in core/data.ts; this file stays free of game code) */
export const MAX_SEATS = 6;
/** a bot's seat (admin panel): played by the host, never connected, so it never has to confirm a start */
export const isBot = (peer: string | null | undefined) => !!peer && peer.startsWith('bot:');

export interface TeamStartEnvelope {
  gid: string;
  li: number;
  seed: number;
  slots: string[];
  names: string[];
  metas: unknown[];
  /** a team Monthly Raid battle: this week's boss trait */
  raid?: { trait: string };
}

export type TeamStartDecision =
  | { kind: 'initialize'; slot: number }
  | { kind: 'duplicate' }
  | { kind: 'reject' };

/** `activeGid`: the battle this player is in ('' for none). `activeTeam`: that battle is still being fought. A finished
    battle must never count as active: its game object stays on screen until the next one replaces it. */
export function resolveSnapshotStart(
  snapshotGid: string,
  payload: unknown,
  senderPeer: string | null | undefined,
  guestPeer: string | null | undefined,
  expectedHostPeer: string | null | undefined,
  activeGid: string,
  activeTeam: boolean,
  metadataReady: (metas: unknown[]) => boolean
): TeamStartDecision {
  if (!payload || typeof payload !== 'object' ||
    (payload as Partial<TeamStartEnvelope>).gid !== snapshotGid) return { kind: 'reject' };
  return resolveGuestStart(payload, senderPeer, guestPeer, expectedHostPeer, activeGid, activeTeam, metadataReady);
}

export function resolveGuestStart(
  payload: unknown,
  senderPeer: string | null | undefined,
  guestPeer: string | null | undefined,
  expectedHostPeer: string | null | undefined,
  activeGid: string,
  activeTeam: boolean,
  metadataReady: (metas: unknown[]) => boolean
): TeamStartDecision {
  if (!payload || typeof payload !== 'object') return { kind: 'reject' };
  const start = payload as Partial<TeamStartEnvelope>;
  if (typeof start.gid !== 'string' || !start.gid ||
    !Number.isInteger(start.li) || (start.li as number) < 0 ||
    !Number.isInteger(start.seed) ||
    !Array.isArray(start.slots) || start.slots.length < 2 || start.slots.length > MAX_SEATS ||
    !start.slots.every(peer => typeof peer === 'string' && peer.length > 0) ||
    new Set(start.slots).size !== start.slots.length ||
    !Array.isArray(start.names) || start.names.length !== start.slots.length ||
    !start.names.every(name => typeof name === 'string') ||
    !Array.isArray(start.metas) || start.metas.length !== start.slots.length) return { kind: 'reject' };

  if (!senderPeer || !guestPeer ||
    start.slots[0] !== senderPeer || (expectedHostPeer && senderPeer !== expectedHostPeer)) return { kind: 'reject' };
  const slot = start.slots.indexOf(guestPeer);
  if (slot < 1 || !metadataReady(start.metas)) return { kind: 'reject' };
  if (activeGid && activeGid === start.gid) return { kind: 'duplicate' };
  if (activeTeam) return { kind: 'reject' };
  return { kind: 'initialize', slot };
}

type AckPeer = { peer: string; presence?: Record<string, unknown> };
/** the slots whose player is not confirmed in this battle: gone, in another battle, or holding another slot
    (a player on an older version reports no slot: the battle id is enough for them) */
export function unconfirmedSlots(slots: readonly string[], peers: readonly AckPeer[], gid: string): number[] {
  const out: number[] = [];
  for (let slot = 1; slot < slots.length; slot++) {
    if (isBot(slots[slot])) continue;
    const p = peers.find(candidate => candidate.peer === slots[slot])?.presence;
    if (!p || !gid || p.gid !== gid || (p.slot != null && p.slot !== slot)) out.push(slot);
  }
  return out;
}

export function missingStartAcknowledgements(slots: readonly string[], peers: readonly AckPeer[], gid: string): boolean {
  return unconfirmedSlots(slots, peers, gid).length > 0;
}

export interface SeatPeer { peer: string; updatedAt?: number; presence: Record<string, any> }
/** Who gets the guest seats. Players are told apart by their player id, never by their name: two friends may share one.
    Synced players first, players who just failed to answer a start last, then the most recently active. The chosen ones
    sit in the order they joined, so seats do not swap while people wait. */
export function chooseGuests<T extends SeatPeer>(
  peers: readonly T[], ready: (p: T) => boolean, joinOrder: ReadonlyMap<string, number>, silent: ReadonlySet<string>, seats = MAX_SEATS - 1
): T[] {
  const byPeer = new Map<string, T>();
  for (const p of peers) if (!p.presence.host) byPeer.set(p.peer, p);
  const order = (p: T) => joinOrder.get(p.peer) ?? Infinity;
  return [...byPeer.values()]
    .sort((a, b) => Number(silent.has(a.peer)) - Number(silent.has(b.peer)) || Number(ready(b)) - Number(ready(a)) || (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, seats)
    .sort((a, b) => (order(a) === order(b) ? 0 : order(a) - order(b)));
}

/** the same name twice in a team: 'Sam', 'Sam 2' (labels only, at most 12 characters like every name) */
export function distinctNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map(raw => {
    const name = raw.trim() || 'Player'; let label = name.slice(0, 12);
    for (let n = 2; used.has(label.toLowerCase()); n++) { const end = ' ' + n; label = name.slice(0, 12 - end.length).trimEnd() + end; }
    used.add(label.toLowerCase());
    return label;
  });
}
