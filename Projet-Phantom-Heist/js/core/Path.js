// =============================================================
// Path.js — chemin de ronde (dossiers 5-2 et 5-3)
// Une suite de points, fermée ou non, suivie par Vehicle.follow()
// =============================================================
class Path {
  constructor(points, closed = true) {
    // accepte des tableaux [x, y] ou des p5.Vector
    this.points = points.map((p) => (p instanceof p5.Vector ? p.copy() : createVector(p[0], p[1])));
    this.closed = closed;
    this.progress = 0; // segment courant (chemins ouverts)
    this.radius = 12;
  }

  // Indice du point du chemin le plus proche de p (pour reprendre la ronde)
  nearestPoint(p) {
    let best = this.points[0];
    let bestD = Infinity;
    for (const pt of this.points) {
      const d = p5.Vector.dist(p, pt);
      if (d < bestD) {
        bestD = d;
        best = pt;
      }
    }
    return best;
  }

  show(col) {
    push();
    noFill();
    stroke(col);
    strokeWeight(1);
    drawingContext.setLineDash([4, 6]);
    beginShape();
    for (const p of this.points) vertex(p.x, p.y);
    if (this.closed) endShape(CLOSE);
    else endShape();
    drawingContext.setLineDash([]);
    pop();
  }
}
