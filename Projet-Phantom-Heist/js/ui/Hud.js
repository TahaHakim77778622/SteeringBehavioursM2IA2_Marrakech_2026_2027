// =============================================================
// Hud.js — temps, état de la voleuse, statistiques, écrans de fin
// =============================================================
class Hud {
  show(game, view) {
    push();
    textFont("monospace");
    noStroke();

    // Bandeau du haut
    fill(0, 0, 0, 170);
    rect(16, 16, 560, 26);
    fill(180, 200, 255);
    textSize(13);
    textAlign(LEFT, CENTER);
    const s = game.stats;
    const butin = `butin ${game.loots.filter((l) => l.taken).length}/${game.loots.length}`;
    text(
      `Nuit ${game.nights.length + 1} · casse ${s.tentatives}/${Game.NIGHT}  ⏱ ${game.seconds.toFixed(1)} s  ${butin}  ` +
        `✔ ${s.reussites}  ✖ ${s.captures}  ⌛ ${s.abandons}  ×${game.speed}`,
      24,
      29
    );

    // Niveau et budget restant
    fill(0, 0, 0, 170);
    rect(16, 74, game.isThief ? 800 : 620, 24);
    fill(255, 210, 60);
    textSize(12);
    const detail = game.isThief
      ? `réussis ${Game.WINS} casses · les gardes ont appris de ${game.guardTrainer.learned} casses`
      : `budget ${game.plan.remaining}/${game.plan.budget} · ${game.trainer.learned} vols ratés étudiés`;
    text(`Niveau ${game.levelIndex + 1} · ${game.level.nom} · ${detail}`, 24, 86);
    textSize(13);

    // État de la voleuse et alerte
    textAlign(RIGHT, CENTER);
    if (game.alertLevel && game.state === "JEU") {
      fill(255, 50, 80, 150 + 100 * sin(frameCount * 0.3));
      text("⚠ ALERTE", Game.VIEW_W - 24, 29);
    } else {
      fill(200, 110, 255);
      text(`Voleuse : ${game.thief.state}`, Game.VIEW_W - 24, 29);
    }

    // Jauge d'arrestation
    const k = game.heist.capture / Heist.CAPTURE_FRAMES;
    if (k > 0 && game.state === "JEU") {
      const p = view.worldToScreen(game.thief.pos);
      fill(40);
      rect(p.x - 25, p.y + 30, 50, 6);
      fill(255, 50, 80);
      rect(p.x - 25, p.y + 30, 50 * k, 6);
      textAlign(CENTER, TOP);
      text(`${((Heist.CAPTURE_FRAMES / 60) * (1 - k)).toFixed(1)} s`, p.x, p.y + 39);
      if (game.isThief && game.thief.sprintLock === 0 && !game.thief.isSprinting) {
        fill(0, 230, 255);
        text("⚡ S : échappe-toi !", p.x, p.y + 56);
      }
    }

    // Jauge de sprint : cyan = disponible, gris = blocage + compte à rebours
    const { energy, sprintLock } = game.thief;
    const { frames, recharge } = Thief.SPRINT;
    const plein = sprintLock > 0 ? 1 - sprintLock / recharge : energy / frames;
    fill(0, 0, 0, 170);
    rect(16, 46, 190, 24);
    fill(50);
    rect(44, 54, 100, 8, 3);
    fill(sprintLock > 0 ? color(150) : color(0, 230, 255));
    rect(44, 54, 100 * plein, 8, 3);
    textSize(13);
    textAlign(LEFT, CENTER);
    text("⚡", 24, 58);
    text(sprintLock > 0 ? `${ceil(sprintLock / 60)} s` : "S", 152, 58);

    if (game.paused) {
      fill(255);
      textAlign(CENTER, CENTER);
      textSize(20);
      text("PAUSE", Game.VIEW_W / 2, 60);
    }

    if (game.state !== "JEU") this.showEnd(game);
    pop();
  }

