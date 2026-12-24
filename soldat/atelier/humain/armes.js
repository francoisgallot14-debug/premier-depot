// Armes, boucliers et coiffes. Épée : lame vers +z, poignée à l'origine. Bouclier : face vers +z, poignée à l'origine.
// Les coiffes sont dessinées dans le repère de la tête (origine : entre les yeux).
import { ellipsoide, boule, capsule, boite, cylindre, tore, tube, champ, plaque, union, fondre, creuser, garder, miroir, habit, mele, doux, bruit } from '../../src/render/sculpt.js';
import { lerp, borne, peinture, v3 } from './outils.js';
import { CRANE } from './visage.js';
import { soleil, nappe, rayon } from './couture.js';
import { reunir, rond, tete, clous, bombe, planches, cercleNet } from './forge.js';
import { T, cuirP, acierP, orP } from './palette.js';

/** Lame d'épée en maillage direct, arêtes franches. profil : [z, demi-largeur, demi-épaisseur] ; plat : part plate au milieu. */
function lame(profil, plat = 0.36) {
  const pos = [], nor = [], tri = [], zone = [], K = 6, C = (w, e) => [[w, 0], [w * plat, e], [-w * plat, e], [-w, 0], [-w * plat, -e], [w * plat, -e]];
  for (const [z, w, e] of profil) for (const [x, y] of C(w, e)) { pos.push(x, y, z); const n = v3.unite([x / (w || 1), (y / (e || 1)) * 0.9, 0]); nor.push(...n); }
  for (let r = 0; r < profil.length - 1; r++) for (let k = 0; k < K; k++) { const a = r * K + k, b = r * K + ((k + 1) % K), c = a + K, d = b + K, z = k % 3 === 1 ? 1 : 0; tri.push(a, b, c, b, d, c); zone.push(z, z); }
  const m = pos.length / 3; pos.push(0, 0, profil.at(-1)[0] + 0.012); nor.push(0, 0, 1);
  for (let k = 0, r = (profil.length - 1) * K; k < K; k++) { tri.push(r + k, r + ((k + 1) % K), m); zone.push(k % 3 === 1 ? 1 : 0); }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), tri: Uint32Array.from(tri), zone: Uint8Array.from(zone) };
}
const fer = (o) => (s) => mele(o.a, o.b, borne(0.5 + 0.5 * bruit(s.x * 40, s.y * 40, s.z * 16)) * (o.k ?? 0.35));
/** Poignée gainée : anneaux de cuir serrés. */
const gaine = (z0, z1, r) => champ((x, y, z) => (Math.hypot(x * 1.0, y * 1.18) - r - 0.0016 * Math.cos((z + 0.35 * x) * 420) - 0.002 * (1 - ((2 * z - z0 - z1) / (z1 - z0)) ** 2)) * 0.8, { boite: [-0.03, -0.03, z0, 0.03, 0.03, z1], pente: 1.6 });
const fut = (z0, z1, r) => garder(0.001, gaine(z0, z1, r), champ((x, y, z) => Math.max(z0 - z, z - z1)));

