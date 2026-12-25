// Marais de Tristelande : goule-rainette, aile-de-suie, vesse, noyé, feu follet noir, et le Roi Vesse.
import * as THREE from 'three';
import { V, C, mix, doux, clamp, hasard, bruit, repere, tube, pointe, boule, meche, ruban, champi, oeil, yeux, decalque } from '../formes.mjs';
import { pelage, CRAIE } from './foret.mjs';

const D = [0, -1, 0], G = [-1, 0, 0];
/** Algues : bandes molles qui pendent d'un point du corps. */
export function algue(m, q, l, { w = 0.05, sens = V(0, -1, 0), couleurs = [0x24352b, 0x5d7350], r = hasard(1), mou = 0.12 } = {}) {
  if (!q) return; const n = q.n.clone().setY(0).normalize(); if (n.lengthSq() < 0.5) n.set(0, 0, 1);
  const o = q.p.clone().addScaledVector(q.n, 0.008), a = r(-mou, mou), b = r(-mou, mou), pts = [0, 0.3, 0.62, 1].map((t) => o.clone().addScaledVector(sens, l * t).addScaledVector(n, 0.03 * Math.sin(t * 2.4)).add(V(a * t * l, 0, b * t * l)));
  const f = ruban(pts, [w * 0.7, w, w * 0.85, w * 0.4], n, w * 0.08, 0.9); m.ajoute(f, { poids: q.poids, couleur: (p, i) => mix(couleurs[0], couleurs[1], f.t[i]), pli: 45, trait: 0.4 });
}

// ───────── Goule-rainette ─────────
const RAINE = { dos: 0x1f2a22, flanc: 0x3f5138, ventre: 0x9aa288, patte: 0x2b372b, craie: CRAIE, dent: 0xd9d6bd };
export const grenouille = {
  source: 'frog', hauteur: 0.74, repos: ['Frog_Idle', 0], ancre: ['Torso', 'Shoulders'], pli: 70, creux: 0x20303a, oublie: ['Red', 'Black'],
  clips: { repos: { src: 'Frog_Idle', boucle: true }, course: { src: 'Frog_Jump', boucle: true }, bond: { src: 'Frog_Jump', arme: 0.28, frappe: 0.8 }, attaque: { src: 'Frog_Attack', arme: 0.28, frappe: 0.55 }, mort: { src: 'Frog_Death' } },
  peins(m, s, p, n) {
    const K = RAINE, t = bruit(p, 9), c = mix(K.flanc, K.dos, doux(0.05, 0.75, n.y + 0.35 * t));
    if (s === 'Yellow') return mix(K.ventre, K.craie, 0.35);
    const loin = Math.hypot(p.x, 0) > 0.28 ? doux(0.12, 0.03, p.y) : 0;
    return c.lerp(C(K.patte), doux(0.26, 0.42, Math.abs(p.x)) * 0.7).lerp(C(K.craie), loin * 0.8);
  },
  fabrique(m) {
    m.allege(1650, /Green/, 0.05); m.allege(170, /Yellow/, 0.05); const K = RAINE, r = hasard(3), h = m.P('Head'), os = 0xb9b79c;
    // gueule fendue d'un bout à l'autre, hérissée de dents fines
    const arc = []; for (let i = 0; i <= 16; i++) { const a = -1.5 + 3 * i / 16, o = V(Math.sin(a) * 0.9, h.y - 0.075 + 0.02 * Math.cos(a * 2), h.z - 0.05 + Math.cos(a) * 0.9), q = m.touche(o, V(-Math.sin(a), 0, -Math.cos(a))); if (q) arc.push(q); }
    m.ajoute(tube(arc.map((q, i) => ({ p: q.p.clone().addScaledVector(q.n, 0.002), rx: 0.017 * Math.sin((i + 0.7) / (arc.length + 0.4) * Math.PI) + 0.003 })), 5), { poidsDe: (p) => arc.reduce((a, q) => (q.p.distanceTo(p) < a.p.distanceTo(p) ? q : a)).poids, couleur: 0x0a0709, trait: 0, creux: false });
    arc.forEach((q, i) => { if (i % 1 === 0 && i > 0 && i < 16) { const haut = i % 2, l = (haut ? 0.075 : 0.055) * r(0.8, 1.2); m.ajoute(pointe(q.p.clone().add(V(0, haut ? 0.012 : -0.012, 0)).addScaledVector(q.n, 0.002), V(q.n.x * 0.35, haut ? -1 : 1, q.n.z * 0.35), l, 0.013, { seg: 4, crans: 2 }), { poids: q.poids, couleur: K.dent, trait: 0.25, pli: 40, creux: false }); } });
    yeux(m, { c: [0.24, h.y + 0.085, h.z + 0.11], d: [0.78, 0.42, 0.5], l: 0.075, h: 0.062, pente: 0.35, coupe: 0.42, feu: 0.55, peau: K.dos, avant: 0.08, ecart: 0.006 });
    // vertèbres à nu, pustules, champignons et vase
    for (let i = 0; i < 9; i++) { const z = h.z - 0.18 - i * 0.115, q = m.touche(V(0, 2, z), V(0, -1, 0)); if (q) m.ajoute(pointe(q.p.clone().add(V(0, -0.012, 0)), V(0, 1, -0.55), 0.085 - 0.004 * i, 0.03, { seg: 5, crans: 2 }), { poids: q.poids, couleur: (p) => mix(K.dos, os, doux(0, 0.05, p.y - q.p.y)), trait: 0.5, pli: 40 }); }
    for (let i = 0; i < 16; i++) { const q = m.touche(V(r(-0.27, 0.27), 2, r(-0.6, 0.38)), V(0, -1, 0)); if (q && Math.abs(q.p.x) > 0.05) m.ajoute(boule(q.p, r(0.014, 0.032), undefined, undefined, { detail: 0 }), { poids: q.poids, couleur: mix(K.flanc, K.ventre, r(0.2, 0.8)), trait: 0, pli: 90, doux: 0.5, normale: q.n }); }
    for (const [x, z, s] of [[0.16, -0.3, 0.055], [0.21, -0.22, 0.04], [-0.18, -0.12, 0.05], [-0.13, -0.42, 0.045]]) { const q = m.touche(V(x, 2, z), V(0, -1, 0)); if (q) champi(m, q, { s, chapeau: 0x6a4236, bord: 0xb79f7c, dir: V(x * 2, 1, 0), seg: 6 }); }
    for (const [x, z, l] of [[0.24, 0.12, 0.3], [-0.25, 0.02, 0.34], [0.26, -0.18, 0.26], [-0.22, -0.3, 0.3], [0.3, -0.02, 0.22]]) algue(m, m.touche(V(x, 2, z), V(0, -1, 0)), l, { w: 0.045, r, sens: V(x * 1.2, -1, 0).normalize() });
  },
};

