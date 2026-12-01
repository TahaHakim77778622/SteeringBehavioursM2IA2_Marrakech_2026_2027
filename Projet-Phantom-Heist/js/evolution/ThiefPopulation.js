// =============================================================
// ThiefPopulation.js — algorithme génétique (dossiers 8, 9b et 10)
// Sélection par tournoi, élitisme, crossover, mutation.
// =============================================================
class ThiefPopulation {
  constructor(size) {
    this.size = size;
    this.elitism = 5;
    this.tournamentSize = 3;
    this.mutationRate = 0.2;
    this.generation = 0;
    this.dnas = Array.from({ length: size }, () => ThiefDNA.random());
  }

  // Repart d'un ADN : copie intacte + copies mutées
  seed(dna) {
    this.dnas = [dna.copy()];
    while (this.dnas.length < this.size) this.dnas.push(dna.copy().mutate(2 * this.mutationRate));
  }

  get best() {
    return this.dnas.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  }

  get average() {
    return this.dnas.reduce((s, d) => s + d.fitness, 0) / this.size;
  }

  // Tournoi : le meilleur de k individus tirés au hasard
  select() {
    let best = random(this.dnas);
    for (let i = 1; i < this.tournamentSize; i++) {
      const c = random(this.dnas);
      if (c.fitness > best.fitness) best = c;
    }
    return best;
  }

  evolve() {
    const sorted = [...this.dnas].sort((a, b) => b.fitness - a.fitness);
    const next = sorted.slice(0, this.elitism); // intactes, avec leur historique
    while (next.length < this.size) {
      next.push(this.select().crossover(this.select()).mutate(this.mutationRate));
    }
    this.dnas = next;
    this.generation++;
  }
}
