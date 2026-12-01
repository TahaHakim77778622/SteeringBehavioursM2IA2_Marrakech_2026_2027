// =============================================================
// Loot.js — le butin à voler (diamant doré qui pulse)
// =============================================================
class Loot extends Vehicle {
  constructor(x, y) {
    super(x, y, { maxSpeed: 0, r: 10 });
    this.taken = false;
  }

  show() {
    if (this.taken) return;
    const pulse = 1 + 0.15 * sin(frameCount * 0.1);
    push();
    translate(this.pos.x, this.pos.y);
    rotate(frameCount * 0.02);
    drawingContext.shadowBlur = 25;
    drawingContext.shadowColor = "#ffd23c";
    fill(255, 210, 60);
    noStroke();
    const s = this.r * pulse;
    quad(0, -s, s * 0.8, 0, 0, s, -s * 0.8, 0);
    pop();
  }
}