// ───────── Aile-de-suie ─────────
const SUIE = { corps: 0x1b181f, dos: 0x100e14, poil: 0x3a333b, peau: 0x3d2229, bord: 0x6d4a4c, os: 0x2a2228, craie: CRAIE };
export const chauve_souris = {
  source: 'bat', hauteur: 1.05, repos: ['Bat_Flying', 0], ancre: ['Body'], pli: { Black: 8, autre: 60 }, creux: 0x2a2440, oublie: ['Eyes', 'Paupiere'],
  clips: { vol: { src: 'Bat_Flying', boucle: true }, attaque: { src: 'Bat_Attack2', a: 0.75, arme: 0.3, frappe: 0.62 }, mort: { src: 'Bat_Death' } },
  peins(m, s, p, n) {
    const K = SUIE, x = Math.abs(p.x - m.P('Body').x);
    if (s === 'Belly') return mix(K.corps, K.poil, 0.8); if (s === 'Nose') return C(0x241519);
    if (s === 'Black') return p.y > m.P('Head').y + 0.12 && x < 0.3 ? C(0x3c2228) : mix(K.peau, K.bord, doux(0.35, 0.95, x) * 0.7 + 0.25 * bruit(p, 12));
    return x > 0.22 ? mix(K.os, K.craie, doux(0.55, 1.1, x) * 0.55) : mix(K.corps, K.dos, doux(-0.2, 0.7, n.y));
  },
  fabrique(m) {
    for (const s of ['L', 'R']) m.agrandit(`Shoulder${s}`, 1.45);   // de grandes ailes, un petit corps
    m.agrandit('Head', 0.86);
    const K = SUIE, h = m.P('Head'), f = m.P('Face'), b = m.P('Body'), r = hasard(7);
    m.deforme((p, part) => { const q = part(/^(Head|Face|Nose)$/); if (q > 0.5 && p.y > f.y + 0.08) p.y += (p.y - f.y - 0.08) * 0.35; });   // oreilles plus hautes
    const cx = h.x;
    for (const s of [1, -1]) oeil(m, { c: [cx + 0.115 * s, f.y - 0.005, f.z + 0.2], d: [0.5 * s, 0.2, 0.85], l: 0.052, h: 0.036, pente: 0.5, coupe: 0.5, peau: 0x241d26, avant: 0.1, ecart: 0.005 });
    // museau, crocs, feuille du nez
    const z0 = m.touche(V(cx, f.y - 0.05, 5), V(0, 0, -1)).p.z, mus = (y, d, r1) => V(cx, f.y - 0.05 + y, z0 + d);
    m.ajoute(tube([{ p: mus(0, -0.06), rx: 0.085, ry: 0.07 }, { p: mus(-0.004, 0.035), rx: 0.066, ry: 0.05 }, { p: mus(-0.012, 0.085), rx: 0.044, ry: 0.034 }], 7, { boutA: false }), { os: 'Head', couleur: (p) => mix(K.corps, 0x4a3a40, doux(0, 0.09, p.z - z0)), pli: 60, trait: 0.7 });
    m.ajoute(tube([{ p: mus(-0.055, -0.05), rx: 0.06, ry: 0.024 }, { p: mus(-0.1, 0.055), rx: 0.034, ry: 0.014 }], 6, { boutA: false }), { os: 'Head', couleur: K.corps, pli: 60, trait: 0.7 });
    for (const s of [1, -1]) m.ajoute(pointe(mus(-0.03, 0.07).add(V(0.026 * s, 0, 0)), V(0.12 * s, -1, 0.05), 0.075, 0.012, { seg: 4, crans: 2 }), { os: 'Head', couleur: 0xd9d4bf, trait: 0.4, creux: false });
    m.ajoute(meche(mus(0.03, 0.06), V(0, 0.35, 0.94).normalize(), V(0, 1, -0.1), 0.075, 0.055, 0.012, 0.03), { os: 'Head', couleur: 0x2e181d, trait: 0.4, pli: 30 });
    // membranes en lambeaux : le bord de chaque aile est mangé
    m.deforme((p, part) => { const a = part(/^Wing[1-4]/); if (a > 0.3) { const x = Math.abs(p.x - cx); if (p.y < b.y + 0.05) p.y += 0.09 * a * Math.sin(x * 23 + 1) * doux(0.3, 0.5, x); } });
    // collerette de poils hirsutes
    for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const a = (i + k * 0.5) / 12 * Math.PI * 2, y = h.y - 0.075 - k * 0.075, q = m.touche(V(cx + Math.sin(a) * 0.6, y, h.z + Math.cos(a) * 0.6), V(-Math.sin(a), 0, -Math.cos(a))); if (!q || Math.abs(q.p.x - cx) > 0.2) continue; const g = meche(q.p, q.n, V(Math.sin(a) * 0.7, -1, Math.cos(a) * 0.7), r(0.1, 0.15), 0.06, 0.012, 0.045); m.ajoute(g, { poids: q.poids, couleur: (p, j) => mix(K.corps, K.poil, g.t[j]), doux: 0.6, normale: q.n, trait: 0.4 }); }
  },
};

