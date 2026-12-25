// Formes ajoutées aux bêtes : cornes, mèches, mousse, glaçons, champignons, yeux creux… Tout est calculé, rien n'est dessiné à la main.
// Une forme = { pos: [Vector3], tri: [[a, b, c]] } ; on l'ajoute avec modele.ajoute(forme, { os | poids, couleur, … }).
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = (h) => new THREE.Color(h);
const memo = new Map();
const col = (c) => { if (c.isColor) return c; if (!memo.has(c)) memo.set(c, new THREE.Color(c)); return memo.get(c); };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => col(a).clone().lerp(col(b), clamp(t));
export const doux = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Hasard stable : le même à chaque fabrication. */
export function hasard(graine = 1) { let s = graine * 7919 + 13; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); }; }
/** Bruit doux dans l'espace (−1 à 1), pour les taches et les bords irréguliers. */
export const bruit = (p, f = 1, g = 0) => (Math.sin(p.x * f * 1.7 + g + 1.3 * Math.sin(p.y * f * 1.1 + g)) + Math.sin(p.y * f * 2.3 + g * 2 + 1.7 * Math.sin(p.z * f * 0.9)) + Math.sin(p.z * f * 1.9 - g + 1.1 * Math.sin(p.x * f * 1.4))) / 3;

/** Repère perpendiculaire à une direction. */
export function repere(d, haut = V(0, 1, 0)) { const w = d.clone().normalize(), u = V().crossVectors(Math.abs(w.dot(haut)) > 0.95 ? V(1, 0, 0) : haut, w).normalize(); return { u, v: V().crossVectors(w, u), w }; }

/**
 * Tube tendu sur une courbe. anneaux : [{ p, rx, ry, j? }] ; rx en travers, ry dans l'épaisseur (haut) ; seg côtés.
 * o : { haut (direction du « dessus »), boutA, boutB (longueur du bout arrondi, false = ouvert), e (exposant : 2 rond, 3 carré) }
 * La forme rend aussi k[i] (rang de l'anneau) et a[i] (angle, π/2 = dessus) de chaque sommet, pour peindre et accrocher.
 */
export function tube(anneaux, seg = 8, o = {}) {
  const pos = [], tri = [], k = [], a = [], n = anneaux.length, haut = o.haut || V(0, 1, 0), P = anneaux.map((r) => r.p), e = 2 / (o.e || 2);
  const dir = P.map((p, i) => V().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize());
  let u = null;
  anneaux.forEach((r, i) => {
    const w = dir[i];
    if (!u || o.fixe) u = V().crossVectors(Math.abs(w.dot(haut)) > 0.98 ? V(0, 0, w.y > 0 ? -1 : 1) : haut, w).normalize(); else u.addScaledVector(w, -u.dot(w)).normalize();
    const v = V().crossVectors(w, u);
    for (let s = 0; s < seg; s++) { const t = (s + (o.decale || 0)) / seg * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), h = q < 0 && r.bas !== undefined ? r.bas : r.ry ?? r.rx; pos.push(r.p.clone().addScaledVector(u, r.rx * Math.sign(c) * Math.abs(c) ** e).addScaledVector(v, h * Math.sign(q) * Math.abs(q) ** e)); k.push(i); a.push(t); }
  });
  // u × v = w : les côtés tournent dans le sens direct vus de l'avant
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < seg; s++) { const x = i * seg + s, y = i * seg + (s + 1) % seg; tri.push([x, y, y + seg], [x, y + seg, x + seg]); }
  for (const [i, b, sens] of [[0, o.boutA ?? 0.4, -1], [n - 1, o.boutB ?? 0.4, 1]]) { if (b === false) continue; const c = pos.length; pos.push(P[i].clone().addScaledVector(dir[i], sens * b * anneaux[i].rx)); k.push(i); a.push(Math.PI / 2); for (let s = 0; s < seg; s++) { const x = i * seg + s, y = i * seg + (s + 1) % seg; tri.push(sens > 0 ? [x, y, c] : [y, x, c]); } }
  return { pos, tri, k, a, n };
}

