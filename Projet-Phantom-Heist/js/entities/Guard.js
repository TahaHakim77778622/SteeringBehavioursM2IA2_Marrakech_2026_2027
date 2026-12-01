// =============================================================
// Guard.js — garde du musée
// Action selection : machine à états (ronde, alerte, poursuite, fouille)
// Steering         : follow, pursue, arrive, wander, avoid, separation
// Perception       : cône de vision fait de rayons (dossier 9)
// (Étape 2 : un réseau de neurones remplacera la machine à états.)
// =============================================================
class Guard extends Vehicle {
  // Réglages communs (équilibrage) ; l'étape « ADN » les fera évoluer
  static CONFIG = {
    fov: 90, // degrés
    viewDist: 260,
    patrolSpeed: 1.6,
    searchTime: 240, // durée de fouille (pas)
    chaseSpeed: 3, // un peu plus rapide que la voleuse (2.6)
    suspicionMin: 0.04, // montée de suspicion par pas (loin)
    suspicionMax: 0.08, // montée supplémentaire (tout près)
  };

  constructor(path, options = {}) {
    const C = { ...Guard.CONFIG, ...options };
    // point de départ sur la ronde : imposé (entraînement) ou au hasard
    const k = options.start ?? floor(random(path.points.length));
    const start = path.points[k];
    const next = path.points[(k + 1) % path.points.length];
    super(start.x, start.y, { maxSpeed: C.patrolSpeed, maxForce: 0.12, r: 9, mass: 1.2 });
    this.path = path;
    // Territoire : rectangle de la ronde agrandi de 60 px, borné à l'arène
    const xs = path.points.map((p) => p.x);
    const ys = path.points.map((p) => p.y);
    const x = max(0, min(...xs) - 60);
    const y = max(0, min(...ys) - 60);
    this.zone = {
      x,
      y,
      w: min(options.arenaW ?? Infinity, max(...xs) + 60) - x,
      h: min(options.arenaH ?? Infinity, max(...ys) + 60) - y,
    };
    this.vel = p5.Vector.sub(next, start).setMag(1);

    // Vision
    this.fov = radians(C.fov);
    this.viewDist = C.viewDist;
    this.suspicionMin = C.suspicionMin;
    this.suspicionMax = C.suspicionMax;
    this.nbRays = 13;
    this.rays = [];
    for (let i = 0; i < this.nbRays; i++) this.rays.push(new Ray(this.viewDist));

    // Vitesses selon l'état
    this.patrolSpeed = C.patrolSpeed;
    this.chaseSpeed = C.chaseSpeed;
    this.searchTime = C.searchTime;

    // État
    this.state = "RONDE"; // RONDE | ALERTE | POURSUITE | FOUILLE | ALARME | RETOUR
    this.suspicion = 0; // 0 -> 1
    this.lastSeen = null;
    this.searchTimer = 0;
    this.seesThief = false;
    this.heading = this.vel.heading();
  }

  // ---------- PERCEPTION ----------

  // Vrai si la voleuse est dans le cône ET non cachée par un mur
  canSee(thief, segments) {
    const toThief = p5.Vector.sub(thief.pos, this.pos);
    const d = toThief.mag();
    if (d > this.viewDist + thief.r) return false;
    let diff = toThief.heading() - this.heading;
    diff = atan2(sin(diff), cos(diff)); // ramène dans [-PI, PI]
    if (abs(diff) > this.fov / 2) return false;
    return !Ray.blocked(this.pos, thief.pos, segments);
  }

  castRays(segments) {
    const start = this.heading - this.fov / 2;
    const stepA = this.fov / (this.nbRays - 1);
    for (let i = 0; i < this.nbRays; i++) {
      this.rays[i].cast(this.pos, start + i * stepA, segments);
    }
  }

  // Vrai si p est dans le territoire du garde
  inTerritory(p) {
    const t = this.zone;
    return p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h;
  }

