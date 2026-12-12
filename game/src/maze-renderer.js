// Canvas painting for Ember Atlas: inked parchment corridors, indigo
// walls, a lantern glow that follows the cartographer, and a fog-of-war
// minimap that fills in as the page is explored.
import { exploredShare } from "./game-state.js";

export const VIEW = { width: 1240, height: 760 };
const MAZE_BOX = { x: 26, y: 96, w: 852, h: 630 };
const SIDE_BOX = { x: 902, y: 96, w: 312, h: 630 };

export function mazeGeometry(game) {
  const cell = Math.min(MAZE_BOX.w / game.maze.cols, MAZE_BOX.h / game.maze.rows);
  const w = cell * game.maze.cols;
  const h = cell * game.maze.rows;
  return {
    cell,
    x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2,
    y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2,
    w,
    h,
  };
}

export function cellAtPixel(game, px, py) {
  const geo = mazeGeometry(game);
  const x = Math.floor((px - geo.x) / geo.cell);
  const y = Math.floor((py - geo.y) / geo.cell);
  if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(ms) {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds * 10) % 10);
  return String(minutes).padStart(2, "0") + ":"
    + String(seconds).padStart(2, "0") + "." + tenths;
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#141a36");
  grad.addColorStop(0.55, "#10142b");
  grad.addColorStop(1, "#0b0e1f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Faint chart stars / dust so the page never looks flat.
  ctx.fillStyle = "rgba(243,229,195,0.20)";
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 173) % VIEW.width;
    const y = (i * 97) % VIEW.height;
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }
}

function hudChip(ctx, x, label, value, accent) {
  roundRect(ctx, x, 18, 128, 58, 10);
  ctx.fillStyle = "rgba(24,30,58,0.92)";
  ctx.fill();
  ctx.strokeStyle = accent || "#454d7d";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#9fb0e8";
  ctx.font = "bold 12px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 12, 39);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillText(value, x + 12, 67);
}

function drawHeader(ctx, game) {
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillText("EMBER ATLAS", 26, 52);
  ctx.fillStyle = "#c9d4ff";
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillText("Map the dark. Mind the oil. Find the glowing way out.", 28, 76);
  hudChip(ctx, 470, "TIME", formatTime(game.elapsedMs), "#ffd166");
  hudChip(ctx, 610, "STEPS", String(game.steps), "#8ecae6");
  hudChip(ctx, 750, "PAGE", (game.levelIndex + 1) + " / 8", "#c77dff");
  hudChip(ctx, 890, "BRASS KEYS", String(game.keysHeld), "#ffe08a");
  hudChip(ctx, 1030, "SCORE", String(game.totalScore), "#7bf1a8");
}

function drawOilBar(ctx, game, now) {
  const x = SIDE_BOX.x + 18;
  const y = SIDE_BOX.y + 356;
  const w = SIDE_BOX.w - 36;
  ctx.fillStyle = "#9fb0e8";
  ctx.font = "bold 13px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("LANTERN OIL", x, y - 8);
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(Math.round(game.oil) + "%", x + w, y - 8);
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fillStyle = "#232a4d";
  ctx.fill();
  const low = game.oil < 26;
  const flicker = low ? 0.72 + 0.28 * Math.sin(now / 90) : 1;
  ctx.save();
  ctx.globalAlpha = flicker;
  roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * game.oil / 100), 12, 6);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, low ? "#ef476f" : "#ffb703");
  grad.addColorStop(1, "#ffd166");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#aab8ea";
  ctx.font = "13px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText(low ? "Oil low — find an orange flask!" : "Wrong turns burn oil. Flasks refill it.", x, y + 38);
}

