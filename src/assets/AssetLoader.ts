/* Loads image files without PixiJS's Assets loader (that one adds an inline web worker the claude.ai
   artifact host can't review). Failures are logged, never silent. */
export async function loadImages(urls: string[], onProgress?: (p: number) => void): Promise<Map<string, HTMLImageElement>> {
  const out = new Map<string, HTMLImageElement>();
  let done = 0;
  await Promise.all(urls.map(async url => {
    try { const im = new Image(); im.src = url; await im.decode(); out.set(url, im); }
    catch (e) { console.error('[assets] could not load', url, e); }
    onProgress?.(++done / Math.max(1, urls.length));
  }));
  return out;
}
