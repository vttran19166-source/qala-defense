import { describe, expect, it } from 'vitest';
import { missingStartAcknowledgements, resolveGuestStart, resolveSnapshotStart } from '../../src/net/team-start';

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
