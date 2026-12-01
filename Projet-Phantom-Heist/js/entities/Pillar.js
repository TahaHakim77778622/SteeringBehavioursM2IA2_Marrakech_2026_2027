
// =============================================================
// Pillar.js — obstacle ROND : colonne sculptée ou fontaine du riad
// Hérite de Vehicle (règle du dépôt). Même interface que Wall
// (closestPoint, contains, exitVector, segments) : avoid, les rayons,
// les collisions et la grille de navigation marchent sans changement.
// =============================================================
class Pillar extends Vehicle {
  constructor(x, y, r, type = "colonne") {
    super(x, y, { maxSpeed: 0, r });
    this.type = type; // "colonne" ou "fontaine"
  }

  // Point du bord du cercle le plus proche de p (dossier 6)
  closestPoint(p) {
    const d = p5.Vector.sub(p, this.pos);
    if (d.mag() < 0.001) d.set(1, 0);
    return p5.Vector.add(this.pos, d.setMag(this.r));
  }

  // Distance de (x, y) au bord du cercle, sans créer de vecteur
  distanceTo(x, y) {
    const dx = x - this.pos.x;
    const dy = y - this.pos.y;
    return Math.abs(Math.sqrt(dx * dx + dy * dy) - this.r);
  }

  contains(p) {
    return p5.Vector.dist(p, this.pos) < this.r;
  }

  exitVector(p, r) {
    const d = p5.Vector.sub(p, this.pos);
    if (d.mag() < 0.001) d.set(1, 0);
    return d.setMag(this.r + r - d.mag());
  }

  // Le cercle vu comme un polygone de 16 côtés, pour le lancer de rayons
  segments() {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TWO_PI;
      pts.push(createVector(this.pos.x + this.r * cos(a), this.pos.y + this.r * sin(a)));
    }
    return pts.map((p, i) => [p, pts[(i + 1) % 16]]);
  }

  // Partie fixe (dessinée une seule fois dans le calque des obstacles)
  show(g = window) {
    const { x, y } = this.pos;
    const R = this.r;
    g.push();
    g.noStroke();
    if (this.type === "fontaine") {
      // margelle en étoile, bord de marbre, eau
      g.fill(40, 90, 85);
      Pillar.star(x, y, R * 1.08, R * 0.92, 8, g);
      g.fill(215, 205, 185);
      g.circle(x, y, R * 1.8);
      g.fill(25, 70, 120);
      g.circle(x, y, R * 1.6);
    } else {
      // colonne : base en zellige, chapiteau en plâtre sculpté
      g.fill(30, 80, 75);
      Pillar.star(x, y, R * 1.25, R * 0.95, 8, g);
      g.fill(225, 210, 180);
      g.circle(x, y, R * 1.7);
      g.noFill();
      g.stroke(190, 150, 70);
      g.strokeWeight(1.5);
      g.circle(x, y, R * 1.25);
    }
    g.pop();
  }

  // Partie animée de la fontaine : ondulations et jet (à chaque image)
  showWater() {
    if (this.type !== "fontaine") return;
    const { x, y } = this.pos;
    const R = this.r;
    push();
    noFill();
    for (let k = 0; k < 3; k++) {
      const t = ((frameCount * 0.6 + k * 26) % 78) / 78;
      stroke(150, 210, 255, 140 * (1 - t));
      strokeWeight(1.2);
      circle(x, y, R * 0.2 + t * R * 1.35);
    }
    noStroke();
    fill(225, 215, 195);
    circle(x, y, R * 0.42);
    fill(170, 225, 255, 200);
    circle(x, y, R * 0.22 + 2 * sin(frameCount * 0.2));
    pop();
  }

  // Étoile à n branches (motif marocain), dans g (canevas ou calque)
  static star(x, y, r1, r2, n, g = window) {
    g.beginShape();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TWO_PI - HALF_PI;
      const r = i % 2 === 0 ? r1 : r2;
      g.vertex(x + r * cos(a), y + r * sin(a));
    }
    g.endShape(CLOSE);
  }
}
