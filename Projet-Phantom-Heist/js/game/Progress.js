// =============================================================
// Progress.js — niveau atteint, sauvé dans le navigateur
// =============================================================
class Progress {
  static ALL_OPEN = true; // false : niveaux à débloquer (règle des 30 %)
  static KEY = "phantom-niveau";

  // Une progression par mode de jeu
  constructor(play) {
    this.key = play === "ARCHITECTE" ? Progress.KEY : `${Progress.KEY}-voleuse`;
    this.unlocked = 0;
    try {
      const v = parseInt(localStorage.getItem(this.key), 10);
      if (v >= 0) this.unlocked = min(v, Level.LEVELS.length - 1);
    } catch (e) {
      // stockage indisponible : on ignore
    }
  }

  isOpen(index) {
    return Progress.ALL_OPEN || index <= this.unlocked;
  }

  unlock(index) {
    if (index <= this.unlocked || index >= Level.LEVELS.length) return;
    this.unlocked = index;
    try {
      localStorage.setItem(this.key, String(index));
    } catch (e) {
      // stockage indisponible : on ignore
    }
  }
}
