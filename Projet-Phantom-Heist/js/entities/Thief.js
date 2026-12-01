// =============================================================
// Thief.js — la voleuse, autonome ou pilotée (controlledByPlayer)
// Action selection : INFILTRATION (vers le butin), RETOUR (vers la
//                    sortie), PRUDENCE (un garde est proche), FUITE
//                    (un garde la poursuit)
// Steering         : follow d'un itinéraire A* (dossier 5),
//                    evade des gardes (dossier 2), arrive (dossier 3),
//                    avoid (dossier 6), wander si bloquée (dossier 4)
// Perception       : vision à 360° avec ligne de vue (Ray.blocked)
// Les réglages de « genes » sont appris par évolution (ThiefDNA).
// =============================================================
class Thief extends Vehicle {
  static SPEED = 3.2; // vitesse maximale

  constructor(x, y, genes = Thief.defaultGenes(), controlledByPlayer = false) {
    super(x, y, { maxSpeed: Thief.SPEED, maxForce: 0.3, r: 7 });
    this.genes = genes;
    this.controlledByPlayer = controlledByPlayer; // souris
    this.mouse = createVector(x, y);
    this.slowRadius = 30;
    this.perception = 150;
    this.hasLoot = false;
    this.state = "INFILTRATION";
    this.route = null;
    this.replanTimer = 0;
    this.threat = null;
    this.sprinting = false; // touche S maintenue
    this.energy = Thief.SPRINT.frames; // jauge de sprint, en pas
    this.sprintLock = 0; // pas de blocage restants (jauge vidée)
    this.trail = [];
    this.stuckTimer = 0;
    this.lastPos = this.pos.copy();
  }

  // Comportement de départ, avant tout apprentissage
  static defaultGenes() {
    return {
      aversion: 1.0, // peur des cônes dans le calcul d'itinéraire
      evadeWeight: 1.6, // force de fuite quand un garde est visible
      panicDist: 110, // distance à partir de laquelle un garde inquiète
      speedCalm: 0.75, // fraction de maxSpeed quand tout va bien (discrétion)
    };
  }

  // ---------- SPRINT ----------
  static SPRINT = { boost: 1.6, frames: 240, recharge: 600 };

  get isSprinting() {
    return this.sprinting && this.sprintLock === 0 && this.energy > 0;
  }

  // Vide la jauge, la recharge (pleine en 10 s) ou attend la fin du blocage
  updateSprint() {
    const S = Thief.SPRINT;
    if (this.sprintLock > 0) {
      if (--this.sprintLock === 0) this.energy = S.frames;
    } else if (this.isSprinting) {
      if (--this.energy <= 0) {
        this.energy = 0;
        this.sprintLock = S.recharge;
      }
    } else this.energy = min(S.frames, this.energy + S.frames / S.recharge);
  }

  get topSpeed() {
    return Thief.SPEED * (this.speedFactor ?? 1) * (this.isSprinting ? Thief.SPRINT.boost : 1);
  }

  // ---------- PERCEPTION ----------
  visibleGuards(world) {
    return world.guards.filter(
      (g) =>
        p5.Vector.dist(this.pos, g.pos) < this.perception &&
        !Ray.blocked(this.pos, g.pos, world.segments)
    );
  }

  // ---------- CHOIX DE L'ACTION ----------
  decide(world) {
    if (this.controlledByPlayer) {
      this.state = "JOUEUR"; // le choix revient au joueur
      return;
    }
    this.goal = world.target ? world.target.pos : world.exit;

    const vus = this.visibleGuards(world);
    this.threat = null;
    let best = Infinity;
    for (const g of vus) {
      const d = p5.Vector.dist(this.pos, g.pos);
      if (d < best) {
        best = d;
        this.threat = g;
      }
    }
    const poursuivie = world.guards.some((g) => g.state === "POURSUITE");

    const ancien = this.state;
    if (poursuivie) this.state = "FUITE";
    else if (this.threat && best < this.genes.panicDist) this.state = "PRUDENCE";
    else this.state = this.hasLoot ? "RETOUR" : "INFILTRATION";

    this.sprinting = this.wantsSprint(world);

    // Bloquée ? (presque immobile pendant 1 s)
    if (p5.Vector.dist(this.pos, this.lastPos) < 0.4) this.stuckTimer++;
    else this.stuckTimer = 0;
    this.lastPos = this.pos.copy();

    // Recalcul de l'itinéraire : régulièrement, plus souvent en danger
    this.replanTimer--;
    if (this.replanTimer <= 0 || ancien !== this.state || this.stuckTimer > 60 || !this.route) {
      this.replan(world);
    }
  }

