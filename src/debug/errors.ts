/* Error monitor: nothing fails silently. Every uncaught error or rejected promise is logged with a
   [Qal'a] tag, kept in a small list (window.__qalaErrors) and counted in the performance overlay. */
export interface LoggedError { t: number; msg: string; where: string }
const MAX = 30;
export const errors: LoggedError[] = [];
function log(msg: string, where: string) {
  errors.push({ t: Date.now(), msg, where });
  if (errors.length > MAX) errors.shift();
  console.error("[Qal'a] " + msg, where);
}
window.addEventListener('error', e => log(e.message || String(e.error), (e.filename || '') + ':' + (e.lineno || 0)));
window.addEventListener('unhandledrejection', e => log('Unhandled promise: ' + (e.reason && e.reason.message || String(e.reason)), ''));
(window as any).__qalaErrors = errors;
