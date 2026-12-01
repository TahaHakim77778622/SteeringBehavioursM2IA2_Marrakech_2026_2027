// =============================================================
// Architect.js — mode Architecte : outils de placement au clic
// =============================================================
class Architect {
  constructor(plan) {
    this.plan = plan;
    this.tool = "garde"; // garde | camera | laser | supprimer
    this.draft = []; // ronde en cours de dessin
    this.message = "";
  }

  setTool(tool) {
    this.tool = tool;
    this.draft = [];
    this.message = "";
  }

  click(x, y) {
    if (this.tool === "camera") this.message = this.plan.addCamera(x, y) ?? "Caméra placée";
    else if (this.tool === "laser") this.message = this.plan.addLaser(x, y) ?? "Laser placé";
    else if (this.tool === "supprimer") this.message = this.plan.removeAt(x, y) ?? "Défense supprimée";
    else this.clickPatrol(x, y);
  }

  clickPatrol(x, y) {
    // cliquer sur le premier point ferme la ronde
    if (this.draft.length > 1 && dist(x, y, ...this.draft[0]) < 14) return this.finishPatrol();
    if (!this.plan.canPay("garde")) return (this.message = "Budget insuffisant");
    const err = this.plan.checkPatrolPoint(this.draft, x, y);
    if (!err) this.draft.push([x, y]);
    this.message = err ?? "Point ajouté — Entrée ou clic sur le 1er point pour finir";
  }

  finishPatrol() {
    const err = this.plan.addGuard(this.draft);
    if (!err) this.draft = [];
    this.message = err ?? "Garde placé";
  }

  cancel() {
    this.draft = [];
    this.message = "Ronde annulée";
  }

  show(mx, my) {
    push();
    noFill();
    stroke(255, 240, 120);
    strokeWeight(2);
    for (const g of this.plan.guards) {
      beginShape();
      for (const p of g) vertex(...p);
      endShape(CLOSE);
      circle(...g[0], 18);
    }
    stroke(255, 160, 40);
    beginShape();
    for (const p of this.draft) vertex(...p);
    if (this.draft.length) vertex(mx, my);
    endShape();
    for (const p of this.draft) circle(...p, 10);
    stroke(0, 230, 255);
    for (const c of this.plan.cameras) {
      circle(c.x, c.y, 16);
      circle(c.x, c.y, 340); // portée
    }
    stroke(255, 40, 60);
    for (const l of this.plan.lasers) line(...l.a, ...l.b);
    if (this.tool === "laser" && this.plan.isFree(mx, my)) {
      const l = this.plan.laserAt(mx, my);
      stroke(255, 40, 60, 110);
      line(...l.a, ...l.b);
    }
    // zones interdites aux gardes
    stroke(255, 60, 90, 50);
    const { depart, butins } = this.plan.museum.level;
    for (const p of [depart, ...butins]) circle(...p, SecurityPlan.SAFE_DIST * 2);
    noStroke();
    fill(0, 0, 0, 190);
    rect(16, 16, 928, 30);
    fill(255, 210, 60);
    textFont("monospace");
    textSize(13);
    textAlign(LEFT, CENTER);
    text(`${this.plan.museum.level.nom} — budget ${this.plan.remaining}/${this.plan.budget} — outil : ${this.tool}   ${this.message}`, 26, 31);
    pop();
  }
}
