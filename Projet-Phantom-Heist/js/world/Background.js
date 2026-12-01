
// =============================================================
// Background.js — décor : un palais marocain la nuit
// Couche fixe (dessinée une seule fois dans un buffer) :
//   kilims berbères, zellige du riad, textiles, portes bleues, voile
// Couches animées :
//   lueur bleue de la lune sur le riad, lanternes (fanous) qui
//   vacillent et projettent des étoiles, poussière dorée (wander),
//   lanternes qui virent au rouge pendant l'alarme.
// =============================================================
class Background {
  constructor(game) {
    const L = game.level;
    this.w = game.w;
    this.h = game.h;
    this.alarm = 0; // intensité lissée de l'alarme (0 → 1)
    this.riad = L.riad;
    this.lanterns = L.lanternes.map(([x, y]) => ({ x, y, phase: random(TWO_PI) }));
    this.layer = this.buildStaticLayer(game);
    // calque des obstacles : dessiné une fois, affiché au-dessus des cônes
    this.obstacleLayer = this.buildObstacleLayer(game);

    this.dust = [];
    for (let i = 0; i < 90; i++) this.dust.push(new DustMote(this.w, this.h));
  }

  // ---------- COUCHE FIXE ----------
  static C = {
    rouge: "#b8321f", bleu: "#2b4a9b", orange: "#e2742a", jaune: "#e8b730",
    creme: "#f0e2c0", majorelle: "#1e4fd8", vert: "#1f8a5b", pise: "#b87a45",
  };

  buildStaticLayer(game) {
    const C = Background.C;
    const L = game.level;
    const g = createGraphics(this.w, this.h);
    g.pixelDensity(2); // net même avec le zoom
    g.background(C.pise);

    // 1. Un grand kilim par salle : ailes ouest et est, galeries nord et sud
    const [rx, ry, rw, rh] = this.riad;
    const t = 20; // épaisseur des murs
    const x2 = rx + rw + t, side = rx - 2 * t, half = this.h / 2 - 30;
    const salles = L.salles ?? [
      [t, t, side, half],
      [t, this.h / 2 + 10, side, half],
      [x2, t, side, half],
      [x2, this.h / 2 + 10, side, half],
      [rx, t, rw, ry - 2 * t],
      [rx, ry + rh + t, rw, this.h - ry - rh - 2 * t],
    ];
    for (const s of salles) this.drawKilim(g, ...s);

    // 2. Riad, textiles du rempart nord et portes
    this.drawZellige(g);
    this.drawTextiles(g);
    for (const p of this.findDoors(game.walls)) this.drawDoor(g, p);

    // 3. Socle du diamant
    g.noFill();
    g.stroke(C.jaune);
    g.strokeWeight(2);
    for (const { pos: P } of game.loots) {
      Background.star(g, P.x, P.y, 34, 24, 8);
      g.circle(P.x, P.y, 40);
    }

    // 4. Ombres portées des murs (floutées)
    g.drawingContext.filter = "blur(8px)";
    g.noStroke();
    g.fill(0, 0, 0, 160);
    for (const o of game.walls) {
      if (o.type === "mur" || o.type === "vitrine") g.rect(o.x + 6, o.y + 8, o.w, o.h);
      else g.circle(o.pos.x + 6, o.pos.y + 8, o.r * 2.1);
    }
    g.drawingContext.filter = "none";

    // 5. Voile de nuit : le jeu reste lisible
    g.fill(0, 0, 0, 115);
    g.rect(0, 0, this.w, this.h);
    return g;
  }

