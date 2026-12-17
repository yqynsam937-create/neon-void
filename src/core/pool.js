// Generic object pool — zero allocation in the hot loop.
export class Pool {
  constructor(factory, reset) {
    this.factory = factory;
    this.reset = reset;
    this.active = [];
    this.free = [];
  }
  obtain() {
    const o = this.free.length ? this.free.pop() : this.factory();
    this.active.push(o);
    return o;
  }
  release(o) {
    const i = this.active.indexOf(o);
    if (i !== -1) this.active.splice(i, 1);
    this.reset(o);
    this.free.push(o);
  }
  releaseAll() {
    for (const o of this.active) { this.reset(o); this.free.push(o); }
    this.active.length = 0;
  }
  get size() { return this.active.length; }
}
