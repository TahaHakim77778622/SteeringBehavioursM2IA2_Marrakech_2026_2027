// =============================================================
// ThiefDNA.js — ADN de la voleuse (dossiers 8 et 10)
// gènes réels, chacun borné dans un intervalle.
// =============================================================
class ThiefDNA {
  static RANGES = {
    aversion: [0, 3], // peur des cônes dans le calcul d'itinéraire
    evadeWeight: [0, 4], // force de fuite
    panicDist: [0, 150], // au plus la perception de la voleuse
    speedCalm: [0.3, 1], // fraction de la vitesse max quand tout va bien
  };

  static get KEYS() {
    return Object.keys(ThiefDNA.RANGES);
  }

  constructor(genes) {
    this.genes = genes;
    this.total = 0; // somme des fitness de tous les casses joués
    this.trials = 0;
  }

  // Fitness = moyenne sur tous les casses joués. Une élite garde son
  // historique : une voleuse seulement chanceuse finit par redescendre.
  get fitness() {
    return this.trials ? this.total / this.trials : 0;
  }

  forget() {
    this.total = 0;
    this.trials = 0;
  }

  record(f) {
    this.total += f;
    this.trials++;
  }

  static random() {
    const genes = {};
    for (const k of ThiefDNA.KEYS) genes[k] = random(...ThiefDNA.RANGES[k]);
    return new ThiefDNA(genes);
  }

  copy() {
    return new ThiefDNA({ ...this.genes });
  }

  // Crossover à un point de coupure (dossier 10)
  crossover(partner) {
    const cut = floor(random(1, ThiefDNA.KEYS.length));
    const genes = {};
    ThiefDNA.KEYS.forEach((k, i) => (genes[k] = (i < cut ? this : partner).genes[k]));
    return new ThiefDNA(genes);
  }

  // Mutation gaussienne : écart-type = 15 % de l'intervalle du gène
  mutate(rate) {
    for (const k of ThiefDNA.KEYS) {
      if (random() >= rate) continue;
      const [lo, hi] = ThiefDNA.RANGES[k];
      this.genes[k] = constrain(this.genes[k] + randomGaussian(0, 0.15 * (hi - lo)), lo, hi);
    }
    return this;
  }
}
