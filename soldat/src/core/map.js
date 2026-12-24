// La forêt : position des arbres, rochers, sentiers, clairières. Aucune 3D ici.
import { FORET } from './data.js';
import { createRng } from './rng.js';

const CASE = 4; // taille d'une case de la grille de recherche des obstacles

/** Hauteur du sol (petites bosses douces). Partagée par les règles et la 3D. */
export function groundHeight(x, z) {
  return 0.55 * Math.sin(x * 0.085 + 0.7) * Math.cos(z * 0.07 - 0.4)
    + 0.28 * Math.sin(x * 0.19 - z * 0.13 + 1.9)
    + 0.1 * Math.cos(x * 0.37 + z * 0.31);
}

/** Distance d'un point à un segment. */
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** Lisse une ligne brisée (Catmull-Rom). */
function smooth(points, sub = 8) {
  const out = [];
  const p = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t
        + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push({ x: f(0), z: f(1) });
    }
  }
  const last = points[points.length - 1];
  out.push({ x: last[0], z: last[1] });
  return out;
}

/**
 * Crée la forêt.
 * trees  : {x, z, r (rayon du tronc), type: 'chene'|'sapin'|'bouleau', scale, rot, edge}
 * rocks  : {x, z, r, rot, seed}      stumps : {x, z, r, rot}
 * glades : {x, z, r}                 trails : tableau de lignes [{x,z}, …] déjà lissées
 */
export function createMap(seed = 7) {
  const rng = createRng(seed);
  const { depart, meutes } = FORET;
  const glades = [{ x: depart.x, z: depart.z, r: depart.r }, ...meutes.map(({ x, z, r }) => ({ x, z, r }))];
  const trails = FORET.sentiers.map((s) => smooth(s));

  const trailDistance = (x, z) => {
    let best = Infinity;
    for (const t of trails) {
      for (let i = 0; i < t.length - 1; i++) {
        const d = distSeg(x, z, t[i].x, t[i].z, t[i + 1].x, t[i + 1].z);
        if (d < best) best = d;
      }
    }
    return best;
  };
  /** Distance au bord de la clairière la plus proche (négatif = dedans). */
  const gladeDistance = (x, z) => Math.min(...glades.map((g) => Math.hypot(x - g.x, z - g.z) - g.r));

  const cells = new Map();
  const key = (i, j) => i * 1000 + j;
  const put = (o) => {
    const k = key(Math.floor(o.x / CASE), Math.floor(o.z / CASE));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(o);
  };
  /** Appelle cb pour chaque obstacle à moins de `reach` du point (approximatif, par cases). */
  const forNear = (x, z, reach, cb) => {
    const i0 = Math.floor((x - reach) / CASE), i1 = Math.floor((x + reach) / CASE);
    const j0 = Math.floor((z - reach) / CASE), j1 = Math.floor((z + reach) / CASE);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const c = cells.get(key(i, j));
        if (c) for (const o of c) cb(o);
      }
    }
  };
  const isFree = (x, z, gap) => {
    let ok = true;
    forNear(x, z, gap + 1.5, (o) => { if (Math.hypot(o.x - x, o.z - z) < gap) ok = false; });
    return ok;
  };

  const trees = [], rocks = [], stumps = [];
  const addTree = (x, z, edge) => {
    const a = rng.next();
    // des bosquets : le type d'arbre change doucement selon l'endroit
    const zone = Math.sin(x * 0.09 + 2) + Math.cos(z * 0.08 - 1) + (a - 0.5) * 1.6;
    const type = zone > 0.55 ? 'sapin' : zone < -0.75 ? 'bouleau' : 'chene';
    const scale = rng.range(0.85, 1.3) * (edge ? 1.15 : 1);
    const base = type === 'bouleau' ? 0.24 : type === 'sapin' ? 0.34 : 0.42;
    const t = { x, z, r: base * scale, type, scale, rot: rng.range(0, Math.PI * 2), edge };
    trees.push(t);
    put(t);
  };
  let tries = 0;
  while (trees.length < FORET.arbres && tries++ < 20000) {
    const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * (FORET.rayon + 1);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (gladeDistance(x, z) < 0.6 || trailDistance(x, z) < FORET.largeurSentier + 0.7) continue;
    if (isFree(x, z, FORET.ecartArbres)) addTree(x, z, false);
  }
  tries = 0;
  const inner = trees.length;
  while (trees.length < inner + FORET.arbresBordure && tries++ < 20000) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(FORET.rayon + 1.2, FORET.rayonDecor);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (isFree(x, z, 2.5)) addTree(x, z, true);
  }
  tries = 0;
  while (rocks.length < FORET.rochers && tries++ < 5000) {
    const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * FORET.rayon;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, r = rng.range(0.45, 1.15);
    if (gladeDistance(x, z) < r - 0.4 || trailDistance(x, z) < FORET.largeurSentier + r) continue;
    if (!isFree(x, z, r + 1.9)) continue;
    const o = { x, z, r, rot: rng.range(0, 6.28), seed: rng.int(1, 9999) };
    rocks.push(o); put(o);
  }
  tries = 0;
  while (stumps.length < FORET.souches && tries++ < 5000) {
    const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * (FORET.rayon - 4);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (gladeDistance(x, z) < 0 || trailDistance(x, z) < FORET.largeurSentier + 0.8 || !isFree(x, z, 2.4)) continue;
    const o = { x, z, r: rng.range(0.4, 0.6), rot: rng.range(0, 6.28) };
    stumps.push(o); put(o);
  }

  return {
    seed, radius: FORET.rayon, trees, rocks, stumps, glades, trails,
    height: groundHeight, trailDistance, gladeDistance, forNear,
  };
}

/** Sort un rond (rayon r) des obstacles et le garde dans la forêt. Modifie et renvoie `p`. */
export function collide(map, p, r) {
  for (let pass = 0; pass < 2; pass++) {
    map.forNear(p.x, p.z, r + 1.5, (o) => {
      const dx = p.x - o.x, dz = p.z - o.z, min = o.r + r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) return;
      const d = Math.sqrt(d2) || 0.001;
      p.x = o.x + (dx / d) * min;
      p.z = o.z + (dz / d) * min;
    });
  }
  const d = Math.hypot(p.x, p.z), lim = map.radius - r;
  if (d > lim) { p.x *= lim / d; p.z *= lim / d; }
  return p;
}

/** Corrige une direction (unitaire) pour contourner l'obstacle le plus proche devant. */
export function steer(map, x, z, dx, dz, r, look, stopAt = Infinity) {
  let best = null, bestP = Math.min(look, stopAt);
  map.forNear(x, z, look + 1.5, (o) => {
    const ox = o.x - x, oz = o.z - z;
    const p = ox * dx + oz * dz;
    if (p <= 0 || p - o.r >= bestP) return;
    const side = ox * dz - oz * dx; // position de l'obstacle de part et d'autre du trajet
    if (Math.abs(side) < o.r + r + 0.12) { best = { side, p, o }; bestP = p - o.r; }
  });
  if (!best) return { x: dx, z: dz };
  const need = best.o.r + r + 0.2 - Math.abs(best.side);
  const w = Math.min(2.5, need / Math.max(0.35, best.p - best.o.r * 0.6)) * 1.6;
  const s = best.side >= 0 ? -1 : 1;
  const nx = dx + dz * s * w, nz = dz - dx * s * w;
  const l = Math.hypot(nx, nz) || 1;
  return { x: nx / l, z: nz / l };
}
