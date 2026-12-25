// Cols de Givrelune : yéti, ancien du col, crâne errant, et la Vouivre. (Le loup des neiges est dessiné par src/render/wolf.js, le cerf de givre par foret.mjs.)
import * as THREE from 'three';
import { V, C, mix, doux, clamp, hasard, bruit, repere, tube, pointe, boule, ruban, cristal, oeil, yeux, decalque } from '../formes.mjs';
import { pelage } from './foret.mjs';
import { faille } from './marais.mjs';

const GLACE = [0x4f9fce, 0xdff8ff];
const mix1 = (a, b, t) => a + (b - a) * t;
const glace = (p) => mix(GLACE[0], GLACE[1], 0.35 + 0.5 * bruit(p, 9));
/** Glaçon (vers le bas par défaut) ou aiguille de glace, posé en un point touché. */
export function glacon(m, q, l, r, d = V(0, -1, 0), lueur = 0.2) { if (q) m.ajoute(pointe(q.p.clone().addScaledVector(d, -0.02), d, l, r, { seg: 4 }), { poids: q.poids, couleur: glace, lueur, pli: 5, trait: 0.6 }); }
export function bloc(m, q, l, r, d, g = 1, lueur = 0.25) { if (q) m.ajoute(cristal(q.p, d || q.n, l, r, { graine: g }), { poids: q.poids, couleur: glace, lueur, pli: 5, trait: 0.7 }); }

// ───────── Yéti ─────────
const YETI = { poil: 0xa9b8c4, creux: 0x4a5e75, pointe: 0xe4eef3, peau: 0x26344a, peauClaire: 0x4d6480, corne: [0x1f2a38, 0xbfe6f5] };
export const yeti = {
  source: 'yeti', hauteur: 2.6, repos: ['Idle', 0], ancre: ['Hips'], oublie: ['Eye_White', 'Eye_Black', 'Tongue', 'Yeti_Teeth'], pli: 75, creux: 0x1c2a44, porteeCreux: 0.12, pieds: ['FootL', 'FootR'],
  clips: {
    repos: { src: 'Idle', boucle: true }, marche: { src: 'Walk', boucle: true }, course: { src: 'Run', boucle: true }, attaque: { src: 'Weapon', arme: 0.29, frappe: 0.6 }, attaque2: { src: 'Punch', arme: 0.28, frappe: 0.55 },
    sort: { src: 'Duck', arme: 0.3, frappe: 0.72 }, mort: { src: 'Death' },
  },
  peins(m, s, p, n) {
    const K = YETI, h = m.P('Head');
    if (s === 'Yeti_Secondary') { if (p.y > h.y - 0.2 && Math.abs(p.x) < 0.2 && p.y < h.y && n.z < 0.35 && p.z < h.z + 0.44) return C(0x0a0a12); return mix(K.peau, K.peauClaire, 0.45 + 0.5 * bruit(p, 7)).lerp(C(0xaebfca), doux(1.72, 2.05, Math.abs(p.x)) * 0.6 + doux(0.08, 0, p.y) * 0.4); }
    return mix(K.creux, K.poil, doux(-0.5, 0.5, n.y + 0.35 * bruit(p, 6)) * 0.75 + doux(0.4, 2.2, p.y) * 0.25);
  },
  fabrique(m) {
    const K = YETI, r = hasard(17); m.trieMorceaux((k) => k < 3); m.allege(1380, /./, 0.05);
    // petite tête rentrée dans des épaules énormes, grands bras
    m.deforme((p, part) => { if (part(/^Head$/) > 0.5 && p.z > 0.98 && Math.abs(p.x) < 0.2 && p.y > 1.9) p.z = 0.98 + (p.z - 0.98) * 0.45; });
    m.agrandit('Head', 0.72); m.decale('Head', 0, -0.07, 0.03);
    m.deforme((p, part) => { const k = part(/^(Torso|Abdomen)$/) * doux(0.8, 1.45, p.y); p.x *= 1 + 0.42 * k; p.z -= 0.06 * k * (p.z < 0 ? 1 : 0); });
    for (const [s, x] of [['L', 1], ['R', -1]]) { m.grossit(new RegExp(`^UpperArm${s}`), `UpperArm${s}`, `LowerArm${s}`, 1.5); m.agrandit(`LowerArm${s}`, 1.16); m.decale(`Shoulder${s}`, 0.17 * x, 0.05, 0); m.grossit(new RegExp(`^(UpperLeg|LowerLeg|Foot)${s}`), `UpperLeg${s}`, m.P(`UpperLeg${s}`).add(V(0, -1, 0)), 1.22); }
    const h = m.P('Head'), front = (x, y) => m.touche(V(x, y, 5), V(0, 0, -1));
    yeux(m, { c: [0.15, h.y + 0.16], d: [0.3, 0.05, 0.95], l: 0.078, h: 0.056, pente: 0.42, coupe: 0.5, feu: 0.66, peau: K.peau, avant: 0.1, ecart: 0.008 });
    // crocs et défenses
    for (const [x, y, l, d] of [[0.12, h.y - 0.13, 0.2, 1], [-0.12, h.y - 0.13, 0.2, 1], [0.05, h.y - 0.13, 0.09, 1], [-0.045, h.y - 0.13, 0.08, 1], [0.08, h.y + 0.02, 0.11, -1], [-0.08, h.y + 0.02, 0.11, -1], [0.02, h.y + 0.02, 0.07, -1], [-0.03, h.y + 0.02, 0.07, -1]]) m.ajoute(pointe(V(x, y, h.z + 0.42), V(x * 1.1, d, d > 0 && l > 0.15 ? 0.45 : 0.1), l, l * 0.16, { seg: 5 }), { os: 'Head', couleur: (p) => mix(0x8d8263, 0xe9e4cf, doux(0, l, Math.abs(p.y - y))), trait: 0.5, creux: false });
    // cornes de glace noire
    for (const s of [1, -1]) { const o = V(0.25 * s, h.y + 0.3, h.z + 0.02), c = tube([[0, 0, 0, 0.085], [0.2, 0.02, -0.03, 0.08], [0.36, 0.14, -0.02, 0.064], [0.42, 0.34, 0.04, 0.042], [0.38, 0.52, 0.12, 0.004]].map(([x, y, z, q]) => ({ p: o.clone().add(V(x * s, y, z)), rx: q })), 6, { boutB: 0 }); m.ajoute(c, { os: 'Head', couleur: (p, i) => mix(K.corne[0], K.corne[1], c.k[i] / 4), lueur: (p, i) => 0.2 * (c.k[i] / 4), pli: 25 }); }
    // fourrure : visière, joues, barbe, pèlerine, avant-bras, hanches
    const G = [-1, 0, 0], D = [0, -1, 0], A = [0, 0, -1], B = [0, 0, 1], cl = K.pointe;
    pelage(m, [
      { o: [0.05, h.y + 0.3, 3], d: A, v: [0.12, -1, 0], l: 0.15, w: 0.11, h: 0.1, c: cl, n: 3, pas: [0.085, -0.012, 0], trait: 0.6 },
      { o: [3, h.y + 0.12, h.z + 0.18], d: G, v: [0.4, -1, -0.3], l: 0.26, w: 0.14, h: 0.09, c: cl, n: 3, pas: [0, -0.13, 0], trait: 0.6 },
      { o: [0.04, h.y - 0.6, h.z + 0.3], d: [0, 1, 0], v: [0.2, 0.1, 1], l: 0.02, w: 0.02, h: 0.02, c: cl },
      { o: [0.2, 1.62, 3], d: A, v: [0.35, -1, 0], l: 0.34, w: 0.2, h: 0.1, c: cl, n: 3, pas: [0.14, 0, 0], trait: 0.6 },
      { o: [3, 1.52, 0.16], d: G, v: [0.5, -1, 0.05], l: 0.36, w: 0.22, h: 0.13, c: cl, n: 3, pas: [0, -0.02, -0.14], trait: 0.6 }, { o: [3, 1.3, 0.22], d: G, v: [0.35, -1, 0], l: 0.32, w: 0.2, h: 0.1, c: cl, n: 3, pas: [0, -0.02, -0.12], trait: 0.6 },
      { o: [0.55, 3, 0.2], d: D, v: [1, 0, -0.1], l: 0.32, w: 0.2, h: 0.1, c: cl, n: 3, pas: [0, 0, -0.14], trait: 0.6 }, { o: [0.3, 3, 0.02], d: D, v: [0.6, 0, -1], l: 0.34, w: 0.22, h: 0.12, c: cl, n: 2, pas: [0.12, 0, -0.06], trait: 0.6 },
      { o: [0.14, 1.6, -3], d: B, v: [0.15, -1, 0], l: 0.38, w: 0.24, h: 0.08, c: cl, n: 4, pas: [0.03, -0.26, 0], trait: 0.5 }, { o: [0.42, 1.42, -3], d: B, v: [0.3, -1, 0], l: 0.36, w: 0.24, h: 0.08, c: cl, n: 3, pas: [-0.02, -0.26, 0], trait: 0.5 },
      { o: [3, 0.78, 0.05], d: G, v: [0.3, -1, 0.05], l: 0.28, w: 0.18, h: 0.09, c: cl, n: 3, pas: [0, -0.01, 0.09], trait: 0.6 }, { o: [0.3, 0.75, 3], d: A, v: [0.2, -1, 0], l: 0.26, w: 0.2, h: 0.07, c: cl, n: 2, pas: [0.12, 0, 0], trait: 0.5 },
    ]);
    // la glace le prend : barbe, coudes, épaules
    for (const [x, l] of [[0, 0.3], [0.09, 0.22], [-0.08, 0.25], [0.17, 0.16], [-0.17, 0.18], [0.045, 0.16], [-0.125, 0.14]]) glacon(m, m.touche(V(x, 0.9, h.z + 0.36 - Math.abs(x) * 0.5), V(0, 1, 0)), l, 0.034);
    for (const s of [1, -1]) { for (const [z, l] of [[0.12, 0.26], [0, 0.34], [-0.1, 0.24]]) glacon(m, m.touche(V(s * (0.92 + r(0, 0.2)), 0.2, z), V(0, 1, 0)), l, 0.035); for (const [x, z, l, g] of [[0.62, -0.12, 0.42, 3], [0.5, -0.24, 0.3, 5], [0.74, 0.02, 0.26, 8]]) bloc(m, m.touche(V(s * x, 4, z), V(0, -1, 0)), l, 0.075, V(s * 0.5, 1, -0.55), g + (s > 0 ? 0 : 20)); }
  },
};

