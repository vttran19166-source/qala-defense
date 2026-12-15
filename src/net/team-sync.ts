export interface ProgressSnapshot {
  own: string[];
  lv: Record<string, number>;
  pk: Record<string, number>;
  upd?: number;
}

export interface PackedTeamMeta {
  v: 1;
  /** signature items (Mythic lines), optional */
  s?: string[];
  r: number;
  b: string[];
  o: number[];
  l: number[];
  k: number[];
}

export type TeamMetaStatus =
  | { state: 'pending' }
  | { state: 'invalid' }
  | { state: 'ready'; value: PackedTeamMeta | LegacyPackedTeamMeta };

interface LegacyPackedTeamMeta {
  b: string[];
  o: number[];
  l: number[];
  k: number[];
}

interface StructurallyCompleteTeamMeta {
  v?: number;
  r?: number;
  b: string[];
  o: number[];
  l: number[];
  k: number[];
}

export interface PresenceRoom {
  presence(patch: Record<string, unknown>): Promise<void>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const clampInt = (v: unknown, lo: number, hi: number, dflt: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

export function packTeamMeta(
  progress: ProgressSnapshot,
  lbu: string[],
  unitIds: string[],
  perkKeys: string[],
  sig: string[] = []
): PackedTeamMeta {
  const indexes = new Map(unitIds.map((id, index) => [id, index]));
  const revision = Number.isSafeInteger(progress.upd) && (progress.upd || 0) >= 0
    ? progress.upd!
    : 0;
  return {
    v: 1,
    r: revision,
    b: Array.from(new Set(lbu.filter((id): id is string => typeof id === 'string'))).slice(0, 5),
    o: Array.from(new Set(progress.own))
      .map(id => indexes.get(id))
      .filter((index): index is number => index != null),
    // whole numbers inside the allowed range: a level saved as text or above the cap by an older version must not block team play
    l: unitIds.map(id => clampInt(progress.lv[id], 1, 10, 1)),
    k: perkKeys.map(key => clampInt(progress.pk[key], 0, 5, 0)),
    s: Array.from(new Set(sig.filter(x => typeof x === 'string'))).slice(0, 40)   // signature items
  };
}

export function inspectTeamMeta(value: unknown, unitCount: number, perkCount: number): TeamMetaStatus {
  if (value == null) return { state: 'pending' };
  if (!isRecord(value)) return { state: 'invalid' };

  const version = Object.prototype.hasOwnProperty.call(value, 'v') ? value.v : 0;
  if (version !== 0 && version !== 1) return { state: 'invalid' };
  if (!Array.isArray(value.b) || !value.b.every(x => typeof x === 'string') || value.b.length > 5) return { state: 'invalid' };
  if (!Array.isArray(value.o) || !value.o.every(x => Number.isInteger(x) && x >= 0 && x < unitCount)) return { state: 'invalid' };
  if (new Set(value.o).size !== value.o.length) return { state: 'invalid' };
  if (!Array.isArray(value.l) || !value.l.every(x => Number.isInteger(x) && x >= 1 && x <= 10)) return { state: 'invalid' };
  if (!Array.isArray(value.k) || !value.k.every(x => Number.isInteger(x) && x >= 0 && x <= 5)) return { state: 'invalid' };
  if (value.s !== undefined && (!Array.isArray(value.s) || value.s.length > 40 || !value.s.every(x => typeof x === 'string'))) return { state: 'invalid' };   // signature items: optional

  if (version === 1) {
    if (!Number.isSafeInteger(value.r) || (value.r as number) < 0 ||
      value.l.length !== unitCount || value.k.length !== perkCount) return { state: 'invalid' };
  } else if (value.l.length > unitCount || value.k.length > perkCount) {
    return { state: 'invalid' };
  }

  return { state: 'ready', value: value as unknown as PackedTeamMeta | LegacyPackedTeamMeta };
}

export function isCompleteTeamMeta(value: unknown): value is StructurallyCompleteTeamMeta {
  if (!isRecord(value)) return false;
  const version = Object.prototype.hasOwnProperty.call(value, 'v') ? value.v : 0;
  return (version === 0 || version === 1) &&
    Array.isArray(value.b) && value.b.length <= 5 && value.b.every(x => typeof x === 'string') &&
    Array.isArray(value.o) && value.o.every(x => Number.isInteger(x) && x >= 0) &&
    new Set(value.o).size === value.o.length &&
    Array.isArray(value.l) && value.l.every(x => Number.isInteger(x) && x >= 1 && x <= 10) &&
    Array.isArray(value.k) && value.k.every(x => Number.isInteger(x) && x >= 0 && x <= 5) &&
    (version === 0 || (Number.isSafeInteger(value.r) && (value.r as number) >= 0));
}

function validMetaUpdate(value: unknown, previous: unknown): boolean {
  if (!isCompleteTeamMeta(value)) return false;
  if (!isCompleteTeamMeta(previous)) return true;

  const previousVersion = previous.v === undefined ? 0 : previous.v;
  const version = value.v === undefined ? 0 : value.v;
  if (previousVersion === 1 && version !== 1) return false;
  if (previousVersion === version &&
    (value.l.length !== previous.l.length || value.k.length !== previous.k.length)) return false;
  if (previousVersion === 0 && version === 1 &&
    (value.l.length < previous.l.length || value.k.length < previous.k.length)) return false;

  return inspectTeamMeta(value, value.l.length, value.k.length).state === 'ready';
}

export function allTeamMetasReady(values: unknown, unitCount: number, perkCount: number): boolean {
  return Array.isArray(values) && values.length > 0 &&
    values.every(value => inspectTeamMeta(value, unitCount, perkCount).state === 'ready');
}

export function decodeTeamMeta(
  value: unknown,
  name: string,
  unitIds: string[],
  perkKeys: string[]
): { own: string[]; lv: Record<string, number>; pk: Record<string, number>; name: string; lbu: Set<string>; sig: string[] } | null {
  const status = inspectTeamMeta(value, unitIds.length, perkKeys.length);
  if (status.state !== 'ready') return null;

  const meta = status.value;
  const lv: Record<string, number> = {};
  const pk: Record<string, number> = {};
  meta.l.forEach((level, index) => { if (level > 1 && unitIds[index]) lv[unitIds[index]] = level; });
  meta.k.forEach((level, index) => { if (level && perkKeys[index]) pk[perkKeys[index]] = level; });
  return { own: meta.o.map(index => unitIds[index]), lv, pk, name, lbu: new Set(meta.b), sig: Array.isArray((meta as any).s) ? (meta as any).s : [] };
}

export function mergePresenceState(
  previous: Record<string, unknown>,
  update: Record<string, unknown>,
  partial: boolean
): Record<string, unknown> {
  const next: Record<string, unknown> = partial ? { ...previous } : {};
  const previousMeta = previous.mt;
  const updateHasMeta = Object.prototype.hasOwnProperty.call(update, 'mt');

  if (!partial && isCompleteTeamMeta(previousMeta) && !updateHasMeta) next.mt = previousMeta;

  for (const [key, value] of Object.entries(update)) {
    if (key === 'mt' && !validMetaUpdate(value, previousMeta)) {
      if (isCompleteTeamMeta(previousMeta)) next.mt = previousMeta;
      continue;
    }
    if (value === null) {
      delete next[key];
      continue;
    }
    next[key] = value;
  }
  return next;
}

export async function publishTeamMeta(
  room: PresenceRoom | null,
  metadata: PackedTeamMeta,
  unitCount: number,
  perkCount: number
): Promise<boolean> {
  if (!room) return false;
  if (inspectTeamMeta(metadata, unitCount, perkCount).state !== 'ready') {
    throw new Error('Refusing to publish incomplete team metadata');
  }
  await room.presence({ mt: metadata });
  return true;
}

export function slotForPeer(slots: readonly string[], peer: string | null | undefined): number {
  return peer ? slots.indexOf(peer) : -1;
}

export function guestActionsEnabled(connected: boolean, recoveryRequired: boolean): boolean {
  return connected && !recoveryRequired;
}
