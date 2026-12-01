// =============================================================
// Vehicle.js — classe de base de toutes les entités du jeu
// Adaptée de common/vehicle.js (Craig Reynolds, GDC 1999)
// Trois niveaux de Reynolds :
//   - choix de l'action : dans les sous-classes (decide())
//   - steering          : les méthodes ci-dessous renvoient une force
//   - locomotion        : applyForce() + update()
// =============================================================
class Vehicle {
  constructor(x, y, options = {}) {
    this.pos = new p5.Vector(x, y);
    this.vel = p5.Vector.random2D().mult(options.startSpeed ?? 0);
    this.acc = new p5.Vector(0, 0);
    this.maxSpeed = options.maxSpeed ?? 3;
    this.maxForce = options.maxForce ?? 0.15;
    this.mass = options.mass ?? 1;
    this.r = options.r ?? 8;

    // Réglages du wander (dossier 4)
    this.distanceCercle = 40;
    this.wanderRadius = 20;
    this.wanderTheta = random(TWO_PI);
    this.displaceRange = 0.3;
    this.wanderPoint = null; // gardé pour le debug

    // Rayon de freinage pour arrive (dossier 3)
    this.slowRadius = 60;
  }

  // ---------- LOCOMOTION ----------

  // F = m.a  =>  a = F / m
  applyForce(f) {
    this.acc.add(p5.Vector.div(f, this.mass));
  }

  // Intégration d'Euler : vel += acc, limitée à maxSpeed ; pos += vel
  update() {
    this.vel.add(this.acc);
    this.vel.limit(this.maxSpeed);
    this.pos.add(this.vel);
    this.acc.set(0, 0);
  }

  // ---------- STEERING (dossiers 1 à 7) ----------

  // Dossier 1 : seek = vitesse désirée - vitesse, limitée à maxForce
  seek(target, arrival = false) {
    const desired = p5.Vector.sub(target, this.pos);
    let speed = this.maxSpeed;
    if (arrival) {
      const d = desired.mag();
      if (d < this.slowRadius) speed = map(d, 0, this.slowRadius, 0, this.maxSpeed);
    }
    desired.setMag(speed);
    const steer = p5.Vector.sub(desired, this.vel);
    steer.limit(this.maxForce);
    return steer;
  }

  // Dossier 3 : arrive = seek qui ralentit dans slowRadius
  arrive(target) {
    return this.seek(target, true);
  }

  flee(target) {
    return this.seek(target).mult(-1);
  }

  // Dossier 2 : pursue = seek vers la position future de la cible
  pursue(vehicle) {
    const d = p5.Vector.dist(this.pos, vehicle.pos);
    const t = min(d / this.maxSpeed, 20); // anticipation bornée
    const future = p5.Vector.add(vehicle.pos, p5.Vector.mult(vehicle.vel, t));
    this.predicted = future; // debug
    return this.seek(future);
  }

  evade(vehicle) {
    return this.pursue(vehicle).mult(-1);
  }

  // Dossier 4 : wander = point sur un cercle placé devant le véhicule
  wander() {
    const centre = this.vel.copy();
    if (centre.mag() < 0.01) centre.set(1, 0);
    centre.setMag(this.distanceCercle).add(this.pos);
    this.wanderTheta += random(-this.displaceRange, this.displaceRange);
    const angle = this.wanderTheta + this.vel.heading();
    const point = new p5.Vector(
      centre.x + this.wanderRadius * cos(angle),
      centre.y + this.wanderRadius * sin(angle)
    );
    this.wanderCentre = centre;
    this.wanderPoint = point;
    return this.seek(point);
  }