  // Kilim : franges, bordure, bandes, zigzags, losanges emboîtés
  drawKilim(g, x, y, w, h) {
    const C = Background.C;
    const m = 12;
    g.push();
    // franges crème aux deux extrémités
    g.stroke(C.creme);
    g.strokeWeight(1.5);
    for (let fy = y + 5; fy < y + h - 4; fy += 5) {
      g.line(x + 2, fy, x + m, fy);
      g.line(x + w - m, fy, x + w - 2, fy);
    }
    x += m; y += 4; w -= 2 * m; h -= 8;
    g.drawingContext.save();
    g.drawingContext.beginPath();
    g.drawingContext.rect(x, y, w, h);
    g.drawingContext.clip();
    g.noStroke();
    g.fill(C.rouge);
    g.rect(x, y, w, h);

    // bandes horizontales, séparées par des zigzags
    const bandes = [C.bleu, C.rouge, C.orange, C.rouge, C.jaune, C.rouge, C.creme, C.rouge];
    const n = max(5, round(h / 24)), bh = h / n;
    for (let k = 0; k < n; k++) {
      g.noStroke();
      g.fill(bandes[k % bandes.length]);
      g.rect(x, y + k * bh, w, bh + 1);
      g.noFill();
      g.stroke(k % 2 ? C.creme : C.jaune);
      g.strokeWeight(2.5);
      g.beginShape();
      for (let zx = x, up = 0; zx <= x + w + 12; zx += 12, up ^= 1) g.vertex(zx, y + k * bh + (up ? 4 : -4));
      g.endShape();
    }

    // grands losanges emboîtés au centre
    const nb = max(1, floor(w / 190)), cy = y + h / 2;
    const teintes = [C.rouge, C.creme, C.bleu, C.jaune, C.rouge, C.creme];
    g.noStroke();
    for (let k = 0; k < nb; k++) {
      const cx = x + (w * (k + 0.5)) / nb;
      teintes.forEach((c, i) => {
        const f = 1 - i / teintes.length;
        const a = (w / nb) * 0.46 * f, b = h * 0.4 * f;
        g.fill(c);
        g.quad(cx, cy - b, cx + a, cy, cx, cy + b, cx - a, cy);
      });
    }

    // bordure : triangles alternés
    g.fill(C.bleu);
    for (const r of [[x, y, w, 14], [x, y + h - 14, w, 14], [x, y, 14, h], [x + w - 14, y, 14, h]]) g.rect(...r);
    for (let k = 0, bx = x; bx < x + w; bx += 14, k++) {
      g.fill([C.jaune, C.creme, C.orange][k % 3]);
      g.triangle(bx, y + 13, bx + 7, y + 2, bx + 14, y + 13);
      g.triangle(bx, y + h - 13, bx + 7, y + h - 2, bx + 14, y + h - 13);
    }
    for (let k = 0, by = y + 14; by < y + h - 14; by += 14, k++) {
      g.fill([C.jaune, C.creme, C.orange][k % 3]);
      g.triangle(x + 13, by, x + 2, by + 7, x + 13, by + 14);
      g.triangle(x + w - 13, by, x + w - 2, by + 7, x + w - 13, by + 14);
    }
    g.drawingContext.restore();
    g.pop();
  }

  // Riad : zellige en étoiles à 8 branches
  drawZellige(g) {
    const C = Background.C;
    const [rx, ry, rw, rh] = this.riad;
    const T = 40;
    g.noStroke();
    g.fill("#f2f2ea");
    g.rect(rx, ry, rw, rh);
    for (let y = ry + T / 2; y < ry + rh; y += T) {
      for (let x = rx + T / 2; x < rx + rw; x += T) {
        const i = round((x - rx + y - ry) / T) % 2;
        g.fill(i ? C.majorelle : C.vert);
        Background.star(g, x, y, T * 0.5, T * 0.34, 8);
        g.fill("#f2f2ea");
        Background.star(g, x, y, T * 0.24, T * 0.15, 8);
        g.fill(i ? C.vert : C.majorelle);
        g.circle(x, y, 6);
      }
    }
    g.noFill();
    g.stroke(C.majorelle);
    g.strokeWeight(8);
    g.rect(rx + 4, ry + 4, rw - 8, rh - 8);
  }

  // Rangée de textiles suspendus le long du rempart nord
  drawTextiles(g) {
    const C = Background.C;
    const tons = [C.rouge, C.jaune, C.bleu, C.creme, C.orange, C.vert, C.majorelle];
    g.noStroke();
    for (let x = 28, k = 0; x + 44 < this.w - 20; x += 52, k++) {
      const long = 30 + (k % 3) * 5;
      for (let b = 0; b < 6; b++) {
        g.fill(tons[(k * 2 + b) % tons.length]);
        g.rect(x + b * 7.5, 20, 7.5, long);
      }
      g.fill(60, 35, 20);
      g.rect(x - 4, 20, 52, 3); // perche
    }
  }

