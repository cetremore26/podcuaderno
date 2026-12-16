/**
 * Streaming linear resampler for mono speech (22 050 Hz to 44 100 or 48 000 Hz when the AAC encoder
 * does not take the model's rate). Keeps its position between chunks, so concepts join without clicks.
 */
export class LinearResampler {
  readonly fromRate: number;
  readonly toRate: number;
  private readonly step: number;
  /** Position of the next output sample, in input samples from the start of the next chunk. */
  private position = 0;
  /** Last sample of the previous chunk (index -1 of the next one). */
  private previous = 0;

  constructor(fromRate: number, toRate: number) {
    this.fromRate = fromRate;
    this.toRate = toRate;
    this.step = fromRate / toRate;
  }

  process(input: Float32Array): Float32Array {
    if (this.fromRate === this.toRate || input.length === 0) return input;
    const sample = (index: number) => (index < 0 ? this.previous : input[index]);
    const out = new Float32Array(Math.ceil((input.length + 1) / this.step) + 1);
    let count = 0;
    while (this.position <= input.length - 1) {
      const index = Math.floor(this.position);
      const fraction = this.position - index;
      const a = sample(index);
      out[count++] = fraction === 0 ? a : a + (sample(index + 1) - a) * fraction;
      this.position += this.step;
    }
    this.position -= input.length;
    this.previous = input[input.length - 1];
    return out.subarray(0, count);
  }
}
