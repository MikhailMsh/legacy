// Procedural audio: ambient bed, generative music and UI sounds. No asset files.
type Sfx = 'click' | 'chime' | 'turn' | 'birth' | 'death' | 'era' | 'choice' | 'mourn';

const _SCALES = [
  [0, 3, 5, 7, 10],      // cave: minor pentatonic
  [0, 2, 5, 7, 9],
  [0, 2, 3, 7, 8],       // ancient: phrygian-ish
  [0, 2, 3, 5, 7, 9],    // medieval: dorian
  [0, 2, 4, 7, 9],
  [0, 2, 4, 7, 11],
  [0, 4, 7, 11, 14],     // future: maj7 shimmer
];
const _ROOTS = [110, 116.5, 123.5, 130.8, 138.6, 146.8, 155.6];

const MUSIC_URL = (era: number) => `${import.meta.env.BASE_URL}music/era${era}.mp3`;

class AudioEngine {
  tracks: (HTMLAudioElement | null)[] = [];
  current = -1;
  muted = false;
  fadeTimer: ReturnType<typeof setInterval> | null = null;
  ctx: AudioContext | null = null;
  master!: GainNode; music!: GainNode; sfxBus!: GainNode; amb!: GainNode;
  musicVol = 0.5; sfxVol = 0.7;
  era = 0;
  timer: ReturnType<typeof setInterval> | null = null;
  ambNode: AudioBufferSourceNode | null = null;
  ambFilter: BiquadFilterNode | null = null;
  step = 0;

  init() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
    const rev = this.makeReverb();
    this.music = this.ctx.createGain(); this.music.connect(rev); this.music.connect(this.master);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.amb = this.ctx.createGain(); this.amb.connect(this.master);
    this.setVolumes(this.musicVol, this.sfxVol);
    this.startAmbient();
    if (this.muted) this.master.gain.value = 0;
    this.playMusic(this.era);
  }

  makeReverb() {
    const ctx = this.ctx!;
    const conv = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
    conv.buffer = buf;
    const g = ctx.createGain(); g.gain.value = 0.35; conv.connect(g);
    const input = ctx.createGain(); input.connect(conv);
    // return input; reverb output chained by caller through g
    (input as GainNode & { out?: GainNode }).out = g;
    g.connect(this.master);
    return input;
  }

  setVolumes(music: number, sfx: number) {
    this.musicVol = music; this.sfxVol = sfx;
    const cur = this.tracks[this.current];
    if (cur) cur.volume = this.muted ? 0 : music;
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(music * 0.22, this.ctx.currentTime, 0.3);
    this.amb.gain.setTargetAtTime(music * 0.08, this.ctx.currentTime, 0.3);
    this.sfxBus.gain.setTargetAtTime(sfx * 0.5, this.ctx.currentTime, 0.05);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
    const cur = this.tracks[this.current];
    if (cur) { if (m) cur.pause(); else { cur.volume = this.musicVol; void cur.play().catch(() => {}); } }
  }

  playMusic(era: number) {
    if (era === this.current && this.tracks[era] && !this.tracks[era]!.paused) return;
    const prev = this.tracks[this.current];
    let next = this.tracks[era];
    if (!next) { next = new Audio(MUSIC_URL(era)); next.loop = true; next.preload = 'auto'; this.tracks[era] = next; }
    this.current = era;
    if (this.muted || !this.ctx) return;
    next.volume = 0;
    void next.play().catch(() => {});
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    let k = 0;
    this.fadeTimer = setInterval(() => {
      k = Math.min(1, k + 0.05);
      next!.volume = this.musicVol * k;
      if (prev && prev !== next) { prev.volume = this.musicVol * (1 - k); if (k >= 1) prev.pause(); }
      if (k >= 1 && this.fadeTimer) { clearInterval(this.fadeTimer); this.fadeTimer = null; }
    }, 100);
  }

  setEra(era: number) {
    this.era = era;
    this.playMusic(era);
    if (this.ambFilter && this.ctx) {
      const f = era === 6 ? 300 : era >= 4 ? 700 : 1400;
      this.ambFilter.frequency.setTargetAtTime(f, this.ctx.currentTime, 1);
    }
  }

  startAmbient() {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3;
      if (Math.random() < 0.0009) for (let k = 0; k < 60 && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * 0.5 * (1 - k / 60); // crackle
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    src.connect(f); f.connect(this.amb); src.start();
    this.ambNode = src; this.ambFilter = f;
  }

  note(freq: number, start: number, dur: number, type: OscillatorType, gain: number, bus: GainNode, attack = 0.02) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(bus);
    o.start(start); o.stop(start + dur + 0.05);
  }

  sfx(kind: Sfx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const b = this.sfxBus;
    switch (kind) {
      case 'click': this.note(880, t, 0.08, 'triangle', 0.15, b, 0.003); break;
      case 'choice': this.note(660, t, 0.12, 'triangle', 0.15, b, 0.003); this.note(990, t + 0.06, 0.2, 'sine', 0.1, b, 0.003); break;
      case 'chime': [523, 659, 784, 1047].forEach((fr, i) => this.note(fr, t + i * 0.09, 1.2, 'sine', 0.12, b, 0.005)); break;
      case 'turn': this.note(196, t, 0.9, 'sine', 0.2, b, 0.01); this.note(294, t + 0.05, 0.9, 'triangle', 0.08, b, 0.01); break;
      case 'birth': [784, 988, 1175, 1568].forEach((fr, i) => this.note(fr, t + i * 0.12, 1.0, 'sine', 0.12, b, 0.005)); break;
      // a slow funeral bell: low strikes with a minor third under them
      case 'mourn': [[110, 0], [131, 0], [98, 1.1], [117, 1.1], [82, 2.3], [98, 2.3]].forEach(([fr, d]) => this.note(fr, t + d, 3.2, 'sine', 0.22, b, 0.004)); [196, 233, 175].forEach((fr, i) => this.note(fr, t + 0.6 + i * 0.9, 2.4, 'triangle', 0.07, b, 0.2)); break;
      case 'death': [220, 185, 147].forEach((fr, i) => this.note(fr, t + i * 0.35, 1.8, 'triangle', 0.14, b, 0.05)); break;
      case 'era': [262, 330, 392, 523, 659].forEach((fr, i) => this.note(fr, t + i * 0.18, 2.6, 'triangle', 0.1, b, 0.08)); break;
    }
  }
}

export const audio = new AudioEngine();
