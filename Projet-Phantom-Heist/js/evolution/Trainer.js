// =============================================================
// Trainer.js — entraînement accéléré, sans rendu, réparti sur les images
// Phase EVALUATION : chaque voleuse joue les mêmes casses (nbTrials).
// Phase EXAMEN     : la meilleure joue des casses fixes, jamais tirés
//                    exprès pour elle -> taux de réussite comparable
//                    d'une génération à l'autre.
// =============================================================
class Trainer {
  static KEY = "phantom-voleuse";
  static REPLAYS = 4; // vols ratés rejoués à chaque évaluation

  constructor(plan, options = {}) {
    this.plan = plan;
    this.museum = new Museum(options.level ?? 0); // navigation séparée du casse affiché
    this.size = options.size ?? 20;
    this.nbTrials = options.nbTrials ?? 8;
    this.nbExam = options.nbExam ?? 20;
    this.enabled = true;
    this.reset();
  }

  reset() {
    this.population = new ThiefPopulation(this.size);
    this.replays = []; // départs des gardes lors des vols ratés
    this.learned = 0;
    this.planChanges = []; // générations où le joueur a changé ses défenses
    this.history = []; // { max, avg, success } par génération
    this.champion = this.population.dnas[0].copy(); // débutante tirée au hasard
    const saved = this.loadSaved();
    if (saved) {
      this.champion = saved;
      this.population.seed(saved);
    }
    this.prepareExam();
  }

  // Un vol raté devient une épreuve d'entraînement
  learnFromHeist(heist) {
    if (heist.state === "REUSSI") return;
    this.replays.push(heist.starts);
    if (this.replays.length > Trainer.REPLAYS) this.replays.shift();
    this.learned++;
  }

  // Meilleurs gènes gardés d'une session à l'autre
  loadSaved() {
    try {
      const genes = JSON.parse(localStorage.getItem(Trainer.KEY));
      if (genes && ThiefDNA.KEYS.every((k) => Number.isFinite(genes[k]))) return new ThiefDNA(genes);
    } catch (e) {
      // stockage indisponible ou illisible : on ignore
    }
    return null;
  }

  save() {
    try {
      localStorage.setItem(Trainer.KEY, JSON.stringify(this.champion.genes));
    } catch (e) {
      // stockage indisponible : on ignore
    }
  }

  forgetSaved() {
    try {
      localStorage.removeItem(Trainer.KEY);
    } catch (e) {
      // stockage indisponible : on ignore
    }
  }

  // Nouveau niveau : la population descend de la championne
  changeLevel(index, plan) {
    const best = this.champion;
    this.museum = new Museum(index);
    this.plan = plan;
    this.population.mutationRate = this.museum.level.mutation ?? 0.2;
    this.replays = [];
    this.population.seed(best);
    this.planChanges.push(this.history.length);
    this.prepareExam();
  }

  prepareExam() {
    this.championSuccess = -1;
    this.examStarts = Array.from({ length: this.nbExam }, () => this.plan.randomStarts());
    this.beginEvaluation();
  }

  // Nouvelles défenses : la population est gardée, mais les anciens
  // résultats ne valent plus rien
  planChanged() {
    this.planChanges.push(this.history.length);
    this.replays = [];
    for (const dna of this.population.dnas) dna.forget();
    this.prepareExam();
  }

  beginEvaluation() {
    this.phase = "EVALUATION";
    const starts = [...this.replays];
    while (starts.length < this.nbTrials) starts.push(this.plan.randomStarts());
    this.jobs = [];
    for (const dna of this.population.dnas) {
      for (const s of starts) this.jobs.push({ dna, starts: s });
    }
    this.beginJobs();
  }

  beginExam() {
    this.phase = "EXAMEN";
    this.candidate = this.population.best;
    this.examWins = 0;
    this.jobs = this.examStarts.map((s) => ({ dna: this.candidate, starts: s }));
    this.beginJobs();
  }

  beginJobs() {
    this.jobIndex = 0;
    this.heist = null;
  }

  get progress() {
    return this.jobIndex / this.jobs.length;
  }

  // Travaille pendant au plus budgetMs millisecondes
  work(budgetMs) {
    const t0 = performance.now();
    while (this.enabled && performance.now() - t0 < budgetMs) this.stepOnce();
  }

  // Un pas de simulation du casse d'entraînement courant
  stepOnce() {
    const job = this.jobs[this.jobIndex];
    if (!this.heist) this.heist = new Heist(this.museum, job.dna.genes, this.plan, job.starts, true);
    this.heist.step();
    if (this.heist.state === "JEU") return;

    if (this.phase === "EVALUATION") job.dna.record(this.heist.fitness());
    else if (this.heist.state === "REUSSI") this.examWins++;
    this.heist = null;
    this.jobIndex++;
    if (this.jobIndex < this.jobs.length) return;
    if (this.phase === "EVALUATION") this.beginExam();
    else this.endGeneration();
  }

  endGeneration() {
    const success = this.examWins / this.nbExam;
    this.history.push({ max: this.population.best.fitness, avg: this.population.average, success });
    // La championne affichée est celle qui a le mieux réussi l'examen
    if (success > this.championSuccess) {
      this.championSuccess = success;
      this.champion = this.candidate.copy();
      this.save();
    }
    this.population.evolve();
    this.beginEvaluation();
  }
}