  // Portes = espaces entre deux murs alignés
  findDoors(walls) {
    const doors = [];
    const M = walls.filter((w) => w.type === "mur");
    for (const a of M) {
      for (const b of M) {
        if (a.x === b.x && a.w === b.w && a.h > a.w) {
          const gap = b.y - (a.y + a.h);
          if (gap > 60 && gap < 220) doors.push({ x: a.x, y: a.y + a.h, w: a.w, h: gap });
        }
        if (a.y === b.y && a.h === b.h && a.w > a.h) {
          const gap = b.x - (a.x + a.w);
          if (gap > 60 && gap < 220) doors.push({ x: a.x + a.w, y: a.y, w: gap, h: a.h });
        }
      }
    }
    return doors;
  }

  // Seuil crème et arc bleu majorelle dessinés au sol
  drawDoor(g, d) {
    const C = Background.C;
    const long = max(d.w, d.h);
    g.push();
    g.translate(d.x + d.w / 2, d.y + d.h / 2);
    if (d.h > d.w) g.rotate(HALF_PI);
    g.noStroke();
    g.fill(C.creme);
    g.rect(-long / 2, -10, long, 20);
    g.noFill();
    g.stroke(C.majorelle);
    g.strokeWeight(7);
    g.arc(0, -10, long - 8, 64, PI, TWO_PI);
    g.arc(0, 10, long - 8, 64, 0, PI);
    g.stroke(C.creme);
    g.strokeWeight(1.5);
    g.arc(0, -10, long - 20, 54, PI, TWO_PI);
    g.arc(0, 10, long - 20, 54, 0, PI);
    g.pop();
  }

  // Calque des obstacles : pisé ocre, coffres, voile, puis colonnes et fontaine
  buildObstacleLayer(game) {
    const g = createGraphics(this.w, this.h);
    g.pixelDensity(2); // net même avec le zoom
    for (const o of game.walls) {
      if (o.type === "mur") this.drawPise(g, o);
      else if (o.type === "vitrine") o.show(g);
    }
    // encadrements bleus : extrémités des murs, de chaque côté des portes
    g.noStroke();
    g.fill(Background.C.majorelle);
    for (const d of this.findDoors(game.walls)) {
      if (d.h > d.w) {
        g.rect(d.x, d.y - 12, d.w, 12);
        g.rect(d.x, d.y + d.h, d.w, 12);
      } else {
        g.rect(d.x - 12, d.y, 12, d.h);
        g.rect(d.x + d.w, d.y, 12, d.h);
      }
    }
    g.drawingContext.globalCompositeOperation = "source-atop";
    g.fill(0, 0, 0, 115);
    g.rect(0, 0, this.w, this.h);
    g.drawingContext.globalCompositeOperation = "source-over";
    for (const o of game.walls) if (o instanceof Pillar) o.show(g);
    return g;
  }

  // Mur en pisé : terre ocre, grains et arêtes claires
  drawPise(g, o) {
    g.noStroke();
    g.fill("#d9914f");
    g.rect(o.x, o.y, o.w, o.h);
    for (let k = 0; k < (o.w * o.h) / 60; k++) {
      g.fill(random() < 0.5 ? color(160, 95, 45, 130) : color(245, 190, 120, 110));
      g.rect(o.x + random(o.w - 3), o.y + random(o.h - 2), 3, 2);
    }
    g.noFill();
    g.stroke("#ffd9a0");
    g.strokeWeight(2);
    g.rect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
  }

