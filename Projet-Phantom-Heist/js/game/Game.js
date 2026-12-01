// =============================================================
// Game.js — menu, deux modes de jeu, casses, nuits et niveaux
//   VOLEUSE    : le joueur pilote la voleuse, les gardes apprennent
//   ARCHITECTE : le joueur place les défenses, la voleuse apprend
// =============================================================
class Game {
  static NIGHT = 10; // casses par nuit
  static WINS = 3; // mode Voleuse : casses à réussir dans la nuit
  static PASS = 0.3; // niveau réussi sous 30 % de casses réussis
  static VIEW_W = 1400; // zone d'affichage (fixe)
  static VIEW_H = 800;

  constructor() {
    this.play = null; // VOLEUSE | ARCHITECTE, choisi dans le menu
    this.mode = "MENU"; // MENU | NUIT | ARCHITECTE | BILAN | VICTOIRE | NIVEAUX
    this.debug = false;
    this.paused = false;
    this.speed = 1; // nombre de pas de simulation par image
    this.progress = new Progress("ARCHITECTE");
    this.buildLevel(this.progress.unlocked);
    this.trainer = new Trainer(this.plan, { level: this.levelIndex });
    this.trainer.population.mutationRate = this.level.mutation ?? 0.2;
    this.resetStats();
    this.reset();
    this.decor = new Background(this);
  }

  // Décor, budget et records d'un niveau
  buildLevel(index) {
    this.levelIndex = index;
    this.museum = new Museum(index);
    this.plan = new SecurityPlan(this.museum);
    this.architect = new Architect(this.plan);
    this.w = this.museum.w;
    this.h = this.museum.h;
    this.best = this.loadBest();
    this.nights = []; // casses empêchés, nuit par nuit
    this.guardTrainer = this.isThief ? new GuardTrainer(index) : null;
  }

  get isThief() {
    return this.play === "VOLEUSE";
  }

  get activeTrainer() {
    return this.isThief ? this.guardTrainer : this.trainer;
  }

  // Menu : choisir un mode, ou reprendre celui en cours
  startPlay(play) {
    if (this.play === play) {
      this.mode = this.resumeMode;
      return;
    }
    this.play = play;
    this.progress = new Progress(play);
    this.loadLevel(this.progress.unlocked);
  }

  openMenu() {
    if (this.mode === "MENU" || this.mode === "BILAN") return;
    this.resumeMode = this.mode === "NIVEAUX" ? this.modeBefore : this.mode;
    this.mode = "MENU";
  }

  // Passe à un niveau : la voleuse garde ce qu'elle a appris
  loadLevel(index) {
    if (!this.progress.isOpen(index)) return;
    this.buildLevel(index);
    if (!this.isThief) this.trainer.changeLevel(index, this.plan);
    this.mode = "NUIT";
    this.resetStats();
    this.reset();
    this.decor.remove();
    this.decor = new Background(this);
    this.toggleArchitect();
  }

  resetStats() {
    this.stats = { tentatives: 0, reussites: 0, captures: 0, abandons: 0 };
  }

  // R : nouveau casse, l'ancien non terminé ne compte pas
  restartHeist() {
    if (this.mode !== "NUIT") return;
    if (this.state === "JEU") this.stats.tentatives--;
    this.reset();
  }

  // L (debug) : force le niveau suivant
  forceNext() {
    if (this.mode === "MENU") return;
    if (!this.hasNext) {
      this.mode = "VICTOIRE";
      return;
    }
    this.progress.unlock(this.levelIndex + 1);
    this.loadLevel(this.levelIndex + 1);
  }

  // Un nouveau casse, joué par la championne actuelle
  reset() {
    let thief = null;
    this.track = []; // trajet du joueur (futur fantôme)
    if (this.isThief) {
      this.plan = this.guardTrainer.planFor(this.guardTrainer.champion);
      thief = new Thief(...this.level.depart, undefined, true);
    }
    this.heist = new Heist(this.museum, this.trainer.champion.genes, this.plan, undefined, false, thief);
    this.endTimer = 0;
    this.stats.tentatives++;
  }

  toggleArchitect() {
    if (this.isThief || ["MENU", "BILAN", "VICTOIRE", "NIVEAUX"].includes(this.mode)) return;
    if (this.mode === "NUIT") {
      this.mode = "ARCHITECTE";
      this.signature = this.plan.signature();
      this.architect.setTool("garde");
      return;
    }
    this.mode = "NUIT";
    if (this.plan.signature() !== this.signature) this.trainer.planChanged();
    this.resetStats();
    this.reset();
  }

  // Fin de la nuit : écran de bilan
  endNight() {
    const { reussites } = this.stats;
    this.nights.push(this.stats.captures + this.stats.abandons);
    const total = reussites + this.stats.captures + this.stats.abandons;
    this.passed = this.isThief ? reussites >= Game.WINS : reussites / total < Game.PASS;
    if (this.passed) this.progress.unlock(this.levelIndex + 1);
    this.mode = "BILAN";
    this.bilanStart = millis();
  }

  get hasNext() {
    return this.levelIndex + 1 < Level.LEVELS.length;
  }

