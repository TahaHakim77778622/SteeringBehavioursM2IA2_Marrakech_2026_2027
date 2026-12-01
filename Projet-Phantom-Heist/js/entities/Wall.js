
// =============================================================
// Wall.js — mur ou vitrine rectangulaire (obstacle, dossier 6)
// Hérite de Vehicle (règle du dépôt) mais ne bouge jamais.
// =============================================================
class Wall extends Vehicle {
  constructor(x, y, w, h, type = "mur") {
    super(x + w / 2, y + h / 2, { maxSpeed: 0, r: max(w, h) / 2 });
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.type = type; // "mur" ou "vitrine"
  }

  // Point du rectangle le plus proche de p (sert à avoid et aux collisions)
  closestPoint(p) {
    return new p5.Vector(
      Math.max(this.x, Math.min(p.x, this.x + this.w)),
      Math.max(this.y, Math.min(p.y, this.y + this.h))
    );
  }

  // Distance de (x, y) au rectangle, sans créer de vecteur
  distanceTo(x, y) {
    const dx = x - Math.max(this.x, Math.min(x, this.x + this.w));
    const dy = y - Math.max(this.y, Math.min(y, this.y + this.h));
    return Math.sqrt(dx * dx + dy * dy);
  }

  contains(p) {
    return p.x > this.x && p.x < this.x + this.w && p.y > this.y && p.y < this.y + this.h;
  }

  // Déplacement minimal pour sortir un cercle de rayon r du rectangle
  exitVector(p, r) {
    const gauche = p.x - this.x + r;
    const droite = this.x + this.w - p.x + r;
    const haut = p.y - this.y + r;
    const bas = this.y + this.h - p.y + r;
    const m = min(gauche, droite, haut, bas);
    if (m === gauche) return createVector(-gauche, 0);
    if (m === droite) return createVector(droite, 0);
    if (m === haut) return createVector(0, -haut);
    return createVector(0, bas);
  }

  // Les 4 côtés, pour le lancer de rayons
  segments() {
    const a = createVector(this.x, this.y);
    const b = createVector(this.x + this.w, this.y);
    const c = createVector(this.x + this.w, this.y + this.h);
    const d = createVector(this.x, this.y + this.h);
    return [[a, b], [b, c], [c, d], [d, a]];
  }

  // Dessin dans g (le canevas ou un calque) : les murs ne bougent pas,
  // Background les dessine une seule fois dans un calque.
  show(g = window) {
    g.push();
    if (this.type === "vitrine") {
      // coffre en bois de cèdre cerclé de laiton
      g.fill(88, 48, 28);
      g.stroke(200, 160, 80);
      g.strokeWeight(1.5);
      g.rect(this.x, this.y, this.w, this.h, 4);
      g.noFill();
      g.stroke(200, 160, 80, 120);
      g.rect(this.x + 4, this.y + 4, this.w - 8, this.h - 8, 2);
      // étoile en laiton au centre
      g.noStroke();
      g.fill(220, 180, 90, 200);
      const s = min(this.w, this.h) * 0.18;
      Pillar.star(this.x + this.w / 2, this.y + this.h / 2, s, s * 0.55, 8, g);
    } else {
      // mur en tadelakt ocre avec liseré de zellige
      g.fill(150, 92, 62);
      g.stroke(95, 52, 35);
      g.strokeWeight(1);
      g.rect(this.x, this.y, this.w, this.h);
      const epais = min(this.w, this.h);
      g.noStroke();
      g.fill(35, 95, 85);
      if (this.w >= this.h) g.rect(this.x, this.y + epais * 0.35, this.w, epais * 0.3);
      else g.rect(this.x + epais * 0.35, this.y, epais * 0.3, this.h);
      g.fill(210, 170, 80);
      if (this.w >= this.h) {
        for (let x = this.x + 10; x < this.x + this.w - 4; x += 20) g.circle(x, this.y + epais / 2, 3);
      } else {
        for (let y = this.y + 10; y < this.y + this.h - 4; y += 20) g.circle(this.x + epais / 2, y, 3);
      }
    }
    g.pop();
  }
}
