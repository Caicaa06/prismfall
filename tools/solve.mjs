#!/usr/bin/env node
/* Prismfall level verifier.
   Reads the LEVELS array straight out of ../index.html, validates level
   structure, then brute-forces every mirror/splitter state (2^n) to prove:
     - the starting state is NOT already solved
     - at least one solution lights every crystal
     - par equals the minimum number of rotations from the start state
   Usage: node tools/solve.mjs   (exit code 1 if any level fails) */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const htmlPath = join(dirname(fileURLToPath(import.meta.url)), "..", "index.html");
const html = readFileSync(htmlPath, "utf8");
const match = html.match(/\/\*LEVELS_START\*\/([\s\S]*?)\/\*LEVELS_END\*\//);
if (!match) { console.error("FAIL: LEVELS markers not found in index.html"); process.exit(1); }
const LEVELS = JSON.parse(match[1]);

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];        // N E S W
const REFLECT = [[1, 0, 3, 2], [3, 2, 1, 0]];            // "/" then "\"

/* Independent re-implementation of the game's beam simulation.
   Returns the set of lit crystal indexes for a rotatable-state array
   (mirrors first, then splitters; 0 = "/", 1 = "\"). */
function litCrystals(level, states) {
  const rotAt = new Map();
  level.mirrors.forEach((m, i) => rotAt.set(m.x + "," + m.y, { type: "mirror", state: states[i] }));
  level.splitters.forEach((s, i) =>
    rotAt.set(s.x + "," + s.y, { type: "splitter", state: states[level.mirrors.length + i] }));
  const wallAt = new Set(level.walls.map(w => w[0] + "," + w[1]));
  const emitterAt = new Set(level.emitters.map(e => e.x + "," + e.y));
  const crystalAt = new Map(level.crystals.map((c, i) => [c.x + "," + c.y, { ...c, idx: i }]));
  const portalAt = new Map();
  level.portals.forEach(p => {
    const twin = level.portals.find(q => q.id === p.id && q !== p);
    if (twin) portalAt.set(p.x + "," + p.y, twin);
  });

  const lit = new Set(), visited = new Set();
  const queue = level.emitters.map(e => ({ x: e.x, y: e.y, dir: e.dir, color: e.color }));
  while (queue.length) {
    let { x, y, dir, color } = queue.shift();
    for (let guard = 0; guard < 400; guard++) {
      const key = x + "," + y + "," + dir + "," + color;
      if (visited.has(key)) break;
      visited.add(key);
      const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
      if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h) break;
      const cell = nx + "," + ny;
      if (wallAt.has(cell) || emitterAt.has(cell)) break;
      const crystal = crystalAt.get(cell);
      if (crystal && crystal.color === color) lit.add(crystal.idx);
      const rot = rotAt.get(cell);
      if (rot) {
        const reflected = REFLECT[rot.state][dir];
        if (rot.type === "splitter") queue.push({ x: nx, y: ny, dir: reflected, color });
        else dir = reflected;
        x = nx; y = ny; continue;
      }
      const twin = portalAt.get(cell);
      if (twin) { x = twin.x; y = twin.y; continue; }
      x = nx; y = ny;
    }
  }
  return lit;
}

function validate(level, idx) {
  const errors = [];
  const occupied = new Map();
  const claim = (x, y, what) => {
    if (x < 0 || y < 0 || x >= level.w || y >= level.h)
      errors.push(`${what} at ${x},${y} is out of bounds`);
    const k = x + "," + y;
    if (occupied.has(k)) errors.push(`${what} overlaps ${occupied.get(k)} at ${k}`);
    occupied.set(k, what);
  };
  level.walls.forEach(([x, y]) => claim(x, y, "wall"));
  level.emitters.forEach(e => {
    claim(e.x, e.y, "emitter");
    if (![0, 1, 2, 3].includes(e.dir)) errors.push(`emitter at ${e.x},${e.y} has bad dir ${e.dir}`);
  });
  [...level.mirrors, ...level.splitters].forEach(r => {
    claim(r.x, r.y, "rotatable");
    if (r.s !== 0 && r.s !== 1) errors.push(`rotatable at ${r.x},${r.y} has bad state ${r.s}`);
  });
  level.portals.forEach(p => claim(p.x, p.y, "portal"));
  level.crystals.forEach(c => claim(c.x, c.y, "crystal"));
  const portalIds = {};
  level.portals.forEach(p => { portalIds[p.id] = (portalIds[p.id] || 0) + 1; });
  Object.entries(portalIds).forEach(([id, n]) => {
    if (n !== 2) errors.push(`portal id ${id} appears ${n} times (must be exactly 2)`);
  });
  const emitterColors = new Set(level.emitters.map(e => e.color));
  level.crystals.forEach(c => {
    if (!emitterColors.has(c.color))
      errors.push(`crystal at ${c.x},${c.y} is ${c.color} but no ${c.color} emitter exists`);
  });
  if (!level.crystals.length) errors.push("level has no crystals");
  if (!level.emitters.length) errors.push("level has no emitters");
  const n = level.mirrors.length + level.splitters.length;
  if (n > 16) errors.push(`${n} rotatables exceeds the 16 limit`);
  if (errors.length) console.error(`  level ${idx + 1} structure errors:\n    - ` + errors.join("\n    - "));
  return errors.length === 0;
}

let allOk = true;
console.log(`Prismfall solver — ${LEVELS.length} levels from index.html\n`);
LEVELS.forEach((level, idx) => {
  const n = level.mirrors.length + level.splitters.length;
  const start = [...level.mirrors, ...level.splitters].map(r => r.s);
  const startLit = litCrystals(level, start).size;
  const total = level.crystals.length;

  let solutions = 0, minFlips = Infinity, example = null;
  for (let mask = 0; mask < (1 << n); mask++) {
    const states = Array.from({ length: n }, (_, i) => (mask >> i) & 1);
    if (litCrystals(level, states).size === total) {
      solutions++;
      const flips = states.filter((s, i) => s !== start[i]).length;
      if (flips < minFlips) { minFlips = flips; example = states; }
    }
  }

  const problems = [];
  if (!validate(level, idx)) problems.push("structure invalid");
  if (startLit === total) problems.push("starting state is already solved");
  if (solutions === 0) problems.push("NO SOLUTION exists");
  if (solutions > 0 && minFlips !== level.par)
    problems.push(`par is ${level.par} but minimum rotations = ${minFlips}`);
  if (solutions > 0 && litCrystals(level, example).size !== total)
    problems.push("example solution does not light all crystals");
  if (problems.length) allOk = false;

  console.log(
    `${problems.length ? "FAIL" : " OK "}  ${String(idx + 1).padStart(2)}. ${level.name.padEnd(28)}` +
    `${level.w}x${level.h}  rotatables=${n} (2^${n}=${1 << n})  crystals=${total}  ` +
    `start lit=${startLit}/${total}  solutions=${solutions}  min flips=${minFlips}  par=${level.par}` +
    (problems.length ? `\n       -> ${problems.join("; ")}` : "")
  );
});

console.log(allOk
  ? `\nAll ${LEVELS.length} levels verified: solvable, start unsolved, par = minimum rotations.`
  : "\nVERIFICATION FAILED — see FAIL lines above.");
process.exit(allOk ? 0 : 1);