export const EPEES = {
  depart: () => { const g = union(boite([0, 0, 0.066], [0.066, 0.011, 0.0095], 0.006), cylindre([0, -0.012, -0.079], [0, 0.012, -0.079], 0.021, 0.021, 0.004)); return [
    { maillage: lame([[0.07, 0.024, 0.0075], [0.2, 0.0265, 0.007], [0.52, 0.0255, 0.006], [0.61, 0.022, 0.005], [0.665, 0.011, 0.0035]]), aretes: 20, couleur: fer({ a: 0x8f979c, b: 0x6b645b }), nomZone: 'acier', zones: [{ nom: 'gorge', champ: champ(() => 1), couleur: fer({ a: 0x666f77, b: 0x564c43 }) }] },
    { champ: g, maille: 0.0048, triangles: 200, couleur: 0x5e5a56, nomZone: 'fer' }, { champ: fut(-0.062, 0.06, 0.0142), maille: 0.0042, triangles: 160, couleur: cuirP(fut(-0.062, 0.06, 0.0142), { base: 0x6a4024, h: 0.004 }), nomZone: 'cuir' }]; },
  cuir: () => { const g = fondre(0.005, miroir(tube([[0, 0, 0.066], [0.045, 0, 0.068], [0.077, 0, 0.09]], [0.0125, 0.0105, 0.0125], { aplat: 0.9 })), ellipsoide([0, 0, 0.069], [0.022, 0.0155, 0.017])), p = union(ellipsoide([0, 0, -0.082], [0.0195, 0.0175, 0.021]), tore([0, 0, -0.07], 0.0145, 0.0045, { axe: 'z' })), f = fut(-0.064, 0.058, 0.0142); return [
    { maillage: lame([[0.07, 0.0225, 0.008], [0.14, 0.0235, 0.0078], [0.42, 0.031, 0.007], [0.58, 0.031, 0.006], [0.68, 0.0225, 0.005], [0.735, 0.0105, 0.0035]]), aretes: 20, couleur: 0xaab4bb, nomZone: 'acier', zones: [{ nom: 'gorge', champ: champ(() => 1), couleur: 0x717d87 }] },
    { champ: union(g, p), maille: 0.0046, triangles: 330, couleur: orP(union(g, p)), nomZone: 'laiton' }, { champ: f, maille: 0.0042, triangles: 160, couleur: cuirP(f, { base: 0x74281f, clair: 0xa34b36, h: 0.004 }), nomZone: 'cuir' }]; },
  plaques: () => { const g = fondre(0.004, miroir(tube([[0, 0, 0.074], [0.055, 0, 0.074], [0.096, 0, 0.062]], [0.012, 0.0105, 0.0115])), miroir(boule([0.099, 0, 0.061], 0.0145)), boite([0, 0, 0.076], [0.021, 0.0155, 0.018], 0.006)), p = union(cylindre([0, -0.0125, -0.098], [0, 0.0125, -0.098], 0.027, 0.027, 0.004), cylindre([0, -0.016, -0.098], [0, 0.016, -0.098], 0.012, 0.012, 0.003), tore([0, 0, -0.074], 0.0145, 0.0042, { axe: 'z' })), f = fut(-0.074, 0.062, 0.0145); return [
    { maillage: lame([[0.08, 0.03, 0.0085], [0.3, 0.0295, 0.0078], [0.64, 0.0265, 0.0065], [0.77, 0.0235, 0.0055], [0.835, 0.0115, 0.0038]], 0.3), aretes: 20, couleur: 0xb4c0c9, nomZone: 'acier', zones: [{ nom: 'gorge', champ: champ(() => 1), couleur: 0x6a7f94 }] },
    { champ: union(g, p), maille: 0.0046, triangles: 380, couleur: orP(union(g, p)), nomZone: 'or' }, { champ: f, maille: 0.0042, triangles: 170, couleur: cuirP(f, { base: 0x27466f, clair: 0x4c78a8, fonce: 0x14243c, h: 0.004 }), nomZone: 'cuir' }]; },
};

