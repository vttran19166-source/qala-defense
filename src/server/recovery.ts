// Recovery codes for forgotten passwords (used by accounts.ts). Pure: no Cloudflare imports, so tests can load it.
const REC_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no 0/O, 1/I/L: easy to copy by hand
/** a new recovery code: 12 characters in three groups, e.g. K7QM-2HXR-PV9D (about 59 bits) */
export function newRecoveryCode(): string {
  const b = crypto.getRandomValues(new Uint8Array(12)); let c = '';
  for (let i = 0; i < 12; i++) c += REC_ABC[b[i] % REC_ABC.length] + (i === 3 || i === 7 ? '-' : '');
  return c;
}
/** what the player typed, in the stored form (case, spaces and dashes don't matter) */
export const normRecovery = (c: unknown) => typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
