// Transforme une zone (zones.js) en carte jouable : relief, eaux, arbres, rochers, accessoires, collisions. Aucune 3D ici.
// Tout ce qui se demande à chaque image (hauteur, profondeur, obstacles proches) est préparé d'avance dans des grilles.
import { ZONES, ACCESSOIRES } from './zones.js';
import { createRng } from './rng.js';

const CASE = 4;        // case de la recherche d'obstacles
const MAILLE = 1.5;    // maille des grilles de relief
const DEMI = 111;      // les grilles couvrent de −111 à +111 m
const COTE = Math.round(2 * DEMI / MAILLE) + 1;

/** Ce que l'eau change. */
export const EAU = {
  profondeur: 0.42,    // au plus : jusqu'au genou
  ralenti: 0.62,       // part de la vitesse qui reste là où l'eau est la plus profonde
  berge: 2.6,          // largeur de la pente qui descend dans l'eau
  ponton: 0.3,         // hauteur d'un ponton au-dessus de l'eau
};

/** Petites bosses du sol, les mêmes partout, plus ou moins fortes selon la zone (`ondes`). */
export function groundHeight(x, z) {
  return 0.55 * Math.sin(x * 0.085 + 0.7) * Math.cos(z * 0.07 - 0.4)
    + 0.28 * Math.sin(x * 0.19 - z * 0.13 + 1.9)
    + 0.1 * Math.cos(x * 0.37 + z * 0.31);
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const doux = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** Distance d'un point à un segment. */
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** Lisse une ligne brisée (Catmull-Rom). */
function smooth(points, sub = 8) {
  const out = [];
  const p = (i) => points[clamp(i, 0, points.length - 1)];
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

/** Distance à des lignes, gardée dans une grille : exacte à `portee` mètres près, `portee` au-delà. */
function grilleLignes(lignes, portee) {
  const g = new Float32Array(COTE * COTE).fill(portee);
  const n = Math.ceil(portee / MAILLE);
  for (const l of lignes) {
    for (let s = 0; s < l.length - 1; s++) {
      const a = l[s], b = l[s + 1];
      const i0 = Math.floor((Math.min(a.x, b.x) + DEMI) / MAILLE) - n, i1 = Math.ceil((Math.max(a.x, b.x) + DEMI) / MAILLE) + n;
      const j0 = Math.floor((Math.min(a.z, b.z) + DEMI) / MAILLE) - n, j1 = Math.ceil((Math.max(a.z, b.z) + DEMI) / MAILLE) + n;
      for (let j = Math.max(0, j0); j <= Math.min(COTE - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(COTE - 1, i1); i++) {
          const d = distSeg(i * MAILLE - DEMI, j * MAILLE - DEMI, a.x, a.z, b.x, b.z);
          if (d < g[j * COTE + i]) g[j * COTE + i] = d;
        }
      }
    }
  }
  return g;
}

/** Lit une grille entre ses points (simple). */
function lit(g, x, z) {
  const u = clamp((x + DEMI) / MAILLE, 0, COTE - 1.001), v = clamp((z + DEMI) / MAILLE, 0, COTE - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * COTE + i;
  return (g[q] * (1 - a) + g[q + 1] * a) * (1 - b) + (g[q + COTE] * (1 - a) + g[q + COTE + 1] * a) * b;
}

/** Lit une grille en douceur (parabole de neuf points) : aucune arête dans les pentes. */
function litDoux(g, x, z, maille = MAILLE, cote = COTE) {
  const u = clamp((x + DEMI) / maille, 1, cote - 2), v = clamp((z + DEMI) / maille, 1, cote - 2);
  const i = Math.round(u), j = Math.round(v), a = u - i, b = v - j;
  const a0 = 0.5 * (0.5 - a) * (0.5 - a), a1 = 0.75 - a * a, a2 = 0.5 * (0.5 + a) * (0.5 + a);
  const q = j * cote + i - 1, p = q - cote, r = q + cote;
  return (g[p] * a0 + g[p + 1] * a1 + g[p + 2] * a2) * 0.5 * (0.5 - b) * (0.5 - b)
    + (g[q] * a0 + g[q + 1] * a1 + g[q + 2] * a2) * (0.75 - b * b)
    + (g[r] * a0 + g[r + 1] * a1 + g[r + 2] * a2) * 0.5 * (0.5 + b) * (0.5 + b);
}

/** Des obstacles ronds, rangés par cases. */
function rangement() {
  const cells = new Map();
  const key = (i, j) => i * 1000 + j;
  const put = (o) => {
    const e = Math.max(0, o.r - 1.2);                      // un gros rocher est rangé dans toutes les cases qu'il couvre
    for (let i = Math.floor((o.x - e) / CASE); i <= Math.floor((o.x + e) / CASE); i++) {
      for (let j = Math.floor((o.z - e) / CASE); j <= Math.floor((o.z + e) / CASE); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(o);
      }
    }
  };
  /** Appelle cb pour chaque obstacle à moins de `reach` du point (approximatif, par cases ; un gros peut revenir deux fois). */
  const forNear = (x, z, reach, cb) => {
    if (!cells.size) return;
    const i0 = Math.floor((x - reach) / CASE), i1 = Math.floor((x + reach) / CASE);
    const j0 = Math.floor((z - reach) / CASE), j1 = Math.floor((z + reach) / CASE);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const c = cells.get(key(i, j));
        if (c) for (let k = 0; k < c.length; k++) cb(c[k]);
      }
    }
  };
  return { put, forNear, vide: () => cells.clear() };
}
/** Pose un accessoire : ses obstacles vont dans `put`. Rend l'accessoire avec sa largeur (`r`). */
function pose(a, put) {
  const forme = ACCESSOIRES[a.type], c = Math.cos(a.rot), s = Math.sin(a.rot);
  let r = 0;
  for (const [dx, dz, rr] of forme.ronds) {
    put({ x: a.x + (dx * c + dz * s) * a.s, z: a.z + (dz * c - dx * s) * a.s, r: rr * a.s, accessoire: a.type });
    r = Math.max(r, (Math.hypot(dx, dz) + rr) * a.s);
  }
  return { ...a, r };
}

/** Le relief et l'eau d'une zone. Les petites bosses (groundHeight) n'y sont pas : elles s'ajoutent à la lecture. */
function relief(zone, falaises) {
  const { relief: R = {}, ondes = 1 } = zone;
  const haut = new Float32Array(COTE * COTE), prof = new Float32Array(COTE * COTE);
  const niveaux = R.niveaux || [], socle = R.socle || 0, monts = Float64Array.from((R.bosses || []).flatMap((b) => [b.x, b.z, b.r, b.h]));   // des nombres à la file : bien plus rapide
  const eaux = (zone.eaux || []).map((e) => ({ ...e }));
  // les grandes hauteurs changent lentement : une grille trois fois plus large suffit
  const pas = MAILLE * 3, cote = Math.ceil(2 * DEMI / pas) + 1, plateaux = niveaux.length ? new Float32Array(cote * cote) : null;
  if (plateaux) for (let q = 0; q < plateaux.length; q++) {
    // chaque point tire le sol vers sa hauteur, d'autant plus fort qu'il est près
    const x = (q % cote) * pas - DEMI, z = ((q / cote) | 0) * pas - DEMI;
    let p = 1e-9, s = 0;
    for (const [nx, nz, nh] of niveaux) {
      const d2 = (x - nx) * (x - nx) + (z - nz) * (z - nz), w = Math.exp(-d2 / 150) + 2e-4 / (1 + d2 / 400);
      p += w; s += w * nh;
    }
    plateaux[q] = s / p;
  }
  // hauteur du sol sans l'eau
  const sec = (x, z) => {
    let h = socle;
    if (plateaux) h += litDoux(plateaux, x, z, pas, cote);
    for (let k = 0; k < monts.length; k += 4) {
      const dx = x - monts[k], dz = z - monts[k + 1], r = monts[k + 2], d2 = dx * dx + dz * dz;
      if (d2 < r * r) h += monts[k + 3] * (1 - doux(Math.sqrt(d2) / r));
    }
    return h;
  };
  for (const e of eaux) e.y = zone.niveauEau ?? sec(e.x, e.z) + groundHeight(e.x, e.z) * ondes - (zone.gel ? 0.02 : 0.12);
  const mur = falaises ? grilleLignes(falaises, 6) : null, iles = zone.iles || [];
  const large = zone.bord === 'eau', falaise = zone.bord === 'falaise', plan = Float64Array.from(eaux.flatMap((e) => [e.x, e.z, e.r, e.y]));
  const maille = (q, x, z) => {
    const bord = Math.sqrt(x * x + z * z) - zone.rayon;
    const onde = groundHeight(x, z) * ondes;
    let h = sec(x, z) + onde;
    // distance à l'eau la plus proche (négative : dedans)
    let d = Infinity, y = 0;
    for (let k = 0; k < plan.length; k += 4) {
      const ex = x - plan[k], ez = z - plan[k + 1], de = Math.sqrt(ex * ex + ez * ez) - plan[k + 2];
      if (de < d) { d = de; y = plan[k + 3]; }
    }
    if (large && bord > -30) {
      // la terre s'arrête : l'eau reprend tout, sauf devant les passages
      let porte = 99;
      for (const p of zone.passages) porte = Math.min(porte, Math.hypot(x - p.x, z - p.z));
      const rive = -bord - 1.5 + 9 * (1 - doux((porte - 4) / 7));
      if (rive < d) { d = rive; y = zone.niveauEau; }
    }
    if (d < 4) for (const ile of iles) d = Math.max(d, ile.r - Math.hypot(x - ile.x, z - ile.z));
    if (d < 4) {
      if (zone.gel) h += (y - h) * (1 - doux(d / 4));                                  // la glace est plate, et porte
      else {
        const fond = y - EAU.profondeur * doux(-d / EAU.berge), rive = y + 0.14;
        h = d < 0 ? fond : rive + (Math.max(h, rive) - rive) * doux(d / 4) - 0.14 * (1 - doux(d / 0.8));
        if (d < 0) prof[q] = y - fond;
      }
    }
    if (mur) h += 3.2 * (1 - doux((mur[q] - 0.6) / 3.2));                              // les barrières font un talus sous les rochers
    if (falaise && bord > -1) h += 9 * doux((bord + 1) / 14);
    haut[q] = h - onde;
  };
  for (let q = 0; q < haut.length; q++) maille(q, (q % COTE) * MAILLE - DEMI, ((q / COTE) | 0) * MAILLE - DEMI);
  return { haut, prof, eaux };
}

const cartes = new Map();

/**
 * La carte d'une zone. La même demande rend toujours la même carte, gardée en mémoire : on peut y revenir sans attendre.
 *  trees  : {x, z, r (rayon du tronc), type, scale, rot, edge}   type : chene sapin bouleau (forêt), mort saule bouleau (marais), sapin mort (cols)
 *  rocks  : {x, z, r, rot, seed, mur?}    mur : rocher d'une barrière, r de 1,6 à 2,7 m
 *  stumps : {x, z, r, rot}                glades : {x, z, r}, sol dégagé   trails : lignes [{x, z}, …] déjà lissées
 *  props  : {type, x, z, rot, s, r}       eaux : {x, z, r, y (hauteur de l'eau)}   iles : {x, z, r}   pontons : {x, z, rot, l, p, y}
 *  height(x, z) : où l'on pose le pied (pontons compris)          terrain(x, z) : le sol nu, pour dessiner la terre sous les pontons
 *  ouvert(x, z) : peut-on y venir à pied ?
 *  profondeur(x, z) : 0 au sec, jusqu'à 0,42 m                    estRefuge(x, z) : vrai là où aucun monstre n'entre
 */
export function createMap(zoneId = 'foret', seed = 7) {
  if (typeof zoneId === 'number') { seed = zoneId; zoneId = 'foret'; }   // ancienne façon d'appeler : createMap(7)
  const cle = `${zoneId}:${seed}`;
  if (!cartes.has(cle)) {
    if (cartes.size > 5) cartes.delete(cartes.keys().next().value);
    cartes.set(cle, dessine(ZONES[zoneId] || ZONES.foret, seed));
  }
  return cartes.get(cle);
}

function dessine(zone, seed) {
  const rng = createRng(seed + zone.id.length * 1000003);
  const { depart, refuge, meutes, lieux, passages, largeurSentier, ondes = 1 } = zone;
  const trails = zone.sentiers.map((s) => smooth(s)), coulees = (zone.coulees || []).map((s) => smooth(s, 5));
  const glades = [
    { x: refuge.x, z: refuge.z, r: zone.clairiere || refuge.r }, ...(Math.hypot(depart.x - refuge.x, depart.z - refuge.z) > 3 ? [{ x: depart.x, z: depart.z, r: depart.r }] : []),
    ...meutes.filter((m) => m.r > 4.5).map(({ x, z, r }) => ({ x, z, r })),
    ...lieux.map(({ x, z, r }) => ({ x, z, r: r * 0.85 })), ...passages.map(({ x, z }) => ({ x, z, r: 5 })),
  ];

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
  const gladeDistance = (x, z) => {
    let best = Infinity;
    for (const g of glades) { const d = Math.hypot(x - g.x, z - g.z) - g.r; if (d < best) best = d; }
    return best;
  };

  // ───── relief, eau, pontons
  const falaises = (zone.falaises || []).map((f) => smooth(f, 6));
  const { haut, prof, eaux } = relief(zone, falaises.length ? falaises : null);
  const terrain = (x, z) => litDoux(haut, x, z) + groundHeight(x, z) * ondes;
  const pontons = zone.accessoires.filter((a) => a.type === 'pont_bois').map((a) => {
    let y = -Infinity, bd = 6;
    for (const e of eaux) { const d = Math.hypot(a.x - e.x, a.z - e.z) - e.r; if (d < bd) { bd = d; y = e.y; } }
    return { x: a.x, z: a.z, rot: a.rot, l: ACCESSOIRES.pont_bois.l * a.s, p: ACCESSOIRES.pont_bois.p * a.s, y: (y > -Infinity ? y : terrain(a.x, a.z)) + EAU.ponton, c: Math.cos(a.rot), sn: Math.sin(a.rot) };
  });
  const surPonton = new Uint8Array(COTE * COTE);           // quelles mailles touchent un ponton : le reste de la carte n'a rien à vérifier
  for (const p of pontons) {
    const n = Math.ceil(3.4 / MAILLE), i0 = Math.round((p.x + DEMI) / MAILLE), j0 = Math.round((p.z + DEMI) / MAILLE);
    for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) surPonton[j * COTE + i] = 1;
  }
  const maille = (x, z) => Math.round(clamp((z + DEMI) / MAILLE, 0, COTE - 1)) * COTE + Math.round(clamp((x + DEMI) / MAILLE, 0, COTE - 1));
  /** Part du ponton sous le pied : 1 dessus, 0 à côté, entre les deux sur le bord. */
  const appui = (p, x, z) => {
    const dx = x - p.x, dz = z - p.z, u = Math.abs(dx * p.c - dz * p.sn) - p.l / 2, v = Math.abs(dx * p.sn + dz * p.c) - p.p / 2;
    return 1 - doux(Math.max(u, v * 0.4) / 0.35);
  };
  const height = (x, z) => {
    const h = terrain(x, z);
    if (!surPonton[maille(x, z)]) return h;
    let y = h;
    for (const p of pontons) { const k = appui(p, x, z); if (k > 0) y = Math.max(y, h + (p.y - h) * k); }
    return y;
  };
  const profondeur = (x, z) => {
    const p = lit(prof, x, z);
    if (p <= 0 || !surPonton[maille(x, z)]) return p;
    for (const o of pontons) if (appui(o, x, z) > 0.5) return 0;
    return p;
  };

  const { put, forNear } = rangement();
  const isFree = (x, z, gap) => {
    let ok = true;
    forNear(x, z, gap + 1.5, (o) => { if (Math.hypot(o.x - x, o.z - z) < Math.max(gap, o.r + 0.8)) ok = false; });
    return ok;
  };

  // ───── ce qui est posé à la main
  const props = zone.accessoires.map((a) => pose(a, put));
  for (const c of zone.coffres) put({ x: c.x, z: c.z, r: 0.5, accessoire: 'coffre' });
  const libres = [...zone.caches, ...zone.objets, ...zone.points, ...zone.pnj, ...(zone.relais || []), ...(zone.evolutions || []).flatMap((e) => e.props || [])];     // rien ne pousse dessus
  const loinDuPose = (x, z, d) => libres.every((o) => Math.hypot(o.x - x, o.z - z) > d);
  const proche = grilleLignes([...trails], 7), secret = grilleLignes([...coulees], 7);
  const degage = (x, z, marge) => lit(proche, x, z) >= largeurSentier + marge && lit(secret, x, z) >= 0.6 + marge * 0.7;
  const auSec = (x, z, d) => eaux.every((e) => (e.x - x) ** 2 + (e.z - z) ** 2 > (e.r + d) ** 2);

  const trees = [], rocks = [], stumps = [];
  // ───── barrières de rochers, sans trou
  const mur = (x, z) => {
    const r = rng.range(1.7, 2.6), o = { x: x + rng.range(-0.3, 0.3), z: z + rng.range(-0.3, 0.3), r, rot: rng.range(0, 6.28), seed: rng.int(1, 9999), mur: true };
    rocks.push(o); put(o);
  };
  const long = (ligne, pas, f) => {
    let reste = 0;
    for (let i = 0; i < ligne.length - 1; i++) {
      const a = ligne[i], b = ligne[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z);
      for (; reste < l; reste += pas) f(a.x + (b.x - a.x) * reste / l, a.z + (b.z - a.z) * reste / l);
      reste -= l;
    }
  };
  for (const f of falaises) long(f, 2.5, mur);
  if (zone.bord === 'falaise') {
    const n = Math.round(2 * Math.PI * (zone.rayon + 1.4) / 2.7);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, x = Math.cos(a) * (zone.rayon + 1.4), z = Math.sin(a) * (zone.rayon + 1.4);
      if (passages.every((p) => Math.hypot(p.x - x, p.z - z) > 5.5)) mur(x, z);
    }
  }

  // ───── arbres
  const base = { chene: 0.42, sapin: 0.34, bouleau: 0.24, mort: 0.3, saule: 0.44 };
  const essence = (x, z, a) => {
    if (zone.theme === 'cols') return a < 0.86 ? 'sapin' : 'mort';
    // des bosquets : le type d'arbre change doucement selon l'endroit
    const k = Math.sin(x * 0.09 + 2) + Math.cos(z * 0.08 - 1) + (a - 0.5) * 1.6;
    if (zone.theme === 'marais') return k > 0.75 ? 'saule' : k < -1.05 ? 'bouleau' : 'mort';
    return k > 0.55 ? 'sapin' : k < -0.75 ? 'bouleau' : 'chene';
  };
  const addTree = (x, z, edge, type = essence(x, z, rng.next()), scale = rng.range(0.85, 1.3) * (edge ? 1.15 : 1)) => {
    const t = { x, z, r: base[type] * scale, type, scale, rot: rng.range(0, Math.PI * 2), edge };
    trees.push(t);
    put(t);
  };
  for (const a of zone.arbresPoses || []) addTree(a.x, a.z, false, a.type, a.s);
  const lance = (combien, essais, liste, f) => { for (let n = 0, but = liste.length + combien; liste.length < but && n < essais; n++) f(); };
  const auHasard = (r, f) => { const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * r; f(Math.cos(a) * d, Math.sin(a) * d); };
  lance(zone.arbres, 20000, trees, () => auHasard(zone.rayon + 1, (x, z) => {
    if (!degage(x, z, 0.7) || gladeDistance(x, z) < 0.6 || !isFree(x, z, zone.ecartArbres) || !loinDuPose(x, z, 1.7)) return;
    if (!auSec(x, z, zone.gel ? 0.5 : zone.theme === 'marais' ? -1.4 : 0.6)) return;       // au marais, quelques troncs ont les pieds dans l'eau
    addTree(x, z, false);
  }));
  lance(zone.arbresBordure, 20000, trees, () => {
    const a = rng.range(0, Math.PI * 2), d = rng.range(zone.rayon + (zone.bord === 'falaise' ? 5 : 1.2), zone.rayonDecor), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (isFree(x, z, 2.5) && passages.every((p) => Math.hypot(p.x - x, p.z - z) > 7)) addTree(x, z, true);
  });
  // ───── rochers et souches
  lance(zone.rochers, 5000, rocks, () => auHasard(zone.rayon - 1, (x, z) => {
    const r = rng.range(0.45, 1.15);
    if (gladeDistance(x, z) < r - 0.4 || !degage(x, z, r) || !isFree(x, z, r + 1.9) || !loinDuPose(x, z, r + 1.3)) return;
    if (!auSec(x, z, r)) return;
    const o = { x, z, r, rot: rng.range(0, 6.28), seed: rng.int(1, 9999) };
    rocks.push(o); put(o);
  }));
  lance(zone.souches, 5000, stumps, () => auHasard(zone.rayon - 4, (x, z) => {
    if (gladeDistance(x, z) < 0 || !degage(x, z, 0.8) || !isFree(x, z, 2.4) || !auSec(x, z, 0.4) || !loinDuPose(x, z, 1.5)) return;
    const o = { x, z, r: rng.range(0.4, 0.6), rot: rng.range(0, 6.28) };
    stumps.push(o); put(o);
  }));

  // ───── ce qu'on peut atteindre à pied : entre deux barrières, certaines poches sont fermées (on pourrait y tomber en se téléportant)
  let ouverte = null;
  if (rocks.some((o) => o.mur)) {
    ouverte = new Uint8Array(COTE * COTE);                 // 0 : pas encore vu, 1 : rocher, 2 : on y va
    for (const o of rocks) if (o.mur) {
      const n = Math.ceil((o.r + 0.4) / MAILLE), i0 = Math.round((o.x + DEMI) / MAILLE), j0 = Math.round((o.z + DEMI) / MAILLE);
      for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) if (Math.hypot(i * MAILLE - DEMI - o.x, j * MAILLE - DEMI - o.z) < o.r + 0.4) ouverte[j * COTE + i] = 1;
    }
    const file = [maille(depart.x, depart.z)];
    ouverte[file[0]] = 2;
    while (file.length) {
      const q = file.pop();
      for (const v of [q + 1, q - 1, q + COTE, q - COTE]) if (!ouverte[v] && Math.hypot((v % COTE) * MAILLE - DEMI, ((v / COTE) | 0) * MAILLE - DEMI) < zone.rayon + 1) { ouverte[v] = 2; file.push(v); }
    }
    // tout contre un rocher, on est encore du bon côté si le chemin passe à moins de 1,5 m
    const pres = Math.ceil(1.5 / MAILLE);
    for (let q = 0; q < ouverte.length; q++) if (ouverte[q] === 1) {
      const i = q % COTE, j = (q / COTE) | 0;
      cherche: for (let b = Math.max(0, j - pres); b <= Math.min(COTE - 1, j + pres); b++) for (let a = Math.max(0, i - pres); a <= Math.min(COTE - 1, i + pres); a++) if (ouverte[b * COTE + a] === 2) { ouverte[q] = 3; break cherche; }
    }
  }
  /** Peut-on venir ici à pied ? Faux dans une poche fermée ; vrai contre un rocher, du côté où l'on passe. */
  const ouvert = (x, z) => !ouverte || ouverte[maille(x, z)] > 1;

  return {
    zone, seed, radius: zone.rayon, radiusDecor: zone.rayonDecor, trees, rocks, stumps, glades, trails, coulees, falaises, props, eaux, iles: zone.iles || [], pontons,
    height, terrain, profondeur, trailDistance, gladeDistance, forNear, ouvert,
    /** Distance au sentier le plus proche, à 7 m au plus : bien plus rapide que trailDistance. */
    sentier: (x, z) => lit(proche, x, z),
    estRefuge: rondDe(refuge),
  };
}