// ───────── Boucliers ─────────
const poignee = (z0) => union(capsule([0, -0.06, 0.0], [0, 0.06, 0.0], 0.0115), capsule([0, 0.06, 0], [0, 0.085, z0 + 0.01], 0.0105), capsule([0, -0.06, 0], [0, -0.085, z0 + 0.01], 0.0105));
const RIVETS = (r, z, nb, dec = 0) => reunir(Array.from({ length: nb }, (_, i) => { const a = ((i + dec) / nb) * 2 * Math.PI; return tete([Math.sin(a) * r, Math.cos(a) * r, z], [0, 0, 1], 0.0115); }));
const BOSSE = (z, r, h) => rond([0, 0, z], [0, 0, 1], [[r * 1.4, -0.004], [r * 1.36, 0.006], [r * 1.02, 0.0075], [r * 0.94, h * 0.5], [r * 0.6, h * 0.87], [0, h]], 12);
/** Dos d'un bouclier : planches et deux traverses, avec la poignée. */
const revers = (r, z, z0) => {
  const bois = planches(r - 0.004, z, 6, { sens: -1, creux: 0.009 });
  const trav = [-0.115, 0.115].map((y0) => { const X = Math.sqrt((r - 0.02) ** 2 - y0 * y0); return nappe((u, v) => { const x = (u - 0.5) * 2 * X, y = y0 + (v - 0.5) * 0.045; return [x, y, z(x, y) - 0.0155]; }, 4, 1, { epais: 0.012, envers: 1, dehors: () => [0, 0, -1] }); });
  return [0, 1].map((k) => ({ maillage: reunir(bois.filter((_, i) => i % 2 === k)), couleur: [0x73533a, 0x87664a][k], nomZone: 'bois', contour: 0 }))
    .concat({ maillage: reunir(trav), aretes: 40, couleur: 0x57402d, nomZone: 'bois', contour: 0.5 }, { champ: poignee(z0), maille: 0.0066, triangles: 60, couleur: T.cuirSombre, nomZone: 'cuir' });
};
export const BOUCLIERS = {
  depart: () => { const r = 0.262, z0 = 0.05, z = bombe(r, 0.03, z0 + 0.008), P = planches(r, z, 5, { jeu: 0.0065, rangs: 6 });
    return [...P.map((m, i) => ({ maillage: m, couleur: (s) => mele([0x6a4c31, 0x86643e, 0xb08a48, 0x785836, 0x82623c][i], T.cuirNoir, 0.35 * doux(Math.hypot(s.x, s.y), r * 0.5, r)), nomZone: 'bois', contour: 0 })),
      { maillage: rond([0, 0, 0], [0, 0, 1], [[r, z(r, 0) - 0.004], [0.13, z(0.13, 0) - 0.004], [0, z(0, 0) - 0.004]], 20), couleur: 0x2a1d17, nomZone: 'bois', contour: 0 },
      { maillage: nappe((u, v) => { const x = (u - 0.5) * 2 * (r - 0.006), y = (v - 0.5) * 0.042; return [x, y, z(x, y) + 0.004]; }, 6, 1, { epais: 0.009, envers: 1, dehors: () => [0, 0, 1] }), aretes: 40, contour: 0.6, couleur: T.acier, nomZone: 'fer' },
      { maillage: cercleNet(r, z0 + 0.004, 0.0165, 24), couleur: (s) => mele(T.cuir, T.cuirNoir, 0.6 * borne(-s.nz * 0.8 + 0.2)), nomZone: 'cuir' }, { maillage: BOSSE(z(0, 0) + 0.006, 0.05, 0.036), couleur: T.acierC, nomZone: 'fer' }, { maillage: RIVETS(r - 0.003, z0 + 0.018, 6, 0.5), couleur: T.acierC, nomZone: 'fer' }, ...revers(r, z, z0)]; },
  cuir: () => { const r = 0.285, z0 = 0.05, z = bombe(r, 0.046, z0 + 0.008), Q = [0, 0.3, 0.68, 1].reverse();
    return [{ maillage: rond([0, 0, 0], [0, 0, 1], Q.map((q) => [q * r, z(q * r, 0)]), 24, { zones: (i, j) => (Math.floor(j / 6) % 2 ? 1 : 0) }), contour: 0, couleur: (s) => mele(T.rougeC, T.rougeS, 0.25 + 0.5 * doux(Math.hypot(s.x, s.y), 0.1, r)), nomZone: 'bois', zones: [{ nom: 'quart', champ: champ(() => 1), couleur: (s) => mele(T.creme, 0x9c875a, 0.55 * doux(Math.hypot(s.x, s.y), 0.1, r)) }] },
      { maillage: cercleNet(r - 0.002, z0 + 0.004, 0.0185, 24), couleur: (s) => mele(T.laitonC, T.laitonS, 0.7 * borne(-s.nz * 0.8 + 0.1)), nomZone: 'laiton' }, { maillage: BOSSE(z(0, 0) - 0.002, 0.044, 0.034), couleur: T.laitonC, nomZone: 'laiton' }, { maillage: RIVETS(r - 0.006, z0 + 0.02, 8), couleur: T.acierC, nomZone: 'acier' }, ...revers(r, z, z0)]; },
  plaques: () => { const z0 = 0.05, demi = [[0.205, 0.26], [0.222, 0.1], [0.205, -0.06], [0.145, -0.23], [0, -0.38]], ctr = [[0, 0.292], ...demi, ...demi.slice(0, -1).reverse().map(([x, y]) => [-x, y])], P = plaque(ctr, 10);
    const forme = (e, dz) => champ((x, y, z) => Math.max(P.d(x, y, 0) + dz, Math.abs(z - z0 - 0.052 + 1.05 * x * x + 0.12 * (y + 0.02) ** 2) - e) * 0.9, { boite: [-0.24, -0.4, z0 - 0.06, 0.24, 0.31, z0 + 0.09], pente: 1.3 });
    const d = forme(0.0085, 0.006), c = creuser(0.002, forme(0.0125, 0), champ((x, y, z) => P.d(x, y, 0) + 0.02)), yS = 0.045;
    const s0 = soleil(0, yS, 1.35, 1), s = garder(0.0015, forme(0.0135, 0.02), champ((x, y, z) => s0.d(x, y, 1))), arete = garder(0.002, forme(0.0125, 0.024), champ((x, y) => Math.max(Math.abs(x) - 0.0065, Math.hypot(x, y - yS) < 0.142 ? 0.142 - Math.hypot(x, y - yS) : -1)));
    return [
      { champ: d, maille: 0.0088, triangles: 170, symetrie: true, aretes: 45, couleur: (q) => mele(T.bleuC, T.bleuS, 0.25 + 0.6 * doux(q.y, 0.28, -0.36)), nomZone: 'bois', zones: [{ nom: 'dos', champ: champ((x, y, z) => z - (z0 + 0.052 - 1.05 * x * x - 0.12 * (y + 0.02) ** 2) + 0.004), couleur: 0x4a3a30 }] },
      { champ: s, maille: 0.0052, triangles: 170, symetrie: true, aretes: 45, couleur: T.laitonC, nomZone: 'or' },
      { champ: c, maille: 0.0072, triangles: 220, symetrie: true, aretes: 45, couleur: acierP(c), nomZone: 'acier' }, { champ: arete, maille: 0.0062, triangles: 70, symetrie: true, couleur: T.laiton, nomZone: 'or' }, { champ: poignee(z0), maille: 0.0066, triangles: 60, couleur: T.cuirSombre, nomZone: 'cuir' }]; },
};

