// =============================================================
// sketch.js — câblage uniquement (setup, draw, événements)
// =============================================================
const CHART_HEIGHT = 160;
let game;
let lastMode;
let hud;
let chart;
let controls;
let view;
let miniMap;
let sound;

function setup() {
  pixelDensity(1);
  game = new Game();
  const cnv = createCanvas(Game.VIEW_W, Game.VIEW_H + CHART_HEIGHT);
  cnv.parent("stage");
  cnv.mousePressed(onCanvasPressed);
  cnv.mouseWheel(onCanvasWheel);
  view = new FollowCamera(Game.VIEW_W, Game.VIEW_H);
  miniMap = new MiniMap();
  hud = new Hud();
  chart = new FitnessChart();
  controls = new Controls(game);
  sound = new SoundManager();
  window.addEventListener("pointerdown", () => sound.start());
  window.addEventListener("keydown", () => sound.start());
}

function draw() {
  view.setWorld(game.w, game.h);
  view.architect = game.mode === "ARCHITECTE";
  const m = view.screenToWorld(mouseX, mouseY);
  if (game.isThief && mouseY < Game.VIEW_H && (mouseX || mouseY)) game.thief.mouse.set(m.x, m.y);
  if (game.isThief) game.thief.sprinting = keyIsDown(83); // touche S maintenue
  game.update();
  sound.update(game);
  game.decor.update(game);
  view.architect = game.mode === "ARCHITECTE";
  background(5, 6, 16);
  view.update(game.thief, view.architect || game.mode === "MENU" || game.state !== "JEU");
  push();
  view.apply();
  if (view.architect) game.showArchitect(m.x, m.y);
  else game.show();
  pop();
  if (!view.architect && game.mode !== "MENU") {
    hud.show(game, view);
    if (!view.overview) miniMap.show(game, view); // inutile en vue d’ensemble
  }
  if (game.mode === "BILAN") hud.showNight(game);
  if (game.mode === "MENU") hud.showMenu();
  if (game.mode === "VICTOIRE") hud.showVictory(game);
  if (game.mode === "NIVEAUX") hud.showLevels(game);
  if (game.isThief) chart.showGuards(game.guardTrainer, 0, Game.VIEW_H, Game.VIEW_W, CHART_HEIGHT);
  else chart.show(game.trainer, 0, Game.VIEW_H, Game.VIEW_W, CHART_HEIGHT);
  if (lastMode !== game.mode) {
    lastMode = game.mode;
    controls.refresh();
  }
}

function onCanvasPressed() {
  if (game.mode === "MENU") {
    const play = hud.menuAt(mouseX, mouseY);
    if (play) game.startPlay(play);
    return;
  }
  if (game.mode === "NIVEAUX") {
    const i = hud.levelAt(mouseX, mouseY);
    if (i >= 0) game.loadLevel(i);
    return;
  }
  if (!view.architect || mouseY >= Game.VIEW_H) return;
  const m = view.screenToWorld(mouseX, mouseY);
  game.architect.click(m.x, m.y);
}

function onCanvasWheel(event) {
  view.wheel(event.deltaY);
  return false; // pas de défilement de la page
}

function keyPressed() {
  if (key === "m" || key === "M") sound.toggleMute();
  if ((key === "l" || key === "L") && game.mode !== "VICTOIRE") return game.forceNext();
  if (game.mode === "MENU") {
    if (key === "1") game.startPlay("VOLEUSE");
    if (key === "2") game.startPlay("ARCHITECTE");
    return;
  }
  if (game.mode === "BILAN") return;
  if (keyCode === ESCAPE) {
    // une ronde en cours de dessin est d'abord annulée
    if (game.mode === "ARCHITECTE" && game.architect.draft.length) game.architect.cancel();
    else game.openMenu();
    return;
  }
  if (key === "n" || key === "N") return game.toggleLevels();
  if (game.mode === "NIVEAUX") {
    if (key >= "1" && key <= String(Level.LEVELS.length)) game.loadLevel(Number(key) - 1);
    return;
  }
  if (key === "a" || key === "A") game.toggleArchitect();
  if (game.mode === "ARCHITECTE") {
    if (keyCode === ENTER) game.architect.finishPatrol();
    return;
  }
  if (key === "c" || key === "C") view.overview = !view.overview;
  if (key === "r" || key === "R") game.restartHeist();
  if (key === "d" || key === "D") game.debug = !game.debug;
  if (key === "t" || key === "T") game.activeTrainer.enabled = !game.activeTrainer.enabled;
  if (key === "x" || key === "X") game.resetLearning();
  if (key === "+" || key === "=") game.speed = min(game.speed * 2, 16);
  if (key === "-") game.speed = max(game.speed / 2, 1);
  if (key === " ") {
    game.paused = !game.paused;
    return false; // empêche le défilement (les autres raccourcis du navigateur restent actifs)
  }
}