/** « Est-ce dans le refuge ? », pour un refuge qui peut grandir. */
const rondDe = (r) => Object.assign((x, z) => Math.hypot(x - r.x, z - r.z) < r.r, { rond: true });

/**
 * La carte d'une partie : la même que celle de createMap, plus ce qui change avec l'histoire (voir camp.js).
 *  constructions : ce qui a été bâti ou apporté, comme props    refuge : { x, z, r }, il grandit
 *  brume : ce que la Blême ferme (brume.js), ou null            version : augmente à chaque changement
 */
export function vivante(base) {
  const { put, forNear, vide } = rangement(), refuge = { ...base.zone.refuge };
  const m = {
    ...base, base, constructions: [], brume: null, version: 0, refuge,
    forNear(x, z, reach, cb) { base.forNear(x, z, reach, cb); forNear(x, z, reach, cb); },
    ouvert: (x, z) => base.ouvert(x, z) && !(m.brume && m.brume.dist(x, z) > 0.5),
    estRefuge: base.estRefuge.rond ? rondDe(refuge) : base.estRefuge,      // une carte d'essai peut avoir le sien
    /** poteaux : ceux des relais, dessinés à part (render/decor/camp.js) ; ici, on ne fait que buter dedans. */
    construit(props, poteaux = []) { vide(); m.constructions = props.map((a) => pose(a, put)); for (const p of poteaux) pose(p, put); m.version++; },
  };
  return m;
}

