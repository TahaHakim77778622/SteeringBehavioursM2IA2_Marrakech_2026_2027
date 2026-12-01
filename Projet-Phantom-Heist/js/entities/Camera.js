// =============================================================
// Camera.js — caméra fixe dont le cône de vision balaie la salle
// decide() : voit-elle la voleuse ? Si oui assez longtemps, alarme.
// =============================================================
class Camera extends Vehicle {
  constructor(x, y, phase) {
    super(x, y, { maxSpeed: 0, r: 8 });
    this.heading = phase;
    this.fov = radians(50);
    this.viewDist = 170;
    this.keepOut = 0; // rayon à éviter autour d'elle (voir NavGrid)
    this.sweep = 0.018; // rotation par pas
    this.suspicion = 0;
    this.cooldown = 0;
    this.rays = Array.from({ length: 9 }, () => new Ray(this.viewDist));
  }

  canSee(thief, segments) {
    const to = p5.Vector.sub(thief.pos, this.pos);
    if (to.mag() > this.viewDist) return false;
    let diff = to.heading() - this.heading;
    diff = atan2(sin(diff), cos(diff));
    return abs(diff) < this.fov / 2 && !Ray.blocked(this.pos, thief.pos, segments);
  }

  decide(world) {
    const seen = this.canSee(world.thief, world.segments);
    this.suspicion = constrain(this.suspicion + (seen ? 0.06 : -0.02), 0, 1);
    if (this.cooldown > 0) this.cooldown--;
    if (this.suspicion >= 1 && this.cooldown === 0) {
      world.raiseAlarm(world.thief.pos);
      this.cooldown = 180;
    }
  }

  castRays(segments) {
    const n = this.rays.length - 1;
    this.rays.forEach((r, i) => r.cast(this.pos, this.heading - this.fov / 2 + (i / n) * this.fov, segments));
  }

  step(world) {
    this.decide(world);
    this.heading += this.sweep;
    if (!world.headless) this.castRays(world.segments);
  }

  show() {
    const alert = this.suspicion > 0;
    push();
    noStroke();
    fill(alert ? color(255, 50, 80, 90) : color(0, 230, 255, 45));
    beginShape();
    vertex(this.pos.x, this.pos.y);
    for (const r of this.rays) vertex(r.hit.x, r.hit.y);
    endShape(CLOSE);
    translate(this.pos.x, this.pos.y);
    rotate(this.heading);
    fill(alert ? color(255, 50, 80) : color(0, 230, 255));
    rect(-8, -5, 14, 10, 2);
    triangle(6, 0, 11, -4, 11, 4);
    pop();
  }
}
