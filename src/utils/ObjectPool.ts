/* Reuses objects (sprites, views, particles) instead of creating and garbage-collecting them every
   frame. acquire() gives a recycled or new object, release() returns it. */
export class ObjectPool<T> {
  private free: T[] = [];
  created = 0;
  inUse = 0;
  constructor(private make: () => T, private reset?: (o: T) => void, private max = 2000) {}
  acquire(): T {
    this.inUse++;
    const o = this.free.pop();
    if (o !== undefined) return o;
    this.created++;
    return this.make();
  }
  release(o: T) {
    this.inUse = Math.max(0, this.inUse - 1);
    if (this.reset) this.reset(o);
    if (this.free.length < this.max) this.free.push(o);
  }
  get idle() { return this.free.length; }
}