// ───────── Vesse ─────────
const VESSE = { chapeau: 0x1d141e, bas: 0x43262f, verrue: 0x77705f, corps: 0x7f7f72, pied: 0x3a3a36, lame: 0x7fb7cf, craie: CRAIE };
export const champignon = {
  source: 'mushroom_imp', hauteur: 1.2, repos: ['Idle', 0], pli: { MushroomKing_Secondary: 50, autre: 90 }, creux: 0x2b2536, oublie: ['Eye_White', 'Eye_Black'], porteeCreux: 0.3, pieds: null,
  clips: { repos: { src: 'Idle', boucle: true }, marche: { src: 'Walk', boucle: true }, attaque: { src: 'Bite_Front', arme: 0.3, frappe: 0.62 }, mort: { src: 'Death' } },
  peins(m, s, p) {
    const K = VESSE;
    if (s === 'MushroomKing_Secondary') return mix(K.bas, K.chapeau, doux(0.76, 0.98, p.y + 0.03 * bruit(p, 8)));
    if (p.y > 0.7) return mix(K.lame, 0x2a4152, doux(0.2, 0.5, Math.hypot(p.x, p.z)) * 0.7);   // dessous du chapeau : lamelles qui luisent un peu
    return mix(K.pied, K.corps, doux(0.02, 0.4, p.y + 0.06 * bruit(p, 7)));
  },
  lueur: { MushroomKing_Main: (p) => (p.y > 0.72 ? 0.3 : 0) },
  fabrique(m) {
    const K = VESSE, r = hasard(5);
    // corps resserré et penché, chapeau affaissé aux bords déchirés
    m.deforme((p) => {
      const q = Math.hypot(p.x, p.z), a = Math.atan2(p.x, p.z);
      if (p.y > 0.66 && q > 0.2) { const e = doux(0.2, 0.52, q); p.y -= e * (0.09 + 0.055 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7)); const k = 1 + e * (0.1 + 0.07 * Math.sin(a * 5 + 2)); p.x *= k; p.z *= k; } else if (p.y < 0.66) { const k = 1 - 0.2 * doux(0.15, 0.5, p.y); p.x *= k; p.z *= k; }
    });
    yeux(m, { c: [0.115, 0.5], d: [0.38, 0.02, 0.92], l: 0.092, h: 0.078, pente: 0.62, coupe: 0.62, feu: 0.62, peau: 0x3a3933, avant: 0.1, ecart: 0.006 });
    // bouche : une déchirure
    decalque(m, V(0, 0.27, 0.6), V(0, 0, -1), V(0, 1, 0), (a) => { const e = 1 + 0.28 * Math.sin(a * 7 + 1); return [Math.cos(a) * 0.12 * e, Math.sin(a) * 0.045 * e + 0.02 * Math.cos(a * 2)]; }, [[1, 0x5c564a], [0.82, 0x140d10], [0, 0x050305]], { seg: 16, ecart: 0.006 });
    // voile déchiré sous le chapeau
    for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2 + 0.3, q = m.touche(V(Math.sin(a) * 0.44, 0.3, Math.cos(a) * 0.44), V(0, 1, 0)); if (!q) continue; const l = r(0.06, 0.2) * (Math.abs(a - Math.PI * 2) < 0.7 || a < 0.7 ? 0.5 : 1), n = V(Math.sin(a), 0, Math.cos(a)); m.ajoute(ruban([0, 0.5, 1].map((t) => q.p.clone().add(V(0, 0.02 - l * t, 0)).addScaledVector(n, -0.03 * t)), [0.1, 0.085, 0.03], n, 0.006, 0.8), { poids: q.poids, couleur: (p) => mix(0x8a8a78, 0x4d4742, doux(0, l, q.p.y - p.y)), trait: 0.4, pli: 40 }); }
    // racines en guise de pieds, verrues pâles, petites vesses qui poussent dessus
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + 0.2, l = r(0.18, 0.3), p = V(Math.sin(a) * 0.24, 0.13, Math.cos(a) * 0.24); const g = tube([{ p, rx: 0.055 }, { p: p.clone().add(V(Math.sin(a) * l * 0.55, -0.05, Math.cos(a) * l * 0.55)), rx: 0.04 }, { p: V(Math.sin(a) * (0.24 + l), 0.015, Math.cos(a) * (0.24 + l)), rx: 0.012 }], 5, { boutA: false }); m.ajoute(g, { os: 'Body', couleur: (q) => mix(K.pied, 0x2c2a28, doux(0.25, 0.5, Math.hypot(q.x, q.z))), trait: 0.7 }); }
    for (let i = 0; i < 19; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.6) / 19) * 0.46, t = m.touche(V(Math.sin(a) * q, 3, Math.cos(a) * q), V(0, -1, 0)); if (t) m.ajoute(boule(t.p.addScaledVector(t.n, -0.006), r(0.022, 0.055), r(0.016, 0.034), undefined, { detail: 0, d: t.n, bosse: 0.12, graine: i + 1 }), { poids: t.poids, couleur: mix(K.verrue, K.bas, r(0, 0.45)), trait: 0.3, pli: 90 }); }
    for (const [x, y, z, s] of [[0.5, 0.3, 0.02, 0.06], [0.5, 0.22, -0.1, 0.045], [-0.5, 0.36, -0.12, 0.055], [-0.4, 0.2, 0.2, 0.04]]) { const q = m.touche(V(x, y, z), V(-Math.sign(x), 0, 0)); if (q) champi(m, q, { s, chapeau: 0x4a2a38, bord: 0x8f8672, dir: V(Math.sign(x), 0.9, 0), seg: 6 }); }
  },
};

