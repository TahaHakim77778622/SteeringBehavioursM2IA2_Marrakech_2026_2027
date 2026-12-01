// =============================================================
// GuardDNA.js — gènes d'une équipe de gardes (dossiers 8 et 10)
// Pour chaque garde : décalage de sa ronde vers les zones de passage
// du joueur, vitesse de ronde, durée de fouille.
// =============================================================
class GuardDNA {
  static RANGES = { shift: [0, 1], patrolSpeed: [1.2, 2.2], searchTime: [120, 480] };

  constructor(genes) {
    this.genes = genes; // un objet par garde
    this.total = 0;
    this.trials = 0;
  }

  get fitness() {
    return this.trials ? this.total / this.trials : 0;
  }

  record(f) {
    this.total += f;
    this.trials++;
  }

  // Équipe d'origine : rondes de Level.js, réglages de Guard.CONFIG
  static base(n) {
    const { patrolSpeed, searchTime } = Guard.CONFIG;
    return new GuardDNA(Array.from({ length: n }, () => ({ shift: 0, patrolSpeed, searchTime })));
  }

  static random(n) {
    const gene = () => {
      const g = {};
      for (const k of Object.keys(GuardDNA.RANGES)) g[k] = random(...GuardDNA.RANGES[k]);
      return g;
    };
    return new GuardDNA(Array.from({ length: n }, gene));
  }

  copy() {
    return new GuardDNA(this.genes.map((g) => ({ ...g })));
  }

  // Chaque garde vient entièrement d'un des deux parents
  crossover(other) {
    return new GuardDNA(this.genes.map((g, i) => ({ ...(random() < 0.5 ? g : other.genes[i]) })));
  }

  mutate(rate) {
    for (const g of this.genes) {
      for (const k of Object.keys(GuardDNA.RANGES)) {
        if (random() >= rate) continue;
        const [lo, hi] = GuardDNA.RANGES[k];
        g[k] = constrain(g[k] + randomGaussian(0, 0.2 * (hi - lo)), lo, hi);
      }
    }
    return this;
  }
}