/** Corne, griffe, glaçon : part de p vers d, longueur l, rayon r ; courbe : direction vers laquelle elle se recourbe. */
export function pointe(p, d, l, r, { seg = 5, courbe = null, crans = 3, plat = 1 } = {}) {
  const w = d.clone().normalize(), an = []; for (let i = 0; i <= crans; i++) { const t = i / crans, q = p.clone().addScaledVector(w, l * t); if (courbe) q.addScaledVector(courbe, l * t * t); const e = i === crans ? 0.02 : (1 - t) ** 0.8; an.push({ p: q, rx: r * e, ry: r * e * plat }); }
  return tube(an, seg, { boutA: false, boutB: 0 });
}
/** Boule cabossée. */
export function boule(p, rx, ry = rx, rz = rx, { detail = 1, bosse = 0, graine = 1, d = null } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position, vus = new Map(), pos = [], tri = [], h = hasard(graine), num = [], R = d ? repere(d) : null;
  for (let i = 0; i < P.count; i++) { const v = V().fromBufferAttribute(P, i), c = v.toArray().map((x) => x.toFixed(3)).join(); if (!vus.has(c)) { vus.set(c, pos.length); const k = 1 + h(-bosse, bosse), q = V(v.x * rx * k, v.y * ry * k, v.z * rz * k); pos.push(R ? p.clone().addScaledVector(R.u, q.x).addScaledVector(R.w, q.y).addScaledVector(R.v, q.z) : p.clone().add(q)); } num.push(vus.get(c)); }
  for (let i = 0; i < num.length; i += 3) tri.push(R ? [num[i], num[i + 2], num[i + 1]] : [num[i], num[i + 1], num[i + 2]]);
  return { pos, tri };
}
/** Mèche de fourrure ou d'écorce : plate, pointue, couchée le long de d sur la surface (normale n). t[i] : 0 racine, 1 pointe. */
export function meche(p, n, d, long, large, epais, leve = 0) {
  const w = d.clone().addScaledVector(n, -d.dot(n)).normalize(), s = V().crossVectors(n, w), at = (l, x, y) => p.clone().addScaledVector(w, l * long).addScaledVector(s, x * large).addScaledVector(n, y);
  const pos = [at(-0.15, 0.45, -epais), at(-0.15, 0, -epais * 0.3), at(-0.15, -0.45, -epais), at(-0.15, 0, -epais * 1.8), at(0.42, 0.45, leve * 0.35 - epais * 0.2), at(0.4, 0, leve * 0.4 + epais * 0.6), at(0.42, -0.45, leve * 0.35 - epais * 0.2), at(0.42, 0, leve * 0.2 - epais * 0.9), at(1, 0, leve)], tri = [];
  for (let i = 0; i < 4; i++) { const a = i, b = (i + 1) % 4; tri.push([a, b, b + 4], [a, b + 4, a + 4], [a + 4, b + 4, 8]); }
  return { pos, tri, t: [0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 1] };
}
/** Bande mince (algue, chiffon) le long de points ; larg : largeurs ; n : vers l'extérieur. Deux faces, bout déchiré. */
export function ruban(points, larg, n, epais = 0.006, dechire = 0.5) {
  const pos = [], tri = [], t = [], m = points.length, w = V();
  points.forEach((p, i) => { w.subVectors(points[Math.min(m - 1, i + 1)], points[Math.max(0, i - 1)]).normalize(); const s = V().crossVectors(n, w).normalize(), l = larg[Math.min(i, larg.length - 1)] / 2, bout = i === m - 1 ? dechire * l : 0; for (const [x, y, z] of [[1, 0, bout], [0.1, 1.6, -bout * 0.7], [-1, 0, bout * 1.9], [-0.1, -0.6, -bout * 0.7]]) { pos.push(p.clone().addScaledVector(s, x * l).addScaledVector(n, y * epais).addScaledVector(w, z)); t.push(i / (m - 1)); } });
  for (let i = 0; i < m - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; tri.push([a, b, b + 4], [a, b + 4, a + 4]); }
  for (const [o, s] of [[0, 1], [(m - 1) * 4, 0]]) for (const f of [[0, 1, 3], [1, 2, 3]]) { const q = f.map((x) => x + o); tri.push(s ? [q[0], q[2], q[1]] : q); }
  // sens des faces : vérifié sur le volume, retourné s'il le faut
  let vol = 0; for (const [a, b, c] of tri) vol += pos[a].dot(V().crossVectors(pos[b], pos[c])); if (vol < 0) tri.forEach((f) => f.reverse());
  return { pos, tri, t };
}
/** Bloc de cristal ou de glace : prisme à pointe. À peindre avec pli: 1 (facettes). */
export function cristal(p, d, l, r, { seg = 5, graine = 1 } = {}) { const h = hasard(graine), w = d.clone().normalize(), q = (t) => p.clone().addScaledVector(w, l * t), o = V(h(-1, 1), h(-1, 1), h(-1, 1)).multiplyScalar(r * 0.35); return tube([{ p: q(-0.1), rx: r * 0.7 }, { p: q(0.12), rx: r }, { p: q(0.66), rx: r * 0.72 }, { p: q(1).add(o), rx: r * 0.03 }], seg, { boutA: 0, boutB: 0, decale: h() }); }

