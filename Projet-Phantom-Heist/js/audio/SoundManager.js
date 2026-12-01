// =============================================================
// SoundManager.js — musique et effets générés en code (Web Audio)
// Lit seulement l'état du jeu ; ne le modifie jamais.
// =============================================================
class SoundManager {
  static VOLUME = 0.5;
  static FADE = 1; // fondu enchaîné (s)
  static CALM_DELAY = 2; // retour au calme après la poursuite (s)
  // Pentatonique mineure (demi-tons) : la, do, ré, mi, sol
  static PENTA = [0, 3, 5, 7, 10];
  // Motifs de guembri sur deux mesures de 6/8 (12 croches), null = silence
  static CALM = [0, null, 0, 4, null, 3, 0, null, 2, 1, null, 0];
  static CHASE = [0, 0, 5, 4, 3, 5, 0, 0, 5, 3, 2, 1];

  constructor() {
    this.ctx = null;
    this.muted = false;
    this.mode = "calme";
    this.lastChase = -Infinity;
    this.prev = null; // état du jeu à l'image précédente
    this.nextKnife = 0;
  }

  // Démarrage au premier clic ou à la première touche (règle d'autoplay)
  start() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.master = this.makeGain(this.muted ? 0 : SoundManager.VOLUME, this.ctx.destination);
    this.sfx = this.makeGain(0.8, this.master);
    // noire pointée = un temps de 6/8, divisé en 3 croches
    const track = (stepTime, level) => ({ stepTime, step: 0, next: 0, out: this.makeGain(level, this.master) });
    this.tracks = { calme: track(60 / 75 / 3, 1), poursuite: track(60 / 130 / 3, 0) };
    const n = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, n, n);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  }

  makeGain(value, dest) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(dest);
    return g;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ramp(this.master, this.muted ? 0 : SoundManager.VOLUME, 0.05);
  }

  ramp(node, value, time) {
    const t = this.ctx.currentTime;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    node.gain.linearRampToValueAtTime(value, t + time);
  }

  // Appelé une fois par image
  update(game) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const chase = game.mode === "NUIT" && game.state === "JEU" && game.heist.guards.some((g) => g.state === "POURSUITE");
    if (chase) this.lastChase = now;
    this.setMode(chase || now - this.lastChase < SoundManager.CALM_DELAY ? "poursuite" : "calme");
    this.playEvents(game, now);
    this.schedule("calme", now);
    this.schedule("poursuite", now);
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    for (const k of Object.keys(this.tracks)) this.ramp(this.tracks[k].out, k === mode ? 1 : 0, SoundManager.FADE);
  }

  // Programme les notes un peu à l'avance
  schedule(name, now) {
    const t = this.tracks[name];
    if (name !== this.mode && t.out.gain.value < 0.01) return;
    if (t.next < now) t.next = now + 0.05;
    while (t.next < now + 0.2) {
      if (name === "calme") this.calmStep(t);
      else this.chaseStep(t);
      t.step++;
      t.next += t.stepTime;
    }
  }

  // Fréquence d'un degré ; octave 0 = la2 (110 Hz)
  freq(degree, octave = 0) {
    const n = SoundManager.PENTA.length;
    const d = SoundManager.PENTA[((degree % n) + n) % n] + 12 * (octave + Math.floor(degree / n));
    return 110 * 2 ** (d / 12);
  }

  calmStep({ step, next, out }) {
    const deg = SoundManager.CALM[step % 12];
    if (deg !== null) this.guembri(this.freq(deg, -1), next, 0.4, 700, out);
    if (step % 6 === 0) this.bendir(next, 0.25, out);
    this.qraqeb(next, step % 3 === 0 ? 0.06 : 0.03, out);
  }

  chaseStep({ step, next, out, stepTime }) {
    this.guembri(this.freq(SoundManager.CHASE[step % 12], 0), next, 0.4, 1300, out);
    if (step % 3 === 0) this.bendir(next, 0.5, out);
    this.qraqeb(next, step % 3 === 0 ? 0.28 : 0.18, out);
    this.qraqeb(next + stepTime / 2, 0.12, out); // double croche
  }

  // ---------- INSTRUMENTS ----------
  tone(f, t, dur, vol, type, out, attack = 0.01, cutoff = 1200, fEnd = null) {
    const o = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    flt.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt).connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // Guembri : triangle + passe-bas, pincement bref et coup sur la peau
  guembri(f, t, vol, cutoff, out) {
    this.tone(f, t, 0.5, vol, "triangle", out, 0.004, cutoff);
    this.tone(f * 2, t, 0.12, vol * 0.25, "triangle", out, 0.002, cutoff * 1.5);
    this.burst(t, 0.03, vol * 0.2, 500, out);
  }

  // Qraqeb : deux claquements métalliques très courts
  qraqeb(t, vol, out) {
    this.burst(t, 0.045, vol, 6500, out);
    this.burst(t + 0.018, 0.035, vol * 0.6, 4800, out);
  }

  // Bendir : peau grave et timbre de bruit
  bendir(t, vol, out) {
    this.tone(105, t, 0.35, vol, "sine", out, 0.004, 500, 58);
    this.burst(t, 0.12, vol * 0.2, 1100, out);
  }

  burst(t, dur, vol, f, out) {
    const s = this.ctx.createBufferSource();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noise;
    flt.type = "bandpass";
    flt.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(flt).connect(g).connect(out);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  // ---------- EFFETS ----------
  // Compare l'état du jeu à celui de l'image précédente
  playEvents(game, now) {
    const z = game.heist;
    const cur = {
      heist: z,
      alarm: z.alarmTimer > 0,
      loots: z.loots.filter((l) => l.taken).length,
      state: z.state,
      won: (game.mode === "BILAN" && game.passed) || game.mode === "VICTOIRE",
    };
    const p = this.prev;
    this.prev = cur;
    if (!p) return;
    if (cur.won && !p.won) this.playLevelWon(now);
    if (p.heist !== z || game.mode !== "NUIT") return;
    if (cur.alarm && !p.alarm) this.playAlarm(now);
    if (cur.loots > p.loots) this.playLoot(now);
    if (cur.state === "ATTRAPEE" && p.state === "JEU") this.playDeath(now);
    // coup de couteau : un garde tient la voleuse
    if (z.held && z.state === "JEU" && !game.paused && now > this.nextKnife) {
      this.playKnife(now);
      this.nextKnife = now + 0.55;
    }
  }

  // Alarme : trois coups de bendir grave
  playAlarm(t) {
    for (let i = 0; i < 3; i++) {
      this.bendir(t + i * 0.2, 0.9, this.sfx);
      this.tone(60, t + i * 0.2, 0.4, 0.4, "sine", this.sfx, 0.005, 300, 40);
    }
  }

  playKnife(t) {
    this.burst(t, 0.16, 0.35, 5500, this.sfx);
    this.tone(2400, t + 0.03, 0.15, 0.08, "triangle", this.sfx, 0.003, 6000, 900);
  }

  playLoot(t) {
    [0, 2, 4, 7].forEach((d, i) => this.tone(this.freq(d, 2), t + i * 0.08, 0.5, 0.16, "sine", this.sfx, 0.005, 6000));
  }

  playDeath(t) {
    this.tone(330, t, 1.2, 0.3, "sawtooth", this.sfx, 0.01, 900, 55);
    this.bendir(t, 0.7, this.sfx);
  }

  // Youyou : glissando aigu, modulé rapidement
  playLevelWon(t) {
    const o = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const depth = this.makeGain(140, o.frequency);
    o.type = "triangle";
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(1500, t + 0.3);
    o.frequency.setValueAtTime(1500, t + 1.2);
    o.frequency.exponentialRampToValueAtTime(1900, t + 1.5);
    lfo.type = "square";
    lfo.frequency.value = 11;
    lfo.connect(depth);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.25, t + 0.15);
    g.gain.setValueAtTime(0.25, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g).connect(this.sfx);
    for (const n of [o, lfo]) {
      n.start(t);
      n.stop(t + 1.7);
    }
  }
}
