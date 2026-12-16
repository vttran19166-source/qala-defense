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
    !Array.isArray(start.slots) || start.slots.length < 2 || start.slots.length > 3 ||
    !start.slots.every(peer => typeof peer === 'string' && peer.length > 0) ||
    new Set(start.slots).size !== start.slots.length ||
    !Array.isArray(start.names) || start.names.length !== start.slots.length ||
    !start.names.every(name => typeof name === 'string') ||
    !Array.isArray(start.metas) || start.metas.length !== start.slots.length) return { kind: 'reject' };

  if (!senderPeer || !guestPeer ||
    start.slots[0] !== senderPeer || (expectedHostPeer && senderPeer !== expectedHostPeer)) return { kind: 'reject' };
  const slot = start.slots.indexOf(guestPeer);
  if (slot < 1 || !metadataReady(start.metas)) return { kind: 'reject' };
  if (activeTeam && activeGid === start.gid) return { kind: 'duplicate' };
  if (activeTeam) return { kind: 'reject' };
  return { kind: 'initialize', slot };
}

export function missingStartAcknowledgements(
  slots: readonly string[],
  peers: readonly { peer: string; presence?: Record<string, unknown> }[],
  gid: string
): boolean {
  return slots.slice(1).some(peer => {
    const current = peers.find(candidate => candidate.peer === peer);
    return !current || current.presence?.gid !== gid;
  });
}
