// Ember Atlas entry point: owns the clock, the walk queue, sound cues
// and the fixed-seed screenshot scenes used to show the game honestly.
import { createGame, tryStep, useCompass } from "./game-state.js";
import { drawGame } from "./maze-renderer.js";
import { attachInput } from "./input-controls.js";
import { createSoundSynth } from "./sound-synth.js";
import { routeBetween } from "./path-finder.js";
import { blockedDoorSet } from "./game-state.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const scene = params.get("scene");
const runSeed = scene ? 20261212 : (Date.now() % 2147483647);
const game = createGame(runSeed);
const synth = createSoundSynth();
let lastFrameAt = performance.now();
let lastWalkAt = 0;

function playEvent(event) {
  if (event === "step") synth.step(game.steps % 2 === 0);
  else if (event === "bump") synth.bump();
  else if (event === "locked") synth.locked();
  else if (event === "key") synth.key();
  else if (event === "door") synth.door();
  else if (event === "flask") synth.flask();
  else if (event === "compass-pickup") synth.compass();
  else if (event === "dead-end") synth.deadEnd();
  else if (event === "win") synth.win();
}

function doStep(dx, dy) {
  playEvent(tryStep(game, dx, dy, performance.now()));
}

const actions = {
  unlockAudio() { synth.unlock(); },
  step: doStep,
  compass() {
    if (useCompass(game, performance.now())) synth.compass();
    else if (game.phase === "playing") {
      game.message = "No compass charges left — find a blue compass.";
      game.messageUntil = performance.now() + 2200;
      synth.locked();
    }
  },
  restart() {
    if (game.phase === "playing" || game.phase === "won") {
      game.startLevel(game.levelIndex, performance.now());
      game.phase = "playing";
    }
  },
  mute() {
    const muted = synth.toggleMute();
    game.message = muted ? "Sound off." : "Sound on.";
    game.messageUntil = performance.now() + 1400;
  },
  planned(steps) {
    game.message = "Route chalked: " + steps + " steps. Click elsewhere to change it.";
    game.messageUntil = performance.now() + 1600;
  },
  advance() {
    const now = performance.now();
    if (game.phase === "title") game.beginRun(now);
    else if (game.phase === "won") {
      game.startLevel(game.levelIndex + 1, now);
      game.phase = "playing";
    } else if (game.phase === "atlas-complete") game.beginRun(now);
  },
};

const input = attachInput(canvas, game, actions);

// Walk a planned route one cell per beat, so click-to-move feels alive.
function walkQueue(now) {
  if (game.phase !== "playing" || game.walkQueue.length === 0) return;
  if (now - lastWalkAt < 150) return;
  lastWalkAt = now;
  const next = game.walkQueue.shift();
  doStep(next.x - game.player.x, next.y - game.player.y);
}

function frame(now) {
  const dt = Math.min(80, now - lastFrameAt);
  lastFrameAt = now;
  if (game.phase === "playing") game.elapsedMs += dt;
  input.pollHeld(now);
  walkQueue(now);
  // Smooth glide toward the logical cell: instant answer, soft landing.
  const ease = Math.min(1, dt / 95);
  game.player.drawX += (game.player.x - game.player.drawX) * ease;
  game.player.drawY += (game.player.y - game.player.drawY) * ease;
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.000012 * dt;
    p.life -= dt / 950;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  drawGame(ctx, game, now);
  window.requestAnimationFrame(frame);
}

// Screenshot scenes: the real game, played by its own solver along real
// routes (keys fetched, doors opened), frozen mid-run for the camera.
function walkRouteTo(target, blocked) {
  const route = routeBetween(game.maze, game.player, target, blocked);
  if (!route) return false;
  for (let i = 1; i < route.length; i += 1) {
    const event = tryStep(game, route[i].x - game.player.x, route[i].y - game.player.y, performance.now());
    if (event === "locked" || event === "bump") return false;
    if (game.phase !== "playing") return true;
  }
  return true;
}

function solveTowardExit(fraction) {
  // Fetch each key, open its door, then head for the exit; stop partway
  // through the final leg when a fraction below 1 is asked for.
  for (const key of game.keys) {
    if (!key.taken) walkRouteTo(key, blockedDoorSet(game));
    const door = game.doors[key.forDoor];
    if (door && !door.open) walkRouteTo(door, null);
    if (game.phase !== "playing") return;
  }
  const route = routeBetween(game.maze, game.player, game.exit, blockedDoorSet(game));
  if (!route) return;
  const stop = Math.max(1, Math.floor((route.length - 1) * fraction));
  for (let i = 1; i <= stop && game.phase === "playing"; i += 1) {
    tryStep(game, route[i].x - game.player.x, route[i].y - game.player.y, performance.now());
  }
}

function setScene() {
  const now = performance.now();
  if (scene === "cover") {
    game.beginRun(now);
    game.startLevel(2, now); // page 3: a key, a door, room to explore
    game.phase = "playing";
    solveTowardExit(0.42);
    game.totalScore = 1840; // pages 1-2 already charted
    game.elapsedMs = 68400 + game.steps * 410;
    useCompass(game, now);
  } else if (scene === "doors") {
    game.beginRun(now);
    game.startLevel(4, now); // page 5: two locked doors
    game.phase = "playing";
    // Open the first door, fetch the second key, then stop a few cells
    // short of the still-locked second door, key in hand.
    if (game.keys[0]) walkRouteTo(game.keys[0], blockedDoorSet(game));
    if (game.doors[0]) walkRouteTo(game.doors[0], null);
    if (game.keys[1]) walkRouteTo(game.keys[1], blockedDoorSet(game));
    if (game.doors[1]) {
      const route = routeBetween(game.maze, game.player, game.doors[1], null);
      if (route) {
        const stop = Math.max(1, route.length - 4);
        for (let i = 1; i <= stop && game.phase === "playing"; i += 1) {
          tryStep(game, route[i].x - game.player.x, route[i].y - game.player.y, now);
        }
      }
    }
    game.totalScore = 3915;
    game.elapsedMs = 97200 + game.steps * 380;
    game.message = "Brass key in hand — the locked door is ahead.";
    game.messageUntil = now + 60000;
  } else if (scene === "compass") {
    game.beginRun(now);
    game.startLevel(5, now); // page 6, lantern running low
    game.phase = "playing";
    solveTowardExit(0.55);
    game.totalScore = 5120;
    game.oil = 18;
    game.elapsedMs = 141800 + game.steps * 360;
    useCompass(game, now);
    game.message = "Compass pulse: the next turns glow teal.";
    game.messageUntil = now + 60000;
  } else if (scene === "win") {
    game.beginRun(now);
    game.startLevel(2, now);
    game.phase = "playing";
    game.totalScore = 1840;
    game.elapsedMs = 88400; // set before finishing so scoring is honest
    solveTowardExit(1);
  } else {
    game.startLevel(0, now);
    game.phase = "title";
    // A partly inked map behind the title card looks inviting.
    solvePreview();
  }
  game.player.drawX = game.player.x;
  game.player.drawY = game.player.y;
}

function solvePreview() {
  const wasPhase = game.phase;
  game.phase = "playing";
  solveTowardExit(0.35);
  game.phase = wasPhase;
  game.steps = 0;
  game.elapsedMs = 0;
}

setScene();
window.__emberAtlas = { game, tryStep, useCompass };
window.requestAnimationFrame(frame);