/** Petit champignon : pied et chapeau (deux formes). n : direction, s : taille du chapeau. */
export function champi(m, q, { s = 0.1, haut = 1.2, chapeau = 0x8d5b4a, bord = 0xd9c9a6, pied = 0xcfc3a6, dessous = 0x6b5a50, dir = null, seg = 7, tache = null, lueur = 0 } = {}) {
  const n = (dir || q.n).clone().normalize(), o = q.p.clone().addScaledVector(q.n, -s * 0.15), top = o.clone().addScaledVector(n, s * haut);
  m.ajoute(tube([{ p: o, rx: s * 0.26 }, { p: o.clone().lerp(top, 0.6), rx: s * 0.18 }, { p: top, rx: s * 0.2 }], 5, { boutA: false, boutB: false }), { poids: q.poids, couleur: (p) => mix(pied, dessous, doux(0.4, 1, p.distanceTo(o) / (s * haut)) * 0.6), trait: 0.5 });
  const L = (t) => top.clone().addScaledVector(n, s * t), g = tube([{ p: L(0.12), rx: s * 0.3 }, { p: L(-0.1), rx: s * 0.92 }, { p: L(0.02), rx: s }, { p: L(0.32), rx: s * 0.78 }, { p: L(0.55), rx: s * 0.4 }], seg, { boutA: 0, boutB: 0.25, fixe: true });
  m.ajoute(g, { poids: q.poids, couleur: (p, i) => (g.k[i] < 1 ? col(dessous) : g.k[i] < 2 ? mix(dessous, bord, 0.7) : g.k[i] < 3 ? col(bord) : tache && (i * 7) % 5 < 1 ? col(tache) : mix(bord, chapeau, g.k[i] < 4 ? 0.85 : 1)), lueur: (p, i) => (g.k[i] < 2 ? lueur : 0), pli: 70, trait: 0.8 });
}

/**
 * Décalque : une pastille qui épouse la surface (œil, bouche, plaie, tache). On lance un rayon par point.
 * c : centre devant la surface, d : direction du regard vers le corps, haut ; rayon(a) → [x, y] du bord ; anneaux : [part du rayon, couleur, lueur]
 */
