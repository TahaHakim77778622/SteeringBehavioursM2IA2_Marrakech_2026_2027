// =============================================================
// FitnessChart.js — courbe d'apprentissage : fitness max et moyenne,
// taux de réussite à l'examen, et gènes de la championne
// =============================================================
class FitnessChart {
  show(trainer, x, y, w, h) {
    push();
    textFont("monospace");
    noStroke();
    fill(8, 10, 24);
    rect(x, y, w, h);
    const wf = w * 0.42, ws = w * 0.28;
    const H = trainer.history;
    const last = H[H.length - 1];
    const val = (v, n = 0) => (last ? v(last).toFixed(n) : "—");

    const top = max(50, ...H.map((g) => g.max));
    const bottom = min(0, ...H.map((g) => g.avg));
    this.plot(x + 40, y + 26, wf - 60, h - 50, bottom, top, H.length, [
      { values: H.map((g) => g.max), col: color(255, 210, 60) },
      { values: H.map((g) => g.avg), col: color(0, 230, 255) },
    ]);
    textSize(11);
    textAlign(LEFT, CENTER);
    noStroke();
    fill(255, 210, 60);
    text(`fitness max ${val((g) => g.max)}`, x + 40, y + 13);
    fill(0, 230, 255);
    text(`moyenne ${val((g) => g.avg)}`, x + 170, y + 13);

    const xs = x + wf;
    this.plot(xs + 40, y + 26, ws - 60, h - 50, 0, 100, H.length, [
      { values: H.map((g) => g.success * 100), col: color(120, 255, 120) },
    ]);
    this.showChanges(trainer.planChanges, H.length, xs + 40, y + 26, ws - 60, h - 50);
    noStroke();
    textSize(11);
    textAlign(LEFT, CENTER);
    fill(120, 255, 120);
    text(`réussite à l'examen ${val((g) => g.success * 100)} %`, xs + 40, y + 13);

    this.showChampion(trainer, x + wf + ws + 10, y + 13);
    pop();
  }

  // Mode Voleuse : fitness des gardes
  showGuards(trainer, x, y, w, h) {
    push();
    textFont("monospace");
    noStroke();
    fill(8, 10, 24);
    rect(x, y, w, h);
    const H = trainer.history;
    const last = H[H.length - 1];
    this.plot(x + 40, y + 26, w * 0.6, h - 50, 0, max(50, ...H.map((g) => g.max)), H.length, [
      { values: H.map((g) => g.max), col: color(255, 210, 60) },
      { values: H.map((g) => g.avg), col: color(0, 230, 255) },
    ]);
    noStroke();
    textSize(11);
    textAlign(LEFT, CENTER);
    fill(255, 210, 60);
    text(`fitness des gardes : max ${last ? last.max.toFixed(0) : "—"}`, x + 40, y + 13);
    fill(0, 230, 255);
    text(`moyenne ${last ? last.avg.toFixed(0) : "—"}`, x + 270, y + 13);
    fill(200, 110, 255);
    const tx = x + w * 0.6 + 80;
    text(`Les gardes ont appris de ${trainer.learned} casses`, tx, y + 40);
    fill(150, 165, 210);
    const etat = !trainer.enabled ? "en pause (T)" : trainer.ghosts.length ? `${floor(trainer.progress * 100)} %` : "attend ton premier casse";
    text(`Entraînement : ${etat}`, tx, y + 64);
    text(`Fantômes : ${trainer.ghosts.length}/${GuardTrainer.GHOSTS} (D pour les voir)`, tx, y + 88);
    pop();
  }

  plot(x, y, w, h, lo, hi, n, series) {
    stroke(60, 70, 120);
    strokeWeight(1);
    line(x, y, x, y + h);
    line(x, y + h, x + w, y + h);
    noStroke();
    fill(150, 165, 210);
    textSize(10);
    textAlign(RIGHT, CENTER);
    text(hi.toFixed(0), x - 5, y);
    text(lo.toFixed(0), x - 5, y + h);
    textAlign(RIGHT, TOP);
    text(`génération ${n}`, x + w, y + h + 5);
    for (const s of series) {
      stroke(s.col);
      strokeWeight(2);
      noFill();
      const px = (i) => x + (n > 1 ? (i / (n - 1)) * w : 0);
      const py = (v) => y + h - ((v - lo) / (hi - lo)) * h;
      if (n === 1) circle(px(0), py(s.values[0]), 3);
      beginShape();
      s.values.forEach((v, i) => vertex(px(i), py(v)));
      endShape();
    }
  }

  // Trait vertical à chaque changement de défenses
  showChanges(changes, n, x, y, w, h) {
    stroke(255, 60, 90, 170);
    strokeWeight(1);
    for (const c of changes) if (n > 1 && c < n) line(x + (c / (n - 1)) * w, y, x + (c / (n - 1)) * w, y + h);
  }

  showChampion(trainer, x, y) {
    noStroke();
    textSize(11);
    textAlign(LEFT, CENTER);
    fill(200, 110, 255);
    const c = trainer.championSuccess;
    text(c < 0 ? "Voleuse débutante" : `Championne : ${(c * 100).toFixed(0)} %`, x, y);
    fill(180, 200, 255);
    ThiefDNA.KEYS.forEach((k, i) => {
      text(`${k.padEnd(12)}${trainer.champion.genes[k].toFixed(2)}`, x, y + 22 + i * 18);
    });
    fill(150, 165, 210);
    const etat = trainer.enabled ? `${trainer.phase} ${floor(trainer.progress * 100)} %` : "EN PAUSE (T)";
    text(`Entraînement : ${etat}`, x, y + 22 + ThiefDNA.KEYS.length * 18 + 6);
  }
}