  // Étoile à n branches dessinée dans un buffer
  static star(g, x, y, r1, r2, n, plein = true) {
    g.beginShape();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TWO_PI - HALF_PI;
      const r = i % 2 === 0 ? r1 : r2;
      g.vertex(x + r * cos(a), y + r * sin(a));
    }
    g.endShape(CLOSE);
  }

  // Libère les calques (changement de niveau)
  remove() {
    this.layer.remove();
    this.obstacleLayer.remove();
  }

  // ---------- ANIMATION ----------
  // Appelé une fois par image (pas par pas de simulation)
  update(game) {
    const cible = game.alertLevel && game.state === "JEU" ? 1 : 0;
    this.alarm = lerp(this.alarm, cible, 0.05);
    for (const d of this.dust) d.step();
  }

  // Lumière des lanternes au point p (pour la poussière dorée)
  lightAt(p) {
    let best = 0;
    for (const l of this.lanterns) {
      best = max(best, constrain(1 - dist(p.x, p.y, l.x, l.y) / 110, 0, 1));
    }
    return best;
  }

  // Couleur des lanternes : ambre, qui vire au rouge avec l'alarme
  lanternRGB() {
    const a = this.alarm;
    return `${floor(lerp(255, 255, a))},${floor(lerp(170, 45, a))},${floor(lerp(80, 60, a))}`;
  }

  // Lanterne : halo chaud + motif d'étoiles projeté au sol + flamme
  showLantern(l) {
    const ctx = drawingContext;
    const flicker = 0.85 + 0.1 * sin(frameCount * 0.13 + l.phase) + random(-0.04, 0.04);
    const rgb = this.lanternRGB();
    const R = 120;

    const grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, R);
    grad.addColorStop(0, `rgba(${rgb},${0.32 * flicker})`);
    grad.addColorStop(0.5, `rgba(${rgb},${0.1 * flicker})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(l.x - R, l.y - R, R * 2, R * 2);

    // étoiles projetées par la lanterne ajourée (tournent très lentement)
    push();
    translate(l.x, l.y);
    rotate(frameCount * 0.002 + l.phase);
    noStroke();
    fill(`rgba(${rgb},${0.16 * flicker})`);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TWO_PI;
      const d = 55;
      Pillar.star(d * cos(a), d * sin(a), 7, 3.5, 8);
    }
    pop();

    // la lanterne elle-même
    push();
    drawingContext.shadowBlur = 18;
    drawingContext.shadowColor = `rgb(${rgb})`;
    fill(`rgba(${rgb},0.95)`);
    stroke(120, 80, 30);
    strokeWeight(1);
    Pillar.star(l.x, l.y, 7, 5, 8);
    pop();
  }

  // Halo coloré simple
  showGlow(x, y, r, rgb, a) {
    const ctx = drawingContext;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},${a})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Murs, coffres, colonnes et fontaine (+ eau animée)
  showObstacles(game) {
    image(this.obstacleLayer, 0, 0);
    for (const o of game.walls) if (o.showWater) o.showWater();
  }

  show(game) {
    image(this.layer, 0, 0);

    // clair de lune sur le riad (cour à ciel ouvert)
    const [rx, ry, rw, rh] = this.riad;
    const respire = 0.8 + 0.2 * sin(millis() * 0.0005);
    this.showGlow(rx + rw / 2, ry + rh / 2, rw * 0.6, "110,150,255", 0.14 * respire);

    for (const l of this.lanterns) this.showLantern(l);

    // socle du diamant : doré tant qu'il est là, rouge une fois volé
    for (const { pos: P, taken } of game.loots) {
      if (!taken) this.showGlow(P.x, P.y, 90, "255,210,80", 0.3);
      else this.showGlow(P.x, P.y, 70, "255,40,70", 0.2 + 0.15 * sin(frameCount * 0.2));

    }

    // sorties
    for (const E of game.exits) this.showGlow(E.x, E.y, 75, "120,255,120", game.thief.hasLoot ? 0.25 : 0.08);

    // poussière dorée, visible près des lanternes
    for (const d of this.dust) d.show(this.lightAt(d.pos));

    // alarme : lueur rouge qui pulse sur les bords
    if (this.alarm > 0.02) {
      const ctx = drawingContext;
      const pulse = 0.5 + 0.5 * sin(frameCount * 0.25);
      const grad = ctx.createRadialGradient(
        this.w / 2, this.h / 2, this.h * 0.35,
        this.w / 2, this.h / 2, this.w * 0.62
      );
      grad.addColorStop(0, "rgba(255,30,60,0)");
      grad.addColorStop(1, `rgba(255,30,60,${0.3 * this.alarm * pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }
}
