export interface RecruitRequestState {
  pendingRecruit: number | null;
}

export function canQueueRecruit(state: RecruitRequestState): boolean {
  return state.pendingRecruit == null;
}

export function acknowledgeRecruit(state: RecruitRequestState, sequence: number): boolean {
  if (state.pendingRecruit !== sequence) return false;
  state.pendingRecruit = null;
  return true;
}

export function applyRecruitAcknowledgement(
  state: RecruitRequestState,
  sequence: number,
  result: number,
  pendingAt: number,
  now: number
): { matched: boolean; pendingAt: number } {
  if (!acknowledgeRecruit(state, sequence)) return { matched: false, pendingAt };
  return {
    matched: true,
    pendingAt: result < 0 || (pendingAt > 0 && now - pendingAt >= 3000) ? 0 : pendingAt
  };
}

export function recruitButtonDisabled(
  actionsReady: boolean,
  role: string | null,
  pendingRecruit: number | null,
  canRecruit: boolean,
  atUnitLimit: boolean
): boolean {
  return !actionsReady ||
    (role === 'guest' && pendingRecruit != null) ||
    (!canRecruit && !atUnitLimit);
}
