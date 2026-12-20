// Presentation only. Integer clock units keep the 60 Hz step exact.
export class PresentationClock {
  remainder = 0;
  steps = 0;
  dropped = 0;
  advance(ms: number) {
    const units = Math.max(0, Math.round(ms * 1000)) * 60;
    const admitted = Math.min(9000000, units);
    const sum = admitted + this.remainder;
    const count = Math.min(6, Math.floor(sum / 1000000));
    this.remainder = sum % 1000000;
    this.dropped += units - admitted + sum - this.remainder - count * 1000000;
    this.steps += count;
    return (this.steps + this.remainder / 1000000) / 60;
  }
}
// Non-overlapping windows avoid mode churn. A constrained phone never promotes to 60.
export class FrameBudget {
  samples: number[] = [];
  bad = 0;
  good = 0;
  rate: number;
  constructor(readonly mobile: boolean) {
    this.rate = mobile ? 30 : 60;
  }
  sample(delta: number) {
    this.samples.push(delta);
    if (this.samples.length < 45) return;
    const tail = this.samples.sort((a, b) => a - b)[42];
    this.samples.length = 0;
    this.bad = tail > 1450 / this.rate ? this.bad + 1 : 0;
    this.good = tail < 36 ? this.good + 1 : 0;
    if (this.bad >= 2) {
      this.rate = this.rate === 60 ? 30 : 0;
      this.bad = this.good = 0;
    } else if (!this.mobile && this.rate === 30 && this.good >= 6) {
      this.rate = 60;
      this.good = 0;
    }
  }
}
