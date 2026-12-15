import { describe, expect, it } from 'vitest';
import { acknowledgeRecruit, applyRecruitAcknowledgement, canQueueRecruit, recruitButtonDisabled } from '../../src/net/recruit-request';

describe('guest recruitment request state', () => {
  it('enables recruitment when no request is pending', () => {
    expect(recruitButtonDisabled(true, 'guest', null, true, false)).toBe(false);
    expect(canQueueRecruit({ pendingRecruit: null })).toBe(true);
  });

  it('disables recruitment immediately while a request is pending and prevents another request', () => {
    const guest = { pendingRecruit: 12 };
    expect(recruitButtonDisabled(true, 'guest', guest.pendingRecruit, true, false)).toBe(true);
    expect(canQueueRecruit(guest)).toBe(false);
  });

  it('clears the request only when its matching acknowledgement arrives', () => {
    const guest = { pendingRecruit: 12 };
    expect(acknowledgeRecruit(guest, 11)).toBe(false);
    expect(guest.pendingRecruit).toBe(12);
    expect(acknowledgeRecruit(guest, 12)).toBe(true);
    expect(guest.pendingRecruit).toBeNull();
    expect(recruitButtonDisabled(true, 'guest', guest.pendingRecruit, true, false)).toBe(false);
  });

  it('releases a matching rejected request without treating it as a purchase', () => {
    const guest = { pendingRecruit: 12 };
    const response = applyRecruitAcknowledgement(guest, 12, -1, 100, 200);
    expect(response).toEqual({ matched: true, pendingAt: 0 });
    expect(guest.pendingRecruit).toBeNull();
    expect(canQueueRecruit(guest)).toBe(true);
  });

  it('does not let a stale rejection clear a newer request', () => {
    const guest = { pendingRecruit: 13 };
    expect(applyRecruitAcknowledgement(guest, 12, -1, 100, 200)).toEqual({ matched: false, pendingAt: 100 });
    expect(guest.pendingRecruit).toBe(13);
  });
});
