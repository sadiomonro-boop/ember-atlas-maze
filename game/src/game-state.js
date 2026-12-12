// Run state for one atlas page: where the cartographer stands, what the
// lantern has revealed, and what every wrong turn has cost so far.
import { generateMaze, deadEndCells, openNeighbours, pickScattered } from "./maze-generator.js";
import { routeBetween, farthestCell, distancesFrom } from "./path-finder.js";
import { levelPlan, levelCount, OIL_PER_STEP, OIL_DEAD_END, OIL_FLASK } from "./level-plan.js";
import { seedForLevel, shuffled } from "./seeded-random.js";

function keyOf(x, y) { return x + "," + y; }

function placeDoorsAndKeys(maze, start, exit, doorCount, taken) {
  const solution = routeBetween(maze, start, exit, null) || [];
  const doors = [];
  if (doorCount > 0 && solution.length > 12) {
    for (let i = 0; i < doorCount; i += 1) {
      const at = Math.floor(solution.length * (0.38 + 0.5 * (doorCount === 1 ? 0.4 : i / (doorCount - 1 || 1))));
      const cell = solution[Math.max(4, Math.min(solution.length - 5, at))];
      if (cell && !taken.has(keyOf(cell.x, cell.y))) {
        taken.add(keyOf(cell.x, cell.y));
        doors.push({ x: cell.x, y: cell.y, open: false });
      }
    }
  }
  const keys = [];
  const deadEnds = new Set(deadEndCells(maze.cells, maze.cols, maze.rows).map((c) => keyOf(c.x, c.y)));
  doors.forEach((door, index) => {
    // Key i must be reachable once doors before it are open, with door i
    // and every later door still shut: the page is always solvable.
    const blocked = new Set(doors.slice(index).map((d) => keyOf(d.x, d.y)));
    const dist = distancesFrom(maze, start, blocked);
    const candidates = [];
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const d = dist[y * maze.cols + x];
        if (d < 5 || taken.has(keyOf(x, y))) continue;
        candidates.push({ x, y, d, dead: deadEnds.has(keyOf(x, y)) });
      }
    }
    candidates.sort((a, b) => (b.dead - a.dead) || (b.d - a.d));
    const shortlist = shuffled(maze.random, candidates.slice(0, 14));
    const pick = shortlist[0] || { x: start.x + 1, y: start.y };
    taken.add(keyOf(pick.x, pick.y));
    keys.push({ x: pick.x, y: pick.y, taken: false, forDoor: index });
  });
  return { doors, keys, solutionLength: solution.length };
}

export function createGame(runSeed) {
  const game = {
    runSeed,
    levelIndex: 0,
    phase: "title", // title | playing | won | atlas-complete
    totalScore: 0,
    pagesWon: 0,
    message: "",
    messageUntil: 0,
  };

  game.startLevel = function startLevel(index, now) {
    const plan = levelPlan(index);
    const maze = generateMaze(plan.cols, plan.rows, seedForLevel(index, runSeed), plan.loops);
    const start = { x: 0, y: maze.rows - 1 };
    const far = farthestCell(maze, start);
    const exit = far.cell;
    const taken = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
    const placed = placeDoorsAndKeys(maze, start, exit, plan.doors, taken);
    const deadEnds = deadEndCells(maze.cells, maze.cols, maze.rows);
    const oilFlasks = pickScattered(maze.random, deadEnds, plan.oilFlasks, taken)
      .map((c) => ({ x: c.x, y: c.y, taken: false }));
    const compassPickups = pickScattered(maze.random, deadEnds, plan.compasses, taken)
      .map((c) => ({ x: c.x, y: c.y, taken: false }));
    Object.assign(game, {
      levelIndex: index,
      plan,
      maze,
      start,
      exit,
      doors: placed.doors,
      keys: placed.keys,
      oilFlasks,
      compassPickups,
      solutionLength: placed.solutionLength,
      player: { x: start.x, y: start.y, drawX: start.x, drawY: start.y, facing: "east" },
      explored: new Set(),
      trail: [keyOf(start.x, start.y)],
      steps: 0,
      keysHeld: 0,
      oil: plan.startOil,
      compassCharges: 2,
      compassPulseUntil: 0,
      compassHint: null,
      chalkOn: true,
      elapsedMs: 0,
      startedAt: now,
      walkQueue: [],
      particles: [],
      bumpUntil: 0,
      deadEndsHit: 0,
      lastResult: null,
    });
    revealAround(game, start.x, start.y);
    return game;
  };

  game.beginRun = function beginRun(now) {
    game.totalScore = 0;
    game.pagesWon = 0;
    game.startLevel(0, now);
    game.phase = "playing";
  };

  return game;
}

export function revealAround(game, cx, cy) {
  // The lantern inks the map: your cell and everything it touches.
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > 2) continue;
      const x = cx + dx;
      const y = cy + dy;
      if (x >= 0 && y >= 0 && x < game.maze.cols && y < game.maze.rows) {
        game.explored.add(keyOf(x, y));
      }
    }
  }
}

export function doorAt(game, x, y) {
  return game.doors.find((d) => d.x === x && d.y === y && !d.open) || null;
}

export function blockedDoorSet(game) {
  return new Set(game.doors.filter((d) => !d.open).map((d) => keyOf(d.x, d.y)));
}