// ───────── Noyé ─────────
const NOYE = { os: 0x6f7a66, sombre: 0x2f3a33, vase: 0x26332c, craie: 0xaebbb4, drap: [0x2f3a40, 0x5d6b6c] };
export const noye = {
  source: 'skeleton', hauteur: 1.86, repos: ['Skeleton_Idle', 0], ancre: ['Torso'], pli: 75, creux: 0x1f2a30, pieds: ['LDownLeg', 'RDownLeg'],
  clips: { repos: { src: 'Skeleton_Idle', boucle: true }, marche: { src: 'Skeleton_Running', boucle: true }, attaque: { src: 'Skeleton_Attack', arme: 0.5, frappe: 0.72 }, leve: { src: 'Skeleton_Spawn', de: 1.2 }, mort: { src: 'Skeleton_Death' } },
  peins(m, s, p) { const K = NOYE, t = bruit(p, 6); return mix(K.sombre, K.os, 0.62 + 0.4 * t).lerp(C(K.vase), doux(0.75, 0.05, p.y) * 0.75 + doux(0.25, 0.8, t) * 0.3).lerp(C(K.craie), doux(1.5, 1.75, p.y) * 0.35); },
  fabrique(m) {
    const K = NOYE, r = hasard(11); for (const n of ['LUpperLeg001', 'RUpperLeg001']) m.os[m.numero(n)].parent = m.numero('Torso');   // les bras suivent le buste
    m.allege(Math.round(m.tri.length * 0.86), /./, 0.05); m.agrandit('Head', 0.7);
    // cage plus large, membres un peu plus forts
    m.deforme((p, part) => { const t = part(/Torso/); if (t > 0.5 && p.y > 0.95) p.x = p.x * 1.1; });
    const h = m.P('Head');
    for (const s of [1, -1]) oeil(m, { c: [h.x + 0.078 * s, h.y + 0.15], d: [0.1 * s, 0, 1], l: 0.056, h: 0.056, pente: 0.25, coupe: 0.35, feu: 0.8, peau: 0x2a3029, avant: 0.05, ecart: 0.004 });
    // chapel de fer rongé, de travers : il portait un nom et un casque
    const incline = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.13, 0, 0.17)), centre = V(h.x + 0.01, h.y + 0.23, h.z), fer = tube([[-0.05, 0.262], [-0.034, 0.272], [0.015, 0.182], [0.07, 0.165], [0.115, 0.1]].map(([y, x]) => ({ p: V(0, y, 0), rx: x, ry: x * 1.06 })), 12, { boutA: false, boutB: 0.25, fixe: true, haut: V(0, 0, 1) });
    fer.pos.forEach((p, i) => { if (fer.k[i] < 2) { const e = 0.03 * Math.sin(i * 5.1) + (i % 12 === 4 || i % 12 === 9 ? -0.06 : 0), l = Math.hypot(p.x, p.z); p.x *= 1 + e / l; p.z *= 1 + e / l; p.y += 0.018 * Math.sin(i * 3.3); } p.applyQuaternion(incline).add(centre); });
    m.ajoute(fer, { os: 'Head', couleur: (p, i) => mix(0x232b2f, 0x3d2c24, 0.35 + 0.8 * bruit(p, 15, 2)), pli: 45, trait: 0.8 });
    // algues : quelques mèches lourdes, inégales, collées aux tempes et dans le dos
    for (const [a, l, w] of [[0.95, 0.42, 0.06], [1.25, 0.6, 0.075], [1.75, 0.34, 0.06], [2.3, 0.72, 0.08], [2.75, 0.5, 0.07], [3.2, 0.78, 0.085], [3.7, 0.55, 0.07], [4.1, 0.68, 0.08], [4.7, 0.3, 0.06], [5.1, 0.5, 0.07], [5.4, 0.24, 0.05]]) { const n = V(Math.sin(a), 0, Math.cos(a)), k = V(h.x, h.y + 0.235, h.z).addScaledVector(n, 0.235), pts = [0, 0.3, 0.65, 1].map((t) => k.clone().addScaledVector(n, -0.045 * Math.sin(t * 2.6)).add(V(r(-0.03, 0.03) * t, -l * t, 0))), f = ruban(pts, [w * 0.8, w, w * 0.8, w * 0.35], n, 0.008, 0.9); m.ajoute(f, { os: 'Head', couleur: (p, j) => mix(0x1a2620, 0x46583c, f.t[j] * 0.9 + r(-0.08, 0.08)), pli: 40, trait: 0.35 }); }
    // haillons trempés autour des hanches et des épaules, algues aux bras
    const drap = (o, q0, l, w) => { const pts = [0, 0.35, 0.7, 1].map((t) => q0.clone().addScaledVector(o, 0.02 + 0.05 * t).add(V(0, -l * t, 0))), f = ruban(pts, [w, w * 1.1, w, w * 0.6], o, 0.01, 0.9); return [f, (p, j) => mix(K.drap[0], K.drap[1], clamp(0.75 - f.t[j]) + 0.1 * bruit(p, 20))]; };
    const T = m.P('Torso'), ceint = m.P('LUpperLeg').y + 0.1, cou = m.P('Neck').y; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, o = V(Math.sin(a), 0, Math.cos(a)), [f, c] = drap(o, V(T.x + o.x * 0.17, ceint, T.z + o.z * 0.11), r(0.28, 0.52), 0.13); m.ajoute(f, { os: 'Torso', couleur: c, pli: 40, trait: 0.5 }); }
    for (let i = 0; i < 7; i++) { const x = -0.24 + i * 0.08, [f, c] = drap(V(0.15, 0, i % 2 ? 1 : -1).normalize(), V(T.x + x, cou - 0.05 - Math.abs(x) * 0.25, T.z + (i % 2 ? 0.1 : -0.1)), r(0.22, 0.5), 0.1); m.ajoute(f, { os: 'Torso', couleur: c, pli: 40, trait: 0.5 }); }
    m.ajoute(tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return { p: V(T.x + Math.sin(a) * 0.19, ceint + 0.01 + 0.02 * Math.sin(a * 2), T.z + Math.cos(a) * 0.13), rx: 0.022 }; }), 5, { boutA: false, boutB: false }), { os: 'Torso', couleur: 0x6a5c44, trait: 0.6 });
    for (const [n, k] of [['LDownLeg001', 3], ['RDownLeg001', 3], ['LUpperLeg001', 2], ['RUpperLeg001', 2]]) for (let i = 0; i < k; i++) { const p = m.P(n), o = V(r(-1, 1), 0, r(-1, 1)).normalize(), q = m.touche(p.clone().add(V(0, -0.04 - i * 0.06, 0)).addScaledVector(o, 0.4), o.clone().negate()); if (q) algue(m, q, r(0.16, 0.32), { r, w: 0.04 }); }
    // moules et vase sur les côtes
    for (let i = 0; i < 12; i++) { const q = m.touche(V(T.x + r(-0.2, 0.2), r(cou - 0.42, cou - 0.05), T.z + 0.6), V(0, 0, -1)); if (q) m.ajoute(boule(q.p, 0.022, 0.034, 0.016, { detail: 0 }), { poids: q.poids, couleur: mix(0x1c2430, 0x4c5a66, r()), trait: 0.3, pli: 30 }); }
  },
};

