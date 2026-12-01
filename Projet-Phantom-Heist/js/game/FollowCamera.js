// =============================================================
// FollowCamera.js — vue qui suit la voleuse, avec zoom
// (Camera.js est déjà la caméra de sécurité du musée)
// =============================================================
class FollowCamera {
  constructor(w, h) {
    this.w = w; // zone d'affichage
    this.h = h;
    this.worldW = w; // arène du niveau
    this.worldH = h;
    this.pos = createVector(w / 2, h / 2);
    this.zoomLevel = 2.2;
    this.overview = false; // touche C
    this.architect = false;
  }

  // Zoom qui montre tout le palais
  get fitZoom() {
    return min(this.w / this.worldW, this.h / this.worldH);
  }

  setWorld(w, h) {
    this.worldW = w;
    this.worldH = h;
  }

  get zoom() {
    return this.overview || this.architect ? this.fitZoom : this.zoomLevel;
  }

  update(target, frozen) {
    if (!frozen) {
      // léger décalage dans le sens de la marche
      const goal = p5.Vector.mult(target.vel, 15).add(target.pos);
      this.pos.lerp(goal, 0.08);
    }
    // jamais l'extérieur du palais
    const mx = this.w / 2 / this.zoom;
    const my = this.h / 2 / this.zoom;
    const clamp = (v, m, size) => (2 * m >= size ? size / 2 : constrain(v, m, size - m));
    this.pos.set(clamp(this.pos.x, mx, this.worldW), clamp(this.pos.y, my, this.worldH));
  }

  apply() {
    translate(this.w / 2, this.h / 2);
    scale(this.zoom);
    translate(-this.pos.x, -this.pos.y);
  }

  screenToWorld(x, y) {
    return createVector(
      (x - this.w / 2) / this.zoom + this.pos.x,
      (y - this.h / 2) / this.zoom + this.pos.y
    );
  }

  worldToScreen(p) {
    return createVector(
      (p.x - this.pos.x) * this.zoom + this.w / 2,
      (p.y - this.pos.y) * this.zoom + this.h / 2
    );
  }

  wheel(delta) {
    this.zoomLevel = constrain(this.zoomLevel - delta * 0.002, 1, 3);
  }
}
