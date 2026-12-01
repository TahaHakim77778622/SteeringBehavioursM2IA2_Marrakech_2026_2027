// =============================================================
// Laser.js — rayon entre deux murs : allumé 2 s, éteint 1 s.
// Le traverser quand il est allumé déclenche l'alarme.
// =============================================================
class Laser extends Vehicle {
  constructor(a, b) {
    super((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { maxSpeed: 0 });
    this.a = createVector(...a);
    this.b = createVector(...b);
    this.age = 0;
    this.cooldown = 0;
  }

  get on() {
    return this.age % 180 < 120;
  }

  step(world) {
    this.age++;
    if (this.cooldown > 0) this.cooldown--;
    if (!this.on || this.cooldown > 0) return;
    const t = world.thief;
    const np = Vehicle.normalPoint(t.pos, this.a, this.b); // dossier 5-1
    if (p5.Vector.dist(t.pos, np) < t.r) {
      world.raiseAlarm(t.pos);
      this.cooldown = 120;
    }
  }

  show() {
    push();
    stroke(255, 40, 60, this.on ? 230 : 45);
    strokeWeight(this.on ? 2.5 : 1);
    if (this.on) {
      drawingContext.shadowBlur = 12;
      drawingContext.shadowColor = "#ff283c";
    }
    line(this.a.x, this.a.y, this.b.x, this.b.y);
    pop();
  }
}