// ───────── Ancien du col ─────────
const ANCIEN = { os: 0x737d7e, sombre: 0x2f3842, givre: 0xcfe3ec, fer: 0x141920, ferClair: 0x343f4c, cuir: 0x2c2422, drap: [0x141d2c, 0x34475f], poil: [0x3a3d44, 0x9aa7b0], or: 0x7d6a3c };
export const squelette_guerrier = {
  source: 'skeleton_crew', hauteur: 1.9, repos: ['Idle', 0], ancre: ['Hips'], triTeinte: ([a, b, c]) => (a + b + c > 1.7 ? 'os' : a - c > 0.08 ? 'cuir' : 'fer'), pli: 60, creux: 0x1a2438, porteeCreux: 0.1, pieds: ['FootL', 'FootR'],
  clips: {
    repos: { src: 'Idle', boucle: true }, marche: { src: 'Walk', boucle: true }, course: { src: 'Run', boucle: true }, attaque: { src: 'Sword', arme: 0.29, frappe: 0.6 }, attaque2: { src: 'Punch', arme: 0.28, frappe: 0.55 }, sort: { src: 'Duck', arme: 0.3, frappe: 0.72 }, mort: { src: 'Death' },
  },
  peins(m, s, p, n) {
    const K = ANCIEN, neige = doux(0.72, 1.05, n.y + 0.3 * bruit(p, 11));
    if (s === 'fer') return mix(mix(K.fer, K.ferClair, 0.5 + 0.5 * bruit(p, 9)), K.givre, neige * 0.7);
    if (s === 'cuir') return mix(K.cuir, 0x4a3d36, 0.5 + 0.5 * bruit(p, 8)).lerp(C(K.givre), doux(0.12, 0, p.y) * 0.5);
    return mix(K.sombre, K.os, 0.72 + 0.4 * bruit(p, 7)).lerp(C(K.givre), neige * 0.55);
  },
  fabrique(m) {
    const K = ANCIEN, r = hasard(23), mc = m.morceaux(), lame = V(), poing = V(); let a = 0, b = 0;
    m.tri.forEach((t, i) => { for (const v of t) { if (mc[i] === 21) { lame.add(m.pos[v]); a++; } if (mc[i] === 24) { poing.add(m.pos[v]); b++; } } }); lame.divideScalar(a); poing.divideScalar(b);
    m.trieMorceaux((k) => ![14, 17, 18, 21, 22, 23, 24, 25, 26].includes(k)); m.allege(1360, /./, 0.06);
    // proportions d'homme : tête réduite, membres allongés, épaules écartées
    m.agrandit('Head', 0.68); m.decale('Head', 0, 0.02, -0.02);
    for (const [s, x] of [['L', 1], ['R', -1]]) { const y = m.P(`UpperLeg${s}`).y, f = m.P(`Foot${s}`).y; m.agrandit(`UpperLeg${s}`, [1, 1.42, 1]); m.decale(`Foot${s}`, 0, (f - y) * 0.42, 0); m.decale(`Shoulder${s}`, 0.05 * x, 0.02, 0); }
    m.monte(-m.bas()); const main = m.P('LowerArmL');
    const h = m.P('Head'), T = m.P('Torso'), ceint = m.P('Hips').y + 0.14;
    for (const s of [1, -1]) oeil(m, { c: [0.108 * s, h.y + 0.118], d: [0.12 * s, 0, 1], l: 0.062, h: 0.056, pente: 0.32, coupe: 0.42, feu: 0.62, peau: 0x20262e, avant: 0.03, ecart: 0.005 });
    // casque à nasal, crête brisée, mentonnières
    const c = V(0, h.y + 0.17, h.z + 0.0), heaume = tube([[-0.02, 0.262], [0.03, 0.258], [0.12, 0.232], [0.21, 0.165], [0.27, 0.07]].map(([y, q]) => ({ p: c.clone().add(V(0, y, 0)), rx: q, ry: q * 1.12 })), 12, { boutA: false, boutB: 0.7, fixe: true, haut: V(0, 0, 1) }), ferP = (p, i, n) => mix(mix(K.fer, K.ferClair, 0.35 + 0.5 * bruit(p, 12)), K.givre, n ? doux(0.65, 1.05, n.y + 0.3 * bruit(p, 14)) * 0.65 : 0);
    m.ajoute(heaume, { os: 'Head', couleur: ferP, pli: 50 });
    const fz = c.z + 0.262 * 1.12; m.ajoute(tube([{ p: V(0, c.y + 0.06, fz - 0.035), rx: 0.034, ry: 0.016 }, { p: V(0, c.y - 0.06, fz + 0.012), rx: 0.028, ry: 0.014 }, { p: V(0, c.y - 0.15, fz + 0.022), rx: 0.012, ry: 0.01 }], 4, { haut: V(0, 0, 1), boutB: 0.2 }), { os: 'Head', couleur: ferP, pli: 30, trait: 0.6 });
    for (const s of [1, -1]) { m.ajoute(tube([{ p: V(0.235 * s, c.y + 0.0, c.z + 0.1), rx: 0.085, ry: 0.016 }, { p: V(0.235 * s, c.y - 0.13, c.z + 0.12), rx: 0.07, ry: 0.014 }, { p: V(0.2 * s, c.y - 0.24, c.z + 0.15), rx: 0.02, ry: 0.01 }], 6, { haut: V(s, 0, 0), boutA: 0, boutB: 0.2 }), { os: 'Head', couleur: ferP, pli: 30, trait: 0.7 });
      const corne = tube([[0.22, 0.08, 0, 0.05], [0.33, 0.12, -0.03, 0.043], [0.4, 0.24, -0.06, 0.03], [0.4, s > 0 ? 0.26 : 0.4, -0.1, s > 0 ? 0.024 : 0.003]].map(([x, y, z, q]) => ({ p: c.clone().add(V(x * s, y, z)), rx: q })), 6, { boutA: 0, boutB: 0 }); m.ajoute(corne, { os: 'Head', couleur: (p, i) => mix(0x2a2623, 0xa8a898, corne.k[i] / 3), pli: 30, trait: 0.8 }); }   // une corne entière, l'autre cassée
    // col de fourrure, cape en lambeaux, pagne
    for (let k = 0; k < 2; k++) for (let i = 0; i < 13; i++) { const t = (i + k * 0.5) / 13 * Math.PI * 2, n = V(Math.sin(t), 0, Math.cos(t)), p = V(n.x * (0.2 + 0.06 * k), T.y + 0.3 - 0.05 * k, T.z + 0.04 + n.z * (0.15 + 0.05 * k)); const f = ruban([0, 0.5, 1].map((u) => p.clone().addScaledVector(n, 0.03 + 0.12 * u).add(V(0, 0.04 - 0.19 * u * u - 0.03 * u, 0))), [0.09, 0.08, 0.02], n.clone().setY(0.8).normalize(), 0.012, 0.6); m.ajoute(f, { os: 'Torso', couleur: (q, j) => mix(K.poil[0], K.poil[1], f.t[j] + r(-0.15, 0.1)), pli: 50, trait: 0.4 }); }
    const drap = (p, n, l, w, os, fuite = 0.1) => { const x = r(-0.05, 0.05), f = ruban([0, 0.33, 0.68, 1].map((u) => p.clone().addScaledVector(n, 0.02 + fuite * u * (1 + 0.4 * Math.sin(u * 5))).add(V(x * u, -l * u, 0))), [w, w * 1.15, w * 1.05, w * 0.7], n, 0.012, 1); m.ajoute(f, { os, couleur: (q, j) => mix(K.drap[1], K.drap[0], f.t[j]).lerp(C(K.givre), doux(0.8, 1, f.t[j]) * 0.45), pli: 45, trait: 0.7 }); };
    for (let i = 0; i < 6; i++) { const x = -0.3 + i * 0.12; drap(V(x, T.y + 0.24, T.z - 0.12), V(x * 0.4, 0, -1).normalize(), r(0.85, 1.12), 0.15, 'Torso', 0.2); }
    for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI * 2, n = V(Math.sin(t), 0, Math.cos(t)); drap(V(n.x * 0.2, ceint, n.z * 0.14 + 0.02), n, r(0.3, 0.48), 0.13, 'Hips', 0.05); }
    m.ajoute(tube(Array.from({ length: 15 }, (_, i) => { const t = i / 14 * Math.PI * 2; return { p: V(Math.sin(t) * 0.225, ceint + 0.01, 0.02 + Math.cos(t) * 0.165), rx: 0.03, ry: 0.02 }; }), 5, { boutA: false, boutB: false }), { os: 'Hips', couleur: (p) => (p.z > 0.15 && Math.abs(p.x) < 0.07 ? C(K.or) : C(0x3a2f2a)), pli: 40, trait: 0.7 });
    // longue épée : dans l'axe de l'ancienne, plus large, ébréchée, prise par la glace
    const d = lame.clone().sub(poing).normalize(), dy = main.y - 0.8, L = (t) => poing.clone().add(V(0.05, dy, 0)).addScaledVector(d, t), pl = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), plat = V().crossVectors(d, pl), seg = [[0.13, 0.085], [0.24, 0.075], [0.55, 0.078], [0.9, 0.07], [1.2, 0.055], [1.36, 0.004]];
    m.ajoute(tube([{ p: L(-0.24), rx: 0.022 }, { p: L(0.12), rx: 0.024 }], 6, {}), { os: 'LowerArmL', couleur: K.cuir }); m.ajoute(boule(L(-0.27), 0.04, 0.04, 0.04, { detail: 0 }), { os: 'LowerArmL', couleur: K.or });
    m.ajoute(tube([-0.2, -0.1, 0, 0.1, 0.2].map((t) => ({ p: L(0.12).addScaledVector(pl, t).addScaledVector(d, Math.abs(t) * 0.25), rx: 0.03 - Math.abs(t) * 0.05 })), 5, {}), { os: 'LowerArmL', couleur: ferP, pli: 40 });
    const bl = tube(seg.map(([t, q], i) => ({ p: L(t).addScaledVector(pl, i === 3 ? 0.012 : 0), rx: q, ry: 0.016 })), 4, { boutA: 0, boutB: 0, haut: plat, decale: 0 }); m.ajoute(bl, { os: 'LowerArmL', couleur: (p, i) => mix(0x46586a, 0xb4d3e2, bl.k[i] / 5 * 0.7 + (i % 2 ? 0 : 0.25)), lueur: (p, i) => 0.12 + 0.05 * bl.k[i], pli: 10, trait: 0.8 });
    for (const [t, s, l] of [[0.35, 1, 0.13], [0.62, -1, 0.1], [0.8, 1, 0.09], [1.02, -1, 0.08]]) m.ajoute(pointe(L(t).addScaledVector(pl, 0.05 * s), pl.clone().multiplyScalar(s).addScaledVector(d, 0.9), l, 0.022, { seg: 4 }), { os: 'LowerArmL', couleur: glace, lueur: 0.35, pli: 5, trait: 0.5 });
    // glaçons aux épaulières et aux coudes
    for (const s of [1, -1]) for (const [x, z, l] of [[0.46, 0.12, 0.16], [0.52, 0.02, 0.22], [0.48, -0.08, 0.17]]) glacon(m, m.touche(V(x * s, T.y - 0.3, z), V(0, 1, 0)), l, 0.022);
  },
};

