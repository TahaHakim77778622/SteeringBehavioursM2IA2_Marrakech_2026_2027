// =============================================================
// Ray.js — capteur-rayon (dossier 9 : ray.js)
// Un rayon part d'une origine dans une direction et s'arrête
// sur le premier segment de mur rencontré.
// =============================================================
class Ray {
  constructor(length) {
    this.length = length;
    this.origin = createVector(0, 0);
    this.dir = createVector(1, 0);
    this.hit = null; // point d'impact (ou extrémité du rayon)
    this.distance = length; // distance normalisée plus tard pour le réseau
  }

  // Intersection rayon / segment [a, b] (formule paramétrique)
  static intersect(ox, oy, dx, dy, a, b) {
    const x1 = a.x, y1 = a.y, x2 = b.x, y2 = b.y;
    const den = (x1 - x2) * dy - (y1 - y2) * dx;
    if (den === 0) return null;
    const t = ((x1 - ox) * dy - (y1 - oy) * dx) / den;
    const u = ((x1 - x2) * (y1 - oy) - (y1 - y2) * (x1 - ox)) / den;
    if (t >= 0 && t <= 1 && u >= 0) return u; // u = distance le long du rayon
    return null;
  }

  // Lance le rayon contre tous les segments ; renvoie la distance libre
  cast(origin, angle, segments) {
    this.origin.set(origin.x, origin.y);
    this.dir.set(cos(angle), sin(angle));
    let best = this.length;
    for (const [a, b] of segments) {
      const u = Ray.intersect(origin.x, origin.y, this.dir.x, this.dir.y, a, b);
      if (u !== null && u < best) best = u;
    }
    this.distance = best;
    this.hit = createVector(origin.x + this.dir.x * best, origin.y + this.dir.y * best);
    return best;
  }

  // Vrai si le segment [p, q] coupe un mur (ligne de vue bloquée)
  static blocked(p, q, segments) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const x0 = Math.min(p.x, q.x), x1 = Math.max(p.x, q.x);
    const y0 = Math.min(p.y, q.y), y1 = Math.max(p.y, q.y);
    for (const [a, b] of segments) {
      // rejet rapide : segment hors du rectangle englobant [p, q]
      if ((a.x < x0 && b.x < x0) || (a.x > x1 && b.x > x1) || (a.y < y0 && b.y < y0) || (a.y > y1 && b.y > y1)) continue;
      const u = Ray.intersect(p.x, p.y, dx, dy, a, b);
      if (u !== null && u < 1) return true; // u en fraction de |pq|
    }
    return false;
  }

  show(col) {
    push();
    stroke(col);
    strokeWeight(1);
    line(this.origin.x, this.origin.y, this.hit.x, this.hit.y);
    pop();
  }
}
