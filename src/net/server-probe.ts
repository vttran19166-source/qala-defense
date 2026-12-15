export async function retryProbe(
  check: () => Promise<boolean>,
  attempts = 2,
  delayMs = 250
): Promise<boolean> {
  const count = Math.max(1, Math.floor(attempts));
  for (let attempt = 0; attempt < count; attempt++) {
    try {
      if (await check()) return true;
    } catch {}
    if (attempt + 1 < count && delayMs > 0) {
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  return false;
}