// ───────── Crâne errant ─────────
const CRANE = { os: 0x6d7b7e, creux: 0x2b3742, givre: 0xd8edf5, ombre: 0x0f1420, drap: 0x27364c, flamme: 0x7fd0f5 };
export const crane_errant = {
  source: 'ghost_skull', hauteur: 1.55, repos: ['Flying_Idle', 0], ancre: ['Torso'], vol: 0.12, pli: { Ghost_Secondary: 60, autre: 80 }, creux: 0x141c33,
  clips: { vol: { src: 'Flying_Idle', boucle: true }, course: { src: 'Fast_Flying', boucle: true }, attaque: { src: 'Punch', a: 0.75, arme: 0.24, frappe: 0.5 }, sort: { src: 'Headbutt', a: 0.7, arme: 0.24, frappe: 0.5 }, mort: { src: 'Death' } },
  peins(m, s, p, n) { const K = CRANE; if (s === 'Ghost_Secondary') return mix(K.creux, K.os, 0.75 + 0.4 * bruit(p, 7)).lerp(C(K.givre), doux(0.4, 0.9, n.y + 0.2 * bruit(p, 9)) * 0.7); return mix(K.ombre, K.drap, 0.3 + 0.4 * bruit(p, 5)).lerp(C(0x4b86ad), doux(0.45, 0.75, Math.abs(p.x)) * 0.7); },
  lueur: { Ghost_Main: (p) => (Math.abs(p.x) < 0.3 ? -0.9 * doux(0.5, 0.16, p.y) : 0) },
  fabrique(m) {
    const K = CRANE, r = hasard(13); m.allege(1250, /Ghost_Main/, 0.03); m.allege(760, /Ghost_Secondary/, 0.03); const t = m.P('Torso');
    // les deux pointes deviennent un capuchon déchiré, rabattu derrière le crâne
    m.deforme((p, part) => { const k = doux(1.0, 1.55, p.y); if (part(/^(Head|Neck)$/) > 0.3 && p.z < 0.12 && k > 0) { p.x *= 1 - 0.3 * k; p.y -= (p.y - 1.0) * 0.3; p.z -= 0.42 * k * k; } });
    for (const s of ['L', 'R']) m.grossit(new RegExp(`^(UpperArm|LowerArm)${s}`), `UpperArm${s}`, `LowerArm${s}`, 0.62);
    m.agrandit('Head', 1.08); const h = m.P('Head');
    for (const s of [1, -1]) oeil(m, { c: [0.182 * s, h.y - 0.185], d: [0.15 * s, 0, 1], l: 0.122, h: 0.118, pente: 0.5, coupe: 0.55, feu: 0.46, peau: 0x141a22, avant: 0.05, ecart: 0.006 });
    // fêlures bleues, couronne d'aiguilles de glace
    const F = [[1, 0x1a222c], [0.6, 0x123a55, 0.6], [0, 0x7fd0f5, 1]]; faille(m, m.touche(V(0.1, h.y + 0.1, 5), V(0, 0, -1)).p, V(0, 0, -1), 0.17, 0.014, 1.2, { graine: 3, anneaux: F }); faille(m, m.touche(V(-0.17, h.y + 0.1, 5), V(0, 0, -1)).p, V(0, 0, -1), 0.1, 0.011, 2.3, { graine: 5, anneaux: F });
    for (let i = 0; i < 9; i++) { const a = -1.9 + i * 0.475, q = m.touche(V(h.x + Math.sin(a) * 0.2, 3, h.z + 0.12 + Math.cos(a) * 0.17), V(0, -1, 0)); if (q) m.ajoute(cristal(q.p, V(Math.sin(a) * 0.55, 1, Math.cos(a) * 0.35 - 0.15), (i % 2 ? 0.17 : 0.3) * r(0.85, 1.15), 0.04, { graine: i + 1, seg: 4 }), { os: 'Head', couleur: glace, lueur: 0.35, pli: 5, trait: 0.7 }); }
    // linceul : longues bandes qui s'effacent
    for (let i = 0; i < 13; i++) { const a = 0.9 + i / 12 * (Math.PI * 2 - 1.8), n = V(Math.sin(a), 0, Math.cos(a)), l = r(0.6, 0.95), p = V(t.x + n.x * 0.24, t.y + 0.24, t.z + n.z * 0.2), f = ruban([0, 0.3, 0.65, 1].map((u) => p.clone().addScaledVector(n, 0.05 + 0.1 * u).add(V(0, -l * u, -0.28 * u * u))), [0.13, 0.17, 0.15, 0.06], n, 0.01, 1); m.ajoute(f, { poidsDe: (q, j) => { const u = f.t[j]; return [[m.num.Torso, 1 - u * 0.8], [m.num.Body2, u * 0.8]]; }, couleur: (q, j) => mix(K.drap, K.ombre, f.t[j]), lueur: (q, j) => -0.9 * doux(0.45, 1, f.t[j]), pli: 45, trait: 0.6 }); }
    // trois feux tournent autour de lui : ce sont eux qu'il lance
    m.nouvelOs('Orbite', 'Torso', V(t.x, t.y + 0.98, t.z));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, o = V(t.x + Math.sin(a) * 0.52, t.y + 0.98, t.z + Math.cos(a) * 0.52), tg = V(Math.cos(a), 0, -Math.sin(a)); m.nouvelOs(`Feu${k + 1}`, 'Orbite', o); m.ajoute(boule(o, 0.08, 0.08, 0.08, { detail: 1, bosse: 0.1, graine: k + 1 }), { os: `Feu${k + 1}`, couleur: 0xe6faff, lueur: 1, trait: 0 }); const q = tube([0, 0.35, 0.7, 1].map((u, i) => ({ p: o.clone().addScaledVector(tg, -0.34 * u).add(V(0, 0.1 * u, 0)), rx: [0.075, 0.07, 0.04, 0.003][i] })), 6, { boutA: false, boutB: 0 }); m.ajoute(q, { os: `Feu${k + 1}`, couleur: (p, i) => mix(0x9fe0ff, 0x1f5c8c, q.k[i] / 3), lueur: (p, i) => 0.9 - 0.2 * q.k[i], trait: 0 }); }
  },
};