  // Revenir à sa ronde par un vrai chemin
  goBack(world) {
    this.route = world.museum.guardRoute(this.pos, this.path.nearestPoint(this.pos));
    this.state = this.route ? "RETOUR" : "RONDE";
  }

  // Appelé par une alarme : rejoindre le point signalé par un itinéraire A*
  answerAlarm(pos, museum) {
    if (this.state === "POURSUITE" || !this.inTerritory(pos)) return;
    this.lastSeen = pos.copy();
    this.route = museum.guardRoute(this.pos, pos);
    this.state = this.route ? "ALARME" : "FOUILLE";
    this.searchTimer = this.searchTime;
  }

  // ---------- CHOIX DE L'ACTION ----------
  decide(world) {
    const thief = world.thief;
    this.seesThief = this.canSee(thief, world.segments);

    if (this.seesThief) {
      // plus elle est proche, plus la suspicion monte vite
      const d = p5.Vector.dist(this.pos, thief.pos);
      this.suspicion += this.suspicionMin + this.suspicionMax * (1 - d / this.viewDist);
      this.lastSeen = thief.pos.copy();
    } else {
      this.suspicion -= this.state === "POURSUITE" ? 0.004 : 0.008;
    }
    this.suspicion = constrain(this.suspicion, 0, 1);

    const inside = this.inTerritory(thief.pos);
    if (this.state !== "POURSUITE" && this.seesThief && inside) {
      // vue dans son carré : poursuite immédiate
      this.state = "POURSUITE";
      this.route = null;
    } else if (this.state === "POURSUITE" && !inside) {
      // elle est sortie de son carré : il abandonne
      this.goBack(world);
    }
    if (this.state === "POURSUITE") {
      // tant qu'elle est dans le carré, il sait où elle est
      this.lastSeen = thief.pos.copy();
      this.suspicion = 1;
    } else if (!inside && ["RONDE", "ALERTE", "RETOUR"].includes(this.state)) {
      this.suspicion = 0;
      if (this.state === "ALERTE") this.goBack(world);
    }

    switch (this.state) {
      case "RONDE":
        if (this.suspicion > 0.05) this.state = "ALERTE";
        break;
      case "ALERTE":
        if (this.suspicion >= 1) this.state = "POURSUITE";
        else if (this.suspicion === 0) this.goBack(world);
        break;
      case "POURSUITE":
        // radio : une fois par seconde, les collègues proches sont prévenus
        if (this.seesThief && world.frames % 60 === 0) world.raiseAlarm(thief.pos);
        // itinéraire A* qui connaît les obstacles, recalculé régulièrement
        if (world.frames % 15 === 0 || !this.route) this.route = world.museum.guardRoute(this.pos, this.lastSeen);
        break;
      case "FOUILLE":
        this.searchTimer--;
        if (this.seesThief && this.suspicion > 0.5) this.state = "POURSUITE";
        else if (this.searchTimer <= 0) {
          // retour à la ronde par un vrai chemin, sans traverser les murs
          this.suspicion = 0;
          this.goBack(world);
        }
        break;
      case "ALARME":
        if (this.suspicion >= 1) this.state = "POURSUITE";
        else if (p5.Vector.dist(this.pos, this.lastSeen) < 35) this.state = "FOUILLE";
        break;
      case "RETOUR": {
        const end = this.route.points[this.route.points.length - 1];
        if (this.suspicion > 0.05) this.state = "ALERTE";
        else if (p5.Vector.dist(this.pos, end) < 25) this.state = "RONDE";
        break;
      }
    }
  }

