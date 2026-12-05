class MicWorklet extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Int16Array(1024);
    this.idx = 0;
    this.sqSum = 0;
  }

  process(inputs) {
    const ch = inputs[0]?.[0];
    if (!ch) return true;

    for (let i = 0; i < ch.length; i += 1) {
      const s = Math.max(-1, Math.min(1, ch[i]));
      this.sqSum += s * s;
      this.buf[this.idx] = s < 0 ? s * 32768 : s * 32767;
      this.idx += 1;

      if (this.idx === 1024) {
        const out = this.buf;
        const rms = Math.sqrt(this.sqSum / 1024);
        this.port.postMessage({ pcm: out.buffer, rms }, [out.buffer]);
        this.buf = new Int16Array(1024);
        this.idx = 0;
        this.sqSum = 0;
      }
    }
    return true;
  }
}

registerProcessor('mic-worklet', MicWorklet);
