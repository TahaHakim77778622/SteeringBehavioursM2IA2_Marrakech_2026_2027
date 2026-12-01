// =============================================================
// MiniMap.js — vue d'ensemble réduite, en bas à droite
// =============================================================
class MiniMap {
  show(game, view) {
    const k = 240 / game.w;
    const W = game.w * k;
    const H = game.h * k;
    push();
    translate(Game.VIEW_W - W - 14, Game.VIEW_H - H - 14);
    stroke(255, 120);
    strokeWeight(1);
    fill(0, 0, 0, 190);
    rect(0, 0, W, H);
    scale(k);
    noStroke();
    fill(200, 140, 80);
    for (const o of game.walls) {
      if (o instanceof Pillar) circle(o.pos.x, o.pos.y, o.r * 2);
      else rect(o.x, o.y, o.w, o.h);
    }
    for (const g of game.heist.guards) {
      fill(...g.coneColor());
      circle(g.pos.x, g.pos.y, 32);
    }
    for (const l of game.loots) {
      if (l.taken) continue;
      fill(255, 210, 60);
      square(l.pos.x - 14, l.pos.y - 14, 28);
    }
    fill("#be5aff");
    circle(game.thief.pos.x, game.thief.pos.y, 40);
    // rectangle de la vue actuelle
    noFill();
    stroke(255);
    strokeWeight(8);
    const vw = Game.VIEW_W / view.zoom;
    const vh = Game.VIEW_H / view.zoom;
    rect(view.pos.x - vw / 2, view.pos.y - vh / 2, vw, vh);
    pop();
  }
}