  // Dossier 5-1 : projection scalaire de p sur le segment [a, b]
  static normalPoint(p, a, b) {
    const bx = b.x - a.x;
    const by = b.y - a.y;
    const len2 = bx * bx + by * by;
    if (len2 === 0) return a.copy();
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * bx + (p.y - a.y) * by) / len2));
    return new p5.Vector(a.x + bx * t, a.y + by * t);
  }

  // Dossiers 5-2 / 5-3 : suivi d'un chemin à plusieurs segments
  follow(path) {
    // 1. position future
    const predict = this.vel.copy();
    if (predict.mag() < 0.01) predict.set(1, 0);
    predict.setMag(25);
    const future = p5.Vector.add(this.pos, predict);

    // 2. point normal le plus proche sur tous les segments
    let best = null;
    let bestDist = Infinity;
    let bestDir = null;
    const n = path.points.length;
    const nbSegments = path.closed ? n : n - 1;
    // chemin ouvert : on ne revient jamais sur un segment déjà parcouru
    const first = path.closed ? 0 : path.progress;
    let bestIndex = first;
    for (let i = first; i < nbSegments; i++) {
      const a = path.points[i];
      const b = path.points[(i + 1) % n];
      const np = Vehicle.normalPoint(future, a, b);
      const d = p5.Vector.dist(future, np);
      if (d < bestDist) {
        bestDist = d;
        best = np;
        bestDir = p5.Vector.sub(b, a).normalize();
        bestIndex = i;
      }
    }
    if (!path.closed) path.progress = bestIndex;

    // 3. cible = un peu plus loin dans le sens du chemin
    const target = p5.Vector.add(best, bestDir.mult(15));
    this.pathTarget = target; // debug
    return this.seek(target);
  }

  // Dossier 6 : évitement d'obstacles avec deux points d'anticipation.
  // Chaque obstacle fournit closestPoint(p) (mur rectangulaire ou pilier rond).
  avoid(obstacles, lookAhead = 50) {
    const dir = this.vel.copy();
    if (dir.mag() < 0.01) return new p5.Vector(0, 0);
    dir.normalize();
    const ahead = p5.Vector.add(this.pos, p5.Vector.mult(dir, lookAhead));
    const ahead2 = p5.Vector.add(this.pos, p5.Vector.mult(dir, lookAhead / 2));

    let menace = null;
    let menaceDist = Infinity;
    let pointMenace = null;
    const sondes = [ahead2, ahead, this.pos];
    for (const o of obstacles) {
      for (const p of sondes) {
        const d = o.distanceTo(p.x, p.y);
        if (d < this.r * 2 && d < menaceDist) {
          const cp = o.closestPoint(p);
          menace = o;
          menaceDist = d;
          pointMenace = { from: p, cp };
        }
      }
    }
    if (!menace) return new p5.Vector(0, 0);

    // force qui éloigne le point d'anticipation du point de l'obstacle
    const desired = p5.Vector.sub(pointMenace.from, pointMenace.cp);
    if (desired.mag() < 0.01) desired.set(-dir.y, dir.x);
    desired.setMag(this.maxSpeed);
    return p5.Vector.sub(desired, this.vel).limit(this.maxForce);
  }

  // Containment (Reynolds) : force qui ramène dans le rectangle
  boundaries(x, y, w, h) {
    const p = this.pos;
    const desired = new p5.Vector(
      p.x < x ? 1 : p.x > x + w ? -1 : 0,
      p.y < y ? 1 : p.y > y + h ? -1 : 0
    );
    if (desired.magSq() === 0) return desired;
    return desired.setMag(this.maxSpeed).sub(this.vel).limit(this.maxForce);
  }

  // Dossier 7 : boids
  separation(voisins, distance = this.r * 5) {
    const somme = new p5.Vector(0, 0);
    let count = 0;
    for (const v of voisins) {
      if (v === this) continue;
      const d = p5.Vector.dist(this.pos, v.pos);
      if (d > 0 && d < distance) {
        somme.add(p5.Vector.sub(this.pos, v.pos).div(d * d));
        count++;
      }
    }
    if (count === 0) return new p5.Vector(0, 0);
    somme.setMag(this.maxSpeed);
    return somme.sub(this.vel).limit(this.maxForce);
  }

  alignment(voisins) {
    const somme = new p5.Vector(0, 0);
    let count = 0;
    for (const v of voisins) {
      if (v === this) continue;
      somme.add(v.vel);
      count++;
    }
    if (count === 0) return new p5.Vector(0, 0);
    somme.setMag(this.maxSpeed);
    return somme.sub(this.vel).limit(this.maxForce);
  }

  cohesion(voisins) {
    const centre = new p5.Vector(0, 0);
    let count = 0;
    for (const v of voisins) {
      if (v === this) continue;
      centre.add(v.pos);
      count++;
    }
    if (count === 0) return new p5.Vector(0, 0);
    return this.seek(centre.div(count));
  }

  // ---------- UTILITAIRES ----------

  // Collision dure : on ressort le véhicule de tout obstacle qu'il traverse
  pushOutOf(obstacles) {
    for (const o of obstacles) {
      const d = o.distanceTo(this.pos.x, this.pos.y);
      if (o.contains(this.pos)) {
        // centre à l'intérieur : on sort par le côté le plus proche
        const sortie = o.exitVector(this.pos, this.r);
        this.pos.add(sortie);
      } else if (d < this.r) {
        const push = p5.Vector.sub(this.pos, o.closestPoint(this.pos)).setMag(this.r - d);
        this.pos.add(push);
      }
    }
  }

  drawVector(origin, v, scale, col) {
    push();
    stroke(col);
    strokeWeight(2);
    const end = p5.Vector.add(origin, p5.Vector.mult(v, scale));
    line(origin.x, origin.y, end.x, end.y);
    pop();
  }

  show() {
    push();
    fill(255);
    noStroke();
    circle(this.pos.x, this.pos.y, this.r * 2);
    pop();
  }
}
