// Deterministic random numbers, so every atlas page can be replayed.
// A tiny mulberry-style generator: same seed, same maze, every time.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(random, limit) {
  return Math.floor(random() * limit);
}

export function shuffled(random, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(random, i + 1);
    const held = copy[i];
    copy[i] = copy[j];
    copy[j] = held;
  }
  return copy;
}

export function seedForLevel(levelNumber, runSeed) {
  // Spread neighbouring levels far apart in seed space, then avalanche
  // the bits so consecutive pages never share a family resemblance.
  let seed = (runSeed ^ Math.imul(levelNumber + 1, 0x85ebca6b)) >>> 0;
  seed ^= seed >>> 16;
  seed = Math.imul(seed, 0x21f0aaad);
  seed ^= seed >>> 15;
  return seed >>> 0;
}