/** Part de sa vitesse qu'on garde à cet endroit : 1 au sec ou sur un ponton, moins dans l'eau. Jamais 0. */
export function facteurSol(map, x, z) {
  const p = map.profondeur ? map.profondeur(x, z) : 0;
  return p <= 0.05 ? 1 : 1 - (1 - EAU.ralenti) * Math.min(1, p / EAU.profondeur);
}

/** Sort un rond (rayon r) des obstacles, et le garde dans la zone et hors de la Blême. Modifie et renvoie `p`. */
export function collide(map, p, r) {
  for (let pass = 0; pass < 2; pass++) {
    map.forNear(p.x, p.z, r + 1.5, (o) => {
      const dx = p.x - o.x, dz = p.z - o.z, min = o.r + r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) return;
      const d = Math.sqrt(d2);
      p.x = o.x + (d > 1e-6 ? dx / d : 1) * min;           // en plein milieu (on vient de bâtir ici) : il faut bien sortir d'un côté
      p.z = o.z + (d > 1e-6 ? dz / d : 0) * min;
    });
  }
  const d = Math.hypot(p.x, p.z), lim = map.radius - r;
  if (d > lim) { p.x *= lim / d; p.z *= lim / d; }
  if (map.brume) map.brume.retient(p, r);
  return p;
}