function drawFloors(ctx, game, geo) {
  const { maze } = game;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = game.explored.has(x + "," + y);
      const px = geo.x + x * geo.cell;
      const py = geo.y + y * geo.cell;
      ctx.fillStyle = seen
        ? ((x + y) % 2 === 0 ? "#e9d8a6" : "#e2cd93")
        : ((x + y) % 2 === 0 ? "#252c52" : "#212847");
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
    }
  }
  // Chalk trail: where the cartographer has actually walked.
  if (game.chalkOn) {
    ctx.fillStyle = "rgba(120,84,40,0.55)";
    for (const mark of game.trail) {
      const [x, y] = mark.split(",").map(Number);
      ctx.beginPath();
      ctx.arc(geo.x + (x + 0.5) * geo.cell, geo.y + (y + 0.5) * geo.cell,
        Math.max(2, geo.cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWalls(ctx, game, geo) {
  const { maze } = game;
  ctx.strokeStyle = "#171d3d";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(4, geo.cell * 0.20);
  ctx.beginPath();
  for (const cell of maze.cells) {
    const px = geo.x + cell.x * geo.cell;
    const py = geo.y + cell.y * geo.cell;
    if (cell.n) { ctx.moveTo(px, py); ctx.lineTo(px + geo.cell, py); }
    if (cell.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + geo.cell); }
    if (cell.x === maze.cols - 1 && cell.e) { ctx.moveTo(px + geo.cell, py); ctx.lineTo(px + geo.cell, py + geo.cell); }
    if (cell.y === maze.rows - 1 && cell.s) { ctx.moveTo(px, py + geo.cell); ctx.lineTo(px + geo.cell, py + geo.cell); }
  }
  ctx.stroke();
  // A lighter ink line on top so walls read instantly at small sizes.
  ctx.strokeStyle = "#3d477e";
  ctx.lineWidth = Math.max(2, geo.cell * 0.09);
  ctx.stroke();
}

function drawExit(ctx, game, geo, now) {
  const cx = geo.x + (game.exit.x + 0.5) * geo.cell;
  const cy = geo.y + (game.exit.y + 0.5) * geo.cell;
  const pulse = 1 + 0.16 * Math.sin(now / 260);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, geo.cell * 1.9 * pulse);
  glow.addColorStop(0, "rgba(123,241,168,0.85)");
  glow.addColorStop(0.45, "rgba(46,204,143,0.38)");
  glow.addColorStop(1, "rgba(46,204,143,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, geo.cell * 1.9 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Arched doorway with a bright threshold.
  const w = geo.cell * 0.62;
  const h = geo.cell * 0.78;
  ctx.fillStyle = "#0d5c3f";
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h / 6);
  ctx.arc(cx, cy - h / 6, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#baffd9";
  ctx.fillRect(cx - w * 0.30, cy - h * 0.34, w * 0.60, h * 0.84);
  // Label pill sits on the threshold so it never clips at the edge.
  const labelW = geo.cell * 1.05;
  roundRect(ctx, cx - labelW / 2, cy + geo.cell * 0.18, labelW, geo.cell * 0.34, 6);
  ctx.fillStyle = "#06351f";
  ctx.fill();
  ctx.fillStyle = "#baffd9";
  ctx.font = "bold " + Math.max(10, geo.cell * 0.27) + "px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", cx, cy + geo.cell * 0.43);
}

function drawPickupsAndDoors(ctx, game, geo, now) {
  const bob = Math.sin(now / 300) * geo.cell * 0.05;
  for (const door of game.doors) {
    if (door.open) continue;
    const px = geo.x + door.x * geo.cell;
    const py = geo.y + door.y * geo.cell;
    ctx.fillStyle = "#7a4a21";
    roundRect(ctx, px + geo.cell * 0.10, py + geo.cell * 0.06, geo.cell * 0.80, geo.cell * 0.88, 4);
    ctx.fill();
    ctx.strokeStyle = "#4c2c10";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(px + geo.cell * 0.5, py + geo.cell * 0.44, geo.cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + geo.cell * 0.455, py + geo.cell * 0.44, geo.cell * 0.09, geo.cell * 0.22);
  }
  for (const key of game.keys) {
    if (key.taken) continue;
    const cx = geo.x + (key.x + 0.5) * geo.cell;
    const cy = geo.y + (key.y + 0.5) * geo.cell + bob;
    ctx.strokeStyle = "#b8860b";
    ctx.lineWidth = Math.max(3, geo.cell * 0.11);
    ctx.beginPath();
    ctx.arc(cx - geo.cell * 0.14, cy, geo.cell * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + geo.cell * 0.34, cy);
    ctx.moveTo(cx + geo.cell * 0.24, cy);
    ctx.lineTo(cx + geo.cell * 0.24, cy + geo.cell * 0.16);
    ctx.moveTo(cx + geo.cell * 0.34, cy);
    ctx.lineTo(cx + geo.cell * 0.34, cy + geo.cell * 0.20);
    ctx.stroke();
  }
  for (const flask of game.oilFlasks) {
    if (flask.taken) continue;
    const cx = geo.x + (flask.x + 0.5) * geo.cell;
    const cy = geo.y + (flask.y + 0.5) * geo.cell + bob;
    ctx.fillStyle = "#fb8500";
    roundRect(ctx, cx - geo.cell * 0.16, cy - geo.cell * 0.10, geo.cell * 0.32, geo.cell * 0.40, 5);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(cx - geo.cell * 0.07, cy - geo.cell * 0.26, geo.cell * 0.14, geo.cell * 0.17);
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath();
    ctx.arc(cx, cy + geo.cell * 0.10, geo.cell * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const pickup of game.compassPickups) {
    if (pickup.taken) continue;
    const cx = geo.x + (pickup.x + 0.5) * geo.cell;
    const cy = geo.y + (pickup.y + 0.5) * geo.cell - bob;
    ctx.fillStyle = "#123a5c";
    ctx.beginPath();
    ctx.arc(cx, cy, geo.cell * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8ecae6";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ef476f";
    ctx.beginPath();
    ctx.moveTo(cx, cy - geo.cell * 0.19);
    ctx.lineTo(cx + geo.cell * 0.08, cy);
    ctx.lineTo(cx - geo.cell * 0.08, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#eaf6ff";
    ctx.beginPath();
    ctx.moveTo(cx, cy + geo.cell * 0.19);
    ctx.lineTo(cx + geo.cell * 0.08, cy);
    ctx.lineTo(cx - geo.cell * 0.08, cy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCompassHint(ctx, game, geo, now) {
  if (!game.compassHint || now > game.compassPulseUntil) return;
  const fade = Math.min(1, (game.compassPulseUntil - now) / 700);
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.65 * fade;
  ctx.strokeStyle = "#2ee6c8";
  ctx.lineWidth = Math.max(3, geo.cell * 0.16);
  ctx.lineCap = "round";
  ctx.setLineDash([geo.cell * 0.32, geo.cell * 0.22]);
  ctx.beginPath();
  game.compassHint.forEach((cell, i) => {
    const cx = geo.x + (cell.x + 0.5) * geo.cell;
    const cy = geo.y + (cell.y + 0.5) * geo.cell;
    if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawPlayer(ctx, game, geo, now) {
  const px = geo.x + (game.player.drawX + 0.5) * geo.cell;
  const py = geo.y + (game.player.drawY + 0.5) * geo.cell;
  const radius = geo.cell * (1.7 + game.oil / 55);
  const glow = ctx.createRadialGradient(px, py, 2, px, py, radius);
  glow.addColorStop(0, "rgba(255,209,102,0.55)");
  glow.addColorStop(0.5, "rgba(255,183,3,0.20)");
  glow.addColorStop(1, "rgba(255,183,3,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();
  const bump = now < game.bumpUntil ? Math.sin(now / 18) * 2 : 0;
  const cx = px + bump;
  // Pale ring keeps the cartographer findable at thumbnail size.
  ctx.strokeStyle = "rgba(255,243,214,0.9)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, py, geo.cell * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  // Cloak, hood and the lantern itself.
  ctx.fillStyle = "#6d28a8";
  ctx.beginPath();
  ctx.moveTo(cx, py - geo.cell * 0.34);
  ctx.quadraticCurveTo(cx + geo.cell * 0.34, py + geo.cell * 0.05, cx + geo.cell * 0.26, py + geo.cell * 0.38);
  ctx.lineTo(cx - geo.cell * 0.26, py + geo.cell * 0.38);
  ctx.quadraticCurveTo(cx - geo.cell * 0.34, py + geo.cell * 0.05, cx, py - geo.cell * 0.34);
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(cx, py - geo.cell * 0.13, geo.cell * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3b1d5e";
  ctx.beginPath();
  ctx.arc(cx, py - geo.cell * 0.20, geo.cell * 0.18, Math.PI, 0);
  ctx.fill();
  const lx = cx + geo.cell * 0.34;
  const ly = py + geo.cell * 0.16 + Math.sin(now / 240) * 1.5;
  ctx.strokeStyle = "#2b2b2b";
  ctx.lineWidth = 2;
  ctx.strokeRect(lx - geo.cell * 0.11, ly - geo.cell * 0.14, geo.cell * 0.22, geo.cell * 0.28);
  ctx.fillStyle = "#ffe08a";
  ctx.fillRect(lx - geo.cell * 0.075, ly - geo.cell * 0.10, geo.cell * 0.15, geo.cell * 0.20);
}

function drawParticles(ctx, game, geo) {
  for (const p of game.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(geo.x + (p.x + 0.5) * geo.cell, geo.y + (p.y + 0.5) * geo.cell, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMinimap(ctx, game) {
  const x = SIDE_BOX.x + 18;
  const y = SIDE_BOX.y + 44;
  const w = SIDE_BOX.w - 36;
  const h = 196;
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("CARTOGRAPHER'S MAP", x, SIDE_BOX.y + 30);
  ctx.fillStyle = "#aab8ea";
  ctx.font = "13px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(Math.round(exploredShare(game) * 100) + "% inked", x + w, SIDE_BOX.y + 30);
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 8);
  ctx.fillStyle = "#0d1126";
  ctx.fill();
  ctx.strokeStyle = "#454d7d";
  ctx.stroke();
  const cw = w / game.maze.cols;
  const ch = h / game.maze.rows;
  for (let cy = 0; cy < game.maze.rows; cy += 1) {
    for (let cx = 0; cx < game.maze.cols; cx += 1) {
      if (!game.explored.has(cx + "," + cy)) continue;
      ctx.fillStyle = (cx + cy) % 2 === 0 ? "#e9d8a6" : "#dcc488";
      ctx.fillRect(x + cx * cw, y + cy * ch, cw + 0.5, ch + 0.5);
    }
  }
  // The way out is always marked with a green star: worth finding.
  const ex = x + (game.exit.x + 0.5) * cw;
  const ey = y + (game.exit.y + 0.5) * ch;
  ctx.fillStyle = "#2ee66b";
  ctx.font = "bold 17px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("★", ex, ey + 6);
  for (const door of game.doors) {
    if (door.open || !game.explored.has(door.x + "," + door.y)) continue;
    ctx.fillStyle = "#b5651d";
    ctx.fillRect(x + door.x * cw + 1, y + door.y * ch + 1, cw - 2, ch - 2);
  }
  const px = x + (game.player.drawX + 0.5) * cw;
  const py = y + (game.player.drawY + 0.5) * ch;
  ctx.fillStyle = "#6d28a8";
  ctx.strokeStyle = "#fff3d6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSidePanel(ctx, game, now) {
  roundRect(ctx, SIDE_BOX.x, SIDE_BOX.y, SIDE_BOX.w, SIDE_BOX.h, 14);
  ctx.fillStyle = "rgba(20,26,52,0.94)";
  ctx.fill();
  ctx.strokeStyle = "#454d7d";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawMinimap(ctx, game);
  const x = SIDE_BOX.x + 18;
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff3d6";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("Page " + (game.levelIndex + 1) + ": " + game.plan.name, x, SIDE_BOX.y + 282);
  ctx.fillStyle = "#c9d4ff";
  ctx.font = "14px Georgia, serif";
  const doorsLeft = game.doors.filter((d) => !d.open).length;
  ctx.fillText("Maze " + game.maze.cols + "×" + game.maze.rows
    + " · locked doors: " + doorsLeft
    + " · compass ×" + game.compassCharges, x, SIDE_BOX.y + 306);
  ctx.fillText("Reach the green EXIT. Keys open doors.", x, SIDE_BOX.y + 328);
  drawOilBar(ctx, game, now);
  const legend = [
    ["#2ee66b", "★  Exit — the glowing way out"],
    ["#ffd166", "o—  Brass key opens a locked door"],
    ["#fb8500", "◆  Oil flask refills the lantern"],
    ["#8ecae6", "✦  Compass charge — press C to pulse"],
    ["#2ee6c8", "┄  Teal dashes: your next true turns"],
  ];
  ctx.font = "14px Georgia, serif";
  legend.forEach(([colour, text], i) => {
    ctx.fillStyle = colour;
    ctx.fillText(text, x, SIDE_BOX.y + 446 + i * 24);
  });
  ctx.fillStyle = "#9fb0e8";
  ctx.font = "13px Georgia, serif";
  ctx.fillText("Move: Arrows / WASD, or click a corridor", x, SIDE_BOX.y + 578);
  ctx.fillText("to walk there. C compass · B chalk · R restart", x, SIDE_BOX.y + 598);
  ctx.fillText("M mute. Finish all 8 pages for a full atlas.", x, SIDE_BOX.y + 618);
}

function drawMessage(ctx, game, now) {
  if (!game.message || now > game.messageUntil) return;
  const text = game.message;
  ctx.font = "bold 17px Georgia, serif";
  const w = ctx.measureText(text).width + 36;
  const x = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
  const y = MAZE_BOX.y + 12;
  roundRect(ctx, x, y, w, 36, 18);
  ctx.fillStyle = "rgba(13,17,38,0.92)";
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.stroke();
  ctx.fillStyle = "#fff3d6";
  ctx.textAlign = "center";
  ctx.fillText(text, x + w / 2, y + 24);
}

function overlayPanel(ctx, title, lines, footer) {
  ctx.fillStyle = "rgba(8,10,24,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620;
  const h = 120 + lines.length * 34;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = "#171e40";
  ctx.fill();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 38px Georgia, serif";
  ctx.fillText(title, VIEW.width / 2, y + 58);
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "19px Georgia, serif";
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 102 + i * 34));
  ctx.fillStyle = "#8ecae6";
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText(footer, VIEW.width / 2, y + h - 24);
}

function drawOverlay(ctx, game) {
  if (game.phase === "title") {
    overlayPanel(ctx, "EMBER ATLAS", [
      "You are the cartographer. Eight maze pages, one lantern.",
      "Explore to ink the map. Find brass keys, open locked doors,",
      "spend compass pulses wisely — wrong turns burn oil.",
      "Reach the green EXIT on every page. Timed and step-counted.",
    ], "Press Enter or click to begin  ·  Arrows / WASD / mouse");
  } else if (game.phase === "won" || game.phase === "atlas-complete") {
    const r = game.lastResult;
    const title = r.finalPage ? "ATLAS COMPLETE!" : "WAY OUT FOUND!";
    overlayPanel(ctx, title, [
      "Page " + r.level + " — " + r.name + " mapped.",
      "Time " + formatTime(r.timeMs) + "   ·   Steps " + r.steps + " (par " + r.par + ")",
      "Oil left " + r.oilLeft + "%   ·   Dead ends " + r.deadEnds,
      "Page score +" + r.gained + "   ·   Total score " + r.total,
    ], r.finalPage ? "Press Enter to chart a fresh atlas" : "Press Enter or click for the next page");
  }
}

export function drawGame(ctx, game, now) {
  drawBackdrop(ctx);
  drawHeader(ctx, game);
  roundRect(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 14);
  ctx.fillStyle = "#1a2148";
  ctx.fill();
  ctx.strokeStyle = "#454d7d";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const geo = mazeGeometry(game);
  drawFloors(ctx, game, geo);
  drawCompassHint(ctx, game, geo, now);
  drawExit(ctx, game, geo, now);
  drawPickupsAndDoors(ctx, game, geo, now);
  drawWalls(ctx, game, geo);
  drawPlayer(ctx, game, geo, now);
  drawParticles(ctx, game, geo);
  drawSidePanel(ctx, game, now);
  drawMessage(ctx, game, now);
  drawOverlay(ctx, game);
}