  showEnd(game) {
    fill(0, 0, 0, 160);
    rect(0, 0, Game.VIEW_W, Game.VIEW_H);
    textAlign(CENTER, CENTER);
    textSize(40);
    textStyle(BOLD);
    if (game.state === "ATTRAPEE") {
      fill(255, 60, 90);
      text("ATTRAPÉE !", Game.VIEW_W / 2, Game.VIEW_H / 2 - 30);
    } else if (game.state === "REUSSI") {
      fill(255, 210, 60);
      text("CASSE RÉUSSI", Game.VIEW_W / 2, Game.VIEW_H / 2 - 30);
    } else {
      fill(180);
      text("TEMPS ÉCOULÉ", Game.VIEW_W / 2, Game.VIEW_H / 2 - 30);
    }
    textSize(16);
    textStyle(NORMAL);
    fill(220);
    const rec = game.best === null ? "—" : `${game.best.toFixed(1)} s`;
    text(`Temps : ${game.seconds.toFixed(1)} s     Record : ${rec}`, Game.VIEW_W / 2, Game.VIEW_H / 2 + 14);
    fill(160);
    textSize(13);
    text("Casse suivant…", Game.VIEW_W / 2, Game.VIEW_H / 2 + 42);
  }

  // Écran de fin de nuit
  showNight(game) {
    this.veil();
    const n = game.stats.reussites;
    fill(game.passed ? color(120, 255, 120) : color(255, 60, 90));
    textSize(40);
    text(game.passed ? `Niveau ${game.levelIndex + 1} réussi !` : "Recommencer", Game.VIEW_W / 2, 300);
    fill(255);
    textSize(18);
    const goal = game.isThief ? `objectif : ${Game.WINS}` : `objectif : moins de ${Game.PASS * Game.NIGHT}`;
    text(`Casses réussis par la voleuse : ${n}/${game.stats.tentatives} (${goal})`, Game.VIEW_W / 2, 370);
    pop();
  }

  levelY(i) {
    return 300 + i * 40;
  }

  // Niveau sous le clic (-1 si aucun)
  levelAt(x, y) {
    if (abs(x - Game.VIEW_W / 2) > 300) return -1;
    return Level.LEVELS.findIndex((L, i) => abs(y - this.levelY(i)) < 20);
  }

  static MENU = [
    ["VOLEUSE", "1 — Mode Voleuse", "Vole le diamant à la souris : les gardes apprennent de tes trajets."],
    ["ARCHITECTE", "2 — Mode Architecte", "Place gardes, caméras et lasers : la voleuse apprend à les contourner."],
  ];

  // Écran titre
  showMenu() {
    this.veil();
    fill(255, 210, 60);
    textSize(52);
    text("PHANTOM HEIST", Game.VIEW_W / 2, 190);
    Hud.MENU.forEach(([, titre, phrase], i) => {
      const y = 340 + i * 150;
      const survol = this.menuAt(mouseX, mouseY) === Hud.MENU[i][0];
      fill(survol ? color(60, 30, 110) : color(20, 20, 50));
      stroke("#be5aff");
      strokeWeight(survol ? 3 : 1);
      rect(Game.VIEW_W / 2 - 340, y - 55, 680, 110, 10);
      noStroke();
      fill(255);
      textSize(26);
      text(titre, Game.VIEW_W / 2, y - 18);
      fill(190);
      textSize(15);
      text(phrase, Game.VIEW_W / 2, y + 20);
    });
    fill(150);
    text("Échap : revenir à ce menu", Game.VIEW_W / 2, 620);
    pop();
  }

  menuAt(x, y) {
    if (abs(x - Game.VIEW_W / 2) > 340) return null;
    const i = Hud.MENU.findIndex((m, k) => abs(y - (340 + k * 150)) < 55);
    return i < 0 ? null : Hud.MENU[i][0];
  }

  // Après le dernier niveau
  showVictory(game) {
    this.veil();
    fill(255, 210, 60);
    textSize(46);
    text(game.isThief ? "Tous les palais pillés — victoire !" : "Palais protégé — victoire !", Game.VIEW_W / 2, 360);
    pop();
  }

  // Choix d'un niveau débloqué
  showLevels(game) {
    this.veil();
    fill(255, 210, 60);
    textSize(30);
    text("Choisir un niveau", Game.VIEW_W / 2, 230);
    textSize(18);
    Level.LEVELS.forEach((L, i) => {
      const open = game.progress.isOpen(i);
      fill(open ? 255 : 110);
      text(`${i + 1} — ${L.nom} (budget ${L.budget})${open ? "" : "  🔒"}`, Game.VIEW_W / 2, this.levelY(i));
    });
    fill(180);
    text("Clic ou touches 1 à 4 · N pour fermer", Game.VIEW_W / 2, 500);
    pop();
  }

  veil() {
    push();
    textFont("monospace");
    noStroke();
    textAlign(CENTER, CENTER);
    fill(0, 0, 0, 210);
    rect(0, 0, Game.VIEW_W, Game.VIEW_H);
  }
}
