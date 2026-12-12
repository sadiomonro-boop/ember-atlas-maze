// Keyboard and mouse: arrows/WASD step at once, a click on a charted
// (already explored) corridor plans a route there and walks it — clicks
// into the uncharted dark are refused, so wrong turns still cost oil.
// Held keys keep a steady stride.
import { cellAtPixel } from "./maze-renderer.js";
import { routeBetween } from "./path-finder.js";
import { blockedDoorSet } from "./game-state.js";

const KEY_STEPS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(canvas, game, actions) {
  const held = new Set();
  let lastStrideAt = 0;

  window.addEventListener("keydown", (event) => {
    if (KEY_STEPS[event.code] || event.code === "Space") event.preventDefault();
    if (event.repeat) return;
    actions.unlockAudio();
    if (event.code === "Enter" || event.code === "Space") {
      if (game.phase !== "playing") { actions.advance(); return; }
      if (event.code === "Space") { actions.compass(); return; }
    }
    if (event.code === "KeyC") { actions.compass(); return; }
    if (event.code === "KeyB") { game.chalkOn = !game.chalkOn; return; }
    if (event.code === "KeyR") { actions.restart(); return; }
    if (event.code === "KeyM") { actions.mute(); return; }
    const step = KEY_STEPS[event.code];
    if (step) {
      held.add(event.code);
      game.walkQueue = [];
      actions.step(step[0], step[1]);
      lastStrideAt = performance.now();
    }
  });

  window.addEventListener("keyup", (event) => held.delete(event.code));
  window.addEventListener("blur", () => held.clear());

  canvas.tabIndex = 0;
  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus();
    actions.unlockAudio();
    if (game.phase !== "playing") { actions.advance(); return; }
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    const target = cellAtPixel(game, px, py);
    if (!target) return;
    // Only charted ground can be clicked: an unexplored target (the EXIT
    // included) is refused outright, and the route itself may only pass
    // through explored cells. Locked doors still need a brass key —
    // without one they stay blocked, exactly as before.
    if (!game.explored.has(target.x + "," + target.y)) {
      game.message = "That part of the atlas is still blank — explore it first.";
      game.messageUntil = performance.now() + 2000;
      return;
    }
    const blocked = game.keysHeld > 0 ? null : blockedDoorSet(game);
    const route = routeBetween(game.maze, game.player, target, blocked, game.explored);
    if (route && route.length > 1) {
      game.walkQueue = route.slice(1);
      actions.planned(route.length - 1);
    } else if (!route) {
      game.message = "No charted route there yet — explore the way first.";
      game.messageUntil = performance.now() + 2000;
    }
  });

  return {
    // Called every frame: a held direction strides again after a beat.
    pollHeld(now) {
      if (game.phase !== "playing" || held.size === 0) return;
      if (now - lastStrideAt < 165) return;
      const code = [...held].pop();
      const step = KEY_STEPS[code];
      if (!step) return;
      lastStrideAt = now;
      actions.step(step[0], step[1]);
    },
  };
}
