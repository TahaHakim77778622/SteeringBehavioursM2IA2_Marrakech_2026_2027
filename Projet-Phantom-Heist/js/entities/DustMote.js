// =============================================================
// DustMote.js — grain de poussière dorée en wander (dossier 4)
// =============================================================
class DustMote extends Vehicle {
  constructor(w, h) {
    super(random(w), random(h), { maxSpeed: 0.4, maxForce: 0.02, r: 1, startSpeed: 0.3 });
    this.w = w;
    this.h = h;
  }

  steer() {
    this.applyForce(this.wander());
  }

  step() {
    this.steer();
    this.update();
    this.pos.set((this.pos.x + this.w) % this.w, (this.pos.y + this.h) % this.h);
  }

  // light : lumière reçue (0 à 1)
  show(light) {
    const a = 15 + 150 * light;
    noStroke();
    fill(255, 215, 140, a); // poussière dorée
    circle(this.pos.x, this.pos.y, 2.2);
  }
}
