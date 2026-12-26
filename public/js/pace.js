// Keeps the game's sound from cutting out. The emulator queues each piece of sound barely 30 ms ahead,
// so one slow frame on a phone is heard as a gap. Here the pieces are queued with a reserve that
// starts just as short, and grows only on the machines where it runs dry.
const FIRST = .035, STEP = .03, MOST = .125, STRETCH = .015;

export class Pace {
  reserve = FIRST; end = 0;
  // When to play a piece of n samples, and how many samples to play it as.
  next(now, n, rate) {
    this.begun ??= now;
    const left = this.end - now;
    if (left < .003) {
      // A long silence is a pause, and any machine stumbles while a game starts. Neither one counts.
      if (left > -.25 && now - this.begun > 3) this.reserve = Math.min(MOST, this.reserve + STEP);
      this.end = now + this.reserve;
    }
    // Below the reserve the sound is stretched to refill it, above it is squeezed: too little to hear.
    const off = this.end - now - this.reserve;
    const length = Math.round(n * (1 - Math.max(-STRETCH, Math.min(STRETCH, off))));
    const at = this.end;
    this.end += length / rate;
    return { at, length };
  }
}

// The same sound in another number of samples. It starts from the last sample of the piece before, so the seam is silent.
export function stretch(from, to, before) {
  const step = from.length / to.length;
  for (let i = 0; i < to.length; i++) {
    const p = (i + 1) * step - 1, k = Math.floor(p), a = k < 0 ? before : from[k];
    to[i] = a + ((from[k + 1] ?? a) - a) * (p - k);
  }
  return from.at(-1);
}

// An AudioContext for the emulator, whose sound sources only ever get a buffer, a destination and a start.
export const paced = (Native) => class extends Native {
  #pace = new Pace(); #last = [0, 0];
  createBufferSource() {
    let to;
    return { connect: (node) => { to = node; }, start() { this.context.play(this.buffer, to); }, context: this };
  }
  play(piece, to) {
    const { at, length } = this.#pace.next(this.currentTime, piece.length, piece.sampleRate);
    const out = this.createBuffer(piece.numberOfChannels, length, piece.sampleRate), node = super.createBufferSource();
    for (let c = 0; c < piece.numberOfChannels; c++) this.#last[c] = stretch(piece.getChannelData(c), out.getChannelData(c), this.#last[c] ?? 0);
    node.buffer = out; node.connect(to); node.start(at);
  }
};