// ───────── Coiffes ─────────
const bandeau = (e, l, y0 = 0.07, y1 = 0.012) => habit(CRANE, { region: champ((x, y, z) => { const h = lerp(y1, y0, doux(z, -0.13, 0.1)); return Math.abs(y - h) * 0.95 - l; }), epaisseur: e, bord: 0.003 });
export const COIFFES = {
  depart: () => { const b = bandeau(0.0125, 0.0125), n = [0, 0.012, -0.146];
    const pan = (dx, L, w) => ({ maillage: 'pan', dx, L, w, n });
    return [{ champ: b, maille: 0.0045, triangles: 420, couleur: peinture(b, 0x7c2d2a, { clair: 0xa54a3a, fonce: 0x481a1c, h: 0.005 }), nomZone: 'tissu' }, { champ: fondre(0.003, ellipsoide(n, [0.0165, 0.0135, 0.012]), tube([[0.004, 0.01, -0.152], [0.018, -0.02, -0.162], [0.024, -0.062, -0.158]], [0.006, 0.012, 0.0085], { aplat: 0.4, haut: [0, 0.2, -1] }), tube([[-0.004, 0.01, -0.152], [-0.017, -0.026, -0.158], [-0.03, -0.047, -0.152]], [0.006, 0.0115, 0.0085], { aplat: 0.4, haut: [0, 0.2, -1] })), maille: 0.0045, triangles: 190, couleur: 0x6a2524, nomZone: 'tissu' }]; },
  cuir: () => { const b = bandeau(0.014, 0.0115), v = devantTete(b, 0, 0.066), pl = rond(v, [0, 0.3, 0.95], [[0.021, -0.004], [0.0205, 0.004], [0.0145, 0.0055], [0.0125, 0.0035], [0.0085, 0.008], [0, 0.0095]], 12, { aplat: 1.2 }), cl = clous(b, [-62, -34, 34, 62].map((a) => [Math.sin(a * Math.PI / 180) * 0.2, 0.066 - Math.abs(a) * 0.00022, Math.cos(a * Math.PI / 180) * 0.2]), 0.0075);
    return [{ champ: b, maille: 0.0042, triangles: 420, symetrie: true, couleur: cuirP(b, { base: 0x6a3f24, h: 0.004 }), nomZone: 'cuir' }, { maillage: reunir([pl, cl]), couleur: T.laitonC, nomZone: 'laiton' }]; },
  plaques: () => {
    const dome = fondre(0.03, CRANE.gonfle(0.03), ellipsoide([0, 0.075, -0.018], [0.112, 0.112, 0.138]));
    const region = champ((x, y, z) => { const g = Math.atan2(Math.abs(x), z + 0.012), b = g < 0.72 ? 0.05 : g < 1.0 ? lerp(0.05, -0.066 + 0.0, doux(g, 0.72, 0.86)) : lerp(-0.066, -0.05, doux(g, 1.3, 2.0)); return (b - y) * 0.6; });
    const coque = habit(dome, { region, epaisseur: 0.0075, ourlet: { large: 0.0125, epais: 0.0045 }, bord: 0.003, creux: 0.2, paroi: 0.011, pente: 1 });
    const crete = garder(0.002, dome.gonfle(0.026), champ((x, y, z) => Math.max(Math.abs(x) - 0.0085, 0.062 - y + (z < 0 ? 0.35 * (z + 0.05) : 0) - (z < -0.05 ? 0.05 : 0), -(y - 0.02) - 0.02)));
    const R0 = (a) => rayon(dome, a, -0.043, 0) + 0.006, nuque = (n) => nappe((u, v) => { const a = (Math.PI * (0.6 + 0.8 * u)), t = n * 0.45 + v * 0.55, R = R0(a) + 0.036 * t + 0.0035 * n + 0.002, y = -0.036 - 0.052 * t - 0.012 * t * Math.cos((u - 0.5) * Math.PI); return [Math.sin(a) * R, y, Math.cos(a) * R]; }, 12, 2, { epais: 0.0065 });
    const cl = clous(coque, [40, 64, 100, 130].flatMap((a) => [a, -a]).map((a) => { const g = Math.abs(a); return [Math.sin(a * Math.PI / 180) * 0.3, g < 45 ? 0.062 : g < 70 ? -0.03 : 0.0, Math.cos(a * Math.PI / 180) * 0.3]; }), 0.0085);
    return [{ champ: coque, maille: 0.0048, triangles: 1000, symetrie: true, aretes: 45, couleur: acierP(coque), nomZone: 'acier', zones: [{ nom: 'or', champ: coque.lisiere(0.0125), couleur: orP(coque) }] },
      { champ: crete, maille: 0.0052, triangles: 220, symetrie: true, couleur: orP(crete), nomZone: 'or' }, ...[0, 1].map((n) => ({ maillage: nuque(n), triangles: 90, aretes: 45, couleur: n ? T.acier : T.acierS, nomZone: 'acier' })), { maillage: cl, couleur: T.laitonC, nomZone: 'or' }]; },
};
function devantTete(v, x, y) { let z = 0.25; for (let i = 0; i < 60; i++) { const d = v.d(x, y, z); if (d < 1e-4) break; z -= d * 0.7; } return [x, y, z]; }
