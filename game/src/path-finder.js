// Breadth-first routes over the carved maze. One walker answers every
// question the game asks: farthest exit, solution path, click-to-move.
import { cellIndex, openNeighbours } from "./maze-generator.js";

// `allowed`, when given, is a Set of "x,y" cells the route may enter —
// click-to-move passes the explored set so a route can never shortcut
// through uncharted corridors. Solver/compass calls omit it (full maze).
export function routeBetween(maze, from, to, blocked, allowed) {
  const { cols, rows, cells } = maze;
  const startKey = cellIndex(cols, from.x, from.y);
  const goalKey = cellIndex(cols, to.x, to.y);
  if (startKey === goalKey) return [{ x: from.x, y: from.y }];
  const cameFrom = new Map([[startKey, -1]]);
  const queue = [{ x: from.x, y: from.y }];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    for (const step of openNeighbours(cells, cols, rows, here.x, here.y)) {
      const key = cellIndex(cols, step.x, step.y);
      if (cameFrom.has(key)) continue;
      if (allowed && !allowed.has(step.x + "," + step.y)) continue;
      if (blocked && blocked.has(step.x + "," + step.y) && key !== goalKey) continue;
      cameFrom.set(key, cellIndex(cols, here.x, here.y));
      if (key === goalKey) {
        const path = [];
        let cursor = key;
        while (cursor !== -1) {
          path.push({ x: cursor % cols, y: Math.floor(cursor / cols) });
          cursor = cameFrom.get(cursor);
        }
        return path.reverse();
      }
      queue.push(step);
    }
  }
  return null;
}

export function distancesFrom(maze, from, blocked) {
  const { cols, rows, cells } = maze;
  const dist = new Array(cols * rows).fill(-1);
  dist[cellIndex(cols, from.x, from.y)] = 0;
  const queue = [{ x: from.x, y: from.y }];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const hereDist = dist[cellIndex(cols, here.x, here.y)];
    for (const step of openNeighbours(cells, cols, rows, here.x, here.y)) {
      const key = cellIndex(cols, step.x, step.y);
      if (dist[key] !== -1) continue;
      if (blocked && blocked.has(step.x + "," + step.y)) continue;
      dist[key] = hereDist + 1;
      queue.push(step);
    }
  }
  return dist;
}

export function farthestCell(maze, from) {
  const dist = distancesFrom(maze, from, null);
  let best = { x: from.x, y: from.y };
  let bestDist = 0;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const d = dist[cellIndex(maze.cols, x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { cell: best, distance: bestDist };
}

export function routeLength(maze, from, to, blocked) {
  const route = routeBetween(maze, from, to, blocked);
  return route ? route.length - 1 : -1;
}

export function reachableCells(maze, from, blocked) {
  const dist = distancesFrom(maze, from, blocked);
  const cells = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (dist[cellIndex(maze.cols, x, y)] >= 0) cells.push({ x, y });
    }
  }
  return cells;
}