// ───────── Feu follet noir ─────────
const FOLLET = { coeur: 0x07060d, corps: 0x120f22, bord: 0x25476f, flamme: 0x7fcdf2 };
export const spectre = {
  source: 'ghost', hauteur: 1.75, repos: ['Flying_Idle', 0], ancre: ['Torso'], vol: 0.12, pli: 80, creux: 0x151a33, oublie: ['Eye_White'],
  clips: { vol: { src: 'Flying_Idle', boucle: true }, course: { src: 'Fast_Flying', boucle: true }, attaque: { src: 'Punch', a: 0.75, arme: 0.24, frappe: 0.5 }, sort: { src: 'Headbutt', a: 0.7, arme: 0.24, frappe: 0.5 }, mort: { src: 'Death' } },
  peins(m, s, p) { const K = FOLLET, h = m.P('Head'), main = doux(0.62, 0.95, Math.abs(p.x)); if (s === 'Eye_Black') return mix(0x03040a, 0x0a3150, doux(h.y - 0.24, h.y - 0.42, p.y)); return mix(K.corps, K.coeur, doux(0.3, 0.9, p.y) * 0.6).lerp(C(K.bord), Math.max(doux(h.y + 0.1, h.y + 0.5, p.y), main * 0.9)).lerp(C(K.flamme), doux(h.y + 0.38, h.y + 0.95, p.y)); },
  lueur: { Ghost_Main: (p, m) => { const h = m.P('Head'), bas = doux(0.6, 0.18, p.y) * (Math.abs(p.x) < 0.3 ? 1 : 0); return bas > 0 ? -bas * 0.9 : doux(h.y + 0.25, h.y + 0.8, p.y) * 0.8; }, Eye_Black: () => 0.5 },
  fabrique(m) {
    const K = FOLLET, h = m.P('Head'), t = m.P('Torso'), r = hasard(21);
    m.retire((c, s) => s === 'Eye_Black' && c.y > h.y - 0.2); m.allege(1500, /Ghost/, 0.03);
    // les deux cornes se rejoignent et montent : ce n'est plus une tête, c'est une flamme
    m.deforme((p) => { const k = doux(h.y + 0.12, h.y + 0.62, p.y); if (k > 0) { const s = Math.sign(p.x), x = p.x; p.x = x * (1 - 0.62 * k) + (s > 0 ? 0.03 : -0.05) * k; p.y += (p.y - h.y - 0.12) * (s > 0 ? 0.75 : 0.3); p.z -= 0.34 * k * k + (s > 0 ? 0.05 : 0) * k; } });
    // la gueule n'est plus un sourire : ses coins tombent
    m.deforme((p) => { const k = doux(0.34, 0.2, Math.hypot(p.x, (p.y - h.y + 0.32) * 1.2)) * (p.z > h.z ? 1 : 0); p.y -= k * (Math.abs(p.x) * 0.75 - 0.05); p.x *= 1 - 0.22 * k; });
    // bras d'ombre, minces, aux longues griffes
    for (const s of ['L', 'R']) { m.grossit(new RegExp(`^(UpperArm|LowerArm)${s}`), `UpperArm${s}`, `LowerArm${s}`, 0.62); const o = m.P(`LowerArm${s}`); m.deforme((p, part) => { if (part(new RegExp(`^LowerArm${s}`)) > 0.8) { const l = p.clone().sub(o).length(); if (l > 0.3) p.addScaledVector(p.clone().sub(o).normalize(), (l - 0.3) * 0.7); } }); }
    yeux(m, { c: [0.115, h.y - 0.06], d: [0.3, 0.05, 0.95], l: 0.095, h: 0.066, pente: 0.6, coupe: 0.5, feu: 0.7, peau: K.corps, avant: 0.1, ecart: 0.008 });
    const flamme = (p, d, l, w, os) => { const g = tube([0, 0.3, 0.65, 1].map((u, i) => ({ p: p.clone().addScaledVector(d, l * u).add(V(0, 0.25 * l * u * u, -0.2 * l * u)), rx: w * [0.9, 1, 0.55, 0.04][i], ry: w * [0.7, 0.75, 0.4, 0.03][i] })), 5, { boutA: false, boutB: 0 }); m.ajoute(g, { os, couleur: (q, i) => mix(K.coeur, K.flamme, [0, 0.12, 0.5, 1][g.k[i]]), lueur: (q, i) => [0, 0.03, 0.45, 0.95][g.k[i]], trait: 0.5, pli: 80 }); };
    // languettes couchées le long du crâne et des épaules
    for (const [a, y, l] of [[1.6, 0.0, 0.42], [-1.6, 0.05, 0.36], [2.3, 0.1, 0.5], [-2.3, 0.08, 0.46], [3.14, 0.12, 0.56], [2.7, -0.12, 0.36], [-2.75, -0.1, 0.38]]) { const q = m.touche(V(h.x + Math.sin(a) * 1.2, h.y + y, h.z + Math.cos(a) * 1.2), V(-Math.sin(a), 0, -Math.cos(a))); if (q) flamme(q.p.clone().addScaledVector(q.n, -0.07), V(q.n.x * 0.42, 1, q.n.z * 0.5), l, 0.085, 'Head'); }
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const p = m.P(`UpperArm${s > 0 ? 'L' : 'R'}`).lerp(m.P(`LowerArm${s > 0 ? 'L' : 'R'}`), 0.05 + i * 0.4); flamme(p.add(V(0, 0.0, -0.03)), V(s * 0.35, 0.8, -0.6), 0.32 - i * 0.08, 0.06, `UpperArm${s > 0 ? 'L' : 'R'}`); }
    // traîne en fumée
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, p = V(Math.sin(a) * 0.15, t.y - 0.08, t.z + Math.cos(a) * 0.13), l = r(0.45, 0.62), g = tube([0, 0.45, 1].map((u, j) => ({ p: p.clone().add(V(Math.sin(a) * 0.14 * u, -l * u, Math.cos(a) * 0.12 * u - 0.2 * u)), rx: 0.085 * [0.9, 0.75, 0.05][j] })), 5, { boutA: false, boutB: 0 }); m.ajoute(g, { os: 'Body2', couleur: (q, j) => mix(K.coeur, K.bord, g.k[j] * 0.4), lueur: (q, j) => [0, -0.45, -0.95][g.k[j]], trait: 0 }); }
  },
};

