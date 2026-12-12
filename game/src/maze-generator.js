// Procedural maze carving: a seeded depth-first dig, then a few loop
// openings ("braiding") so later pages offer real route choices.
import { makeRandom, randomInt, shuffled } from "./seeded-random.js";

export const DIRECTIONS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

export function inside(cols, rows, x, y) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, visited: false });
    }
  }
  return cells;
}

function carvePassages(cells, cols, rows, random) {
  const stack = [cells[0]];
  cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (!inside(cols, rows, nx, ny)) continue;
      const neighbour = cells[cellIndex(cols, nx, ny)];
      if (!neighbour.visited) options.push({ dir, neighbour });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[randomInt(random, options.length)];
    current[pick.dir.wall] = false;
    pick.neighbour[pick.dir.opposite] = false;
    pick.neighbour.visited = true;
    stack.push(pick.neighbour);
  }
}

function braidLoops(cells, cols, rows, random, loopCount) {
  // Knock out a few interior walls: shortcuts exist, but so do traps.
  let opened = 0;
  let guard = loopCount * 40 + 40;
  while (opened < loopCount && guard > 0) {
    guard -= 1;
    const cell = cells[randomInt(random, cells.length)];
    const dir = DIRECTIONS[randomInt(random, DIRECTIONS.length)];
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    if (!inside(cols, rows, nx, ny)) continue;
    if (!cell[dir.wall]) continue;
    cell[dir.wall] = false;
    cells[cellIndex(cols, nx, ny)][dir.opposite] = false;
    opened += 1;
  }
  return opened;
}

export function openNeighbours(cells, cols, rows, x, y) {
  const cell = cells[cellIndex(cols, x, y)];
  const out = [];
  for (const dir of DIRECTIONS) {
    if (cell[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inside(cols, rows, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function deadEndCells(cells, cols, rows) {
  return cells.filter((cell) => openNeighbours(cells, cols, rows, cell.x, cell.y).length === 1);
}

export function junctionCells(cells, cols, rows) {
  // Three- and four-way crossings: where route choices actually happen.
  return cells.filter((cell) => openNeighbours(cells, cols, rows, cell.x, cell.y).length >= 3);
}

export function generateMaze(cols, rows, seed, loopCount) {
  const random = makeRandom(seed);
  const cells = blankCells(cols, rows);
  carvePassages(cells, cols, rows, random);
  const loops = braidLoops(cells, cols, rows, random, loopCount);
  for (const cell of cells) delete cell.visited;
  return { cols, rows, cells, loops, random };
}

export function pickScattered(random, candidates, count, taken) {
  const pool = shuffled(random, candidates.filter((c) => !taken.has(c.x + "," + c.y)));
  const picks = [];
  for (const cell of pool) {
    if (picks.length >= count) break;
    const key = cell.x + "," + cell.y;
    if (taken.has(key)) continue;
    taken.add(key);
    picks.push({ x: cell.x, y: cell.y });
  }
  return picks;
}
