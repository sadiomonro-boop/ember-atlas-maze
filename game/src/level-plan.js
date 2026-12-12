// The eight atlas pages. Each page grows, loops more, locks more doors
// and starts with a leaner lantern, so difficulty has a visible reason.

export const LEVELS = [
  { name: "First Ink", cols: 15, rows: 11, loops: 2, doors: 0, oilFlasks: 3, compasses: 2, startOil: 100 },
  { name: "Copper Hollow", cols: 17, rows: 12, loops: 3, doors: 1, oilFlasks: 3, compasses: 2, startOil: 100 },
  { name: "The Silt Galleries", cols: 19, rows: 13, loops: 5, doors: 1, oilFlasks: 4, compasses: 2, startOil: 95 },
  { name: "Violet Undercroft", cols: 21, rows: 14, loops: 7, doors: 2, oilFlasks: 4, compasses: 2, startOil: 95 },
  { name: "Salt and Cinder", cols: 23, rows: 15, loops: 9, doors: 2, oilFlasks: 5, compasses: 3, startOil: 90 },
  { name: "The Long Margin", cols: 25, rows: 16, loops: 12, doors: 2, oilFlasks: 5, compasses: 3, startOil: 90 },
  { name: "Obsidian Index", cols: 27, rows: 17, loops: 15, doors: 3, oilFlasks: 6, compasses: 3, startOil: 85 },
  { name: "The Last Page", cols: 29, rows: 18, loops: 18, doors: 3, oilFlasks: 6, compasses: 4, startOil: 85 },
];

export function levelPlan(index) {
  const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
  return LEVELS[clamped];
}

export function levelCount() {
  return LEVELS.length;
}

// Oil is the wrong-turn tax: every step burns a little, a dead end
// burns more, and a flask buys the light back.
export const OIL_PER_STEP = 0.32;
export const OIL_DEAD_END = 2.4;
export const OIL_FLASK = 34;
export const COMPASS_PULSE_MS = 2600;
export const COMPASS_HINT_CELLS = 9; // turns revealed per pulse
export const OIL_LOW_WARNING = 26; // lantern flickers below this