  // Après 3 s de bilan, sans touche ni clic : niveau suivant, victoire,
  // ou même niveau (défenses gardées)
  autoNext() {
    if (this.mode !== "BILAN" || millis() - this.bilanStart < 3000) return;
    if (!this.passed) this.retryLevel();
    else if (this.hasNext) this.loadLevel(this.levelIndex + 1);
    else this.mode = "VICTOIRE";
  }

  replay() {
    if (this.mode === "VICTOIRE") this.loadLevel(0);
  }

  retryLevel() {
    this.mode = "NUIT";
    this.resetStats();
    this.reset();
    this.toggleArchitect();
  }

  toggleLevels() {
    if (this.mode === "NIVEAUX") this.mode = this.modeBefore;
    else if (!["MENU", "BILAN", "VICTOIRE"].includes(this.mode)) {
      this.modeBefore = this.mode;
      this.mode = "NIVEAUX";
    }
  }

  // Repart d'une population aléatoire
  resetLearning() {
    this.mode = "NUIT";
    this.nights = [];
    if (this.isThief) this.guardTrainer.reset();
    else {
      this.trainer.forgetSaved();
      this.trainer.reset();
    }
    this.resetStats();
    this.reset();
  }

  // Une image : casse affiché + entraînement dans le temps restant
  update() {
    this.autoNext();
    if (this.paused) return;
    // entre deux casses, les gardes s'entraînent avec plus de temps
    const pause = this.mode === "BILAN" || (this.mode === "NUIT" && this.state !== "JEU");
    if (this.isThief && pause) this.guardTrainer.work(14);
    if (this.mode !== "NUIT") return;
    const t0 = performance.now();
    for (let i = 0; i < this.speed && this.mode === "NUIT"; i++) this.step();
    const left = max(2, 9 - (performance.now() - t0));
    if (!this.isThief) this.trainer.work(left);
    else if (!pause) this.guardTrainer.work(left);
  }

  step() {
    if (this.state !== "JEU") {
      // petite pause sur l'écran de fin, puis casse suivant
      if (++this.endTimer > 90) {
        const won = this.isThief && this.stats.reussites >= Game.WINS;
        if (won || this.stats.tentatives >= Game.NIGHT) this.endNight();
        else this.reset();
      }
      return;
    }
    if (this.isThief && this.heist.frames % GhostThief.GHOST_STEP === 0) this.track.push(this.thief.pos.copy());
    this.heist.step();
    if (this.state !== "JEU") this.recordResult();
  }

  recordResult() {
    if (this.isThief) this.guardTrainer.addGhost(this.track);
    else this.trainer.learnFromHeist(this.heist);
    if (this.state === "REUSSI") {
      this.stats.reussites++;
      if (this.best === null || this.seconds < this.best) {
        this.best = this.seconds;
        this.saveBest(this.best);
      }
    } else if (this.state === "ATTRAPEE") this.stats.captures++;
    else this.stats.abandons++;
  }

  // Raccourcis vers le casse affiché
  get state() { return this.heist.state; }
  get seconds() { return this.heist.seconds; }
  get alertLevel() { return this.heist.alertLevel; }
  get loots() { return this.heist.loots; }
  get level() { return this.museum.level; }
  get walls() { return this.museum.walls; }
  get exits() { return this.museum.exits; }
  get thief() { return this.heist.thief; }

  get recordKey() {
    return this.levelIndex === 0 ? "phantom-record" : `phantom-record-${this.levelIndex}`;
  }

  loadBest() {
    try {
      const v = localStorage.getItem(this.recordKey);
      return v === null ? null : parseFloat(v);
    } catch (e) {
      return null;
    }
  }

  saveBest(t) {
    try {
      localStorage.setItem(this.recordKey, String(t));
    } catch (e) {
      // stockage indisponible : on ignore
    }
  }

  showArchitect(mx, my) {
    this.showExit();
    this.decor.showObstacles(this);
    for (const l of this.loots) l.show();
    this.architect.show(mx, my);
  }

  show() {
    const z = this.heist;
    this.decor.show(this);
    if (this.debug) z.nav.show();
    this.showExit();
    for (const g of z.guards) g.showCone(this.debug);
    for (const c of z.cameras) c.show();
    for (const l of z.lasers) l.show();
    this.decor.showObstacles(this); // murs, coffres, colonnes, fontaine
    if (this.debug && this.isThief) this.guardTrainer.show();
    for (const l of z.loots) l.show();
    z.thief.show(this.debug);
    for (const g of z.guards) g.show(this.debug, z.thief);
  }

  showExit() {
    const { exitRadius } = this.museum;
    const ok = this.thief.hasLoot;
    push();
    noFill();
    stroke(ok ? color(120, 255, 120) : color(120, 255, 120, 200));
    strokeWeight(2);
    drawingContext.setLineDash([6, 6]);
    for (const e of this.exits) circle(e.x, e.y, exitRadius * 2);
    drawingContext.setLineDash([]);
    noStroke();
    fill(120, 255, 120, ok ? 255 : 220);
    textAlign(CENTER, CENTER);
    textSize(10);
    for (const e of this.exits) text("SORTIE", e.x, e.y - exitRadius - 8);
    pop();
  }
}
