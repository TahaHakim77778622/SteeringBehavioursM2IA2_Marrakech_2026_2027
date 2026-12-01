
// =============================================================
// NavGrid.js — grille de navigation de la voleuse
// Calcule un itinéraire (A*) dans le musée en évitant les murs ET
// les zones dangereuses (cônes des gardes). L'itinéraire obtenu est
// un Path ouvert, suivi ensuite avec Vehicle.follow (dossier 5).
// =============================================================
class NavGrid {
  constructor(w, h, walls, clearance, cellSize = 20) {
    this.cell = cellSize;
    this.cols = ceil(w / cellSize);
    this.rows = ceil(h / cellSize);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.danger = new Float32Array(this.cols * this.rows);

    // Une case est bloquée si son centre est trop près d'un mur
    for (let j = 0; j < this.rows; j++) {
      for (let i = 0; i < this.cols; i++) {
        const c = this.center(i, j);
        for (const wall of walls) {
          if (wall.contains(c) || p5.Vector.dist(c, wall.closestPoint(c)) < clearance) {
            this.blocked[j * this.cols + i] = 1;
            break;
          }
        }
      }
    }
  }

  center(i, j) {
    return createVector((i + 0.5) * this.cell, (j + 0.5) * this.cell);
  }

  cellOf(p) {
    return [
      constrain(floor(p.x / this.cell), 0, this.cols - 1),
      constrain(floor(p.y / this.cell), 0, this.rows - 1),
    ];
  }

  isFree(i, j) {
    return i >= 0 && j >= 0 && i < this.cols && j < this.rows && !this.blocked[j * this.cols + i];
  }