// ───────── La Vouivre ─────────
// Corps entièrement sculpté ici, tendu sur le squelette volant d'origine (dont on déplace les articulations) : long cou, longue queue, six mètres d'ailes.
const VOUIVRE = { dos: 0x141d2b, flanc: 0x2c4058, ventre: 0x66768a, craie: 0xc4d2d8, membrane: 0x1c3a52, membraneBord: 0x8fc3da, os: 0x5a6a78, corne: [0x1a2029, 0xb9cdd6], griffe: [0x12161d, 0xa9bcc6] };
/** Courbe lisse : points [x, y, z, …rayons] → n rangs. */
function courbe(P, n) { const N = P[0].length, c = (i) => P[clamp(i, 0, P.length - 1)]; return Array.from({ length: n }, (_, k) => { const t = k / (n - 1) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(t)), u = t - i, [a, b, d, e] = [c(i - 1), c(i), c(i + 1), c(i + 2)]; return Array.from({ length: N }, (_, j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * u * u + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * u ** 3)); }); }

export const vouivre = {
  source: 'wyvern', hauteur: 3.4, repos: ['Dragon_Flying', 0.63], ancre: ['Body'], pli: { tete: 45, autre: 75 }, creux: 0x121c33, porteeCreux: 0.12,
  clips: { vol: { src: 'Dragon_Flying', boucle: true }, attaque: { src: 'Dragon_Attack2', a: 0.95, arme: 0.24, frappe: 0.52 }, touche: { src: 'Dragon_Hit', a: 0.9 }, mort: { src: 'Dragon_Death' } },
  peins(m, s, p, n) {
    const K = VOUIVRE, t = bruit(p, 4.5);
    if (s === 'tete' || s === 'machoire') return mix(K.flanc, K.dos, doux(-0.1, 0.6, n.y + 0.2 * t)).lerp(C(K.ventre), doux(-0.2, -0.8, n.y) * 0.7).lerp(C(K.dos), doux(1.75, 2.1, p.z) * 0.55).lerp(C(K.craie), doux(2.12, 2.26, p.z) * 0.45);
    // ventre pâle rayé de plaques, dos presque noir, bout de queue blanchi
    const v = clamp(-n.y * 0.6 + n.z * (p.z > -0.4 ? 0.8 : 0.1)); let c = mix(K.flanc, K.dos, doux(-0.05, 0.55, n.y - n.z * 0.3 + 0.25 * t));
    c = c.lerp(C(K.ventre), doux(0.35, 0.75, v) * (0.6 + 0.4 * Math.sign(Math.sin(p.y * 24 + p.z * 9)))); return c.lerp(C(K.craie), doux(-2.3, -3.6, p.z) * 0.75);
  },
  fabrique(m) {
    const K = VOUIVRE, r = hasard(41), N = m.num; m.retire(() => true);
    const A = { BodyRoot: [0, 1.5, -0.3], Body: [0, 1.78, -0.05], Neck: [0, 2.68, 0.4], Head: [0, 3.06, 0.76], Face: [0, 3.46, 1.26], Nose: [0, 3.36, 1.36], Tail1: [0, 1.36, -0.75], Tail2: [0, 1.2, -1.3], Tail3: [0, 0.98, -2.05], Tail4: [0, 0.86, -2.85] };
    for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1; Object.assign(A, { [`Shoulder${s}`]: [0.3 * x, 2.3, 0.2], [`Wing1${s}`]: [0.36 * x, 2.45, 0.16], [`Wing2${s}`]: [1.18 * x, 2.86, -0.12], [`Wing3${s}`]: [2.0 * x, 3.12, 0.14], [`Wing4${s}`]: [2.75 * x, 3.06, -0.04], [`UpperLeg${s}`]: [0.32 * x, 1.42, -0.15], [`LowerLeg${s}`]: [0.5 * x, 1.02, 0.2], [`Feet${s}`]: [0.48 * x, 0.56, -0.08] }); }
    for (const k in A) m.place(k, ...A[k]);

    // ── corps : de la queue à la nuque
    const F = [[0, 0.95, -3.75, 0.02, 0.03], [0, 0.88, -3.2, 0.05, 0.06], [0, 0.9, -2.6, 0.085, 0.1], [0, 1.0, -2.0, 0.125, 0.145], [0, 1.18, -1.4, 0.175, 0.2], [0, 1.36, -0.85, 0.25, 0.27], [0, 1.54, -0.38, 0.35, 0.33], [0, 1.84, -0.04, 0.4, 0.37], [0, 2.2, 0.16, 0.48, 0.45], [0, 2.52, 0.3, 0.42, 0.4], [0, 2.78, 0.48, 0.27, 0.29], [0, 3.02, 0.72, 0.2, 0.225], [0, 3.26, 0.94, 0.175, 0.195], [0, 3.44, 1.18, 0.165, 0.18]], n = 34, R = courbe(F, n), seg = 13;
    const corps = tube(R.map(([x, y, z, a, b]) => ({ p: V(x, y, z), rx: a, ry: b })), seg, { boutA: 0.5, boutB: 0.2, haut: V(0, 0, -1) });
    const chaine = [['Tail4', null], ['Tail3', 'Tail4'], ['Tail2', 'Tail3'], ['Tail1', 'Tail2'], ['BodyRoot', 'Tail1'], ['Body', 'Body'], ['Neck', 'Neck'], ['Head', 'Head'], ['Face', 'Face']];
    const long = (p) => { let q = 0, d = 1e9; R.forEach(([x, y, z], i) => { const e = (y - p.y) ** 2 + (z - p.z) ** 2; if (e < d) { d = e; q = i; } }); return q; }, bornes = chaine.map(([, o]) => (o ? long(V(...A[o])) : -9));
    const poidsRang = (k) => { const t = bornes.map((b, i) => (i ? doux(b - 1.8, b + 1.8, k) : 1)); return chaine.map(([o], i) => [N[o], t[i] - (t[i + 1] ?? 0)]); };
    m.greffe(corps, 'corps', { poidsDe: (p, i) => poidsRang(corps.k[i]) });

    // ── tête : crâne long, arcades, mâchoire à part (elle s'ouvre)
    const crane = tube([[3.46, 1.16, 0.165, 0.165], [3.53, 1.34, 0.215, 0.175], [3.53, 1.5, 0.21, 0.155], [3.46, 1.68, 0.15, 0.115], [3.405, 1.88, 0.118, 0.085], [3.375, 2.08, 0.105, 0.078], [3.345, 2.22, 0.07, 0.05]].map(([y, z, a, b]) => ({ p: V(0, y, z), rx: a, ry: b, bas: b * 0.55 })), 12, { boutA: 0.3, boutB: 0.4, decale: 0.5 }); m.greffe(crane, 'tete', { os: 'Face' });
    const mach = tube([[3.36, 1.3, 0.16, 0.05], [3.3, 1.5, 0.15, 0.052], [3.265, 1.76, 0.105, 0.045], [3.26, 2.0, 0.08, 0.036], [3.275, 2.16, 0.045, 0.024]].map(([y, z, a, b]) => ({ p: V(0, y, z), rx: a, ry: b })), 9, { boutB: 0.4 }); m.greffe(mach, 'machoire', { os: 'Nose' });
    yeux(m, { c: [0.155, 3.575, 1.63], d: [0.5, 0.36, 0.79], l: 0.1, h: 0.062, pente: 0.5, coupe: 0.42, feu: 0.75, peau: 0x0e141d, avant: 0.1, ecart: 0.007 });
    for (const s of [1, -1]) {
      m.ajoute(tube([[0.12, 3.6, 1.72, 0.02], [0.165, 3.64, 1.56, 0.04], [0.19, 3.67, 1.38, 0.045], [0.2, 3.7, 1.2, 0.006]].map(([x, y, z, q]) => ({ p: V(x * s, y, z), rx: q, ry: q * 0.8 })), 5, { boutB: 0 }), { os: 'Face', couleur: K.dos, pli: 35 });   // arcade : elle fait le regard
      const corne = (P, k = 6) => { const g = tube(P.map(([x, y, z, q]) => ({ p: V(x * s, y, z), rx: q })), k, { boutB: 0 }); m.ajoute(g, { os: 'Face', couleur: (p, i) => mix(K.corne[0], K.corne[1], (g.k[i] / (P.length - 1)) ** 1.3), pli: 25 }); };
      corne([[0.13, 3.6, 1.28, 0.07], [0.24, 3.76, 1.02, 0.062], [0.33, 3.86, 0.7, 0.045], [0.36, 4.0, 0.42, 0.024], [0.33, 4.2, 0.22, 0.003]]); corne([[0.18, 3.47, 1.26, 0.045], [0.33, 3.44, 1.02, 0.034], [0.43, 3.48, 0.78, 0.003]], 5); corne([[0.16, 3.36, 1.34, 0.035], [0.25, 3.24, 1.16, 0.024], [0.3, 3.2, 1.0, 0.002]], 4);
      m.ajoute(boule(V(0.052 * s, 3.425, 2.18), 0.026, 0.017, 0.034, { detail: 0 }), { os: 'Face', couleur: 0x6fcdf6, lueur: 0.8, trait: 0 });   // le froid lui sort des naseaux
      for (let i = 0; i < 6; i++) { const z = 1.6 + i * 0.105, x = mix1(0.128, 0.07, i / 5); m.ajoute(pointe(V(x * s, 3.4 - 0.012 * i, z), V(0.12 * s, -1, 0.1), i === 4 ? 0.16 : 0.085, 0.018, { seg: 4, crans: 2 }), { os: 'Face', couleur: 0xcfd6d2, trait: 0.35, creux: false }); if (i < 5) m.ajoute(pointe(V(x * 0.86 * s, 3.3, z + 0.045), V(0.1 * s, 1, 0.1), i === 4 ? 0.13 : 0.07, 0.015, { seg: 4, crans: 2 }), { os: 'Nose', couleur: 0xcfd6d2, trait: 0.35, creux: false }); }
    }
    // le souffle qui couve : fentes bleues sur la gorge et le poitrail
    const F2 = [[1, 0x0b1019], [0.7, 0x0f4468, 0.8], [0.4, 0x56b9ea, 1], [0, 0xe8fbff, 1]];
    for (const s of [1, -1]) for (const [y, l, gr] of [[2.98, 0.1, 1], [2.77, 0.14, 2], [2.52, 0.2, 3], [2.28, 0.17, 4]]) { const z0 = R[long(V(0, y, 1.5 - (3.4 - y) * 0.9))]; const o = V(s, y, z0[2] + (y > 2.6 ? 0.42 : 0.75)), d = V(0, y - 0.02, z0[2]).sub(o).normalize(), q = m.touche(o, d); if (q) faille(m, q.p, d, l, 0.024, s * 0.9, { graine: gr + (s > 0 ? 0 : 7), anneaux: F2, avant: 0.2 }); }

    // ── crête de l'échine et glace
    for (let i = 3; i < n - 1; i++) { const [, y, z] = R[i], d2 = i > 17 ? V(0, 0.35, -1) : V(0, 1, -0.35), l = 0.1 + 0.2 * Math.sin((i - 2) / (n - 3) * Math.PI) + (i % 2 ? 0.05 : 0), q = m.touche(V(0, y, z).addScaledVector(d2.clone().normalize(), 1.2), d2.clone().negate()); if (q) m.ajoute(pointe(q.p.clone().addScaledVector(d2, -0.02), d2.clone().add(V(0, 0, -0.55)), l, 0.05 + l * 0.14, { seg: 4, crans: 2, plat: 0.45 }), { poids: poidsRang(i), couleur: (p) => mix(K.corne[0], K.corne[1], doux(0.03, l, p.distanceTo(q.p)) * 0.9), pli: 25, trait: 0.7 }); }
    for (const s of [1, -1]) for (const [y, x, l, g] of [[2.5, 0.2, 0.5, 1], [2.34, 0.3, 0.38, 2], [2.62, 0.14, 0.34, 3], [2.16, 0.24, 0.42, 4], [1.9, 0.18, 0.32, 5], [2.44, 0.38, 0.26, 6]]) bloc(m, m.touche(V(x * s, y + 0.5, -2), V(0, -0.2, 1).normalize()), l * r(0.85, 1.15), 0.075, V(s * (0.25 + x), 0.9, -0.95), g + (s > 0 ? 0 : 10), 0.3);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; m.ajoute(cristal(V(Math.cos(a) * 0.04, 0.94 + Math.sin(a) * 0.05, -3.6 - (i % 3) * 0.04), V(Math.cos(a) * 0.8, Math.sin(a) * 0.8, -1), i % 2 ? 0.34 : 0.5, 0.055, { graine: i + 2, seg: 4 }), { os: 'Tail4', couleur: glace, lueur: 0.35, pli: 5, trait: 0.7 }); }   // masse de glace au bout de la queue

    // ── pattes : cuisse, jambe, serres pendantes
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      const j = tube([[0.22, 1.52, -0.22, 0.2, 0.26], [0.36, 1.36, -0.05, 0.2, 0.25], [0.46, 1.16, 0.12, 0.145, 0.17], [0.5, 1.02, 0.2, 0.1, 0.115], [0.5, 0.84, 0.1, 0.08, 0.09], [0.48, 0.62, -0.06, 0.062, 0.066], [0.48, 0.5, -0.08, 0.08, 0.075]].map(([a, y, z, q, w]) => ({ p: V(a * x, y, z), rx: q, ry: w })), 8, { haut: V(0, 0, 1) }), pj = [[0, 0, 1], [0, 0.15, 0.85], [0.0, 0.8, 0.2], [0.55, 0.45, 0], [0.95, 0.05, 0], [0.55, 0, 0], [0, 0, 0]];
      m.ajoute(j, { poidsDe: (p, i) => { const [a, b, c] = pj[j.k[i]]; return [[N[`LowerLeg${s}`], a], [N[`UpperLeg${s}`], b], [N.BodyRoot, j.k[i] ? 0 : c], [N[`UpperLeg${s}`], j.k[i] ? c : 0], [N[`Feet${s}`], Math.max(0, 1 - a - b - c)]].reduce((L, [o, w]) => { const e = L.find((q) => q[0] === o); if (e) e[1] += w; else L.push([o, w]); return L; }, []); }, couleur: (p, i, n2) => mix(K.flanc, K.dos, doux(-0.3, 0.5, n2.y + n2.z * 0.4)).lerp(C(K.craie), j.k[i] / 6 * 0.5), pli: 60 });
      for (const [dx, dz, l] of [[-0.5, 0.75, 0.2], [0, 1, 0.24], [0.5, 0.75, 0.2], [0.1, -1, 0.15]]) { const o = V(0.48 * x, 0.48, -0.08), d = V(dx * x, -0.75, dz).normalize(), k = o.clone().addScaledVector(d, l), g = tube([{ p: o, rx: 0.05 }, { p: o.clone().addScaledVector(d, l * 0.55), rx: 0.045 }, { p: k, rx: 0.04 }], 5, {}); m.ajoute(g, { os: `Feet${s}`, couleur: K.craie, pli: 50 }); m.ajoute(pointe(k, d.clone().add(V(0, -0.5, dz > 0 ? -0.35 : 0.35)), 0.19, 0.036, { seg: 4, courbe: V(0, -0.35, dz > 0 ? -0.3 : 0.3) }), { os: `Feet${s}`, couleur: (p) => mix(K.griffe[0], K.griffe[1], doux(0.03, 0.17, p.distanceTo(k))), pli: 30, trait: 0.7 }); }

      // ── aile : bras, quatre doigts, voilure tendue entre eux et mangée au bord
      const S = V(...A[`Wing1${s}`]), E = V(...A[`Wing2${s}`]), W = V(...A[`Wing3${s}`]), T = [[3.3, 2.72, -0.28], [3.02, 1.86, -0.72], [2.3, 1.32, -0.95], [1.5, 1.2, -0.95]].map(([a, y, z]) => V(a * x, y, z)), K1 = V(0.86 * x, 1.42, -0.82), H = V(0.24 * x, 1.42, -0.5), O = { 1: N[`Wing1${s}`], 2: N[`Wing2${s}`], 3: N[`Wing3${s}`], 4: N[`Wing4${s}`] };
      const cuir = (p, i, n2) => mix(K.os, K.dos, 0.35 + 0.4 * n2.y).lerp(C(K.craie), doux(2.1, 3.3, Math.abs(p.x)) * 0.5);
      const bras = tube([[S.clone().lerp(V(0.1 * x, 2.35, 0.1), 0.5), 0.17], [S, 0.15], [S.clone().lerp(E, 0.45), 0.105], [E.clone().add(V(0, 0.03, 0)), 0.085], [E.clone().lerp(W, 0.5), 0.062], [W, 0.075]].map(([p, q]) => ({ p, rx: q })), 7, {}), pb = [[N.Body, 1], [O[1], 1], [O[1], 1], [O[2], 0.5], [O[2], 1], [O[3], 0.6]]; m.ajoute(bras, { poidsDe: (p, i) => { const [o, w] = pb[bras.k[i]]; return w === 1 ? [[o, 1]] : [[o, w], [o === O[2] ? O[1] : O[2], 1 - w]]; }, couleur: cuir });
      const arc = (a, b, f, u) => a.clone().lerp(b, u).add(V(0, f * Math.sin(u * Math.PI), 0)), fl = [0.16, 0.2, 0.16, 0.08], plie = [1, 0.55, 0.15, 0], poidsDoigt = (d, u) => { const k = doux(0.3, 0.75, u) * plie[d]; return [[O[3], 1 - k], [O[4], k]]; };
      T.forEach((b, d) => { const us = [0, 0.3, 0.62, 1], g = tube(us.map((u, i) => ({ p: arc(W, b, fl[d], u), rx: [0.05, 0.036, 0.026, 0.006][i] })), 5, { boutB: 0.4 }); m.ajoute(g, { poidsDe: (p, i) => poidsDoigt(d, us[g.k[i]]), couleur: cuir, trait: 0.7 }); });
      m.ajoute(pointe(W.clone().add(V(0, 0.03, 0.02)), V(0.15 * x, 0.8, 0.75), 0.3, 0.045, { seg: 5, courbe: V(0.1 * x, -0.3, 0.1) }), { os: `Wing3${s}`, couleur: (p) => mix(K.griffe[0], K.griffe[1], doux(0.05, 0.28, p.distanceTo(W))), pli: 30, trait: 0.7 });
      // un pan = deux rayons (a, b) ; u le long, v d'un rayon à l'autre
      const pan = (a, b, wa, wb, graine) => {
        const nu = 6, nv = 5, pos = [], w = [], t = [], tri = [], h = hasard(graine), dech = h(0.3, 0.7), nr = V().subVectors(a(1), a(0)).cross(V().subVectors(b(1), a(0))).normalize(); if (nr.z < 0) nr.negate();
        for (const c of [1, -1]) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const v = j / nv, bord = 1 - 0.17 * Math.sin(v * Math.PI) - (Math.abs(v - dech) < 0.12 ? 0.2 : 0), u = i / nu * bord; pos.push(a(u).lerp(b(u), v).addScaledVector(nr, -0.14 * Math.sin(v * Math.PI) * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.75) + c * 0.006)); w.push([...wa(u).map(([o, k]) => [o, k * (1 - v)]), ...wb(u).map(([o, k]) => [o, k * v])].reduce((L, [o, k]) => { const e = L.find((q) => q[0] === o); if (e) e[1] += k; else L.push([o, k]); return L; }, [])); t.push(i / nu); }
        const id = (c, i, j) => c * (nu + 1) * (nv + 1) + i * (nv + 1) + j, sens = V().subVectors(pos[id(0, 1, 0)], pos[id(0, 0, 0)]).cross(V().subVectors(pos[id(0, 1, 1)], pos[id(0, 0, 0)])).dot(nr) > 0, f = (...q) => { tri.push(sens ? q : [q[0], q[2], q[1]]); };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { f(id(0, i, j), id(0, i + 1, j), id(0, i + 1, j + 1)); f(id(0, i, j), id(0, i + 1, j + 1), id(0, i, j + 1)); f(id(1, i, j), id(1, i + 1, j + 1), id(1, i + 1, j)); f(id(1, i, j), id(1, i, j + 1), id(1, i + 1, j + 1)); }
        for (let j = 0; j < nv; j++) { f(id(0, nu, j), id(1, nu, j), id(1, nu, j + 1)); f(id(0, nu, j), id(1, nu, j + 1), id(0, nu, j + 1)); }
        m.ajoute({ pos, tri }, { poidsDe: (p, i) => w[i], couleur: (p, i) => mix(K.membrane, K.membraneBord, doux(0.55, 1, t[i]) * 0.75 + 0.18 * bruit(p, 6)), lueur: (p, i) => 0.22 * doux(0.75, 1, t[i]), pli: 60, trait: 0.8, creux: false });
      };
      const doigt = (d) => (u) => arc(W, T[d], fl[d], u), ligne = (a, b) => (u) => a.clone().lerp(b, u);
      for (let d = 0; d < 3; d++) pan(doigt(d), doigt(d + 1), (u) => poidsDoigt(d, u), (u) => poidsDoigt(d + 1, u), d + 3 + (x > 0 ? 0 : 5));
      pan(doigt(3), ligne(E, K1), (u) => poidsDoigt(3, u), () => [[O[2], 1]], 21 + x); pan(ligne(E, K1), ligne(S, H), (u) => [[O[2], 0.85 - 0.4 * u], [O[1], 0.15 + 0.4 * u]], () => [[N.Body, 0.6], [N.BodyRoot, 0.4]], 31 + x);
      for (const [u, l] of [[0.3, 0.22], [0.55, 0.3], [0.8, 0.2]]) m.ajoute(pointe(E.clone().lerp(W, u).add(V(0, -0.04, 0)), V(0, -1, 0), l, 0.03, { seg: 4 }), { os: `Wing2${s}`, couleur: glace, lueur: 0.25, pli: 5, trait: 0.6 });
    }
  },
};
