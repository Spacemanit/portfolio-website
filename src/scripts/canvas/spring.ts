// A small hand-written spring. It pulls a value towards its target, and the damping decides how
// much it overshoots on the way. Cards use one for their size and one for their angle.

export class Spring {
  value: number;
  target: number;
  velocity = 0;

  constructor(value: number) {
    this.value = value;
    this.target = value;
  }

  /** Move forward by dt seconds. */
  step(dt: number, stiffness: number, damping: number) {
    const force = -stiffness * (this.value - this.target) - damping * this.velocity;
    this.velocity += force * dt;
    this.value += this.velocity * dt;
  }

  /** Jump straight to the target, for reduced motion. */
  snap() {
    this.value = this.target;
    this.velocity = 0;
  }

  get settled() {
    return Math.abs(this.value - this.target) < 0.0005 && Math.abs(this.velocity) < 0.005;
  }
}