// ───────── Le Roi Vesse ─────────
// Il a poussé sur les braises tombées de la Veilleuse : le panier de fer du feu lui sert de couronne, et la braise couve encore sous l'écorce.
const ROI = { ecorce: 0x57503f, sombre: 0x231f1c, mousse: 0x34401f, mousseClair: 0x6f7c3a, chapeau: 0x1a1218, bord: 0x46282a, lame: 0x7c6f5b, fer: 0x1d2026, rouille: 0x4a3022, braise: 0xff7a1e, vif: 0xffd08a, craie: CRAIE };
const BRAISE = [[1, 0x120b0a], [0.74, 0x7a2408, 0.8], [0.45, 0xf06a14, 1], [0, 0xffd48a, 1]];
/** Fissure où la braise luit : c (point visé), d (vers le corps), long, large, angle. */
export function faille(m, c, d, long, large, angle, { graine = 1, anneaux = BRAISE, ecart = 0.006, avant = 0.5, seg = 11 } = {}) {
  const r = hasard(graine), j = Array.from({ length: seg }, () => r(0.45, 1.25)), ca = Math.cos(angle), sa = Math.sin(angle); let i = 0;
  const haut = Math.abs(V().copy(d).normalize().y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0);
  decalque(m, c, d, haut, (a) => { const k = j[i++ % seg], x = Math.cos(a) * long * (0.85 + 0.15 * k), y = Math.sin(a) * large * k + large * 0.9 * Math.sin(x / long * 5 + graine); return [x * ca - y * sa, x * sa + y * ca]; }, anneaux, { seg, ecart, avant });
}
/** Polypore : tablette de champignon plantée dans l'écorce. */
export function tablette(m, q, s, { clair = 0xb39b6e, fonce = 0x4a3326, dir = null, plat = 0.24 } = {}) {
  if (!q) return; const n = (dir || q.n).clone().setY(0).normalize(), o = q.p.clone().addScaledVector(n, s * 0.25), f = boule(o, s, s * plat, s * 0.85, { detail: 1, bosse: 0.06, graine: Math.round(s * 100) });
  f.pos.forEach((p) => { if (p.y < o.y) p.y = o.y - (o.y - p.y) * 0.45; p.y -= 0.12 * Math.max(0, p.clone().sub(o).dot(n)); });
  m.ajoute(f, { poids: q.poids, couleur: (p) => { const l = p.clone().sub(q.p).setY(0).length() / (s * 1.2); return p.y < o.y - 0.01 ? C(0x8d8266) : mix(mix(fonce, 0x7a5638, 0.5 + 0.5 * Math.sin(l * 15)), clair, doux(0.72, 1, l)); }, pli: 70, trait: 0.9 });
}