  replan(world) {
    if (!world.target) {
      world.exit = world.safestExit();
      this.goal = world.exit;
    }
    const peur = this.state === "FUITE" ? 2.5 : this.state === "PRUDENCE" ? 1.5 : 1;
    world.nav.updateDanger([...world.guards, ...world.cameras], this.genes.aversion * peur, world.segments, world.lasers);
    const pts = world.nav.findPath(this.pos, this.goal);
    this.route = pts && pts.length > 1 ? new Path(pts, false) : null;
    this.replanTimer = this.state === "INFILTRATION" || this.state === "RETOUR" ? 40 : 12;
    if (this.stuckTimer > 60) this.stuckTimer = 0;
  }

  // ---------- STEERING ----------
  // Analyse de la situation (voleuse autonome) : faut-il sprinter ?
  // - tenue par un garde : oui, c'est l'arrestation sinon ;
  // - poursuivant tout près : oui, si la jauge garde une réserve ;
  // - déjà en sprint : continuer jusqu'à avoir semé le garde.
  wantsSprint(world) {
    if (world.held) return true;
    let near = Infinity;
    for (const g of world.guards) {
      if (g.state === "POURSUITE") near = min(near, p5.Vector.dist(this.pos, g.pos));
    }
    if (this.sprinting) return near < 120;
    return near < 60 && this.energy > Thief.SPRINT.frames / 2;
  }

  // Pilotage à la souris : arrive (dossier 3) + avoid (dossier 6)
  steerToMouse(world) {
    this.maxSpeed = this.topSpeed;
    const force = this.arrive(this.mouse);
    force.add(this.avoid(world.walls, 12).mult(0.5)).limit(this.maxForce);
    this.applyForce(force);
  }

  steer(world) {
    if (this.controlledByPlayer) {
      this.steerToMouse(world);
      return;
    }
    const force = createVector(0, 0);
    const calme = this.state === "INFILTRATION" || this.state === "RETOUR";
    this.maxSpeed = calme ? this.topSpeed * this.genes.speedCalm : this.topSpeed;

    // 1. suivre l'itinéraire, puis arriver sur l'objectif
    const dGoal = p5.Vector.dist(this.pos, this.goal);
    if (dGoal < 40 || !this.route) force.add(this.arrive(this.goal));
    else force.add(this.follow(this.route));

    // 2. fuir le garde le plus proche (plus il est près, plus c'est fort)
    if (this.threat) {
      const d = p5.Vector.dist(this.pos, this.threat.pos);
      const w = this.genes.evadeWeight * (1 - d / this.perception);
      force.add(this.evade(this.threat).mult(max(0, w)));
    }

    // 3. ne pas rentrer dans les murs ; secouer si bloquée
    force.add(this.avoid(world.walls, 25).mult(1.5));
    if (this.stuckTimer > 30) force.add(this.wander());

    force.limit(this.maxForce);
    this.applyForce(force);
  }

  step(world) {
    this.decide(world);
    this.steer(world);
    // un garde la tient : ralentie, sauf si elle sprinte pour s'échapper
    if (world.capture > 0 && world.held && !this.isSprinting) this.maxSpeed *= Heist.HELD_SLOW;
    this.update();
    this.pushOutOf(world.walls);

    this.trail.push(this.pos.copy());
    while (this.trail.length > (this.isSprinting ? 40 : 12)) this.trail.shift();
    this.updateSprint();
  }

