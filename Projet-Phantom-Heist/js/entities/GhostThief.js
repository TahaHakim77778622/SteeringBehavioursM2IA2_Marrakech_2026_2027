// =============================================================
// GhostThief.js — fantôme : rejoue un trajet enregistré du joueur
// (une position tous les GHOST_STEP pas) pour entraîner les gardes
// =============================================================
class GhostThief extends Thief {
  static GHOST_STEP = 10;

  constructor(track) {
    super(track[0].x, track[0].y);
    this.track = track;
    this.frame = 0;
  }

  get done() {
    return this.frame >= (this.track.length - 1) * GhostThief.GHOST_STEP;
  }

  step() {
    this.frame++;
    const k = this.frame / GhostThief.GHOST_STEP;
    const i = min(floor(k), this.track.length - 2);
    const next = p5.Vector.lerp(this.track[i], this.track[i + 1], min(1, k - i));
    this.vel = p5.Vector.sub(next, this.pos);
    this.pos = next;
  }
}
