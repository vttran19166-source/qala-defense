import { describe, expect, it, vi } from 'vitest';
import { retryProbe } from '../../src/net/server-probe';

describe('local server availability probe', () => {
  it('retries a failed probe and accepts a later healthy response', async () => {
    const check = vi.fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    await expect(retryProbe(check, 2, 0)).resolves.toBe(true);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('returns unavailable after all attempts fail', async () => {
    const check = vi.fn<() => Promise<boolean>>().mockResolvedValue(false);

    await expect(retryProbe(check, 3, 0)).resolves.toBe(false);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('continues after a rejected probe', async () => {
    const check = vi.fn<() => Promise<boolean>>()
      .mockRejectedValueOnce(new Error('temporary network error'))
      .mockResolvedValueOnce(true);

    await expect(retryProbe(check, 2, 0)).resolves.toBe(true);
    expect(check).toHaveBeenCalledTimes(2);
  });
});
