// =============================================================
// GuardTrainer.js — les gardes apprennent des casses du joueur
// 20 équipes évaluées, sans rendu, contre les 5 derniers fantômes.
// =============================================================
class GuardTrainer {
  static SIZE = 20;
  static GHOSTS = 5;
  static CELL = 40; // carte de chaleur des passages

  constructor(levelIndex) {
    this.museum = new Museum(levelIndex);
    this.base = new SecurityPlan(this.museum); // gardes de Level.js
    this.enabled = true;
    this.reset();
  }

  reset() {
    this.n = this.base.guards.length;
    this.ghosts = [];
    this.learned = 0; // casses enregistrés
    this.history = []; // { max, avg } par génération
    this.heat = new Map();
    this.champion = GuardDNA.base(this.n);
    this.dnas = null;
    this.jobs = [];
  }

  // Nouveau trajet du joueur
  addGhost(track) {
    if (track.length < 6) return;
    this.ghosts.push(track);
    if (this.ghosts.length > GuardTrainer.GHOSTS) this.ghosts.shift();
    this.learned++;
    this.buildHeat();
    if (this.dnas) return; // la génération en cours se termine, la suivante l'utilisera
    this.dnas = [this.champion.copy()];
    while (this.dnas.length < GuardTrainer.SIZE) this.dnas.push(GuardDNA.random(this.n));
    this.beginGeneration();
  }

  buildHeat() {
    this.heat.clear();
    const C = GuardTrainer.CELL;
    for (const track of this.ghosts) {
      for (const p of track) {
        const k = `${floor(p.x / C)},${floor(p.y / C)}`;
        this.heat.set(k, (this.heat.get(k) ?? 0) + 1);
      }
    }
  }

  // Zone la plus fréquentée à moins de 300 px, gardable
  hotSpot(cx, cy) {
    const C = GuardTrainer.CELL;
    let best = null;
    let bestN = 0;
    for (const [k, n] of this.heat) {
      const [x, y] = k.split(",").map((v) => (Number(v) + 0.5) * C);
      if (n <= bestN || dist(x, y, cx, cy) > 300 || !this.base.farFromGoals(x, y)) continue;
      bestN = n;
      best = [x, y];
    }
    return best;
  }

  // Plan de défense correspondant à un ADN
  planFor(dna) {
    const plan = new SecurityPlan(this.museum);
    plan.guards = this.base.guards.map((pts, i) => this.shiftPatrol(pts, dna.genes[i].shift));
    plan.guardOptions = dna.genes.map(({ patrolSpeed, searchTime }) => ({ patrolSpeed, searchTime }));
    return plan;
  }

  // Décale la ronde vers la zone chaude ; moins loin si un mur gêne
  shiftPatrol(pts, shift) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const hot = this.hotSpot(cx, cy);
    if (!hot) return pts;
    for (let k = shift; k > 0.05; k *= 0.7) {
      const moved = pts.map(([x, y]) => [x + (hot[0] - cx) * k, y + (hot[1] - cy) * k]);
      const ok = moved.every(
        (p, i) => this.base.farFromGoals(...p) && this.base.clear(p, moved[(i + 1) % moved.length])
      );
      if (ok) return moved;
    }
    return pts;
  }

  beginGeneration() {
    const starts = this.ghosts.map(() => this.base.randomStarts());
    this.jobs = [];
    for (const dna of this.dnas) {
      dna.total = 0;
      dna.trials = 0;
      const plan = this.planFor(dna);
      this.ghosts.forEach((track, i) => this.jobs.push({ dna, plan, track, starts: starts[i] }));
    }
    this.jobIndex = 0;
    this.heist = null;
  }

  get progress() {
    return this.jobs.length ? this.jobIndex / this.jobs.length : 0;
  }

  // Travaille pendant au plus budgetMs millisecondes
  work(budgetMs) {
    if (!this.enabled || !this.ghosts.length) return;
    const t0 = performance.now();
    while (performance.now() - t0 < budgetMs) this.stepOnce();
  }

  stepOnce() {
    const job = this.jobs[this.jobIndex];
    if (!this.heist) {
      this.heist = new Heist(this.museum, null, job.plan, job.starts, true, new GhostThief(job.track));
      this.near = 0;
      this.chased = 0;
    }
    const z = this.heist;
    z.step();
    const d = min(...z.guards.map((g) => p5.Vector.dist(g.pos, z.thief.pos)));
    this.near += max(0, 1 - d / 400);
    if (z.guards.some((g) => g.state === "POURSUITE")) this.chased++;
    if (z.state === "JEU" && !z.thief.done) return;

    // Fitness : proximité (0-30), détection (0-40), capture (60 + 20 si rapide)
    let f = (30 * this.near + 40 * this.chased) / z.frames;
    if (z.state === "ATTRAPEE") {
      f += 60 + 20 * (1 - z.frames / ((job.track.length - 1) * GhostThief.GHOST_STEP));
    }
    job.dna.record(f);
    this.heist = null;
    if (++this.jobIndex >= this.jobs.length) this.endGeneration();
  }

  endGeneration() {
    const sorted = [...this.dnas].sort((a, b) => b.fitness - a.fitness);
    const avg = sorted.reduce((s, d) => s + d.fitness, 0) / sorted.length;
    this.history.push({ max: sorted[0].fitness, avg });
    this.champion = sorted[0].copy();
    const pick = () => {
      let best = random(sorted);
      for (let i = 1; i < 3; i++) {
        const c = random(sorted);
        if (c.fitness > best.fitness) best = c;
      }
      return best;
    };
    const next = [sorted[0].copy(), sorted[1].copy()]; // élites
    while (next.length < GuardTrainer.SIZE) next.push(pick().crossover(pick()).mutate(0.15));
    this.dnas = next;
    this.beginGeneration();
  }

  // Debug : carte de chaleur et fantômes
  show() {
    const C = GuardTrainer.CELL;
    const top = max(1, ...this.heat.values());
    push();
    noStroke();
    for (const [k, n] of this.heat) {
      const [i, j] = k.split(",").map(Number);
      fill(255, 60, 0, 40 + (150 * n) / top);
      rect(i * C, j * C, C, C);
    }
    noFill();
    stroke(255, 160);
    strokeWeight(1.5);
    for (const track of this.ghosts) {
      beginShape();
      for (const p of track) vertex(p.x, p.y);
      endShape();
    }
    pop();
  }
}