export function decalque(m, c, d, haut, bord, anneaux, { seg = 14, ecart = 0.004, avant = 0.12, pour = {} } = {}) {
  const w = d.clone().normalize(), u = V().crossVectors(w, haut).normalize(), v = V().crossVectors(u, w), pos = [], poids = [], tri = [], num = []; let pr = m.touche(c.clone().addScaledVector(w, -avant), w);
  const met = (x, y, k) => { const o = c.clone().addScaledVector(u, x).addScaledVector(v, y), h = m.touche(o.clone().addScaledVector(w, -avant), w) || pr; if (!h) throw new Error(`${m.R.source} : décalque à côté du corps`); pr = h; const q = o.clone().addScaledVector(w, V().subVectors(h.p, o).dot(w)); pos.push(q.addScaledVector(w, -ecart * (1 + k * 0.35))); poids.push(h.poids); };
  anneaux.forEach(([r], k) => { num.push(pos.length); if (r === 0) met(0, 0, k); else for (let s = 0; s < seg; s++) { const [x, y] = bord(s / seg * Math.PI * 2); met(x * r, y * r, k); } });
  for (let k = 0; k < anneaux.length - 1; k++) for (let s = 0; s < seg; s++) { const a = num[k] + s, b = num[k] + (s + 1) % seg; if (anneaux[k + 1][0] === 0) tri.push([a, b, num[k + 1]]); else tri.push([a, b, num[k + 1] + (s + 1) % seg], [a, num[k + 1] + (s + 1) % seg, num[k + 1] + s]); }
  const rang = (i) => { let k = 0; while (k < num.length - 1 && i >= num[k + 1]) k++; return k; };
  return m.ajoute({ pos, tri }, { poidsDe: (p, i) => poids[i], couleur: (p, i) => col(anneaux[rang(i)][1]), lueur: (p, i) => anneaux[rang(i)][2] || 0, trait: 0, creux: false, pli: 180, ...pour });
}

const BLEU = { bord: 0x07090f, creux: 0x03050a, eau: 0x0c3a5c, vif: 0x6cc8f4, coeur: 0xeafaff };
/**
 * Œil blêmi : creux sombre, lueur bleu pâle au fond. c : [x, y, z] tout près de l'œil (ou [x, y], cherché depuis l'avant), d : direction du regard de l'œil (vers l'extérieur),
 * l, h : demi-largeur et demi-hauteur du creux ; pente : coin extérieur relevé (colère) ; coupe : paupière du haut baissée (0 à 1) ; feu : taille de la lueur.
 */
export function oeil(m, { c, d, l, h, pente = 0.35, coupe = 0.45, feu = 0.62, peau = 0x20222c, seg = 14, couleurs = {}, ecart = 0.004, avant = 0.12, haut = V(0, 1, 0) }) {
  const K = { ...BLEU, ...couleurs }, D = V(...d).normalize(), s = Math.sign(D.x || c[0]) || 1;
  if (c.length < 3) { const q = m.touche(V(c[0], c[1], 5), V(0, 0, -1)); if (!q) throw new Error(`${m.R.source} : œil à côté du visage`); c = [c[0], c[1], q.p.z]; }   // [x, y] : trouvé depuis l'avant
  const cp = Math.cos(pente), sp = Math.sin(pente) * s;
  const bord = (a) => { const x = Math.cos(a) * l, y0 = Math.sin(a), y = y0 * h * (y0 > 0 ? 1 - coupe : 1); return [x * cp - y * sp, x * sp + y * cp]; };
  return decalque(m, V(...c), D.clone().negate(), haut, bord, [[1.0, peau], [0.86, K.bord], [Math.min(0.8, feu + 0.1), K.creux], [feu, K.eau, 0.75], [feu * 0.72, K.vif, 1], [feu * 0.36, K.coeur, 1], [0, K.coeur, 1]], { seg, ecart, avant });
}
/** Deux yeux en miroir. */
export function yeux(m, o) { oeil(m, o); const [x, y, z] = o.c, [a, b, c] = o.d; oeil(m, { ...o, c: z === undefined ? [-x, y] : [-x, y, z], d: [-a, b, c] }); }
