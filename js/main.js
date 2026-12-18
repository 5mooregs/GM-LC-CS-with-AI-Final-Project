// =====================================================================
// main.js — starts everything once the page has loaded.
// =====================================================================
window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game");
  const game = new Game(canvas, UI);
  UI.init(game);
  window.game = game; // handy for poking around in the browser console
});