export const roi_vesse = {
  source: 'mushroom_king', hauteur: 3.0, repos: ['Idle', 0], ancre: ['Hips'], oublie: ['Eye_White', 'Eye_Black', 'Orc_Main'], pli: { chapeau: 48, autre: 75 }, creux: 0x1d1a2a, porteeCreux: 0.12, pieds: ['FootL', 'FootR'],
  clips: {
    repos: { src: 'Idle', boucle: true }, marche: { src: 'Walk', boucle: true }, course: { src: 'Run', boucle: true }, attaque: { src: 'Weapon', arme: 0.29, frappe: 0.62 }, attaque2: { src: 'Punch', arme: 0.28, frappe: 0.55 },
    sort: { src: 'Duck', arme: 0.3, frappe: 0.72 }, appel: { src: 'Wave', arme: 0.4, frappe: 0.7 }, mort: { src: 'Death' },
  },
  peins(m, s, p, n) {
    const K = ROI, t = bruit(p, 5);
    if (s === 'chapeau') { const c = V(0, 2.3, 0.32), r = Math.hypot(p.x - c.x, p.z - c.z); if (n.y < -0.15 && p.y < 2.5) return mix(K.lame, K.sombre, 0.35 + 0.6 * (Math.round(Math.atan2(p.x, p.z - 0.36) / Math.PI * 14) & 1) * 0.6); return mix(K.bord, K.chapeau, doux(1.35, 0.7, r + 0.12 * t)).lerp(C(K.mousse), doux(0.25, 0.6, bruit(p, 3.1, 4)) * doux(0.3, 0.8, n.y) * 0.85); }
    let c = mix(K.sombre, K.ecorce, doux(-0.4, 0.5, t) * 0.75 + 0.25 * Math.abs(Math.sin(Math.atan2(p.x, p.z) * 9 + p.y * 3)));
    c = c.lerp(C(K.mousse), doux(0.35, 0.85, n.y + 0.4 * bruit(p, 4, 2)) * 0.9);
    const loin = Math.max(doux(1.12, 1.5, Math.abs(p.x)), doux(0.12, 0.0, p.y) * 0.7); return c.lerp(C(0x8d9a9c), loin * 0.62);
  },
  fabrique(m) {
    const K = ROI, r = hasard(31), haut = V(0, 1, 0);
    // la massue d'origine donne la prise : on garde son axe, on la remplace
    const mc = m.morceaux(), tete = V(), manche = V(); let a = 0, b = 0; m.tri.forEach((t, i) => { if (mc[i] !== 3) return; for (const v of t) if (m.sorte[i] === 'MushroomKing_Secondary') { tete.add(m.pos[v]); a++; } else { manche.add(m.pos[v]); b++; } }); tete.divideScalar(a); manche.divideScalar(b);
    m.trieMorceaux((k) => k < 3); m.retire((c, s) => s === 'MushroomKing_Secondary'); m.allege(1480, /./, 0.03);
    // tronc trapu, bras lourds, jambes en souches
    m.deforme((p, part) => { const k = part(/^(Hips|Abdomen|Torso|Body)$/); p.x *= 1 + 0.3 * k; if (k > 0) p.z = 0.05 + (p.z - 0.05) * (1 + 0.22 * k); });
    for (const [s, x] of [['L', 1], ['R', -1]]) {
      m.grossit(new RegExp(`^UpperArm${s}`), `UpperArm${s}`, `LowerArm${s}`, 1.7); m.grossit(new RegExp(`^LowerArm${s}`), `LowerArm${s}`, m.P(`LowerArm${s}`).add(V(0.35 * x, -0.62, 0.1)), 1.42);
      m.decale(`UpperArm${s}`, 0.1 * x, 0.02, 0.02); m.grossit(new RegExp(`^(UpperLeg|LowerLeg|Foot)${s}`), `UpperLeg${s}`, m.P(`UpperLeg${s}`).add(V(0, -1, 0)), 1.42);
    }
    const front = (x, y) => m.touche(V(x, y, 5), V(0, 0, -1));
    yeux(m, { c: [0.2, 1.93], d: [0.32, 0, 0.95], l: 0.15, h: 0.115, pente: 0.6, coupe: 0.62, feu: 0.62, peau: 0x1a1614, avant: 0.2, ecart: 0.01 });
    // gueule fendue, pleine de braise, bordée de chicots
    const g = front(0, 1.55), dent = hasard(5), J = Array.from({ length: 24 }, () => dent(0.8, 1.2)); let j = 0;
    decalque(m, V(0, 1.55, g.p.z), V(0, 0, -1), haut, (t) => { const k = J[j++ % 24]; return [Math.cos(t) * 0.33 * k, Math.sin(t) * 0.1 * k - 0.09 * Math.cos(t) ** 2]; }, [[1, 0x1b1512], [0.86, 0x070404], [0.5, 0x5e1a08, 0.7], [0.22, 0xe8620f, 1], [0, 0xffc274, 1]], { seg: 24, avant: 0.4, ecart: 0.01 });
    for (let i = 0; i < 9; i++) { const x = -0.27 + i * 0.067, bas = i % 2, q = front(x, 1.55 - 0.9 * x * x + (bas ? -0.12 : 0.1)); if (q) m.ajoute(pointe(q.p.clone().add(V(0, 0, -0.02)), V(r(-0.2, 0.2), bas ? 1 : -1, 0.12), r(0.12, 0.19), 0.03, { seg: 4 }), { poids: q.poids, couleur: (p) => mix(0x8f8468, 0x3a2c22, doux(0, 0.1, Math.abs(p.y - q.p.y))), trait: 0.5, creux: false, pli: 30 }); }
    // braise sous l'écorce : poitrine, ventre, bras
    for (const [x, y, l, w, t, gr] of [[0.08, 1.1, 0.26, 0.035, 1.2, 1], [-0.2, 1.02, 0.2, 0.028, 2.1, 2], [0.28, 0.92, 0.17, 0.025, 0.5, 3], [-0.06, 0.8, 0.2, 0.028, -0.4, 4]]) { const q = front(x, y); if (q) faille(m, q.p, V(0, 0, -1), l, w, t, { graine: gr }); }
    for (const s of [1, -1]) for (const [y, l, gr] of [[1.25, 0.16, 5], [0.95, 0.13, 6]]) { const q = m.touche(V(3 * s, y, 0.12), V(-s, 0, 0)); if (q) faille(m, q.p, V(-s, 0, 0), l, 0.024, 1.3 + 0.3 * s, { graine: gr }); }

    // le chapeau : large, lourd, déchiré, creusé en cratère au sommet
    const seg = 26, centre = V(0, 2.3, 0.32), R = 1.34, sil = (t) => 1 + 0.07 * Math.sin(3 * t + 1) + 0.05 * Math.sin(5 * t + 2.2) + 0.03 * Math.sin(11 * t);
    const profil = [[0.2, 0.05], [0.6, 0.0], [0.95, -0.13], [1.0, -0.2], [1.015, -0.1], [0.94, 0.14], [0.8, 0.36], [0.6, 0.57], [0.4, 0.7], [0.27, 0.755], [0.2, 0.7], [0.14, 0.6]];
    const cap = tube(profil.map(([x, y]) => ({ p: V(0, y, 0), rx: x * R })), seg, { boutA: false, boutB: 0, fixe: true, haut: V(0, 0, 1) });
    cap.pos.forEach((p, i) => { const k = cap.k[i], u = profil[Math.min(k, profil.length - 1)][0], t = Math.atan2(p.x, p.z), e = doux(0.4, 1, u), dech = [0.9, 2.55, 4.4, 5.6].reduce((q, c) => q + Math.max(0, 1 - Math.abs(((t - c + 9.42) % 6.283) - 3.1416) / 0.17), 0) * doux(0.85, 1, u); const l = 1 + (sil(t) - 1) * e - 0.17 * dech; p.x *= l; p.z *= l; p.y -= e * e * (0.13 + 0.1 * Math.sin(2 * t + 0.6) + 0.06 * Math.sin(7 * t)) - 0.05 * dech; p.applyAxisAngle(V(1, 0, 0), -0.17).add(centre); });
    m.greffe(cap, 'chapeau', { os: 'Head' });
    for (const [t, d, l, a2, gr] of [[0.35, 0.72, 0.3, 1.35, 7], [-0.5, 0.86, 0.26, 1.9, 8], [1.3, 0.8, 0.28, 0.2, 9], [2.4, 0.75, 0.3, 0.9, 10], [3.6, 0.7, 0.3, 2.3, 11], [-1.5, 0.75, 0.28, 0.1, 12]]) faille(m, V(centre.x + Math.sin(t) * d, 3.6, centre.z + Math.cos(t) * d), V(0, -1, 0), l, 0.035, a2, { graine: gr, avant: 0.1, ecart: 0.012 });
    // couronne : le panier de fer de la Veilleuse, tordu, et ses braises
    const S = centre.clone().add(V(0, 0.7, -0.09)), anneau = (y, q, e) => m.ajoute(tube(Array.from({ length: 15 }, (_, i) => { const t = i / 14 * Math.PI * 2; return { p: S.clone().add(V(Math.sin(t) * q, y + 0.02 * Math.sin(t * 2 + 1), Math.cos(t) * q)), rx: e }; }), 4, { boutA: false, boutB: false, e: 3 }), { os: 'Head', couleur: (p) => mix(K.fer, K.rouille, 0.4 + 0.6 * bruit(p, 9)), pli: 40, trait: 0.8 });
    anneau(0.02, 0.36, 0.034); anneau(0.24, 0.43, 0.03);
    for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI * 2 + 0.25, casse = i === 2 || i === 6, h = casse ? 0.3 : 0.52 + r(0, 0.14), o = (q, y) => S.clone().add(V(Math.sin(t) * q, y, Math.cos(t) * q)); m.ajoute(tube([{ p: o(0.33, -0.1), rx: 0.036 }, { p: o(0.41, 0.2), rx: 0.034 }, { p: o(0.47, h * 0.8), rx: 0.03 }, { p: o(casse ? 0.62 : 0.46, h), rx: 0.006 }], 4, { boutA: false, boutB: 0, e: 3 }), { os: 'Head', couleur: (p) => mix(K.fer, K.rouille, 0.35 + 0.6 * bruit(p, 8, 1)), pli: 40, trait: 0.8 }); }
    for (let i = 0; i < 7; i++) { const t = i * 2.4, q = i ? 0.1 + 0.026 * i : 0; const o = S.clone().add(V(Math.sin(t) * q, 0.03 + r(0, 0.06) + (i ? 0 : 0.05), Math.cos(t) * q)); m.ajoute(boule(o, r(0.1, 0.14), undefined, undefined, { detail: i < 4 ? 1 : 0, bosse: 0.16, graine: i + 3 }), { os: 'Head', couleur: (p, k) => (k % 3 ? mix(0x2a0d06, K.braise, doux(o.y - 0.02, o.y + 0.09, p.y)) : C(K.vif)), lueur: (p, k) => (k % 3 ? 0.75 : 1), pli: 40, trait: 0 }); }

    // manteau de mousse et de filaments, sous le chapeau et dans le dos
    for (let i = 0; i < 22; i++) { const t = 0.95 + i / 21 * (Math.PI * 2 - 1.9), q = m.touche(V(centre.x + Math.sin(t) * R * 0.84, 0.6, centre.z + Math.cos(t) * R * 0.84), V(0, 1, 0)); if (!q || q.sorte !== 'chapeau') continue; const dos = doux(-0.2, -0.95, Math.cos(t)), l = r(0.3, 0.6) + dos * 0.95, n = V(Math.sin(t), 0, Math.cos(t)), w = r(0.09, 0.16) + dos * 0.05; m.ajoute(ruban([0, 0.3, 0.65, 1].map((u) => q.p.clone().add(V(r(-0.03, 0.03), 0.03 - l * u, 0)).addScaledVector(n, -0.12 * u - 0.1 * dos * u)), [w * 0.8, w, w * 0.8, w * 0.3], n, 0.012, 0.9), { poids: [[m.numero('Head'), 1]], couleur: (p) => mix(K.mousse, i % 3 ? K.mousseClair : 0x9a9880, doux(0, l, q.p.y - p.y) * 0.8), pli: 45, trait: 0.5 }); }
    const G = [-1, 0, 0]; pelage(m, [{ o: [1.2, 1.42, 0.1], d: G, v: [0.5, -1, 0], l: 0.26, w: 0.2, h: 0.09, c: K.mousseClair, n: 4, pas: [0, -0.07, 0.03], trait: 0.5 }, { o: [0.5, 3, 0.12], d: D, v: [1, -0.2, 0.1], l: 0.26, w: 0.2, h: 0.09, c: K.mousseClair, n: 3, pas: [0.05, 0, -0.1], trait: 0.5 }, { o: [0.2, 1.3, -2], d: [0, 0, 1], v: [0.1, -1, 0], l: 0.34, w: 0.24, h: 0.08, c: K.mousseClair, n: 4, pas: [0.05, -0.14, 0], trait: 0.5 }]);
    // tablettes aux épaules et aux bras, champignons en bouquets
    for (const s of [1, -1]) { tablette(m, m.touche(V(3 * s, 1.34, 0.05), V(-s, 0, 0)), 0.27); tablette(m, m.touche(V(3 * s, 1.14, 0.12), V(-s, 0, 0)), 0.2); tablette(m, m.touche(V(3 * s, 0.62, 0.05), V(-s, 0, 0)), 0.15); }
    tablette(m, m.touche(V(0.3, 1.12, -3), V(0, 0, 1)), 0.3); tablette(m, m.touche(V(-0.24, 0.86, -3), V(0, 0, 1)), 0.25);
    for (const [x, z, s] of [[1.0, 0.3, 0.15], [0.88, 0.52, 0.1], [-0.7, -0.35, 0.16], [-0.86, -0.2, 0.11], [-0.9, 0.75, 0.12], [0.3, -0.75, 0.13]]) { const q = m.touche(V(x, 4, z), V(0, -1, 0)); if (q) champi(m, q, { s, chapeau: 0x5a2f28, bord: 0xa98a62, dir: V(x * 0.4, 1, (z - 0.36) * 0.4), seg: 7 }); }

    // massue : une souche arrachée, cerclée du même fer
    const dirM = tete.clone().sub(manche).normalize(), L = (t) => manche.clone().addScaledVector(dirM, t), cote = repere(dirM), mass = tube([[-0.62, 0.05], [-0.5, 0.075], [-0.1, 0.07], [0.3, 0.09], [0.55, 0.16], [0.72, 0.27], [0.95, 0.31], [1.12, 0.22]].map(([t, q], i) => ({ p: L(t).addScaledVector(cote.u, 0.03 * Math.sin(i * 2)), rx: q, ry: q * 0.92 })), 9, { boutB: 0.5 });
    m.ajoute(mass, { os: 'LowerArmL', couleur: (p, i) => mix(0x2a211b, 0x6b5a43, 0.45 + 0.5 * bruit(p, 9) + (i % 2 ? 0.12 : 0)), pli: 45 });
    for (let i = 0; i < 10; i++) { const t = i * 2.4, q = 0.66 + (i % 4) * 0.13, w = cote.u.clone().multiplyScalar(Math.cos(t)).addScaledVector(cote.v, Math.sin(t)); m.ajoute(pointe(L(q).addScaledVector(w, 0.2), w.clone().addScaledVector(dirM, 0.5), r(0.22, 0.34), 0.055, { seg: 5, courbe: dirM.clone().multiplyScalar(-0.4) }), { os: 'LowerArmL', couleur: (p) => mix(0x3a2d23, 0x9c9a88, doux(0.25, 0.5, p.clone().sub(L(q)).length())), pli: 40, trait: 0.8 }); }
    m.ajoute(tube(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI * 2; return { p: L(0.6).addScaledVector(cote.u, Math.cos(t) * 0.2).addScaledVector(cote.v, Math.sin(t) * 0.19), rx: 0.035 }; }), 4, { boutA: false, boutB: false, e: 3 }), { os: 'LowerArmL', couleur: (p) => mix(K.fer, K.rouille, 0.4 + 0.5 * bruit(p, 9)), pli: 40, trait: 0.7 });
  },
};