  // ---------- STEERING ----------
  steer(world) {
    const thief = world.thief;
    const force = createVector(0, 0);
    // en chasse il vire plus court, sinon il tourne autour de la voleuse
    this.maxForce = this.state === "POURSUITE" ? 0.4 : 0.12;

    if (this.state === "RONDE") {
      this.maxSpeed = this.patrolSpeed;
      force.add(this.follow(this.path)); // dossier 5
    } else if (this.state === "ALARME" || this.state === "RETOUR") {
      this.maxSpeed = this.state === "ALARME" ? this.chaseSpeed : this.patrolSpeed;
      force.add(this.follow(this.route));
    } else if (this.state === "ALERTE") {
      // ralentit et se tourne vers le dernier endroit suspect
      this.maxSpeed = this.patrolSpeed * 0.5;
      force.add(this.seek(this.lastSeen).mult(0.6));
    } else if (this.state === "POURSUITE") {
      this.maxSpeed = this.chaseSpeed;
      const libre = this.seesThief && !world.walls.some((w) => {
        const p = Vehicle.normalPoint(w.pos, this.pos, thief.pos);
        return w.distanceTo(p.x, p.y) < this.r;
      });
      const near = p5.Vector.dist(this.pos, thief.pos) < 45;
      // tout près : arrive (dossier 3) sur la position anticipée, pour rester au contact
      if (libre && near) force.add(this.arrive(p5.Vector.mult(thief.vel, 8).add(thief.pos)));
      else if (libre) force.add(this.pursue(thief)); // dossier 2
      else if (this.route) force.add(this.follow(this.route)); // dossier 5
      else force.add(this.arrive(this.lastSeen)); // dossier 3
    } else if (this.state === "FOUILLE") {
      this.maxSpeed = this.patrolSpeed;
      const d = p5.Vector.dist(this.pos, this.lastSeen);
      if (d > 30) force.add(this.arrive(this.lastSeen));
      else force.add(this.wander()); // dossier 4
    }

    force.add(this.avoid(world.walls, 45).mult(2)); // dossier 6
    force.add(this.separation(world.guards, 40).mult(1.5)); // dossier 7
    // confinement dans le territoire (boundaries)
    const t = this.zone;
    force.add(this.boundaries(t.x, t.y, t.w, t.h).mult(2));
    force.limit(this.maxForce);
    this.applyForce(force);
  }

  step(world) {
    this.decide(world);
    this.steer(world);
    this.update();
    this.pushOutOf(world.walls);

    // le regard suit la vitesse, avec un peu d'inertie
    if (this.vel.mag() > 0.05) {
      let diff = this.vel.heading() - this.heading;
      diff = atan2(sin(diff), cos(diff));
      this.heading += diff * 0.15;
    }
    if (!world.headless) this.castRays(world.segments); // rayons = affichage du cône
  }

  // ---------- RENDU ----------
  coneColor() {
    if (this.state === "POURSUITE") return [255, 50, 80];
    if (this.state === "ALARME" || this.state === "ALERTE" || this.state === "FOUILLE") return [255, 160, 40];
    return [255, 240, 120];
  }

  showCone(debug) {
    const [r, g, b] = this.coneColor();
    push();
    stroke(255, 120);
    strokeWeight(1.5);
    fill(r, g, b, 85 + this.suspicion * 40);
    beginShape();
    vertex(this.pos.x, this.pos.y);
    for (const ray of this.rays) vertex(ray.hit.x, ray.hit.y);
    endShape(CLOSE);
    pop();
    if (debug) for (const ray of this.rays) ray.show(color(r, g, b, 120));
  }

  // Anneau d'état : jaune, orange, ou rouge qui pulse
  showRing(r, g, b) {
    const chasse = this.state === "POURSUITE";
    push();
    noFill();
    stroke(0, 150);
    strokeWeight(4);
    const d = this.r * 3.2 + (chasse ? 3 * sin(frameCount * 0.25) : 0);
    circle(this.pos.x, this.pos.y, d);
    stroke(r, g, b);
    strokeWeight(2);
    circle(this.pos.x, this.pos.y, d);
    pop();
  }