export function scoreFor(game) {
  const seconds = Math.floor(game.elapsedMs / 1000);
  const par = game.solutionLength;
  const efficiency = Math.max(0, par * 14 - Math.max(0, game.steps - par) * 6);
  return Math.max(120, 900 + game.levelIndex * 260 + efficiency
    + Math.round(game.oil) * 4 - seconds * 3 - game.deadEndsHit * 25);
}

// One attempted step. Returns an event word the caller turns into sound.
export function tryStep(game, dx, dy, now) {
  if (game.phase !== "playing") return "idle";
  const { maze, player } = game;
  const nx = player.x + dx;
  const ny = player.y + dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return "bump";
  const open = openNeighbours(maze.cells, maze.cols, maze.rows, player.x, player.y);
  if (!open.some((c) => c.x === nx && c.y === ny)) {
    game.bumpUntil = now + 140;
    return "bump";
  }
  const door = doorAt(game, nx, ny);
  if (door) {
    if (game.keysHeld <= 0) {
      game.message = "Locked. A brass key is hidden on this page.";
      game.messageUntil = now + 2400;
      game.bumpUntil = now + 160;
      return "locked";
    }
    game.keysHeld -= 1;
    door.open = true;
    burst(game, nx, ny, "#ffd166", 16);
    game.message = "The brass key turns. The way opens.";
    game.messageUntil = now + 2200;
    // fall through and step onto the opened door cell
  }
  const oilBefore = game.oil;
  player.x = nx;
  player.y = ny;
  player.facing = dx > 0 ? "east" : dx < 0 ? "west" : dy > 0 ? "south" : "north";
  game.steps += 1;
  game.oil = Math.max(0, game.oil - OIL_PER_STEP);
  game.trail.push(keyOf(nx, ny));
  revealAround(game, nx, ny);

  const key = game.keys.find((k) => !k.taken && k.x === nx && k.y === ny);
  if (key) {
    key.taken = true;
    game.keysHeld += 1;
    burst(game, nx, ny, "#ffe08a", 14);
    game.message = "Brass key in hand. Find its door.";
    game.messageUntil = now + 2400;
    return door ? "door" : "key";
  }
  const flask = game.oilFlasks.find((f) => !f.taken && f.x === nx && f.y === ny);
  if (flask) {
    flask.taken = true;
    game.oil = Math.min(100, game.oil + OIL_FLASK);
    burst(game, nx, ny, "#ffb703", 12);
    game.message = "Lantern oil topped up.";
    game.messageUntil = now + 1800;
    return "flask";
  }
  const compass = game.compassPickups.find((c) => !c.taken && c.x === nx && c.y === ny);
  if (compass) {
    compass.taken = true;
    game.compassCharges += 1;
    burst(game, nx, ny, "#8ecae6", 12);
    game.message = "Compass charge gained. Press C to pulse.";
    game.messageUntil = now + 2200;
    return "compass-pickup";
  }
  if (nx === game.exit.x && ny === game.exit.y) {
    finishLevel(game, now);
    return "win";
  }
  if (oilBefore >= 26 && game.oil < 26) {
    game.message = "Lantern oil low — hunt an orange flask.";
    game.messageUntil = now + 2400;
  }
  const exitsHere = openNeighbours(maze.cells, maze.cols, maze.rows, nx, ny).length;
  if (exitsHere === 1 && !(nx === game.start.x && ny === game.start.y)) {
    game.deadEndsHit += 1;
    game.oil = Math.max(0, game.oil - OIL_DEAD_END);
    game.message = "Dead end — the detour burns extra oil.";
    game.messageUntil = now + 2000;
    return "dead-end";
  }
  return door ? "door" : "step";
}

export function finishLevel(game, now) {
  const gained = scoreFor(game);
  game.totalScore += gained;
  game.pagesWon += 1;
  game.lastResult = {
    level: game.levelIndex + 1,
    name: game.plan.name,
    timeMs: game.elapsedMs,
    steps: game.steps,
    par: game.solutionLength,
    oilLeft: Math.round(game.oil),
    deadEnds: game.deadEndsHit,
    gained,
    total: game.totalScore,
    finalPage: game.levelIndex + 1 >= levelCount(),
  };
  game.phase = game.lastResult.finalPage ? "atlas-complete" : "won";
  burst(game, game.exit.x, game.exit.y, "#7bf1a8", 46);
  burst(game, game.exit.x, game.exit.y, "#ffd166", 30);
}

export function useCompass(game, now) {
  if (game.phase !== "playing" || game.compassCharges <= 0) return false;
  game.compassCharges -= 1;
  game.compassPulseUntil = now + 2600;
  const blocked = game.keysHeld > 0 ? null : blockedDoorSet(game);
  let route = routeBetween(game.maze, game.player, game.exit, blocked);
  if (!route) {
    const untaken = game.keys.find((k) => !k.taken);
    if (untaken) route = routeBetween(game.maze, game.player, untaken, blockedDoorSet(game));
  }
  // Nine turns is enough to change a route, never enough to skip it.
  game.compassHint = route ? route.slice(0, 9) : null;
  if (game.compassHint) {
    for (const cell of game.compassHint) game.explored.add(keyOf(cell.x, cell.y));
  }
  game.message = "Compass pulse: the next turns glow teal.";
  game.messageUntil = now + 2400;
  return true;
}

export function burst(game, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.31;
    const speed = 0.008 + (i % 7) * 0.0022;
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.004,
      life: 1,
      colour,
      size: 2 + (i % 4),
    });
  }
}

export function exploredShare(game) {
  return game.explored.size / (game.maze.cols * game.maze.rows);
}