  // ---------- RENDU ----------
  show(debug) {
    if (debug) {
      push();
      noFill();
      stroke(200, 110, 255, 60);
      circle(this.pos.x, this.pos.y, this.perception * 2);
      if (this.route) {
        stroke(200, 110, 255, 160);
        strokeWeight(2);
        beginShape();
        for (const p of this.route.points) vertex(p.x, p.y);
        endShape();
      }
      if (this.threat) {
        stroke(255, 60, 90);
        line(this.pos.x, this.pos.y, this.threat.pos.x, this.threat.pos.y);
      }
      noStroke();
      fill(220, 180, 255);
      textSize(10);
      textAlign(CENTER);
      text(this.state, this.pos.x, this.pos.y + this.r + 14);
      pop();
    }

    push();
    const sprint = this.isSprinting;
    if (sprint) this.showSprintTrail();
    this.showBody(sprint);
    pop();
  }

  // Traînée cyan : uniquement pendant le sprint
  showSprintTrail() {
    noFill();
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      const k = i / this.trail.length;
      stroke(0, 230, 255, 50 * k);
      strokeWeight(this.r * 2.6 * k);
      line(a.x, a.y, b.x, b.y);
      stroke(0, 230, 255, 200 * k);
      strokeWeight(this.r * 0.8 * k);
      line(a.x, a.y, b.x, b.y);
    }
  }

  // Voleuse vue de dessus (rendu seul : r ne change pas)
  showBody(sprint) {
    const u = this.r * 1.3; // largeur totale ≈ 2,6 r
    const v = this.vel.mag();
    if (v > 0.1) this.lookAngle = this.vel.heading();
    const pas = v > 0.1 ? sin(frameCount * (0.12 + v * 0.07)) : 0;
    const vent = sprint ? sin(frameCount * 0.5) * u * 0.3 : 0;
    translate(this.pos.x, this.pos.y);
    noStroke();
    for (let k = 3; k > 0; k--) {
      fill(0, 0, 0, 45);
      ellipse(2, 4, u * (2 + k * 0.3), u * (1.7 + k * 0.3)); // ombre douce
    }
    rotate(this.lookAngle ?? 0);
    stroke(8, 8, 20);
    strokeWeight(1.2);
    // pieds
    fill("#8a5a30");
    ellipse(pas * u * 0.8, -u * 0.4, u * 0.7, u * 0.4);
    ellipse(-pas * u * 0.8, u * 0.4, u * 0.7, u * 0.4);
    // djellaba en goutte : large aux épaules, pointe derrière
    fill("#1b1f4a");
    beginShape();
    vertex(u * 0.6, 0);
    bezierVertex(u * 0.6, -u * 1.2, -u * 0.5, -u * 1.1, -u * 1.7, vent);
    bezierVertex(-u * 0.5, u * 1.1, u * 0.6, u * 1.2, u * 0.6, 0);
    endShape(CLOSE);
    // épaules et mains
    fill("#2c3275");
    ellipse(u * (0.1 + pas * 0.18), -u * 0.75, u * 0.8, u * 0.55);
    ellipse(u * (0.1 - pas * 0.18), u * 0.75, u * 0.8, u * 0.55);
    fill("#c98f62");
    circle(u * (0.55 + pas * 0.25), -u * 0.75, u * 0.4);
    circle(u * (0.55 - pas * 0.25), u * 0.75, u * 0.4);
    // sac en cuir, lueur dorée avec le butin
    if (this.hasLoot) {
      noStroke();
      fill(255, 210, 60, 70);
      circle(-u * 0.7, u * 0.35, u * 1.8);
      stroke(8, 8, 20);
      drawingContext.shadowBlur = 14;
      drawingContext.shadowColor = "#ffd23c";
    }
    fill(this.hasLoot ? "#ffd23c" : "#a8693a");
    rect(-u * 1.05, u * 0.1, u * 0.7, u * 0.55, 2);
    drawingContext.shadowBlur = 0;
    // capuche pointue : contour sombre, puis liseré violet
    for (const [col, e] of [["#080814", 4], ["#be5aff", 1.8]]) {
      stroke(col);
      strokeWeight(e);
      fill("#1b1f4a");
      beginShape();
      vertex(u * 1.35, 0);
      vertex(u * 0.35, -u * 0.6);
      vertex(-u * 0.5, vent);
      vertex(u * 0.35, u * 0.6);
      endShape(CLOSE);
    }
    noStroke();
    fill("#c98f62");
    ellipse(u * 0.6, 0, u * 0.35, u * 0.45); // visage
  }
}