  // Case libre la plus proche (si la voleuse frôle un mur)
  nearestFree(i, j) {
    if (this.isFree(i, j)) return [i, j];
    for (let r = 1; r < 6; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (this.isFree(i + di, j + dj)) return [i + di, j + dj];
        }
      }
    }
    return [i, j];
  }

  // Carte de danger : coût élevé dans le cône (et autour) de chaque garde.
  // aversion = combien la voleuse craint le danger (deviendra un gène).
  updateDanger(guards, aversion, segments, lasers = []) {
    const cost = (this.costs ??= new Float64Array(this.cols * this.rows));
    cost.fill(0);
    const C = this.cell;
    for (const l of lasers) {
      for (let k = 0; k < cost.length; k++) {
        const c = { x: ((k % this.cols) + 0.5) * C, y: (Math.floor(k / this.cols) + 0.5) * C };
        const n = Vehicle.normalPoint(c, l.a, l.b);
        if (Math.hypot(n.x - c.x, n.y - c.y) < C * 0.8) cost[k] += 15;
      }
    }
    for (const g of guards) {
      const R = Math.max(g.viewDist, 45);
      const { x, y } = g.pos;
      // seulement les murs et les cases à portée du garde
      const near = segments.filter(([a, b]) =>
        !((a.x < x - R && b.x < x - R) || (a.x > x + R && b.x > x + R) ||
          (a.y < y - R && b.y < y - R) || (a.y > y + R && b.y > y + R)));
      const i0 = Math.max(0, Math.floor((x - R) / C)), i1 = Math.min(this.cols - 1, Math.floor((x + R) / C));
      const j0 = Math.max(0, Math.floor((y - R) / C)), j1 = Math.min(this.rows - 1, Math.floor((y + R) / C));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = j * this.cols + i;
          if (this.blocked[k]) continue; // jamais parcourue
          const c = { x: (i + 0.5) * C, y: (j + 0.5) * C };
          const dx = c.x - x, dy = c.y - y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < (g.keepOut ?? 45)) cost[k] += 30; // trop près du garde
          if (d >= g.viewDist) continue;
          let diff = Math.atan2(dy, dx) - g.heading;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          // dans le cône ET visible (pas caché derrière un mur)
          if (Math.abs(diff) < g.fov / 2 + 0.25 && !Ray.blocked(g.pos, c, near)) {
            cost[k] += 40 * (1 - d / g.viewDist);
          }
        }
      }
    }
    for (let k = 0; k < cost.length; k++) this.danger[k] = cost[k] * aversion;
  }

  // A* sur 8 voisins (sans couper les coins)
  findPath(from, to) {
    const [si, sj] = this.nearestFree(...this.cellOf(from));
    const [gi, gj] = this.nearestFree(...this.cellOf(to));
    const N = this.cols * this.rows;
    const start = sj * this.cols + si;
    const goal = gj * this.cols + gi;
    const g = new Float32Array(N).fill(Infinity);
    const parent = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const h = (k) => Math.hypot((k % this.cols) - gi, Math.floor(k / this.cols) - gj);
    const f = new Float32Array(N).fill(Infinity);
    g[start] = 0;
    f[start] = h(start);
    // file de priorité (tas binaire) : on sort toujours la case de plus petit f
    const open = new NavGrid.Heap(f);
    open.push(start);

    while (open.size) {
      const cur = open.pop();
      if (cur === goal) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const ci = cur % this.cols;
      const cj = floor(cur / this.cols);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di, nj = cj + dj;
          if (!this.isFree(ni, nj)) continue;
          if (di && dj && (!this.isFree(ci + di, cj) || !this.isFree(ci, cj + dj))) continue;
          const nk = nj * this.cols + ni;
          if (closed[nk]) continue;
          const step = di && dj ? 1.414 : 1;
          const cost = g[cur] + step * (1 + this.danger[nk]);
          if (cost < g[nk]) {
            g[nk] = cost;
            f[nk] = cost + h(nk);
            parent[nk] = cur;
            open.push(nk); // les doublons périmés sont ignorés grâce à closed
          }
        }
      }
    }
    if (parent[goal] === -1 && goal !== start) return null;

    // reconstruction
    const cells = [];
    for (let k = goal; k !== -1; k = parent[k]) cells.push(k);
    cells.reverse();
    const pts = cells.map((k) => this.center(k % this.cols, floor(k / this.cols)));
    pts[pts.length - 1] = to.copy();
    return this.smooth([from.copy(), ...pts]);
  }

  // Lissage : on saute les points intermédiaires tant que la ligne reste libre
  // et sans danger (« string pulling »)
  smooth(pts) {
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.clearLine(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  clearLine(a, b) {
    const d = p5.Vector.dist(a, b);
    const n = ceil(d / (this.cell / 3));
    for (let s = 1; s < n; s++) {
      const t = s / n;
      const i = Math.floor((a.x + (b.x - a.x) * t) / this.cell);
      const j = Math.floor((a.y + (b.y - a.y) * t) / this.cell);
      if (!this.isFree(i, j) || this.danger[j * this.cols + i] > 2) return false;
    }
    return true;
  }

  // Tas binaire minimal (indices de cases, triés par la valeur prio[k])
  static Heap = class {
    constructor(prio) {
      this.prio = prio;
      this.a = [];
      this.prioSnap = [];
    }
    get size() {
      return this.a.length;
    }
    push(k) {
      const a = this.a, p = this.prioSnap;
      a.push(k);
      p.push(this.prio[k]);
      let i = a.length - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (p[up] <= p[i]) break;
        [a[up], a[i]] = [a[i], a[up]];
        [p[up], p[i]] = [p[i], p[up]];
        i = up;
      }
    }
    pop() {
      const a = this.a, p = this.prioSnap;
      const top = a[0];
      const lastK = a.pop(), lastP = p.pop();
      if (a.length) {
        a[0] = lastK;
        p[0] = lastP;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && p[l] < p[m]) m = l;
          if (r < a.length && p[r] < p[m]) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]];
          [p[m], p[i]] = [p[i], p[m]];
          i = m;
        }
      }
      return top;
    }
  };

  // Debug : cases bloquées et carte de danger
  show() {
    push();
    noStroke();
    for (let j = 0; j < this.rows; j++) {
      for (let i = 0; i < this.cols; i++) {
        const k = j * this.cols + i;
        if (this.blocked[k]) {
          fill(90, 110, 255, 18);
          rect(i * this.cell, j * this.cell, this.cell, this.cell);
        } else if (this.danger[k] > 0) {
          fill(255, 60, 90, min(90, this.danger[k] * 3));
          rect(i * this.cell, j * this.cell, this.cell, this.cell);
        }
      }
    }
    pop();
  }
}