/** Un rond tient-il ici, sans rien toucher ? */
function tient(map, x, z, r) {
  let ok = Math.hypot(x, z) <= map.radius - r && map.ouvert(x, z) && !(map.brume && map.brume.dist(x, z) > -r);
  if (ok) map.forNear(x, z, r + 1.5, (o) => { if (Math.hypot(o.x - x, o.z - z) < o.r + r - 0.02) ok = false; });
  return ok;
}
/** Peut-on quitter cet endroit à pied ? De proche en proche, jusqu'à 4 m : entre les pieds d'une tour et une palissade, on tient, mais on n'en sort pas. */
function sort(map, x, z, r) {
  if (!tient(map, x, z, r)) return false;
  const pas = 0.3, vu = new Set([0]), file = [[0, 0]];
  for (let n = 0; n < file.length; n++) {
    const [i, j] = file[n];
    if (Math.hypot(i, j) * pas > 4) return true;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const q = a * 1000 + b;
      if (vu.has(q)) continue;
      vu.add(q);
      if (tient(map, x + a * pas, z + b * pas, r)) file.push([a, b]);
    }
  }
  return false;
}
/** Quelque chose vient d'être bâti, peut-être sous ses pieds : il fait un pas jusqu'à l'endroit le plus proche d'où l'on peut repartir. Modifie et renvoie `p`. */
export function degage(map, p, r) {
  if (sort(map, p.x, p.z, r)) return p;
  for (let d = 0.3; d < 8; d += 0.3) for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
    if (sort(map, x, z, r)) { p.x = x; p.z = z; return p; }
  }
  return collide(map, p, r);
}

/** Corrige une direction (unitaire) pour contourner l'obstacle le plus proche devant. */
export function steer(map, x, z, dx, dz, r, look, stopAt = Infinity) {
  let best = null, bestSide = 0, bestAt = 0, bestP = Math.min(look, stopAt);
  map.forNear(x, z, look + 1.5, (o) => {
    const ox = o.x - x, oz = o.z - z;
    const p = ox * dx + oz * dz;
    if (p <= 0 || p - o.r >= bestP) return;
    const side = ox * dz - oz * dx; // position de l'obstacle de part et d'autre du trajet
    if (Math.abs(side) < o.r + r + 0.12) { best = o; bestSide = side; bestAt = p; bestP = p - o.r; }
  });
  if (!best) return { x: dx, z: dz };
  const need = best.r + r + 0.2 - Math.abs(bestSide);
  const w = Math.min(2.5, need / Math.max(0.35, bestAt - best.r * 0.6)) * 1.6;
  const s = bestSide >= 0 ? -1 : 1;
  const nx = dx + dz * s * w, nz = dz - dx * s * w;
  const l = Math.hypot(nx, nz) || 1;
  return { x: nx / l, z: nz / l };
}
