// =============================================================
// SecurityPlan.js — défenses placées par le joueur, avec un budget
// =============================================================
class SecurityPlan {
  static COSTS = { garde: 3, camera: 2, laser: 1 };
  static SAFE_DIST = 130; // pas de garde collé au départ ni au butin
  static MIN_PATROL = 200; // longueur minimale d'une ronde

  constructor(museum) {
    this.museum = museum;
    this.budget = museum.level.budget;
    this.guards = museum.level.rondes.map((pts) => pts.map((p) => [...p]));
    this.cameras = []; // { x, y }
    this.lasers = []; // { a: [x, y], b: [x, y] }
  }

  get spent() {
    const C = SecurityPlan.COSTS;
    return this.guards.length * C.garde + this.cameras.length * C.camera + this.lasers.length * C.laser;
  }

  get remaining() {
    return this.budget - this.spent;
  }

  canPay(type) {
    return this.remaining >= SecurityPlan.COSTS[type];
  }

  // Case libre du musée (hors murs) ?
  isFree(x, y) {
    const { nav, w, h } = this.museum;
    return x > 0 && y > 0 && x < w && y < h && nav.isFree(floor(x / nav.cell), floor(y / nav.cell));
  }

  farFromGoals(x, y) {
    const { depart, butins } = this.museum.level;
    return [depart, ...butins].every(([a, b]) => dist(x, y, a, b) >= SecurityPlan.SAFE_DIST);
  }

  // Chaque méthode renvoie null si tout va bien, sinon le message d'erreur
  checkPatrolPoint(points, x, y) {
    if (!this.isFree(x, y)) return "Point trop près d'un mur";
    if (!this.farFromGoals(x, y)) return "Trop près de l'entrée ou du diamant";
    if (points.length && !this.clear(points[points.length - 1], [x, y])) return "Un mur coupe la ronde";
    return null;
  }

  clear(a, b) {
    const n = ceil(dist(...a, ...b) / 6);
    for (let i = 0; i <= n; i++) {
      if (!this.isFree(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n))) return false;
    }
    return true;
  }

  addGuard(points) {
    if (!this.canPay("garde")) return "Budget insuffisant";
    if (points.length < 2) return "Il faut au moins 2 points";
    if (!this.clear(points[points.length - 1], points[0])) return "Un mur coupe le retour de la ronde";
    let length = 0;
    points.forEach((p, i) => (length += dist(...p, ...points[(i + 1) % points.length])));
    if (length < SecurityPlan.MIN_PATROL) return "Ronde trop courte";
    this.guards.push(points);
    return null;
  }

  addCamera(x, y) {
    if (!this.canPay("camera")) return "Budget insuffisant";
    if (!this.isFree(x, y)) return "Place-la dans une zone libre";
    this.cameras.push({ x, y });
    return null;
  }

  // Le laser va de mur à mur, dans le sens le plus court
  laserAt(x, y) {
    const ray = new Ray(2000);
    const reach = (a) => ray.cast({ x, y }, a, this.museum.segments);
    const [e, s, o, n] = [0, HALF_PI, PI, -HALF_PI].map(reach);
    return e + o < s + n
      ? { a: [x - o, y], b: [x + e, y] }
      : { a: [x, y - n], b: [x, y + s] };
  }

  addLaser(x, y) {
    if (!this.canPay("laser")) return "Budget insuffisant";
    if (!this.isFree(x, y)) return "Place-le dans une zone libre";
    const l = this.laserAt(x, y);
    if (dist(...l.a, ...l.b) > 260) return "Passage trop large pour un laser";
    this.lasers.push(l);
    return null;
  }

  // Supprime la défense la plus proche du clic (moins de 18 px)
  removeAt(x, y) {
    const p = createVector(x, y);
    const toSeg = (a, b) => p5.Vector.dist(p, Vehicle.normalPoint(p, createVector(...a), createVector(...b)));
    const found = [];
    for (const g of this.guards) {
      const d = min(...g.map((pt, i) => toSeg(pt, g[(i + 1) % g.length])));
      found.push({ list: this.guards, item: g, d });
    }
    for (const c of this.cameras) found.push({ list: this.cameras, item: c, d: dist(x, y, c.x, c.y) });
    for (const l of this.lasers) found.push({ list: this.lasers, item: l, d: toSeg(l.a, l.b) });
    const best = found.sort((a, b) => a.d - b.d)[0];
    if (!best || best.d > 18) return "Rien à supprimer ici";
    best.list.splice(best.list.indexOf(best.item), 1);
    return null;
  }

  // Configuration de départ au hasard (positions des gardes, angle des caméras)
  randomStarts() {
    return {
      guards: this.guards.map((pts) => floor(random(pts.length))),
      cameras: this.cameras.map(() => random(TWO_PI)),
    };
  }

  signature() {
    return JSON.stringify([this.guards, this.cameras, this.lasers]);
  }
}
