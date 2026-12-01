// =============================================================
// Heist.js — simulation d'UN casse, sans aucun rendu
// Utilisée par Game (casse affiché) et par Trainer (entraînement).
// =============================================================
class Heist {
  static CAPTURE_FRAMES = 2 * 60; // 2 s de contact avant l'arrestation
  static HELD_SLOW = 0.55; // vitesse de la voleuse quand un garde la tient
  static CAPTURE_DIST = 34;
  static MAX_FRAMES = 120 * 60; // 120 s (grand palais)

  // starts : point de départ de chaque garde (même épreuve pour toutes
  // les voleuses d'une génération). headless : pas de rayons d'affichage.
  constructor(museum, genes, plan, starts = plan.randomStarts(), headless = false, thief = null) {
    const L = museum.level;
    this.museum = museum;
    this.walls = museum.walls;
    this.segments = museum.segments;
    this.nav = museum.nav;
    this.exits = museum.exits;
    this.exitRadius = museum.exitRadius;
    this.headless = headless;
    this.starts = starts; // rejoué à l'entraînement si le vol échoue

    this.thief = thief ?? new Thief(...L.depart, genes);
    this.thief.speedFactor = L.vitesse ?? 1;
    this.capture = 0; // pas passés au contact d'un garde
    this.loots = L.butins.map((p) => new Loot(...p));
    this.guards = plan.guards.map((pts, i) => new Guard(new Path(pts, true), { start: starts.guards[i], arenaW: museum.w, arenaH: museum.h, ...plan.guardOptions?.[i] }));
    this.cameras = plan.cameras.map((c, i) => new Camera(c.x, c.y, starts.cameras[i]));
    this.lasers = plan.lasers.map((l) => new Laser(l.a, l.b));
    this.alarmTimer = 0;
    this.alarms = 0;
    this.state = "JEU"; // JEU | ATTRAPEE | REUSSI | TEMPS
    this.frames = 0;

    this.startLeg();

    // Les rayons existent dès la première image affichée
    if (!headless) for (const g of [...this.guards, ...this.cameras]) g.castRays(this.segments);
  }

  // Nouvelle étape : butin restant le plus proche, sinon une sortie
  startLeg() {
    const d = (p) => p5.Vector.dist(this.thief.pos, p);
    const left = this.loots.filter((l) => !l.taken).sort((a, b) => d(a.pos) - d(b.pos));
    this.target = left[0] ?? null;
    if (!left.length) this.exit = this.safestExit();
    this.legDist0 = max(1, this.legDist());
    this.bestLegDist = this.legDist0;
  }

  // Distance au but de l'étape (pour la fitness)
  legDist() {
    const d = (p) => p5.Vector.dist(this.thief.pos, p);
    return this.target ? d(this.target.pos) : min(...this.exits.map(d));
  }

  // Sortie la plus sûre : proche, avec peu de gardes autour
  safestExit() {
    const cost = (e) => {
      let c = p5.Vector.dist(this.thief.pos, e);
      for (const g of this.guards) c += 3 * max(0, 300 - p5.Vector.dist(g.pos, e));
      return e === this.exit ? c * 0.8 : c; // évite d'hésiter sans cesse
    };
    return this.exits.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  }

  // Alarme : les deux gardes les plus proches accourent
  raiseAlarm(pos) {
    this.alarmTimer = 120;
    this.alarms++;
    const near = [...this.guards].sort((a, b) => p5.Vector.dist(a.pos, pos) - p5.Vector.dist(b.pos, pos));
    for (const g of near.slice(0, 2)) g.answerAlarm(pos, this.museum);
  }

  step() {
    if (this.state !== "JEU") return;
    this.frames++;
    this.thief.step(this);
    for (const e of [...this.cameras, ...this.lasers, ...this.guards]) e.step(this);
    if (this.alarmTimer > 0) this.alarmTimer--;

    const pos = this.thief.pos;
    for (const l of this.loots) {
      if (l.taken || p5.Vector.dist(pos, l.pos) >= this.thief.r + l.r + 4) continue;
      l.taken = true;
      this.thief.hasLoot = this.loots.every((x) => x.taken); // tous volés
      this.startLeg();
    }
    this.bestLegDist = min(this.bestLegDist, this.legDist());
    const out = this.thief.hasLoot && this.exits.some((e) => p5.Vector.dist(pos, e) < this.exitRadius);

    // Fin : capture, sortie avec le butin, ou limite de temps
    // La jauge monte près d'un garde (en vue), redescend quand on s'éloigne
    this.held = this.guards.some((g) => p5.Vector.dist(g.pos, pos) < Heist.CAPTURE_DIST && !Ray.blocked(g.pos, pos, this.segments));
    this.capture = max(0, this.capture + (this.held ? 1 : -1));
    if (this.capture >= Heist.CAPTURE_FRAMES) this.state = "ATTRAPEE";
    else if (out) this.state = "REUSSI";
    else if (this.frames > Heist.MAX_FRAMES) this.state = "TEMPS";
  }

  // Fitness (dossiers 8 et 10) :
  // approche du butin (0-40), butin +50 (partagés s'il y en a plusieurs), approche de la sortie (0-40),
  // sortie +100, rapidité (0-30, si réussi), capture -20
  fitness() {
    const n = this.loots.length;
    const taken = this.loots.filter((l) => l.taken).length;
    const approach = 1 - this.bestLegDist / this.legDist0;
    let f = (taken * 90) / n + (this.target ? 40 / n : 40) * approach;
    if (this.state === "REUSSI") f += 100 + 30 * (1 - this.frames / Heist.MAX_FRAMES);
    if (this.state === "ATTRAPEE") f -= 20;
    return f;
  }

  get seconds() {
    return this.frames / 60;
  }

  get alertLevel() {
    return this.alarmTimer > 0 || this.guards.some((g) => g.state === "POURSUITE");
  }
}
