// =============================================================
// Museum.js — partie fixe d'un niveau : murs, segments, navigation
// Partagée par tous les casses joués dans ce niveau.
// =============================================================
class Museum {
  constructor(levelIndex) {
    const L = Level.load(levelIndex);
    this.level = L;
    this.w = L.w;
    this.h = L.h;
    this.walls = [];
    for (const m of L.murs) this.walls.push(new Wall(...m, "mur"));
    for (const v of L.vitrines) this.walls.push(new Wall(...v, "vitrine"));
    for (const f of L.fontaines ?? []) this.walls.push(new Pillar(...f, "fontaine"));
    for (const c of L.colonnes ?? []) this.walls.push(new Pillar(...c, "colonne"));
    this.segments = this.walls.flatMap((w) => w.segments());
    this.nav = new NavGrid(this.w, this.h, this.walls, 12);
    this.exits = L.sorties.map((p) => createVector(...p));
    this.exitRadius = 32;
  }

  // Chemin A* qui ignore la carte de danger (trajets des gardes)
  guardRoute(from, to) {
    const danger = this.nav.danger;
    this.nav.danger = this.noDanger ??= new Float32Array(danger.length);
    const pts = this.nav.findPath(from, to);
    this.nav.danger = danger;
    return pts && pts.length > 1 ? new Path(pts, false) : null;
  }
}
