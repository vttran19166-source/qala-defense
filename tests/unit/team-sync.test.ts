import { describe, expect, it, vi } from 'vitest';
import {
  allTeamMetasReady, decodeTeamMeta, guestActionsEnabled, inspectTeamMeta, mergePresenceState,
  packTeamMeta, publishTeamMeta, slotForPeer
} from '../../src/net/team-sync';

const units = ['common', 'rare', 'epic'];
const perks = ['coins', 'bounty'];
const progress = (own: string[], upd: number, lv: Record<string, number> = {}, pk: Record<string, number> = {}) =>
  ({ own, upd, lv, pk });
const packed = (own: string[], upd = 1) => packTeamMeta(progress(own, upd), ['chef'], units, perks);

describe('team progression metadata', () => {
  it('publishes progress adopted after the team room was created', async () => {
    let hostPresence: Record<string, unknown> = { nm: 'guest' };
    const room = {
      presence: vi.fn(async (patch: Record<string, unknown>) => {
        hostPresence = mergePresenceState(hostPresence, patch, true);
      })
    };

    const old = packed(['common']);
    await publishTeamMeta(room, old, units.length, perks.length);
    const adopted = packTeamMeta(progress(['common', 'rare'], 2, { rare: 4 }, { coins: 2 }), ['chef'], units, perks);
    await publishTeamMeta(room, adopted, units.length, perks.length);

    expect(room.presence).toHaveBeenLastCalledWith({ mt: adopted });
    expect(hostPresence.mt).toEqual(adopted);
    expect(decodeTeamMeta(hostPresence.mt, 'guest', units, perks)).toMatchObject({
      own: ['common', 'rare'], lv: { rare: 4 }, pk: { coins: 2 }, name: 'guest'
    });
  });

  it('keeps a joining player pending until complete metadata arrives', () => {
    const presence = mergePresenceState({}, { nm: 'guest', pl: 3 }, false);
    expect(inspectTeamMeta(presence.mt, units.length, perks.length).state).toBe('pending');
    expect(allTeamMetasReady([packed(['common']), presence.mt], units.length, perks.length)).toBe(false);

    const synced = mergePresenceState(presence, { mt: packed(['common']) }, true);
    expect(inspectTeamMeta(synced.mt, units.length, perks.length).state).toBe('ready');
    expect(allTeamMetasReady([packed(['common']), synced.mt], units.length, perks.length)).toBe(true);
  });

  it('accepts a guest whose complete metadata was already available at join', () => {
    const meta = packed(['common', 'rare']);
    const presence = mergePresenceState({}, { nm: 'guest', mt: meta, pl: 3 }, false);
    expect(inspectTeamMeta(presence.mt, units.length, perks.length).state).toBe('ready');
  });

  it('distinguishes missing ownership from a deliberately empty roster', () => {
    expect(inspectTeamMeta(undefined, units.length, perks.length).state).toBe('pending');
    const empty = packed([]);
    expect(inspectTeamMeta(empty, units.length, perks.length).state).toBe('ready');
    expect(decodeTeamMeta(empty, 'guest', units, perks)?.own).toEqual([]);
    expect(inspectTeamMeta({ ...empty, o: undefined }, units.length, perks.length).state).toBe('invalid');
    expect(inspectTeamMeta({ ...empty, v: null }, units.length, perks.length).state).toBe('invalid');
  });

  it('preserves valid metadata across partial or malformed presence updates', () => {
    const original = packed(['common', 'rare']);
    let presence = mergePresenceState({}, { nm: 'guest', mt: original, pl: 3 }, false);
    presence = mergePresenceState(presence, { q: [[1, 'r']] }, true);
    expect(presence.mt).toEqual(original);

    presence = mergePresenceState(presence, { mt: { o: [] } }, true);
    expect(presence.mt).toEqual(original);

    presence = mergePresenceState(presence, { mt: { ...original, l: [], k: [] } }, true);
    expect(presence.mt).toEqual(original);

    presence = mergePresenceState(presence, { mt: { ...original, o: [units.length] } }, true);
    expect(presence.mt).toEqual(original);

    presence = mergePresenceState(presence, { mt: null }, true);
    expect(presence.mt).toEqual(original);
  });

  it('does not reassign a slot from an old peer ID to an unverified reconnect', () => {
    const slots = ['host-peer', 'guest-old-peer'];
    expect(slotForPeer(slots, 'guest-old-peer')).toBe(1);
    expect(slotForPeer(slots, 'guest-new-peer')).toBe(-1);
    expect(guestActionsEnabled(false, true)).toBe(false);
    expect(guestActionsEnabled(true, true)).toBe(false);
    expect(guestActionsEnabled(true, false)).toBe(true);
  });
});
