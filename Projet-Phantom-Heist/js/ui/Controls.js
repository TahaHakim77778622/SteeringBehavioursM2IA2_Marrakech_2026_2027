// =============================================================
// Controls.js — boutons HTML du mode Architecte
// =============================================================
class Controls {
  constructor(game) {
    this.game = game;
    this.bar = document.getElementById("architecte");
    for (const b of document.querySelectorAll("#mode, [data-tool]")) {
      b.addEventListener("click", () => {
        if (b.dataset.tool) game.architect.setTool(b.dataset.tool);
        else game.toggleArchitect();
        b.blur(); // sinon Espace ou Entrée recliquerait le bouton
        this.refresh();
      });
    }
    this.replayButton = document.getElementById("rejouer");
    this.replayButton.addEventListener("click", () => {
      game.replay();
      this.replayButton.blur();
    });
    const levels = document.getElementById("niveaux");
    levels.addEventListener("click", () => {
      game.toggleLevels();
      levels.blur();
    });
    this.refresh();
  }

  refresh() {
    const arch = this.game.mode === "ARCHITECTE";
    document.getElementById("mode").textContent = arch ? "▶ Lancer la nuit (A)" : "🛠 Architecte (A)";
    document.getElementById("mode").hidden = this.game.play !== "ARCHITECTE" || this.game.mode === "MENU";
    this.bar.hidden = !arch;
    this.replayButton.hidden = this.game.mode !== "VICTOIRE";
    for (const b of this.bar.querySelectorAll("button")) {
      b.setAttribute("aria-pressed", b.dataset.tool === this.game.architect.tool);
    }
  }
}