  // Garde du palais vu de dessus (unité u = r ; largeur ≈ 2,4 u)
  showBody(thief) {
    const u = this.r;
    const v = this.vel.mag();
    const pas = v > 0.1 ? sin(frameCount * (0.12 + v * 0.07)) : 0;
    const attaque =
      this.state === "POURSUITE" && thief && p5.Vector.dist(this.pos, thief.pos) < Heist.CAPTURE_DIST;
    push();
    translate(this.pos.x, this.pos.y);
    noStroke();
    for (let k = 3; k > 0; k--) {
      fill(0, 0, 0, 40);
      ellipse(2, 3, u * (1.9 + k * 0.25), u * (1.7 + k * 0.25)); // ombre douce
    }
    rotate(this.heading);
    // pieds
    fill(50, 30, 20);
    ellipse(pas * u * 0.5, -u * 0.4, u * 0.6, u * 0.35);
    ellipse(-pas * u * 0.5, u * 0.4, u * 0.6, u * 0.35);
    // uniforme crème, ceinture verte
    stroke(25, 18, 12);
    strokeWeight(1);
    fill("#f0e2c0");
    ellipse(0, 0, u * 1.3, u * 2.2);
    noFill();
    stroke("#1f7a5a");
    strokeWeight(2.5);
    line(-u * 0.4, -u * 0.75, -u * 0.4, u * 0.75);
    // mains : lanterne à gauche, khanjar à droite pendant l'attaque
    stroke(25, 18, 12);
    strokeWeight(1);
    fill("#c98f62");
    circle(u * (0.65 + pas * 0.2), -u * 0.7, u * 0.5);
    circle(u * (0.65 - pas * 0.2), u * 0.7, u * 0.5);
    noStroke();
    fill(255, 210, 110, 70);
    circle(u * 1.15, -u * 0.6, u * 1.4);
    fill(255, 235, 160);
    circle(u * 1.15, -u * 0.6, u * 0.45);
    if (attaque) {
      push();
      translate(u * 0.7, u * 0.6);
      rotate(sin(frameCount * 0.3) * 0.9); // balaie l'arc
      noFill();
      stroke(40);
      strokeWeight(3.5);
      arc(u * 0.6, 0, u * 1.4, u * 1.1, PI, TWO_PI);
      stroke(225, 230, 240);
      strokeWeight(2);
      arc(u * 0.6, 0, u * 1.4, u * 1.1, PI, TWO_PI);
      pop();
    }
    // tarbouche rouge et pompon noir
    stroke(25, 18, 12);
    strokeWeight(1);
    fill("#b3202a");
    circle(0, 0, u * 1.15);
    line(0, 0, -u * 0.5, pas * u * 0.15);
    fill(10);
    circle(0, 0, u * 0.25);
    circle(-u * 0.55, pas * u * 0.15, u * 0.35);
    pop();
  }

  show(debug, thief) {
    const [r, g, b] = this.coneColor();
    this.showRing(r, g, b);
    this.showBody(thief);

    // jauge de suspicion au-dessus de la tête
    if (this.suspicion > 0) {
      push();
      noStroke();
      fill(40);
      rect(this.pos.x - 12, this.pos.y - 20, 24, 4);
      fill(r, g, b);
      rect(this.pos.x - 12, this.pos.y - 20, 24 * this.suspicion, 4);
      if (this.state === "POURSUITE") {
        fill(255, 60, 90);
        textAlign(CENTER);
        textSize(14);
        textStyle(BOLD);
        text("!", this.pos.x, this.pos.y - 24);
      }
      pop();
    }

    if (debug) {
      const t = this.zone;
      push();
      noFill();
      stroke(r, g, b, 150);
      drawingContext.setLineDash([8, 8]);
      rect(t.x, t.y, t.w, t.h);
      drawingContext.setLineDash([]);
      pop();
      this.path.show(color(255, 240, 120, 90));
      this.drawVector(this.pos, this.vel, 15, color(0, 230, 255));
      if (this.lastSeen && this.state !== "RONDE") {
        push();
        noFill();
        stroke(255, 160, 40);
        circle(this.lastSeen.x, this.lastSeen.y, 14);
        pop();
      }
      if (this.wanderPoint && this.state === "FOUILLE") {
        push();
        noFill();
        stroke(255, 120);
        circle(this.wanderCentre.x, this.wanderCentre.y, this.wanderRadius * 2);
        pop();
      }
    }
  }
}
