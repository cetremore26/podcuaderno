/**
 * Halves the sample rate: Supertonic speaks at 44 100 Hz and the segments are kept at 22 050 Hz,
 * the rate of the audiobook (ADR-0019, ADR-0021 §7). A half-band FIR low-pass filter (windowed
 * sinc, Blackman window, 63 taps) removes what is above 11 025 Hz before every other sample is
 * dropped, so nothing folds back as aliasing. It works in pieces, so a long text never needs its
 * whole audio at 44 100 Hz in memory.
 */

const TAPS = 63;
const HALF = (TAPS - 1) / 2;

function halfBandTaps(): Float64Array {
  const taps = new Float64Array(TAPS);
  for (let index = 0; index < TAPS; index++) {
    const offset = index - HALF;
    const sinc = offset === 0 ? 0.5 : Math.sin((Math.PI * offset) / 2) / (Math.PI * offset);
    const window =
      0.42 -
      0.5 * Math.cos((2 * Math.PI * index) / (TAPS - 1)) +
      0.08 * Math.cos((4 * Math.PI * index) / (TAPS - 1));
    taps[index] = sinc * window;
  }
  const sum = taps.reduce((total, tap) => total + tap, 0);
  return taps.map((tap) => tap / sum);
}

const FILTER = halfBandTaps();
/** Offsets from the center whose tap is not zero: the odd ones (a half-band filter). */
const ODD_OFFSETS = Array.from({ length: HALF / 2 + 0.5 }, (_, index) => 2 * index + 1).filter(
  (offset) => offset <= HALF,
);

export class HalfBandDecimator {
  /** Input not consumed yet; `base` is the index of its first sample (negative: leading zeros). */
  private buffer = new Float32Array(HALF);
  private base = -HALF;
  private next = 0;
  private received = 0;

  /** Filters a piece of input and returns the output samples it completes. */
  process(input: Float32Array): Float32Array {
    this.received += input.length;
    const joined = new Float32Array(this.buffer.length + input.length);
    joined.set(this.buffer);
    joined.set(input, this.buffer.length);
    this.buffer = joined;
    return this.drain(Number.POSITIVE_INFINITY);
  }

  /** Returns the last output samples and gets ready for a new signal. */
  flush(): Float32Array {
    const padded = new Float32Array(this.buffer.length + HALF);
    padded.set(this.buffer);
    this.buffer = padded;
    const out = this.drain(Math.ceil(this.received / 2));
    this.buffer = new Float32Array(HALF);
    this.base = -HALF;
    this.next = 0;
    this.received = 0;
    return out;
  }

  private drain(limit: number): Float32Array {
    const last = Math.floor((this.buffer.length - 1 - HALF + this.base) / 2);
    const count = Math.max(0, Math.min(limit - 1, last) - this.next + 1);
    const out = new Float32Array(count);
    const buffer = this.buffer;
    for (let index = 0; index < count; index++) {
      const center = 2 * (this.next + index) - this.base;
      let value = FILTER[HALF] * buffer[center];
      for (const offset of ODD_OFFSETS) {
        value += FILTER[HALF + offset] * (buffer[center - offset] + buffer[center + offset]);
      }
      out[index] = value;
    }
    this.next += count;
    const keepFrom = 2 * this.next - HALF;
    this.buffer = this.buffer.slice(keepFrom - this.base);
    this.base = keepFrom;
    return out;
  }
}

/** The whole signal at half the sample rate. */
export function decimateByTwo(samples: Float32Array): Float32Array {
  const decimator = new HalfBandDecimator();
  const head = decimator.process(samples);
  const tail = decimator.flush();
  const out = new Float32Array(head.length + tail.length);
  out.set(head);
  out.set(tail, head.length);
  return out;
}
