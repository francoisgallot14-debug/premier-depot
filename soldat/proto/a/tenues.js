// L'équipement du style « Conte », morceau par morceau : torse, jambes, pieds, mains, taille, cou, épaules, dos, tête, arme, bouclier.
// Chaque morceau existe pour l'homme et la femme, dans la pose de repos du corps. Il rend { p: [réglages de fabriquer], couvre: [volumes] }.
// Couches, de la peau vers l'extérieur : jambes ≤ 16 mm, pieds et mains par-dessus, torse, puis taille, cou et épaules.
import {
  ellipsoide, capsule, boite, boule, cylindre, tube, tore, plan, plaque, revolution, champ, courbe, union, fondre, creuser, garder, miroir,
  habit, plisTombants, plisAnneaux, poser, mele, doux, bruit, pres,
} from '../../src/render/sculpt.js';
import { corpsDe, volumeMain, CAPE_COLS, CAPE_RANGS } from './corps.js';
import { CRANE, surCorps, versTete } from './visage.js';
import { dansOs, versMonde, versOs, plisSculptes, arete, rad, mecheTaillee, pieceMeches } from './outils.js';
import { assembler, zonesDe, coque, deuxCotes, enUn, rayonA, tour, boudin, voile, feuilleSur, clous, lameEpee, noeudsCape, pliCape, nappe, surNappe } from './formes.js';

const { abs, max, min, sin, cos, PI, hypot, sqrt, exp, atan2 } = Math;

// ───────── Couleurs ─────────
export const TEINTES = {
  lin: 0xaca28c, linSombre: 0x6f6350, linClair: 0xe2d8c4, ecru: 0x938a76, brique: 0x86322c, briqueSombre: 0x451a1d, briqueClair: 0xb65f4e,
  toile: 0x5f584f, toileSombre: 0x37322f, toileClair: 0x8d8474, mousse: 0x525c42, mousseSombre: 0x2d352b, mousseClair: 0x87906b,
  cuir: 0x634537, cuirSombre: 0x33211c, cuirClair: 0xa58167, cuirFonce: 0x40302c, cuirFonceClair: 0x7a6157,
  acier: 0x74818f, acierSombre: 0x3b4655, acierClair: 0xc6d2dc, fer: 0x5c6470, laiton: 0xa67f45, laitonSombre: 0x634322, laitonClair: 0xe6cc95,
  nuit: 0x2b4470, nuitSombre: 0x17233f, nuitClair: 0x5f84b8, bois: 0x836449, boisSombre: 0x483328, boisClair: 0xb39470,
};
const K = TEINTES;
/** Peinture d'une matière : dégradé de bas en haut, dessus et arêtes éclaircis, légère usure. */
function matiere(V, fond, sombre, clair, { y0 = 0.3, y1 = 1.2, h = 0.01, force = 0.55, usure = 0.12, haut = 0.22 } = {}) {
  return (s) => {
    let c = mele(sombre, fond, 0.42 + 0.58 * doux(s.y, y0, y1));
    c = mele(c, clair, haut * doux(s.ny, 0.15, 0.95));
    const b = bruit(s.x * 17, s.y * 17, s.z * 17);
    c = b > 0 ? mele(c, clair, usure * b) : mele(c, sombre, -usure * 1.2 * b);
    c = mele(c, clair, force * arete(V, s, h));
    return mele(c, sombre, 0.35 * (1 - s.ao));
  };
}
const tissu = (V, a, b, c, o) => matiere(V, a, b, c, { force: 0.4, usure: 0.07, h: 0.012, ...o });
const cuir = (V, o = {}) => matiere(V, o.fond ?? K.cuir, o.sombre ?? K.cuirSombre, o.clair ?? K.cuirClair, { force: 0.8, usure: 0.2, h: 0.008, ...o });
const metal = (V, o = {}) => matiere(V, o.fond ?? K.acier, o.sombre ?? K.acierSombre, o.clair ?? K.acierClair, { force: 0.85, usure: 0.1, h: 0.007, haut: 0.3, ...o });
const laiton = (V, o = {}) => matiere(V, K.laiton, K.laitonSombre, K.laitonClair, { force: 0.8, usure: 0.06, h: 0.006, haut: 0.35, ...o });

/** Feuille de chêne (emblème du jeu) : distance signée à plat, hauteur 2h, centrée. */
export function feuille(x, y, h) {
  const t = (y / h + 1) / 2, ax = abs(x) / h;
  if (t < 0 || t > 1) return h * 0.5;
  let w = t < 0.16 ? 0.05 : 0.09 + 0.18 * sin(PI * min(1, (t - 0.14) / 0.82));
  for (const [c, r, l] of [[0.3, 0.1, 0.4], [0.51, 0.115, 0.56], [0.73, 0.115, 0.52], [0.92, 0.1, 0.27]]) { const d = (t - c) / r; if (d * d < 1) w = max(w, l * sqrt(1 - d * d)); }
  return (ax - w) * h * 0.8;
}

// ───────── Régions d'habit ─────────
const cote = (v, k = 0) => miroir(v, k);
/** Bande du bras : de d0 à d1 mètres sous l'épaule, le long du bras (d1 peut dépasser le coude). */
function manche(c, d1, r = 0.13, d0 = -0.12) {
  const B = c.m.bras, a = dansOs(c.S.armL, cylindre([0, -d0, 0], [0, -min(d1, B + 0.02), 0], r));
  return cote(d1 > B ? union(a, dansOs(c.S.foreL, cylindre([0, 0.07, 0], [0, -(d1 - B), 0], r * 0.86))) : a);
}
/** Le buste entre deux hauteurs, avec une encolure. */
function buste(c, bas, { r = 0.31, col = 0.1, devant = 0.02, haut = 0.08 } = {}) {
  const m = c.m;
  return creuser(0.012, cylindre([0, bas, 0], [0, m.cou + haut, 0], r), capsule([0, m.cou + 0.022 + col * 0.42, devant], [0, m.cou + 0.36, -0.03], col, 0.24));
}
/** Emmanchure : tout ce qui est au-delà de l'épaule. */
const emmanchure = (c, d = 0.0, r = 0.14) => cote(dansOs(c.S.armL, cylindre([0, -d, 0], [0, -0.7, 0], r, r, 0.02)));
const tranche = (y0, y1, r = 0.4) => cylindre([0, y0, 0], [0, y1, 0], r);
/** Mise à l'échelle des largeurs : 1 pour l'homme. */
const L = (c) => (c.genre === 'homme' ? 1 : 0.87);
/** Le bas d'un habit de torse : une cloche, taillée assez large pour passer par-dessus la culotte la plus ample. */
const jupeDe = (c, y, evase = 1) => fondre(0.03, ellipsoide([0, y, -0.004], [0.188 * (c.genre === 'homme' ? 1 : 0.98) * evase, 0.3, 0.158 * evase]), garder(0.02, braies(c, 1.06).gonfle(0.01), plan([0, 1, 0], c.m.colonne - 0.035)));
/** Ce qu'un habit de torse cache des jambes : tout ce qui est plus haut que son ourlet. */
export const sousJupe = (c, bas) => tranche(bas + 0.045, c.m.colonne + 0.07, 0.27);
/** Ce qu'une manchette ou un gantelet cache de la manche. */
export const sousManchette = (c) => cote(dansOs(c.S.foreL, cylindre([0, -c.m.avantBras - 0.01, 0], [0, -c.m.avantBras + 0.09, 0], 0.095)));

/** Grands plis d'une chemise : aisselles, dos, ventre au-dessus de la ceinture. */
const plisChemise = (c, f = 1) => {
  const y = c.m.epaule[1], w = c.m.colonne, l = L(c);
  return plisSculptes([
    { p: [[0.19 * l, y - 0.09, 0.07], [0.12 * l, y - 0.12, 0.12], [0.05 * l, y - 0.11, 0.14]], l: 0.03, f: 0.009 * f },
    { p: [[0.18 * l, y - 0.14, 0.06], [0.12 * l, y - 0.19, 0.1], [0.07 * l, w + 0.06, 0.12]], l: 0.032, f: 0.009 * f },
    { p: [[0.15 * l, w + 0.075, 0.05], [0.08 * l, w + 0.045, 0.11], [0.0, w + 0.052, 0.13]], l: 0.024, f: 0.011 * f },
    { p: [[0.17 * l, y - 0.1, -0.08], [0.1 * l, y - 0.15, -0.13], [0.05 * l, w + 0.08, -0.13]], l: 0.035, f: 0.01 * f },
    { p: [[0.15 * l, w + 0.07, -0.05], [0.08 * l, w + 0.045, -0.11], [0, w + 0.055, -0.125]], l: 0.026, f: 0.012 * f },
    { p: [[0.05 * l, y - 0.02, -0.14], [0.11 * l, y - 0.06, -0.13]], l: 0.03, f: 0.007 * f },
  ]);
};
/** Plis d'une manche au coude et au-dessus du poignet. */
function plisManche(c, { coude = 1, bas = 0, haut = 1 } = {}) {
  const A = (y) => versMonde(c.S.armL, [0, y, 0]), F = (y) => versMonde(c.S.foreL, [0, y, 0]), B = c.m.bras;
  const a = plisAnneaux({ a: A(-B * 0.68), b: F(-0.05), pas: 0.05, force: 0.0062 * coude, rayon: 0.1, biais: 1 });
  const b = bas ? plisAnneaux({ a: F(-c.m.avantBras * 0.45), b: F(-c.m.avantBras * 0.95), pas: 0.042, force: 0.0062 * bas, rayon: 0.085, biais: 0.8 }) : null;
  const h = haut ? plisAnneaux({ a: A(-0.03), b: A(-B * 0.6), pas: 0.075, force: 0.0045 * haut, rayon: 0.12, biais: 1.3 }) : null;
  return (x, y, z) => { x = abs(x); return a(x, y, z) + (b ? b(x, y, z) : 0) + (h ? h(x, y, z) : 0); };
}
const somme = (...f) => (x, y, z) => { let e = 0; for (const g of f) if (g) e += g(x, y, z); return e; };

// ───────── Torse ─────────
const memo = new Map();
const une = (cle, f) => { if (!memo.has(cle)) memo.set(cle, f()); return memo.get(cle); };

/** Repère d'un os du corps, et distance de son axe à la surface d'un volume. */
const repere = (o) => (p) => versMonde(o, p);
/** Plaque posée autour d'un membre : rayon lu sur le volume habillé + jeu. a : angle (0 = devant, 90 = dehors, degrés), y : hauteur dans l'os. */
function autourDe(volume, os, jeu) { const R = repere(os), m = new Map(); if (os.a[0] > 0.02) volume = garder(0, volume, plan([-1, 0, 0], -0.002));   // sans l'autre jambe
  return (a, y) => { const k = `${a.toFixed(1)}/${y.toFixed(4)}`; if (!m.has(k)) m.set(k, rayonA(volume, R, y, sin(rad(a)), cos(rad(a)), 0.2) + jeu); const r = m.get(k); return R([sin(rad(a)) * r, y, cos(rad(a)) * r]); }; }
/** Peinture du métal poli à la main : ciel clair en haut, sol sombre en bas, reflet au milieu du bombé, tranche claire. */
const metalPeint = (o = {}) => { const { fond = K.acier, sombre = K.acierSombre, clair = K.acierClair, y0 = 0, y1 = 1 } = o; return (s) => { let c = mele(sombre, fond, 0.35 + 0.65 * doux(s.y, y0, y1)); c = mele(c, clair, 0.5 * doux(s.ny, -0.1, 0.9)); c = mele(c, sombre, 0.4 * doux(s.ny, -0.1, -0.8)); return mele(c, sombre, 0.4 * (1 - s.ao)); }; };
const cuirPeint = (o = {}) => { const { fond = K.cuir, sombre = K.cuirSombre, clair = K.cuirClair, y0 = 0, y1 = 1 } = o; return (s) => { const b = bruit(s.x * 21, s.y * 21, s.z * 21); let c = mele(sombre, fond, 0.4 + 0.6 * doux(s.y, y0, y1)); c = mele(c, clair, 0.42 * doux(s.ny, -0.05, 0.9) + 0.14 * max(0, b)); return mele(c, sombre, 0.2 * max(0, -b) + 0.45 * (1 - s.ao)); }; };
const laitonPeint = (s) => mele(mele(K.laitonSombre, K.laiton, 0.45 + 0.55 * doux(s.ny, -0.7, 0.2)), K.laitonClair, 0.6 * doux(s.ny, 0.0, 0.9));

const TORSE = {
  linge(c) {
    const m = c.m, bas = m.hanches - 0.115, corps = c.sansMains;
    const region = union(creuser(0.008, buste(c, bas, { col: 0.092 * L(c) + 0.012, devant: 0.03 }), capsule([0, m.cou + 0.03, 0.16], [0, m.cou - 0.085, 0.17], 0.03, 0.006)), manche(c, m.bras * 0.72, 0.13));
    const V = habit(corps, { region, epaisseur: (x) => 0.012 + 0.014 * doux(abs(x), 0.27, 0.37), forme: jupeDe(c, m.hanches - 0.14, 1.09), fondu: 0.05, bord: 0.005, creux: 0.036, paroi: 0.014, evase: [m.colonne - 0.04, bas, 0.012],
      plis: somme(plisTombants({ haut: m.colonne - 0.02, bas: bas + 0.02, nombre: 11, force: 0.012 }), plisChemise(c, 1.25), plisManche(c, { coude: 0, haut: 1.6 })), ourlet: { large: 0.02, epais: 0.004 } });
    const lacet = union(...[0, 1, 2].flatMap((i) => { const y = m.cou - 0.012 - i * 0.026, w = 0.026 - i * 0.006; return [1, -1].map((k) => { const P = [[-w * k, y, 0.14], [0, y - 0.013, 0.15], [w * k, y - 0.026, 0.14]].map((p) => poser(V, p, 0.0035)); return tube(P, 0.0036); }); }));
    return { p: [
      { nom: 'tunique', champ: V, maille: 0.007, triangles: 1720, caches: [corps], couleur: tissu(V, K.lin, K.linSombre, K.linClair, { y0: bas, y1: m.cou }), nomZone: 'tissu', lisse: 0.02,
        zones: [{ nom: 'galon', champ: V.lisiere(0.02), couleur: tissu(V, K.brique, K.briqueSombre, K.briqueClair, { y0: 0, y1: 0.8 }) }] },
      { nom: 'lacet', champ: lacet, maille: 0.0035, triangles: 120, couleur: K.cuir, nomZone: 'cuir', contour: 0.4, ao: false },
    ], couvre: [V], jupe: bas };
  },
  depart(c) {
    const m = c.m, bas = m.hanches - 0.13, corps = c.sansMains, F = (y) => versMonde(c.S.foreL, [0, y, 0]);
    const V = habit(corps, { region: union(creuser(0.008, buste(c, bas, { col: 0.092 * L(c) + 0.01, devant: 0.03 }), capsule([0, m.cou + 0.03, 0.16], [0, m.cou - 0.06, 0.17], 0.026, 0.006)), manche(c, m.bras + 0.035, 0.13)),
      epaisseur: (x) => 0.011 + 0.01 * doux(abs(x), 0.25, 0.36), forme: jupeDe(c, m.hanches - 0.14, 1), fondu: 0.05, bord: 0.005, creux: 0.036,
      plis: somme(plisTombants({ haut: m.colonne - 0.02, bas: bas + 0.02, nombre: 9, force: 0.0095, desordre: 0.8 }), plisChemise(c, 0.8), plisManche(c, { coude: 0.7, haut: 1.3 })), ourlet: { large: 0.014, epais: 0.003 } });
    const roule = cote(fondre(0.006, ...[0, 1, 2].map((i) => { const u = [0, 1, 2].map((k) => F(-0.05)[k] - F(-0.02)[k]); return tore(F(-0.012 - i * 0.021), 0.0505 * (c.genre === 'homme' ? 1.08 : 0.86) + 0.006 - i * 0.002, 0.0135, { axe: [u[0] + 0.004 * (i - 1), u[1], u[2] + 0.006 * (1 - i)], aplat: 0.95 }); })));
    // gilet de cuir râpé, ouvert devant
    const chemise = union(corps, V), gb = m.hanches - 0.035;
    const ouvert = champ((x, y, z) => (z < 0 ? 0.3 : 0.022 + 0.05 * doux(y, m.colonne + 0.08, m.cou) + 0.03 * doux(y, m.colonne - 0.06, gb) - abs(x)) * 0.9);
    const G = habit(chemise, { region: creuser(0.012, garder(0, buste(c, gb, { col: 0.115 * L(c) + 0.01, devant: 0.02, haut: 0.05 }), champ((x, y, z) => -ouvert.d(x, y, z) * -1)), emmanchure(c, 0.012, 0.15)),
      epaisseur: 0.011, bord: 0.004, plis: plisSculptes([
        { p: [[0.15 * L(c), m.colonne + 0.09, 0.04], [0.1 * L(c), m.colonne + 0.03, 0.1]], l: 0.03, f: 0.006 },
        { p: [[0.13, m.colonne + 0.06, -0.09], [0.04, m.colonne + 0.04, -0.13]], l: 0.03, f: 0.008 }]), ourlet: { large: 0.013, epais: 0.0035 }, evase: [m.colonne, gb, 0.014] });
    const pattes = union(...[0, 1].flatMap((i) => { const y = m.colonne + 0.105 + i * 0.052, w = 0.044 + i * 0.012; const P = [[-w, y, 0.13], [0, y - 0.004, 0.15], [w, y, 0.13]].map((p) => poser(union(chemise, G), p, 0.004)); return [tube(P, 0.0062, { aplat: 0.6 }), capsule(...[-1, 1].map((k) => poser(G, [w * 0.98 + 0.004 * k, y + 0.011 * k, 0.13], 0.004)), 0.0062)]; }));
    const piece = champ((x, y, z) => max(abs(x + 0.105) - 0.026, abs(y - m.hanches - 0.062) - 0.028, -z));
    return { p: [
      { nom: 'chemise', champ: V, maille: 0.007, triangles: 890, caches: [corps, G], couleur: tissu(V, K.ecru, K.linSombre, K.linClair, { y0: bas, y1: m.cou }), nomZone: 'tissu', lisse: 0.02 },
      { nom: 'manches', champ: roule, maille: 0.006, triangles: 220, couleur: tissu(roule, K.lin, K.linSombre, K.linClair, { y0: 0.8, y1: 1 }), nomZone: 'tissu', os: true },
      { nom: 'gilet', champ: G, maille: 0.0065, triangles: 690, caches: [chemise], couleur: cuir(G, { y0: gb, y1: m.cou }), nomZone: 'cuir', lisse: 0.02, zones: [{ nom: 'cuir2', champ: piece, couleur: cuir(G, { fond: K.cuirClair, sombre: K.cuir, y0: 0, y1: 0.5 }) }] },
      { nom: 'pattes', champ: pattes, maille: 0.004, triangles: 110, couleur: K.boisClair, nomZone: 'bois', contour: 0.5, ao: false },
    ], couvre: [V, G, roule], jupe: bas };
  },
  cuir(c) {
    const m = c.m, bas = m.hanches - 0.14, corps = c.sansMains, l = L(c), w = m.colonne;
    const V = habit(corps, { region: union(buste(c, bas, { col: 0.088 * l + 0.01, devant: 0.012 }), manche(c, m.bras + m.avantBras - 0.035, 0.13)), epaisseur: (x) => 0.011 + 0.006 * doux(abs(x), 0.27, 0.36), forme: jupeDe(c, m.hanches - 0.15, 1.02), fondu: 0.05, bord: 0.005, creux: 0.036,
      plis: somme(plisTombants({ haut: w - 0.02, bas: bas + 0.02, nombre: 10, force: 0.013 }), plisManche(c, { coude: 1.2, bas: 0.8, haut: 0.8 })), ourlet: { large: 0.018, epais: 0.004 } });
    const dessous = union(corps, V);
    // pourpoint moulé : coutures creusées, bords épais
    const cout = plisSculptes([
      { p: [[0.155 * l, m.epaule[1] + 0.02, 0.05], [0.13 * l, m.epaule[1] - 0.09, 0.12], [0.075 * l, w + 0.1, 0.14], [0.062 * l, w + 0.02, 0.13]], l: 0.0105, f: -0.0065, net: 0.8 },
      { p: [[0.15 * l, m.epaule[1] + 0.01, -0.09], [0.11 * l, m.epaule[1] - 0.09, -0.15], [0.07 * l, w + 0.08, -0.14], [0.06 * l, w + 0.02, -0.13]], l: 0.0105, f: -0.0065, net: 0.8 },
      { p: [[0, m.cou, -0.14], [0, w, -0.13]], l: 0.0095, f: -0.005, net: 0.8, sym: false },
    ]);
    const P = habit(dessous, { region: creuser(0.012, buste(c, w - 0.012, { col: 0.112 * l + 0.008, devant: 0.022, haut: 0.05 }), emmanchure(c, 0.004, 0.15)), epaisseur: 0.013, bord: 0.005, plis: cout, ourlet: { large: 0.014, epais: 0.0045 } });
    // basques : une courte jupe de cuir festonnée sur huit pans arrondis
    const by0 = w + 0.014, by1 = m.hanches - 0.085, dessousB = union(corps.gonfle(0.008), jupeDe(c, m.hanches - 0.15, 1.02).gonfle(0.004)), axe = { a: [0, 0, -0.004], mat: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
    const S1 = autourDe(dessousB, axe, 0.014), S2 = autourDe(dessousB, axe, 0.026), nb = 8, pan = 360 / nb;
    const lames = Array.from({ length: nb }, (_, i) => { const a0 = i * pan; return coque((u, v) => { const y1 = by1 + 0.03 * abs(u) ** 2.6, y = by0 - 0.03 + (y1 - by0 + 0.03) * v, q = S1(a0 + u * pan * 0.47, y), e = 0.008 * v; const l = hypot(q[0], q[2]); return [q[0] * (1 + e / l), q[1], q[2] * (1 + e / l)]; }, 2, 2, { centre: [0, (by0 + by1) / 2, 0], e: 0.011, b: { u: 0.2, v: 0.12, haut: 0.003, v0: false, net: false } }); });
    const haute = coque((u, v) => { const a = u * 180, f = abs(((((a + 360) / pan + 0.5) % 1) + 1) % 1 - 0.5) * 2, y1 = by1 + 0.062 + 0.02 * f ** 2, y = by0 + (y1 - by0) * v, q = S2(a, y), l = hypot(q[0], q[2]), e = 0.007 * v; return [q[0] * (1 + e / l), q[1], q[2] * (1 + e / l)]; }, 32, 1, { centre: (u, v) => [0, by0 - 0.08 * v, 0], e: 0.012, ferme: true, b: { v: 0.19, haut: 0.003, v0: false, net: false } });
    const B = enUn(lames, haute);
    // laçage devant
    const lacet = union(...[0, 1, 2, 3].flatMap((i) => { const y = m.cou - 0.075 - i * 0.034; return [1, -1].map((k) => tube([[-0.022 * k, y, 0.15], [0, y - 0.017, 0.16], [0.022 * k, y - 0.034, 0.15]].map((p) => poser(P, p, 0.0045)), 0.0042)); }));
    const fendu = champ((x, y, z) => (z < 0 ? 1 : max(abs(x) - 0.0125, w + 0.05 - y)));
    return { p: [
      { nom: 'gambison', champ: V, maille: 0.007, triangles: 650, caches: [corps, P], couleur: tissu(V, K.lin, K.linSombre, K.linClair, { y0: bas, y1: m.cou }), nomZone: 'tissu', lisse: 0.02 },
      { nom: 'pourpoint', champ: P, maille: 0.0062, triangles: 760, caches: [dessous], couleur: cuir(P, { y0: w, y1: m.cou }), nomZone: 'cuir', lisse: 0.012,
        zones: [{ nom: 'cuir2', champ: P.lisiere(0.013), couleur: cuir(P, { fond: K.cuirFonce, sombre: 0x2c1810, clair: K.cuirFonceClair, y0: w, y1: m.cou }) }, { nom: 'cuir2', champ: fendu, couleur: K.cuirSombre }] },
      { nom: 'basques', maillage: B, aretes: 42, couleur: cuirPeint({ y0: by1 - 0.02, y1: by0 }), nomZone: 'cuir', lisse: 0.03, ao: false, zones: zonesDe(['cuir2', cuirPeint({ fond: K.cuirFonce, sombre: 0x26150e, clair: K.cuirFonceClair, y0: by1, y1: by0 })]) },
      { nom: 'lacet', champ: lacet.teinte(K.linClair), maille: 0.0036, triangles: 150, couleur: (s) => s.teinte, nomZone: 'laiton', contour: 0.35, ao: false },
    ], couvre: [V, P], jupe: bas };
  },
  plaques(c) {
    const m = c.m, bas = m.hanches - 0.15, corps = c.sansMains, l = L(c), w = m.colonne, H = c.genre === 'homme';
    const V = habit(corps, { region: union(buste(c, bas, { col: 0.088 * l + 0.01, devant: 0.012 }), manche(c, m.bras + m.avantBras - 0.035, 0.13)), epaisseur: (x) => 0.012 + 0.005 * doux(abs(x), 0.27, 0.36), forme: jupeDe(c, m.hanches - 0.16, 1.03), fondu: 0.05, bord: 0.005, creux: 0.036,
      plis: somme(plisTombants({ haut: w - 0.02, bas: bas + 0.02, nombre: 11, force: 0.012, desordre: 0.3 }), plisManche(c, { coude: 1, bas: 0.8, haut: 0.6 })), ourlet: { large: 0.02, epais: 0.004 } });
    const dessous = union(corps, V);
    // cuirasse : une vraie coque bombée, arête au milieu, bas en pointe douce
    const Y = m.poitrine + 0.045, coquille = fondre(0.05,
      ellipsoide([0, Y, -0.002], [0.222 * l, 0.2, 0.162 * (H ? 1 : 0.92)]), ellipsoide([0, w + 0.04, 0.004], [0.17 * l, 0.12, 0.132 * (H ? 1 : 0.9)]),
      miroir(ellipsoide([0.07 * l, Y + 0.035, 0.075], [0.09 * l, 0.075, 0.08])).fondu(0.06))
      .deplace((x, y, z) => (z > 0 ? 0.013 * max(0, 1 - abs(x) / 0.05) ** 1.4 * doux(y, w - 0.03, Y) : 0.008 * max(0, 1 - abs(x) / 0.045)), 0.014, 0.6);
    const reg = creuser(0.012, buste(c, w + 0.004, { col: 0.112 * l + 0.012, devant: 0.026, haut: 0.03 }), emmanchure(c, -0.006, 0.155));
    const P = habit(union(dessous, coquille.gonfle(-0.01)), { region: reg, epaisseur: 0.012, bord: 0.004, ourlet: { large: 0.013, epais: 0.005 } });
    // braconnière : trois cerceaux d'acier qui s'évasent, puis deux grandes tassettes bombées
    const dessousB = union(corps.gonfle(0.008), jupeDe(c, m.hanches - 0.16, 1.03).gonfle(0.004)), axe = { a: [0, 0, -0.004], mat: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
    const cerceaux = [0, 1, 2].map((i) => { const y0 = w + 0.02 - i * 0.034, y1 = y0 - 0.05, Q = autourDe(dessousB, axe, 0.024 - i * 0.004); return coque((u, v) => { const a = u * 180, y = y0 + (y1 - y0) * v, q = Q(a, y), l = hypot(q[0], q[2]), e = 0.009 * v + (cos(rad(a)) > 0 ? 0.008 * max(0, 1 - abs(a) / 14) : 0); return [q[0] * (1 + e / l), q[1] - 0.012 * max(0, cos(rad(a))) ** 3 * v, q[2] * (1 + e / l)]; }, 22, 1, { centre: (u, v) => [0, y0 - 0.06 * v, 0], e: 0.012, ferme: true, b: { v: 0.2, haut: 0.0025, v0: false, net: false } }); });
    const Qt = autourDe(dessousB, axe, 0.016), ht = w - 0.062, bt = m.hanches - 0.168, tass = deuxCotes(coque((u, v) => { const a = 34 + u * 25, y = ht + (bt + 0.05 * abs(u) ** 2.8 - ht) * v, q = Qt(a, y), l = hypot(q[0], q[2]), e = 0.014 * sin(PI * min(1, v * 0.9)) * (1 - u * u * 0.7) + 0.01 * v + 0.01 * max(0, 1 - abs(u) / 0.16); return [q[0] * (1 + e / l), q[1], q[2] * (1 + e / l)]; }, 4, 3, { centre: [0, (ht + bt) / 2, 0], e: 0.013, b: { u: 0.13, v: 0.075, haut: 0.0035, v0: false } }));
    const T = enUn(cerceaux, tass);
    return { p: [
      { nom: 'gambison', champ: V, maille: 0.007, triangles: 650, caches: [corps, P], couleur: tissu(V, K.nuit, K.nuitSombre, K.nuitClair, { y0: bas, y1: m.cou }), nomZone: 'tissu', lisse: 0.02, zones: [{ nom: 'galon', champ: garder(0, V.lisiere(0.017), plan([0, 1, 0], bas + 0.05)), couleur: K.linClair }] },
      { nom: 'cuirasse', finesse: 0.013, champ: P, maille: 0.0075, triangles: 800, aretes: 0, caches: [dessous], couleur: metal(P, { y0: w - 0.1, y1: m.cou }), nomZone: 'acier', lisse: 0.012, zones: [{ nom: 'laiton', champ: P.lisiere(0.0125), couleur: laiton(P, { y0: 0.5, y1: 1 }) }] },
      { nom: 'braconniere', maillage: T, aretes: 42, couleur: metalPeint({ y0: m.hanches - 0.18, y1: w }), nomZone: 'acier', lisse: 0.03, ao: false, zones: zonesDe(['acier2', metalPeint({ fond: K.acierClair, clair: 0xe8f0f5, y0: m.hanches - 0.18, y1: w })]) },
    ], couvre: [V, P], jupe: bas };
  },
};

// ───────── Jambes ─────────
/** Ampleur d'un pantalon : le tissu flotte autour de la cuisse et retombe sur le genou. */
const braies = (c, k = 1) => {
  const C = c.m.cuisse, T = c.m.tibia;
  return union(cote(fondre(0.05, dansOs(c.S.thighL, fondre(0.05, ellipsoide([0.006, -C * 0.35, 0.002], [0.1 * k, 0.17, 0.104 * k]), ellipsoide([0.004, -C * 0.86, 0.004], [0.077 * k, 0.09, 0.08 * k]))), dansOs(c.S.shinL, ellipsoide([0.0, -T * 0.2, -0.004], [0.072 * k, 0.1, 0.076 * k])))));
};
const plisPantalon = (c, f = 1) => {
  const G = (p) => versMonde(c.S.shinL, p), Q = (p) => versMonde(c.S.thighL, p), C = c.m.cuisse;
  return plisSculptes([
    { p: [Q([0.05, -0.02, 0.07]), Q([-0.01, -0.06, 0.1]), Q([-0.07, -0.1, 0.05])], l: 0.034, f: 0.011 * f }, { p: [Q([0.07, -0.08, 0.05]), Q([0.0, -0.13, 0.1]), Q([-0.06, -0.17, 0.05])], l: 0.034, f: 0.009 * f },
    { p: [Q([0.07, -C + 0.06, 0.02]), Q([0, -C + 0.045, 0.08]), Q([-0.07, -C + 0.065, 0.02])], l: 0.026, f: 0.009 * f }, { p: [G([0.06, -0.045, 0.01]), G([0, -0.062, 0.07]), G([-0.06, -0.045, 0.01])], l: 0.026, f: 0.011 * f },
    { p: [G([0.06, 0.005, -0.03]), G([0, -0.004, -0.065]), G([-0.06, 0.006, -0.03])], l: 0.024, f: 0.01 * f }, { p: [Q([0.07, -C + 0.045, -0.02]), Q([0, -C + 0.055, -0.075]), Q([-0.06, -C + 0.05, -0.02])], l: 0.024, f: 0.009 * f },
    { p: [Q([0.05, -0.03, -0.09]), Q([-0.02, -0.08, -0.11])], l: 0.03, f: 0.009 * f },
  ]);
};
function pantalon(c, yBas, { ample = 1, plis = 1, e = 0.012, bas = 0 } = {}) {
  const T = c.m.tibia, G = (y) => versMonde(c.S.shinL, [0, y, 0]);
  return habit(c.sansMains, { region: tranche(yBas, c.m.colonne + 0.045, 0.26), epaisseur: e, forme: ample ? garder(0.02, braies(c, ample), plan([0, -1, 0], -yBas - 0.012)) : null, fondu: 0.05, bord: 0.005,
    plis: somme(plis ? plisPantalon(c, plis) : null, bas ? (() => { const f = plisAnneaux({ a: G(-T * 0.45), b: G(-T * 0.92), pas: 0.03, force: 0.007 * bas, rayon: 0.1, biais: 0.8 }); return (x, y, z) => f(abs(x), y, z); })() : null) });
}
const JAMBES = {
  linge(c) {
    const y = versMonde(c.S.shinL, [0, -0.085, 0])[1], V = pantalon(c, y, { ample: 1.06, plis: 1.5 });
    return { p: [{ nom: 'culotte', champ: V, maille: 0.0075, triangles: 1100, caches: [c.sansMains], couleur: tissu(V, K.toile, K.toileSombre, K.toileClair, { y0: y, y1: 0.8 }), nomZone: 'tissu', lisse: 0.02, zones: [{ nom: 'galon', champ: plan([0, 1, 0], y + 0.021), couleur: tissu(V, K.toileSombre, 0x2c2620, K.toile, {}) }] }], couvre: [V] };
  },
  depart(c) {
    const y = c.m.cheville + 0.05, V = pantalon(c, y, { ample: 1, plis: 1.1, bas: 0.7 }), g = versMonde(c.S.shinL, [0.004, -0.01, 0.07]);
    const piece = champ((x, y2, z) => max(abs(-x - g[0] - 0.006) - 0.036, abs(y2 - g[1]) - 0.038, -z - 0.02));
    return { p: [{ nom: 'pantalon', champ: V, maille: 0.0075, triangles: 720, caches: [c.sansMains], couleur: tissu(V, K.toile, K.toileSombre, K.toileClair, { y0: 0.1, y1: 0.85 }), nomZone: 'tissu', lisse: 0.02, zones: [{ nom: 'piece', champ: piece, couleur: (s) => { const d = Math.max(abs(-s.x - g[0] - 0.006) - 0.036, abs(s.y - g[1]) - 0.038); return mele(cuir(V, { fond: K.cuirClair, sombre: K.cuir, clair: 0xc9ab8c, y0: 0, y1: 0.6 })(s), K.cuirSombre, 0.75 * doux(d, -0.012, 0)); } }] }], couvre: [V] };
  },
  cuir(c) {
    const y = c.m.cheville + 0.05, V = pantalon(c, y, { ample: 0.9, plis: 0.9, bas: 0.4 }), C = c.m.cuisse, dessous = union(c.sansMains, V);
    const Q = (v) => cote(dansOs(c.S.thighL, v)), G = (v) => cote(dansOs(c.S.shinL, v));
    const lisseP = union(c.sansMains, pantalon(c, y, { ample: 0.9, plis: 0 })), Pc = autourDe(lisseP, c.S.thighL, 0.013), Pg = autourDe(lisseP, c.S.shinL, 0.014);
    const cuissard = coque((u, v) => { const a = 62 + u * 62, yy = -C * 0.3 - (C * 0.47 - 0.03 * abs(u) ** 2.4) * v; return Pc(a, yy); }, 4, 2, { centre: () => versMonde(c.S.thighL, [0, -C * 0.55, 0]), e: 0.012, b: { u: 0.13, v: 0.1, haut: 0.003, net: false } });
    const genou = coque((u, v) => { const a = u * 82, yy = 0.06 - 0.112 * v, q = versOs(c.S.shinL, Pg(a, yy)), b = 0.02 * sqrt(max(0, 1 - u * u)) * sin(PI * v); return versMonde(c.S.shinL, [q[0], q[1] + (v < 0.5 ? -1 : 1) * 0.022 * abs(u) ** 2.6, q[2] + b]); }, 5, 4, { centre: () => versMonde(c.S.shinL, [0, 0, 0]), e: 0.012, b: { u: 0.13, v: 0.12, haut: 0.003, net: false } });
    const E = deuxCotes(enUn(cuissard, genou));
    return { p: [
      { nom: 'pantalon', champ: V, maille: 0.0075, triangles: 720, caches: [c.sansMains], couleur: tissu(V, 0x4c4038, 0x2a221f, 0x7d6b5a, { y0: 0.1, y1: 0.85 }), nomZone: 'tissu', lisse: 0.02 },
      { nom: 'cuissards', maillage: E, aretes: 42, couleur: cuirPeint({ y0: 0.3, y1: 0.7 }), nomZone: 'cuir', ao: false, zones: zonesDe(['cuir2', cuirPeint({ fond: K.cuirFonce, sombre: 0x26150e, clair: K.cuirFonceClair, y0: 0.3, y1: 0.7 })]) },
    ], couvre: [V] };
  },
  plaques(c) {
    const y = c.m.cheville + 0.05, V = pantalon(c, y, { ample: 0.86, plis: 0.8, bas: 0 }), C = c.m.cuisse, dessous = union(c.sansMains, V);
    const Q = (v) => cote(dansOs(c.S.thighL, v)), G = (v) => cote(dansOs(c.S.shinL, v));
    const lisseP = union(c.sansMains, pantalon(c, y, { ample: 0.86, plis: 0 })), Pc = autourDe(lisseP, c.S.thighL, 0.0145), Pg = autourDe(lisseP, c.S.shinL, 0.016);
    const enOs = (os, q, dz) => { const l = versOs(os, q), r = hypot(l[0], l[2]); return versMonde(os, [l[0] * (1 + dz / r), l[1], l[2] * (1 + dz / r)]); };
    // cuissot : une gouttière à arête centrale, puis la genouillère bombée avec son ailette
    const cuisse = coque((u, v) => { const a = 28 + u * 66; return enOs(c.S.thighL, Pc(a, -C * 0.29 - C * 0.5 * v), 0.012 * max(0, 1 - abs(a - 12) / 18) + 0.006 * v); }, 6, 2, { centre: () => versMonde(c.S.thighL, [0, -C * 0.55, 0]), e: 0.013, b: { u: 0.08, v: 0.12, haut: 0.0035, v0: false, net: false } });
    const genou = coque((u, v) => { const yy = 0.062 - 0.118 * v, b = 0.03 * (1 - u * u) * sin(PI * v) + 0.012 * max(0, 1 - abs(u) / 0.2) * sin(PI * v); const l = versOs(c.S.shinL, enOs(c.S.shinL, Pg(10 + u * 70, yy), b * 0.8)); return versMonde(c.S.shinL, [l[0], l[1] + (0.5 - v) * -0.05 * abs(u) ** 2, l[2]]); }, 8, 4, { centre: () => versMonde(c.S.shinL, [0, 0, 0]), e: 0.013, b: { v: 0.11, haut: 0.0035, net: false } });
    const aile = coque((u, v) => { const r = 0.03 + 0.03 * v; return versMonde(c.S.shinL, [0.0745 + 0.012 * v, 0.004 + sin(u * 1.25) * r * 0.95, -0.012 + cos(u * 1.25) * r * 0.3 - 0.052 * v + 0.028]); }, 5, 1, { centre: () => versMonde(c.S.shinL, [0, 0, 0]), e: 0.008 });
    const E = deuxCotes(enUn(cuisse, genou, aile));
    return { p: [
      { nom: 'pantalon', champ: V, maille: 0.0075, triangles: 720, caches: [c.sansMains], couleur: tissu(V, 0x33363f, 0x1b1d24, 0x676b78, { y0: 0.1, y1: 0.85 }), nomZone: 'tissu', lisse: 0.02 },
      { nom: 'cuissots', maillage: E, aretes: 42, couleur: metalPeint({ y0: 0.25, y1: 0.7 }), nomZone: 'acier', ao: false, zones: zonesDe(['acier2', metalPeint({ fond: K.acierClair, clair: 0xe8f0f5, y0: 0.25, y1: 0.7 })]) },
    ], couvre: [V] };
  },
};

// ───────── Pieds ─────────
/** Chaussure pleine autour du pied gauche (repère du pied) : bout rond et épais, semelle débordante, talon. */
function chaussure(c, { e = 0.012, bout = 1, haut = 0.02 } = {}) {
  const h = c.m.cheville, k = c.genre === 'homme' ? 1 : 0.92, S = [0, -h, 0];
  const dessus = garder(0.012, fondre(0.035,
    capsule([0, haut, -0.004], [0, -0.045, -0.014], 0.041 + e, 0.046 + e),
    ellipsoide([0, -h + 0.047, -0.04], [0.04 + e, 0.05, 0.046 + e]),
    capsule([0, -0.026, 0.012], [0.004, -h + 0.045, 0.108], 0.045 + e, 0.04 + e * 0.6),
    ellipsoide([0.006, -h + 0.036, 0.128], [(0.051 + e * 0.8) * bout, 0.034 + e * 0.5, 0.064])), plan([0, -1, 0], h - 0.012));
  const plan2 = (x, z) => { const t = doux(z, -0.09, 0.19), w = (0.047 + 0.0145 * sin(PI * min(1, max(0, (z + 0.1) / 0.3)) * 0.9) + e * 0.75 - 0.012 * exp(-(((z - 0.02) / 0.04) ** 2))) * (t < 1 ? 1 : 1); return hypot(max(0, abs(x - 0.004) / w), max(0, z > 0.045 ? (z - 0.045) / (0.152 + e * 0.5) : (0.045 - z) / (0.138 + e * 0.6))) - 1; };
  const semelle = champ((x, y, z) => max(plan2(x, z) * 0.05, y + h - 0.02 - 0.004 * doux(z, 0.1, 0.2), -h - y), { boite: [-0.09, -h - 0.002, -0.12, 0.09, -h + 0.03, 0.22], pente: 1.6 });
  return { dessus: dessus.echelle(k, S), semelle: semelle.echelle(k, S) };
}
const PIEDS = {
  linge: (c) => ({ p: [], couvre: [], nus: true }),
  depart(c) {
    const { dessus, semelle } = chaussure(c, { e: 0.009, haut: 0.0 }), F = (v) => dansOs(c.S.footL, v), T = c.m.tibia, yh = versMonde(c.S.shinL, [0, -T * 0.42, 0])[1];
    const jambe = union(c.sansMains, F(dessus));
    // bandes de laine enroulées : une seule nappe à quatre crans, un peu de biais
    const mollet = union(c.sansMains, dansOs(c.S.shinL, capsule([0, -T * 0.3, -0.004], [0, -T, 0], 0.066, 0.047))), Pm = autourDe(union(mollet, pantalon(c, c.m.cheville + 0.05, { ample: 1, plis: 0 })), c.S.shinL, 0.0085), ym0 = -T * 0.4, ym1 = -T - 0.012, nt = 4;
    const V5 = []; for (let i = 0; i < nt; i++) V5.push([i / nt, 0.0125], [(i + 0.88) / nt, 0.005]); V5.push([1, 0.003]);
    const bandes = deuxCotes(coque((u, v) => { const q5 = max(0, min(0.9999, v)) * (V5.length - 1), j = Math.floor(q5), [t, h] = V5[j].map((n, k) => n + (V5[j + 1][k] - n) * (q5 - j)), a = u * 180, y = ym0 + (ym1 - ym0) * t + 0.01 * sin(rad(a + 40)) * (1 - t * 0.6), q = versOs(c.S.shinL, Pm(a, y)), r = hypot(q[0], q[2]); return versMonde(c.S.shinL, [q[0] * (1 + h / r), y, q[2] * (1 + h / r)]); }, 13, V5.length - 1, { centre: (u, v) => versMonde(c.S.shinL, [0, ym0 + (ym1 - ym0) * v, 0]), e: 0.013, ferme: true }));
    const D = cote(F(garder(0.006, dessus, champ((x, y, z) => y + 0.012 - 0.35 * abs(z) * 0)))), se = cote(F(semelle)), cord = cote(F(fondre(0.003, tube([[-0.062, -0.02, 0.0], [0, -0.005, 0.052], [0.062, -0.02, 0.0], [0, -0.026, -0.062]], 0.006, { ferme: true }), tube([[-0.055, -0.062, 0.03], [0, -0.034, 0.074], [0.055, -0.05, 0.02]].map((p) => p), 0.0058))));
    return { p: [
      { nom: 'bandes', maillage: bandes, aretes: 34, couleur: (s) => mele(mele(0x8a7f69, K.lin, doux(s.y, 0.05, 0.3)), K.linClair, 0.5 * doux(s.ny, 0.05, 0.6)), nomZone: 'tissu', ao: false, contour: 0.8 },
      { nom: 'souliers', champ: D, maille: 0.006, triangles: 420, symetrie: true, caches: [se], couleur: cuir(D, { y0: -0.05, y1: 0.12 }), nomZone: 'cuir' },
      { nom: 'semelles', champ: se, maille: 0.005, triangles: 120, aretes: 40, couleur: (s) => (s.ny > 0.5 ? K.cuirFonceClair : K.cuirSombre), nomZone: 'cuir', ao: false },
      { nom: 'cordons', champ: cord, maille: 0.0042, triangles: 160, couleur: K.linSombre, nomZone: 'tissu', ao: false, contour: 0.4 },
    ], couvre: [cote(mollet.gonfle(0.004).et(plan([0, 1, 0], yh))), D] };
  },
  cuir(c) {
    const { dessus, semelle } = chaussure(c, { e: 0.012 }), F = (v) => dansOs(c.S.footL, v), T = c.m.tibia, Y = (t) => versMonde(c.S.shinL, [0, -T * t, 0])[1];
    const fut = cote(dansOs(c.S.shinL, fondre(0.04, capsule([0, -T * 0.16, 0], [0, -T * 0.55, -0.006], 0.077, 0.068), capsule([0, -T * 0.55, -0.006], [0, -T, 0], 0.066, 0.052)))), D0 = cote(F(dessus));
    const plisB = (() => { const f = plisAnneaux({ a: versMonde(c.S.shinL, [0, -T * 0.72, 0]), b: versMonde(c.S.footL, [0, 0.0, 0.0]), pas: 0.05, force: 0.0065, rayon: 0.12, biais: 1.1 }); return (x, y, z) => f(abs(x), y, z); })();
    const B = habit(union(c.sansMains, fut, D0), { region: tranche(-0.01, Y(0.2), 0.36), epaisseur: 0.0125, bord: 0.004, plis: plisB }).et(plan([0, -1, 0], -0.012), 0.004);
    const Pr = autourDe(dansOs(c.S.shinL, capsule([0, -T * 0.05, 0], [0, -T * 0.55, -0.006], 0.08, 0.071)), c.S.shinL, 0.013), fente_ = (a) => 0.026 * max(0, 1 - abs(a - 84) / 22);
    const revers = deuxCotes(coque((u, v) => { const a = u * 180, y = -T * 0.19 - (T * 0.26 - fente_(a) + 0.006 * sin(rad(a * 3))) * v, q = versOs(c.S.shinL, Pr(a, y)), r = hypot(q[0], q[2]), e = 0.012 * (1 - v) ** 2 + 0.011 * v; return versMonde(c.S.shinL, [q[0] * (1 + e / r), y + 0.012 * cos(rad(a)), q[2] * (1 + e / r)]); }, 16, 1, { centre: (u, v) => versMonde(c.S.shinL, [0, -T * 0.15 - T * 0.2 * v, 0]), e: 0.017, ferme: true, b: { v: 0.19, haut: 0.003, v0: false, net: false } }));
    const se = cote(F(semelle.gonfle(0.0015))), sangle = cote(F(fondre(0.003, tube([[-0.066, -0.028, -0.004], [0, -0.006, 0.066], [0.068, -0.03, -0.004], [0, -0.052, -0.076]], [0.0115, 0.0115, 0.0115, 0.0115], { ferme: true, aplat: 0.42, haut: B }))));
    const boucle = cote(F(tore([0.046, -0.012, 0.05], 0.0145, 0.0042, { axe: [0.75, 0.3, 0.7] })));
    return { p: [
      { nom: 'bottes', champ: B, maille: 0.0064, triangles: 560, symetrie: true, caches: [c.sansMains, se], couleur: cuir(B, { fond: 0x523a30, sombre: 0x291b17, clair: 0x947059, y0: -0.05, y1: 0.4 }), nomZone: 'cuir' },
      { nom: 'revers', maillage: revers, aretes: 42, couleur: cuirPeint({ fond: 0x9a7c63, sombre: 0x4b362c, clair: 0xd0b496, y0: 0.15, y1: 0.4 }), nomZone: 'cuir2', ao: false, zones: zonesDe(['cuir', cuirPeint({ y0: 0, y1: 0.4 })]) },
      { nom: 'semelles', champ: se, maille: 0.005, triangles: 120, aretes: 40, couleur: (s) => (s.ny > 0.5 ? K.cuirClair : 0x2a1810), nomZone: 'cuir', ao: false },
      { nom: 'sangles', champ: union(sangle.teinte(K.cuirSombre), boucle.teinte(K.laiton)), maille: 0.0042, finesse: 0.01, triangles: 160, couleur: (s) => s.teinte, nomZone: 'cuir', ao: false, contour: 0.5 },
    ], couvre: [B] };
  },
  plaques(c) {
    const { dessus, semelle } = chaussure(c, { e: 0.013, bout: 0.94 }), F = (v) => dansOs(c.S.footL, v), T = c.m.tibia, h = c.m.cheville;
    const G = (v) => cote(dansOs(c.S.shinL, v)), D0 = F(dessus);
    // grève : coque de tibia avec une arête devant
    const mollet = union(c.sansMains, dansOs(c.S.shinL, capsule([0, -T * 0.2, -0.004], [0, -T, 0], 0.063, 0.048))), Pg = autourDe(mollet, c.S.shinL, 0.013);
    const greve = deuxCotes(coque((u, v) => { const a = u * 128, y = -T * 0.19 - T * 0.78 * v + 0.02 * max(0, cos(rad(a))) * (1 - v) - 0.012 * abs(u) ** 2 * (1 - v), q = versOs(c.S.shinL, Pg(a, y)), r = hypot(q[0], q[2]), e = 0.011 * max(0, 1 - abs(u) / 0.13) + 0.007 * (1 - v) ** 2 + 0.008 * v ** 3; return versMonde(c.S.shinL, [q[0] * (1 + e / r), y, q[2] * (1 + e / r)]); }, 10, 4, { centre: (u, v) => versMonde(c.S.shinL, [0, -T * 0.19 - T * 0.78 * v, 0]), e: 0.013, b: { v: 0.07, haut: 0.0035 } }));
    // soleret : lames qui se recouvrent sur le dessus du pied
    const lame = (i) => { const z0 = 0.028 + i * 0.034; return garder(0.004, dessus.gonfle(0.0075 - i * 0.0018), champ((x, y, z) => abs(z - z0 + 0.25 * (y + 0.06)) - 0.0235), plan([0, -1, 0], h - 0.014)); };
    const sol = cote(F(union(garder(0.005, dessus, plan([0, -1, 0], h - 0.012)), ...[0, 1, 2, 3].map(lame)))), se = cote(F(semelle));
    return { p: [
      { nom: 'greves', maillage: greve, aretes: 42, couleur: metalPeint({ y0: 0, y1: 0.4 }), nomZone: 'acier', ao: false, zones: zonesDe(['laiton', laitonPeint]) },
      { nom: 'solerets', champ: sol, maille: 0.0056, triangles: 460, symetrie: true, caches: [se], couleur: metal(sol, { y0: -0.05, y1: 0.15 }), nomZone: 'acier' },
      { nom: 'semelles', champ: se, maille: 0.005, triangles: 120, aretes: 40, couleur: 0x2a2220, nomZone: 'cuir', ao: false },
    ], couvre: [G(capsule([0, -T * 0.2, -0.004], [0, -T, 0], 0.066, 0.05)), cote(D0)] };
  },
};

// ───────── Mains ─────────
/** Bras gauche ou droit avec sa main : cote 1 = gauche, −1 = droite ; pose : 'poing' ou 'ouverte'. */
export function brasEntier(c, cote_, pose) { const v = fondre(0.016, c.bras, c.main(pose).fondu(0.016)); return cote_ > 0 ? v : v.reflet(); }
const MAINS = {
  linge: () => ({ p: [], couvre: [] }),
  depart(c, k, pose) {   // bandes de toile sur la paume et le poignet
    const g = (v) => (k > 0 ? v : v.reflet()), nu = brasEntier(c, k, pose), H = (v) => g(dansOs(c.S.handL, v.echelle(c.m.main, [0, 0, 0]))), A = c.m.avantBras;
    const a = plisAnneaux({ a: versMonde(c.S.handL, [0, 0.13, 0]), b: versMonde(c.S.handL, [0, -0.1, 0]), pas: 0.021, force: 0.0042, rayon: 0.09, biais: 0.9 });
    const V = habit(nu, { region: union(H(creuser(0.004, cylindre([0, 0.04, 0], [0, -0.074, 0], 0.09), capsule([-0.012, -0.045, 0.06], [-0.05, -0.09, 0.09], 0.024, 0.03))), g(dansOs(c.S.foreL, cylindre([0, -A + 0.1, 0], [0, -A - 0.03, 0], 0.09)))), epaisseur: 0.0058, bord: 0.0028, plis: (x, y, z) => a(abs(x), y, z) });
    return { p: [{ nom: 'bandes', finesse: 0.003, champ: V, maille: 0.0045, triangles: 300, caches: [nu], couleur: tissu(V, K.lin, K.linSombre, K.linClair, { y0: 0.5, y1: 0.9, h: 0.005 }), nomZone: 'tissu' }], couvre: [V], peau: true };
  },
  cuir(c, k, pose) {   // gant et manchette évasée
    const g = (v) => (k > 0 ? v : v.reflet()), nu = brasEntier(c, k, pose), A = c.m.avantBras, f = c.genre === 'homme' ? 1 : 0.86;
    const gant = garder(0.002, nu.gonfle(0.0042), g(dansOs(c.S.handL, plan([0, 1, 0], 0.03))));
    const cone = g(dansOs(c.S.foreL, cylindre([0, -A - 0.004, 0], [0, -A + 0.128, 0], 0.045 * f, 0.077 * f, 0.004)));
    const man = habit(union(nu, cone), { region: g(dansOs(c.S.foreL, champ((x, y, z) => max(y + A - 0.13 - 0.18 * x, -y - A - 0.006)))), epaisseur: 0.009, bord: 0.004, creux: 0.035, paroi: 0.009, ourlet: { large: 0.012, epais: 0.004 } });
    const F = (y) => g(dansOs(c.S.foreL, tore([0, -A + y, 0], (0.0515 + y * 0.26) * f + 0.0075, 0.0075, { aplat: 1.1 })));
    const dos = g(dansOs(c.S.handL, ellipsoide([0.0225 * c.m.main, -0.052, 0], [0.0095, 0.034, 0.034])));
    return { p: [
      { nom: 'gants', champ: fondre(0.004, gant, dos), maille: 0.0043, triangles: 340, couleur: cuir(gant, { fond: K.cuirFonce, sombre: 0x26150e, clair: K.cuirFonceClair, y0: 0.5, y1: 0.9, h: 0.005 }), nomZone: 'cuir', caches: [man], finesse: 0.002 },
      { nom: 'manchettes', champ: union(man, F(0.025), F(0.085)), maille: 0.0052, triangles: 270, couleur: cuir(man, { y0: 0.6, y1: 1 }), nomZone: 'cuir', caches: [nu] },
    ], couvre: [gant, man] };
  },
  plaques(c, k, pose) {   // gantelet : canon, plaque de main, doigts articulés
    const g = (v) => (k > 0 ? v : v.reflet()), nu = brasEntier(c, k, pose), A = c.m.avantBras, f = c.genre === 'homme' ? 1 : 0.86;
    const gant = garder(0.002, nu.gonfle(0.0045), g(dansOs(c.S.handL, plan([0, 1, 0], 0.03))));
    const cone = g(dansOs(c.S.foreL, cylindre([0, -A - 0.012, 0], [0, -A + 0.135, 0], 0.046 * f, 0.081 * f, 0.004)));
    const man = habit(union(nu, cone), { region: g(dansOs(c.S.foreL, champ((x, y, z) => max(y + A - 0.125 - 0.4 * x, -y - A - 0.014)))), epaisseur: 0.0095, bord: 0.0035, creux: 0.035, paroi: 0.009, ourlet: { large: 0.01, epais: 0.004 } });
    const H = (v) => g(dansOs(c.S.handL, v.echelle(c.m.main, [0, 0, 0])));
    const dos = garder(0.003, nu.gonfle(0.0115), H(creuser(0.004, boite([0.034, -0.05, 0], [0.034, 0.045, 0.056], 0.012), boite([-0.02, -0.04, 0.06], [0.03, 0.06, 0.02]))));
    const artic = garder(0.003, nu.gonfle(0.0125), H(boite([0.034, -0.103, 0], [0.032, 0.0105, 0.056], 0.006)));
    const E = union(man, dos, artic);
    return { p: [
      { nom: 'gants', champ: gant, maille: 0.0043, triangles: 340, couleur: cuir(gant, { fond: 0x3b3338, sombre: 0x1d181c, clair: 0x6f6268, y0: 0.5, y1: 0.9, h: 0.005 }), nomZone: 'cuir', caches: [E], finesse: 0.002 },
      { nom: 'gantelets', champ: E, maille: 0.0045, triangles: 400, couleur: metal(E, { y0: 0.55, y1: 1 }), nomZone: 'acier', caches: [nu] },
    ], couvre: [gant, man] };
  },
};

// ───────── Taille ─────────
/** Sacoche posée à la ceinture : corps bombé et rabat. */
function sacoche(V, p, a, t = 1) {
  const q = poser(V, p, 0.013), w = (v) => v.tourne(0, a, 0, [0, 0, 0]).echelle(t, [0, 0, 0]).bouge(...q);
  return { sac: w(fondre(0.01, boite([0, -0.034, 0.008], [0.031, 0.03, 0.0175], 0.013), ellipsoide([0, -0.044, 0.014], [0.03, 0.024, 0.018]))), rabat: w(garder(0.003, boite([0, -0.026, 0.0105], [0.035, 0.033, 0.0205], 0.011), champ((x, y) => -0.05 + 0.017 * (x / 0.03) ** 2 * 0.9 - y))), bouton: w(boule([0, -0.041, 0.0335], 0.0062)) };
}
function ceintureDe(c, { h = 0.021, e = 0.034, y = 0, pente = 0.1, dessous }) {
  const Y = c.m.colonne + 0.006 + y, V = habit(dessous, { region: garder(0, champ((x, yy, z) => abs(yy - Y + pente * z) - h), cylindre([0, 0, 0], [0, 2, 0], c.genre === 'homme' ? 0.25 : 0.215)), epaisseur: e, bord: 0.005 });
  return { V, Y };
}
const TAILLE = {
  linge(c) {
    const Y = c.m.colonne, f = c.genre === 'homme' ? 1 : 0.86, R = [0.184 * (f === 1 ? 1 : 0.815), 0.143 * f], tors = [0, 1].map((j) => tube(Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 2 * PI, q = a * 15 + j * PI, r = 0.0072; return [(R[0] + cos(q) * r) * sin(a), Y - 0.012 * cos(a) + sin(q) * r, (R[1] + cos(q) * r) * cos(a) + 0.002]; }), 0.0092, { ferme: true, pas: 4 }));
    const n = [0.045, Y - 0.014, R[1] * 0.98 + 0.008], noeud = fondre(0.004, ellipsoide(n, [0.017, 0.013, 0.012]), tube([n, [0.062, Y - 0.05, R[1] + 0.024], [0.058, Y - 0.12, R[1] + 0.036]], [0.0085, 0.0085, 0.0075]), tube([n, [0.034, Y - 0.05, R[1] + 0.024], [0.026, Y - 0.095, R[1] + 0.034]], [0.0085, 0.0085, 0.0075]), ellipsoide([0.057, Y - 0.128, R[1] + 0.036], [0.0115, 0.015, 0.0115]), ellipsoide([0.0245, Y - 0.103, R[1] + 0.034], [0.0115, 0.015, 0.0115]));
    const V = union(...tors, noeud);
    return { p: [{ nom: 'corde', champ: V, maille: 0.005, triangles: 360, couleur: matiere(V, 0xb08d54, 0x6e5330, 0xe2c68c, { force: 0.7, h: 0.005 }), nomZone: 'tissu', ao: false }], couvre: [] };
  },
  depart(c) {
    const { V, Y } = ceintureDe(c, { h: 0.017, e: 0.034, dessous: c.sansMains }), b = poser(V, [0, Y - 0.014, 0.2], 0.002), s = sacoche(V, [-0.12, Y - 0.006, 0.12], -48, 1.05);
    const bout = tube([poser(V, [0.03, Y - 0.014, 0.18], 0.004), poser(V, [0.052, Y - 0.03, 0.18], 0.007), poser(V, [0.056, Y - 0.085, 0.17], 0.004)], [0.0125, 0.0125, 0.008], { aplat: 0.34, haut: V });
    return { p: [
      { nom: 'ceinture', champ: union(V, bout), maille: 0.0058, triangles: 250, couleur: cuir(V, { fond: K.cuirFonce, clair: K.cuirFonceClair, sombre: 0x26150e, y0: 0.5, y1: 1 }), nomZone: 'cuir', cache: true },
      { nom: 'bourse', champ: union(s.sac, s.rabat), maille: 0.0048, triangles: 200, couleur: cuir(s.rabat, { y0: 0.7, y1: 0.95 }), nomZone: 'cuir' },
      { nom: 'boucle', champ: union(tore(b, 0.022, 0.0058, { axe: [0, 0.1, 1] }), s.bouton), maille: 0.004, triangles: 150, couleur: 0x7a828c, nomZone: 'acier2', ao: false },
    ], couvre: [] };
  },
  cuir(c) {
    const { V, Y } = ceintureDe(c, { h: 0.0285, e: 0.0375, dessous: c.sansMains }), f = plaque([[-0.032, -0.026], [0.032, -0.026], [0.032, 0.026], [-0.032, 0.026]], 0.013, 0.004), b = poser(V, [0, Y - 0.015, 0.2], 0.003);
    const boucle = creuser(0.002, f, boite([0, 0, 0], [0.019, 0.0145, 0.02], 0.004)).tourne(-5, 0, 0, [0, 0, 0]).bouge(...b), ard = capsule([b[0] - 0.02, b[1], b[2] + 0.008], [b[0] + 0.024, b[1], b[2] + 0.009], 0.0035);
    const s1 = sacoche(V, [-0.13, Y - 0.004, 0.11], -52, 1.2), s2 = sacoche(V, [0.17, Y - 0.004, -0.04], 100, 1.05);
    const passants = [0.075, -0.075].map((x) => { const p = poser(V, [x, Y - 0.012, 0.15], 0.0); return boite(p, [0.0085, 0.033, 0.0075], 0.004, [0, x > 0 ? 28 : -28, 0]); });
    return { p: [
      { nom: 'ceinture', champ: union(V, ...passants), maille: 0.0058, triangles: 250, couleur: cuir(V, { fond: K.cuirFonce, clair: K.cuirFonceClair, sombre: 0x26150e, y0: 0.5, y1: 1 }), nomZone: 'cuir', cache: true },
      { nom: 'sacoches', champ: union(s1.sac, s1.rabat, s2.sac, s2.rabat), maille: 0.0046, triangles: 250, couleur: cuir(union(s1.rabat, s2.rabat), { y0: 0.7, y1: 0.95 }), nomZone: 'cuir' },
      { nom: 'boucle', champ: union(boucle, ard, s1.bouton, s2.bouton), maille: 0.0036, triangles: 150, aretes: 40, couleur: (s) => mele(K.laiton, K.laitonClair, doux(s.ny, -0.2, 0.9)), nomZone: 'laiton', ao: false },
    ], couvre: [] };
  },
  plaques(c) {
    const { V, Y } = ceintureDe(c, { h: 0.021, e: 0.041, dessous: c.sansMains }), n = 10, pl = [];
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI, p = poser(V, [sin(a) * 0.21, Y - 0.1 * cos(a) * 0.17, cos(a) * 0.17], -0.001); pl.push(boite(p, [0.0225, 0.0185, 0.0075], 0.004, [0, (a * 180) / PI, 0])); }
    const b = poser(V, [0, Y - 0.018, 0.2], 0.002), disque = fondre(0.004, revolution([[0, -0.004], [0.036, -0.004], [0.038, 0.002], [0.03, 0.006], [0, 0.009]], 0.002).tourne(86, 0, 0, [0, 0, 0]).bouge(...b));
    const f = champ((x, y, z) => max(feuille(x - b[0], y - b[1], 0.026), -z));
    const s2 = sacoche(V, [-0.17, Y, -0.03], -100, 1.1);
    return { p: [
      { nom: 'ceinture', champ: union(V, s2.sac, s2.rabat), maille: 0.0058, triangles: 250, couleur: cuir(V, { fond: K.cuirFonce, clair: K.cuirFonceClair, sombre: 0x26150e, y0: 0.5, y1: 1 }), nomZone: 'cuir', cache: true },
      { nom: 'maillons', champ: union(...pl), maille: 0.0046, triangles: 170, aretes: 40, couleur: metal(union(...pl), { y0: 0.7, y1: 1 }), nomZone: 'acier', ao: false },
      { nom: 'boucle', champ: disque, maille: 0.0034, triangles: 150, couleur: laiton(disque, { y0: 0.7, y1: 0.95 }), nomZone: 'laiton', ao: false, zones: [{ nom: 'acier2', champ: f, couleur: 0x6b3a1c }] },
    ], couvre: [] };
  },
};

// ───────── Cou ─────────
const COU = {
  linge(c) {   // une feuille de bois au bout d'un cordon
    const m = c.m, V = c.sansMains, P = (x, y, z, h = 0.016) => poser(V, [x, y, z], h), f = [0, m.cou - 0.125, 0], b = poser(V, [0, f[1], 0.2], 0.026);
    const cordon = tube([P(0.07 * L(c), m.cou + 0.028, -0.03), P(0.07 * L(c), m.cou - 0.005, 0.05), P(0.035, m.cou - 0.07, 0.1, 0.021), [0, b[1] + 0.024, b[2]], P(-0.035, m.cou - 0.07, 0.1, 0.021), P(-0.07 * L(c), m.cou - 0.005, 0.05), P(-0.07 * L(c), m.cou + 0.028, -0.03), P(0.05 * L(c), m.cou + 0.03, -0.085, 0.004), P(0, m.cou + 0.024, -0.1, 0.004), P(-0.05 * L(c), m.cou + 0.03, -0.085, 0.004)].filter((p) => p), 0.0042, { ferme: true });
    const med = champ((x, y, z) => max(feuille(x, y - b[1], 0.027), abs(z - b[2]) - 0.006), { boite: [-0.03, b[1] - 0.03, b[2] - 0.01, 0.03, b[1] + 0.03, b[2] + 0.01], pente: 2.5 });
    return { p: [{ nom: 'pendentif', champ: union(cordon.teinte(K.cuirSombre), med.teinte(K.boisClair)), maille: 0.0036, triangles: 220, couleur: (s) => s.teinte, nomZone: 'bois', ao: false, contour: 0.6 }], couvre: [] };
  },
  depart(c) {   // foulard rouge brique, noué devant
    const m = c.m, l = L(c), y = m.cou + 0.012;
    const anneau = fondre(0.012,
      tube([[0.1 * l, y + 0.018, -0.03], [0.075 * l, y - 0.006, 0.055], [0.0, y - 0.026, 0.093], [-0.075 * l, y - 0.004, 0.055], [-0.1 * l, y + 0.02, -0.03], [-0.06 * l, y + 0.034, -0.105], [0, y + 0.036, -0.125], [0.06 * l, y + 0.034, -0.105]], 0.031, { ferme: true, aplat: 0.8 }),
      tube([[0.115 * l, y - 0.012, -0.03], [0.09 * l, y - 0.036, 0.06], [0.0, y - 0.066, 0.107], [-0.09 * l, y - 0.036, 0.06], [-0.115 * l, y - 0.012, -0.03], [-0.07 * l, y + 0.0, -0.118], [0, y - 0.002, -0.138], [0.07 * l, y + 0.0, -0.118]], 0.027, { ferme: true, aplat: 0.8 }).fondu(0.006));
    const plis = plisSculptes([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * 0.79 + 0.3, r = 0.15 * l; return { p: [[sin(a) * r * 0.75, y + 0.05, cos(a) * r - 0.02], [sin(a + 0.35) * r, y, cos(a + 0.35) * r - 0.01], [sin(a + 0.6) * r * 1.05, y - 0.05, cos(a + 0.6) * r]], l: 0.02, f: 0.008, sym: false }; }));
    const nd = [0.03, y - 0.066, 0.135], pan = (x, yy, z, o) => tube([nd, [x * 0.6, y - 0.12, 0.158], [x, yy, z]], [0.0125, 0.026, 0.034], { aplat: [0.7, 0.36, 0.2], haut: [0.1 * o, 0.2, 1] });
    const V = fondre(0.006, anneau.deplace(plis, 0.01, 0.8), ellipsoide(nd, [0.022, 0.02, 0.018]), garder(0.004, pan(0.062, y - 0.215, 0.152, 1), champ((x, yy) => y - 0.2 + 0.6 * abs(x - 0.06) - yy)), garder(0.004, pan(0.004, y - 0.185, 0.166, -1), champ((x, yy) => y - 0.172 + 0.6 * abs(x - 0.008) - yy)));
    return { p: [{ nom: 'foulard', champ: V, maille: 0.0058, triangles: 470, couleur: tissu(V, K.brique, K.briqueSombre, K.briqueClair, { y0: y - 0.26, y1: y + 0.03, force: 0.55 }), nomZone: 'tissu' }], couvre: [garder(0, anneau, plan([0, 1, 0], y + 0.02))] };
  },
  cuir(c) {   // col montant, fermé d'une boucle
    const m = c.m, l = L(c);
    const base = fondre(0.02, c.sansMains, capsule([0, m.cou - 0.02, -0.02], [0, m.cou + 0.09, -0.022], 0.09 * l, 0.092 * l));
    const V = habit(base, { region: garder(0, champ((x, y, z) => max(y - (m.cou + 0.052 - 0.18 * (z + 0.02) + 0.16 * abs(x) * 0.4), m.cou - 0.045 + 0.45 * max(0, 0.02 - z) * 0.2 - 0.35 * max(0, z) * 0.6 - y)), cylindre([0, 0, 0], [0, 2, 0], 0.165 * l)), epaisseur: 0.0155, bord: 0.005, creux: 0.05, paroi: 0.013, ourlet: { large: 0.01, epais: 0.0035 } });
    const p = poser(V, [0, m.cou - 0.005, 0.2], 0.002);
    return { p: [
      { nom: 'col', champ: V, maille: 0.0056, triangles: 320, couleur: cuir(V, { fond: K.cuirFonce, sombre: 0x26150e, clair: K.cuirFonceClair, y0: m.cou - 0.1, y1: m.cou + 0.05 }), nomZone: 'cuir', cache: true },
      { nom: 'agrafe', champ: union(tore(p, 0.0165, 0.0052, { axe: [0, 0.3, 1] }), boule(p, 0.0075)), maille: 0.0036, triangles: 72, couleur: K.laiton, nomZone: 'laiton', ao: false },
    ], couvre: [V] };
  },
  plaques(c) {   // gorgerin d'acier
    const m = c.m, l = L(c), base = fondre(0.03, c.sansMains, capsule([0, m.cou - 0.02, -0.02], [0, m.cou + 0.08, -0.022], 0.094 * l, 0.096 * l));
    const V = habit(base, { region: garder(0, champ((x, y, z) => max(y - (m.cou + 0.058 - 0.22 * (z + 0.02)), m.cou - 0.07 - 0.35 * max(0, z) * 0.35 - y)), cylindre([0, 0, 0], [0, 2, 0], 0.172 * l)), epaisseur: (x, y) => 0.027 - 0.019 * doux(y, m.cou - 0.005, m.cou - 0.05), bord: 0.004, creux: 0.05, paroi: 0.013, ourlet: { large: 0.011, epais: 0.005 }, plis: (x, y, z) => (z > 0 ? 0.009 * max(0, 1 - abs(x) / 0.03) ** 1.2 : 0) });
    return { p: [{ nom: 'gorgerin', champ: V, maille: 0.0075, triangles: 330, couleur: metal(V, { y0: m.cou - 0.15, y1: m.cou + 0.05 }), nomZone: 'acier', cache: true, zones: [{ nom: 'laiton', champ: garder(0, V.lisiere(0.011), plan([0, -1, 0], -m.cou)), couleur: laiton(V) }] }], couvre: [V] };
  },
};

// ───────── Épaules ─────────
/**
 * Lame d'épaulière dans le repère du bras gauche pendant (dehors = +x, devant = +z) : une calotte (lame du haut) ou une bande.
 * l0, l1 : latitudes du haut et du bas en degrés ; tour : demi-ouverture ; pointe : de combien le milieu descend ; arete : relief central.
 */
function lame(c, { r, ctr = [0.01, 0, 0], l0, l1, tour: tr = 112, e = 0.012, arete: ar = 0, pointe = 10, evase = 0, nu = 8, nv = 3, bord = {} }) {
  const f = c.genre === 'homme' ? 1.07 : 0.9, C = ctr.map((v) => v * f), R = r.map((v) => v * f), os = c.S.armL;
  return coque((u, v) => {
    const a = rad(u * tr), bas = l1 - pointe * (1 - abs(u) ** 1.6), l = rad(l0 + (bas - l0) * v), q = 1 + (ar * max(0, 1 - abs(u) / 0.16) * (0.35 + 0.65 * v) + evase * v * v) / R[0];
    return versMonde(os, [C[0] + cos(a) * cos(l) * R[0] * q, C[1] + sin(l) * R[1], C[2] + sin(a) * cos(l) * R[2] * q]);
  }, nu, nv, { centre: () => versMonde(os, C), e, b: { u: 0.07, v: 0.09, haut: 0.0035, v0: false, ...bord } });
}
const TORSE_COUVRE = (c) => une(`${c.genre}/depart/torse`, () => TORSE.depart(c)).couvre.slice(0, 2);
const EPAULES = {
  linge: () => ({ p: [], couvre: [] }),
  depart(c) {   // une seule épaulière de cuir bouilli, tenue par une sangle
    const m = c.m, l = L(c), corps = fondre(0.02, c.sansMains.gonfle(0.02), ...TORSE_COUVRE(c)), h = lame(c, { r: [0.098, 0.09, 0.097], l0: 84, l1: 2, pointe: 8, arete: 0.006 }), b = lame(c, { r: [0.094, 0.1, 0.093], ctr: [0.01, -0.016, 0], l0: 12, l1: -18, tour: 84, pointe: 8, nu: 6, nv: 1, evase: 0.006, bord: { u: 0, v: 0.2, net: false } });
    const V = deuxCotes(enUn(h, b)), droit = (() => { const n = V.tri.length / 2, k = V.pos.length / 2; return { pos: V.pos.slice(k), nor: V.nor.slice(k), tri: V.tri.slice(n).map((i) => i - k / 3), zone: V.zone.slice(V.zone.length / 2) }; })();
    // sangle : un ruban de cuir plaqué sur le gilet, qui fait le tour du buste
    const Cs = courbe([[-0.17 * l, m.epaule[1] + 0.03, 0.07], [-0.09 * l, m.epaule[1] - 0.05, 0.14], [0.02, m.poitrine + 0.03, 0.17], [0.13 * l, m.colonne + 0.075, 0.12], [0.18 * l, m.colonne + 0.05, 0], [0.12 * l, m.colonne + 0.09, -0.12], [0, m.poitrine + 0.05, -0.17], [-0.09 * l, m.epaule[1] - 0.02, -0.16], [-0.16 * l, m.epaule[1] + 0.05, -0.06]], 6), nS = Cs.length - 1;
    const surS = (v) => { const q = max(0, min(nS - 1e-4, v * nS)), i = Math.floor(q); return Cs[i].map((p, k) => p + (Cs[i + 1][k] - p) * (q - i)); };
    const sg = coque((u, v) => { const p = surS(v), t = surS(min(1, v + 0.02)).map((q, k) => q - surS(max(0, v - 0.02))[k]), n = [p[0], 0, p[2] + 0.004], c0 = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], h0 = hypot(...c0) || 1; return poser(corps, p.map((q, k) => q + (c0[k] / h0) * u * 0.0165), 0.0105 - 0.002 * u * u); }, 2, 26, { centre: (u, v) => [0, surS(v)[1], -0.004], e: 0.012 });
    return { p: [
      { nom: 'epauliere', maillage: droit, aretes: 42, couleur: cuirPeint({ fond: 0x54382e, y0: 0.95, y1: 1.2 }), nomZone: 'cuir', epaule: true, ao: false, zones: zonesDe(['cuir2', cuirPeint({ fond: K.cuirFonce, clair: K.cuirFonceClair, sombre: 0x26150e, y0: 0.95, y1: 1.2 })]) },
      { nom: 'sangle', maillage: sg, aretes: 50, couleur: cuirPeint({ fond: 0x54382e, clair: K.cuirClair, y0: 0.6, y1: 1.1 }), nomZone: 'cuir', ao: false, contour: 0.35 },
    ], couvre: [] };
  },
  cuir(c) {   // trois lames cousues, bord sombre, clous de laiton
    const f = c.genre === 'homme' ? 1.07 : 0.9, l0 = lame(c, { r: [0.106, 0.098, 0.104], l0: 84, l1: 6, pointe: 10, arete: 0.007, tour: 116, nu: 7 }), l1 = lame(c, { r: [0.1, 0.112, 0.098], ctr: [0.01, -0.014, 0], l0: 14, l1: -10, tour: 92, pointe: 9, nu: 6, nv: 1, evase: 0.007, bord: { u: 0, v: 0.24, net: false } }), l2 = lame(c, { r: [0.093, 0.13, 0.092], ctr: [0.01, -0.022, 0], l0: -3, l1: -27, tour: 80, pointe: 8, nu: 6, nv: 1, evase: 0.009, bord: { u: 0, v: 0.26, net: false } });
    const N = cote(dansOs(c.S.armL, union(...[-0.62, 0, 0.62].map((u) => { const a = u * 1.5, q = rad(14); return boule([(0.01 + cos(a) * cos(q) * 0.111 + (u ? 0 : 0.004)) * f, sin(q) * 0.098 * f - 0.004, sin(a) * cos(q) * 0.109 * f], 0.0088); }))));
    return { p: [
      { nom: 'epaulieres', maillage: deuxCotes(enUn(l0, l1, l2)), aretes: 42, couleur: cuirPeint({ y0: 0.95, y1: 1.2 }), nomZone: 'cuir', epaule: true, ao: false, zones: zonesDe(['cuir2', cuirPeint({ fond: K.cuirFonce, clair: K.cuirFonceClair, sombre: 0x26150e, y0: 0.9, y1: 1.2 })]) },
      { nom: 'clous', champ: N, maille: 0.004, triangles: 96, couleur: K.laitonClair, nomZone: 'laiton', ao: false, epaule: true, contour: 0.4 },
    ], couvre: [] };
  },
  plaques(c) {   // grande calotte à arête, ourlée de laiton, sur deux lames évasées
    const l0 = lame(c, { r: [0.123, 0.114, 0.124], ctr: [0.012, 0.004, 0], l0: 85, l1: 4, tour: 122, pointe: 9, arete: 0.015, nu: 8, nv: 3 }), l1 = lame(c, { r: [0.114, 0.13, 0.113], ctr: [0.012, -0.012, 0], l0: 14, l1: -11, tour: 98, pointe: 8, nu: 6, nv: 1, arete: 0.009, evase: 0.01, bord: { u: 0, v: 0.24, net: false } }), l2 = lame(c, { r: [0.105, 0.148, 0.104], ctr: [0.012, -0.02, 0], l0: -4, l1: -27, tour: 86, pointe: 8, nu: 6, nv: 1, arete: 0.007, evase: 0.013, bord: { u: 0, v: 0.26, net: false } });
    const sansLaiton = (m) => ({ ...m, zone: m.zone.map((z) => (z ? 2 : 0)) });
    return { p: [{ nom: 'epaulieres', maillage: deuxCotes(enUn(l0, sansLaiton(l1), sansLaiton(l2))), aretes: 42, couleur: metalPeint({ y0: 0.95, y1: 1.2 }), nomZone: 'acier', epaule: true, ao: false, zones: zonesDe(['laiton', laitonPeint], ['acier2', metalPeint({ fond: K.acierClair, clair: 0xe8f0f5, y0: 0.9, y1: 1.2 })]) }], couvre: [] };
  },
};

// ───────── Dos ─────────
/** Ouverture de la cape (demi-angle) à la hauteur v : elle entoure le cou, couvre les épaules puis tombe dans le dos. */
const ouvertureCape = (o, v) => { const a = o.col ?? 2.0, b = o.epaules ?? 1.66, d = o.angle ?? 1.1; return v < 0.2 ? a + (b - a) * doux(v, 0, 0.2) : b + (d - b) * doux(v, 0.2, 0.62); };
/** Point de la cape : u de −1 (droite) à 1 (gauche), v de 0 (col) à 1 (ourlet) ; h : décalage vers l'extérieur. */
function pointCape(c, o, u, v, h = 0) {
  const m = c.m, l = L(c), Y0 = m.cou + 0.034, YE = m.epaule[1] + 0.05 + (o.leve ?? 0), a = u * ouvertureCape(o, v), dos = max(0, cos(a));
  const t = min(v / 0.19, 1), q = max(0, (v - 0.19) / 0.81), k = sin((t * PI) / 2);
  const rx = (0.094 + (0.238 + (o.leve ?? 0) + (o.large ?? 0) * (1 - 0.8 * q) - 0.094) * k) * l + 0.02 * sin(q * PI) + (o.evase ?? 0.05) * q, rz = (0.097 + (0.17 + (o.leve ?? 0) * 0.6 - 0.097) * k) * (0.4 + 0.6 * l) + 0.03 * doux(q, 0, 0.3) + (o.recul ?? 0.085) * q ** 1.25;
  const ys = Y0 + (YE - 0.055 * dos - Y0) * t ** 1.7, dent = o.dents ? o.dents * (abs(((u * 5.3 + 20) % 1) - 0.5) * 2 - 0.4) * doux(q, 0.7, 1) * (0.6 + 0.4 * sin(u * 17)) : 0.016 * sin(u * 4.1 + 0.6) * q;
  const y = q > 0 ? ys + (o.bas - ys) * q + dent : ys, pli = o.force * (o.embleme ? 1 - 0.8 * exp(-((u / 0.38) ** 2) - ((v - o.embleme) / 0.2) ** 2) : 1) * pliCape(o.N, u) * (0.1 + 0.9 * doux(v, 0.06, 0.7)) * (v < 0.06 ? v * 16 : 1) + h;
  const P = [sin(a) * (rx + pli) + (o.vent ?? 0) * q * q, y, -0.022 - cos(a) * (rz + pli * 1.2)];
  return o.drape && v < 0.5 && o.drape.d(...P) < 0.004 ? poser(o.drape, P, 0.004) : P;
}
/** Peinture de la cape : les crêtes prennent la lumière, les creux et l'envers sont sombres. */
function peintCape(c, o, fond, sombre, clair) {
  const Y0 = c.m.cou + 0.034, YE = c.m.epaule[1];
  return (s) => {
    const v = s.y > YE ? 0.19 * max(0, (Y0 - s.y) / (Y0 - YE)) ** 0.6 : 0.19 + 0.81 * min(1, (YE - s.y) / (YE - o.bas));
    const a = atan2(s.x - (o.vent ?? 0) * v * v, -(s.z + 0.022)), dedans = s.nx * sin(a) - s.nz * cos(a) < -0.15, f = pliCape(o.N, max(-1, min(1, a / ouvertureCape(o, v)))), g = doux(v, 0.04, 0.45);
    let t = mele(fond, sombre, 0.4 * doux(v, 0.35, 1.05));
    if (dedans) return mele(t, sombre, 0.75);
    t = mele(t, clair, 0.6 * doux(f, 0.1, 1) * g); t = mele(t, sombre, 0.75 * doux(f, 0.0, -0.9) * g);
    return mele(t, clair, 0.2 * doux(s.ny, 0.2, 0.9) + 0.1 * max(0, bruit(s.x * 15, s.y * 15, s.z * 15)));
  };
}
/** Contour de la cape : franc sur les bords, presque rien au fond des plis (sinon il y dessine des pointillés). */
const traitCape = (c, o) => (s) => { const v = (c.m.epaule[1] - s.y) / (c.m.epaule[1] - o.bas), a = atan2(s.x - (o.vent ?? 0) * v * v, -(s.z + 0.022)) / ouvertureCape(o, 0.19 + 0.81 * v); return abs(a) > 0.93 || v > 0.94 ? 1 : 0.12 + 0.45 * doux(pliCape(o.N, max(-1, min(1, a))), 0.2, 0.9); };
/** Colonnes : chaque crête, chaque creux et un point entre les deux, plus les bords de la bordure ; rangs serrés en haut. */
const colonnesCape = (o) => { const U = []; o.N.forEach((u, i) => { U.push(u); if (i < o.N.length - 1) U.push((u + o.N[i + 1]) / 2); }); return o.bord ? [-1, -1 + o.bord, ...U.filter((u) => abs(u) < 1 - o.bord * 1.35), 1 - o.bord, 1] : U; };
const rangsCape = (o, n) => { const V = [0, 0.075, 0.15, 0.22, ...Array.from({ length: n }, (_, i) => 0.22 + 0.78 * ((i + 1) / n))]; if (o.ourlet) V.splice(V.length - 1, 0, 1 - o.ourlet); return V; };
const capeDe = (c, o, n, e = 0.011) => nappe((u, v) => pointCape(c, o, u, v), colonnesCape(o), rangsCape(o, n), { e, bord: o.bord ? (u, v) => abs(u) > 1 - o.bord || v > 1 - o.ourlet : undefined });
export const osCape = [].concat(...Array.from({ length: CAPE_COLS }, (_, i) => Array.from({ length: CAPE_RANGS - 1 }, (_2, j) => `cape${i}${j + 1}`)));
/** Poids d'un point de cape : colonnes selon x, rangs selon la hauteur, comme les os de corps.js. */
export function poidsCape(c) {
  const y1 = c.m.epaule[1] - 0.1;
  return (x, y, z) => {
    const r = {}, r0 = (y1 - y) / 0.14, k = max(0, min(CAPE_COLS - 1 - 1e-6, x / 0.13 + 1)), i = Math.floor(k), f = k - i;
    if (r0 <= -0.6 || z > 0.02) return { chest: 1 };
    const j = r0 < 0 ? 0 : min(Math.floor(r0) + 1, CAPE_RANGS - 1), g = r0 < 0 ? (r0 + 0.6) / 0.6 : j === CAPE_RANGS - 1 ? 0 : r0 - Math.floor(r0);
    const met = (n, w) => { if (w > 0) r[n] = (r[n] || 0) + w; };
    for (const [col, w] of [[i, 1 - f], [min(i + 1, CAPE_COLS - 1), f]]) { if (j === 0) { met('chest', w * (1 - g)); met(`cape${col}1`, w * g); } else { met(`cape${col}${j}`, w * (1 - g)); if (j < CAPE_RANGS - 1) met(`cape${col}${j + 1}`, w * g); } }
    return r;
  };
}
/** Col de fourrure : deux rangs de touffes taillées qui retombent sur les épaules et le haut du dos. */
const colFourrure = (c, o) => ({ prete: () => {
  const l = L(c), V = fondre(0.05, c.torse, ellipsoide([0, c.m.epaule[1] - 0.02, -0.02], [0.2 * l, 0.12, 0.13])), T = [];
  for (const [n, v0, v1, w, ep, ton, dec] of [[13, 0.08, 0.29, 0.045, 0.028, -0.25, 0.5], [12, 0.0, 0.185, 0.044, 0.03, 0.2, 0]]) for (let i = 0; i < n; i++) {
    const u = -0.97 + (1.94 * (i + 0.5 * (dec ? 1 : 0.9))) / n, k = 0.5 + 0.5 * sin(i * 5.3 + n), d = 0.06 * sin(i * 3.7 + n), fin = v1 * (0.85 + 0.25 * k) * (1 - 0.35 * abs(u) ** 3);
    T.push(mecheTaillee(V, { pts: [pointCape(c, o, u, v0, 0.006), pointCape(c, o, u + d * 0.4, v0 + (fin - v0) * 0.4, 0.034), pointCape(c, o, u + d * 0.8, v0 + (fin - v0) * 0.75, 0.03), pointCape(c, o, u + d, fin, 0.012)], large: w * l, epais: ep, racine: 0.75, pointe: 0.05, anneaux: 3, ton: ton + 0.3 * (k - 0.5) }));
  }
  return pieceMeches('fourrure', T, { zone: 'tissu', os: 'chest', peint: (p, t, a, ton, n) => mele(mele(0x3a2c26, 0x715b4c, 0.15 + 0.6 * a + 0.4 * ton + 0.25 * t), 0xb59d84, doux(t, 0.35, 1) * (0.35 + 0.5 * a) + 0.2 * max(0, n[1]) * a) });
} });
/** Bijou qui ferme la cape sur chaque clavicule. */
const fibules = (c, rayon = 0.017) => { const m = c.m, l = L(c); return cote(revolution([[0, -0.004], [rayon, -0.004], [rayon * 1.05, 0.002], [rayon * 0.6, 0.0065], [0, 0.009]], 0.0015).tourne(62, 0, 0, [0, 0, 0]).bouge(0.088 * l, m.cou - 0.012, 0.09)); };
/** Capuche rabattue dans le dos : un sac de tissu mou, bien plein, avec ses plis. */
function capuche(c) {
  const l = L(c), y = c.m.cou;
  const sac = fondre(0.03,
      tube([[0.105 * l, y - 0.004, 0.066], [0.142 * l, y + 0.026, -0.02], [0.11 * l, y + 0.05, -0.112], [0, y + 0.05, -0.158], [-0.11 * l, y + 0.05, -0.112], [-0.142 * l, y + 0.026, -0.02], [-0.105 * l, y - 0.004, 0.066]], [0.017, 0.031, 0.037, 0.04, 0.037, 0.031, 0.017], { aplat: 0.85 }),
      ellipsoide([0, y - 0.005, -0.172], [0.12 * l, 0.076, 0.052], [-14, 0, 0]), ellipsoide([0, y - 0.075, -0.182], [0.062, 0.062, 0.036], [-8, 0, 0]));
    const plis = plisSculptes([
      { p: [[0.14 * l, y + 0.05, -0.05], [0.1 * l, y - 0.02, -0.18], [0.02, y - 0.075, -0.225]], l: 0.034, f: 0.013 }, { p: [[0.1 * l, y + 0.075, -0.12], [0.055, y + 0.01, -0.215], [0.0, y - 0.022, -0.23]], l: 0.03, f: 0.012 },
      { p: [[0.03, y - 0.05, -0.22], [0.012, y - 0.12, -0.215]], l: 0.022, f: 0.009 }, { p: [[0.15 * l, y + 0.02, 0.0], [0.115 * l, y - 0.02, 0.07]], l: 0.022, f: 0.008 }]);
    const V = creuser(0.012, sac, ellipsoide([0, y + 0.075, -0.122], [0.084 * l, 0.05, 0.05], [24, 0, 0])).deplace(plis, 0.014, 0.8);
    return V;
}
const DOS = {
  linge: () => ({ p: [], couvre: [] }),
  depart(c) {   // petite cape de laine effilochée
    const o = { bas: c.m.hanches - 0.06, angle: 1.2, evase: 0.075, recul: 0.09, N: noeudsCape(4), force: 0.03, dents: 0.04, leve: 0.02, large: 0.03, drape: fondre(0.04, c.sansMains.gonfle(0.034)), epaules: 1.66, bord: 0.06, ourlet: 0.055 }, V = capuche(c), sombre = peintCape(c, o, K.mousseSombre, 0x1d231c, K.mousse);
    return { p: [{ nom: 'cape', maillage: capeDe(c, o, 5, 0.013), contour: traitCape(c, o), couleur: peintCape(c, o, K.mousse, K.mousseSombre, K.mousseClair), nomZone: 'tissu', cape: true, ao: false, zones: zonesDe(['galon', sombre]) },
      { nom: 'capuche', champ: V, maille: 0.0066, triangles: 380, couleur: tissu(V, K.mousse, K.mousseSombre, K.mousseClair, { y0: c.m.cou - 0.2, y1: c.m.cou + 0.06, force: 0.5 }), nomZone: 'tissu', os1: 'chest' }], couvre: [plan([0, 0, 1], -0.03)] };
  },
  cuir(c) {   // cape rouge brique, capuche rabattue
    const m = c.m, l = L(c), o = { bas: m.cheville + 0.2, angle: 1.08, evase: 0.07, recul: 0.13, N: noeudsCape(5), force: 0.034, vent: 0.03, leve: 0.006 }, y = m.cou;
    const V = capuche(c), A = fibules(c);
    return { p: [
      { nom: 'cape', maillage: capeDe(c, o, 6), contour: traitCape(c, o), couleur: peintCape(c, o, K.brique, K.briqueSombre, K.briqueClair), nomZone: 'tissu', cape: true, ao: false },
      { nom: 'capuche', champ: V, maille: 0.0066, triangles: 360, couleur: tissu(V, K.brique, K.briqueSombre, K.briqueClair, { y0: y - 0.2, y1: y + 0.06, force: 0.5 }), nomZone: 'tissu', os1: 'chest' },
      { nom: 'fibules', champ: A, maille: 0.0036, triangles: 80, couleur: laiton(A), nomZone: 'laiton', ao: false, os1: 'chest' },
    ], couvre: [plan([0, 0, 1], -0.03)] };
  },
  plaques(c) {   // longue cape bleu nuit bordée de clair, feuille de chêne
    const m = c.m, o = { bas: m.cheville + 0.07, angle: 1.06, evase: 0.08, recul: 0.17, N: noeudsCape(5), force: 0.036, vent: 0.02, bord: 0.075, ourlet: 0.036, embleme: 0.58, leve: 0.034 }, A = fibules(c, 0.021), bord = peintCape(c, o, K.lin, K.linSombre, K.linClair);
    const vc = 0.58, H = m.epaule[1] - o.bas, tendu = surNappe((u, v) => pointCape(c, o, u, v), colonnesCape(o), rangsCape(o, 5), 0.0215), sur = (x, y) => tendu(x / 0.29, vc - y / H * 0.81);
    return { p: [
      { nom: 'cape', maillage: capeDe(c, o, 5), contour: traitCape(c, o), couleur: peintCape(c, o, K.nuit, K.nuitSombre, K.nuitClair), nomZone: 'tissu', cape: true, ao: false, zones: zonesDe(['galon', bord]) },
      { nom: 'embleme', maillage: assembler([[feuilleSur(sur, 0.27, { envers: true, col: [-1, -0.5, 0, 0.5, 1] })]]), couleur: (s) => mele(bord(s), K.linClair, 0.35), nomZone: 'galon', cape: true, ao: false, contour: 0 },
      colFourrure(c, o),
      { nom: 'fibules', champ: A, maille: 0.0036, triangles: 80, couleur: laiton(A), nomZone: 'laiton', ao: false, os1: 'chest' },
    ], couvre: [plan([0, 0, 1], -0.03)] };
  },
};

// ───────── Tête (repère de la tête, puis placé sur le corps) ─────────
const COQUE_CASQUE = fondre(0.05, ellipsoide([0, 0.262, -0.028], [0.193, 0.19, 0.214]), ellipsoide([0, 0.18, -0.05], [0.18, 0.13, 0.17]));
const TETE = {
  linge: () => ({ p: [], couvre: [] }),
  depart(c) {   // calotte de feutre à revers, un peu de travers
    const S = (v) => surCorps(c.genre, v), dome = fondre(0.04, ellipsoide([0.0, 0.325, -0.04], [0.186, 0.135, 0.204]), ellipsoide([-0.055, 0.42, -0.085], [0.105, 0.052, 0.11])).tourne(-9, 0, 5, [0, 0.33, -0.04]);
    const plis = plisSculptes([{ p: [[-0.15, 0.4, 0.05], [-0.09, 0.455, -0.03], [-0.03, 0.46, -0.13]], l: 0.034, f: 0.012, sym: false }, { p: [[0.14, 0.38, 0.06], [0.06, 0.445, 0.0], [0.0, 0.44, -0.14]], l: 0.034, f: 0.012, sym: false }, { p: [[0.0, 0.4, 0.13], [-0.04, 0.44, 0.06]], l: 0.03, f: 0.01, sym: false }, { p: [[0.15, 0.36, -0.12], [0.06, 0.41, -0.19]], l: 0.03, f: 0.01, sym: false }]);
    const coupe = (h) => plan([0, -1, 0], -h).tourne(-9, 0, 5, [0, 0.33, -0.04]);
    const cap = creuser(0.008, garder(0.01, dome.deplace(plis, 0.012, 0.8), coupe(0.318)), ellipsoide([0, 0.29, -0.03], [0.168, 0.12, 0.185]));
    const rev = garder(0.008, dome.gonfle(0.016), coupe(0.29), plan([0, 1, 0], 0.352).tourne(-9, 0, 5, [0, 0.33, -0.04])), revers = creuser(0.004, rev, ellipsoide([0, 0.29, -0.035], [0.178, 0.17, 0.195]));
    const F = S(union(cap, revers)), plein = S(garder(0, dome.gonfle(0.07), coupe(0.297)));
    return { p: [{ nom: 'calotte', champ: F, maille: 0.0064, triangles: 620, couleur: tissu(F, K.mousse, K.mousseSombre, K.mousseClair, { y0: c.m.menton + 0.25, y1: c.m.menton + 0.45 }), nomZone: 'tissu', os1: 'head', zones: [{ nom: 'galon', champ: S(revers).gonfle(0.0012), couleur: tissu(F, K.mousseSombre, 0x20251b, K.mousse, { y0: 0, y1: 1 }) }] }], couvre: [plein] };
  },
  cuir(c) {   // bandeau de cuir, plaque de laiton au front ; deux tailles : sur des cheveux épais, ou serré sur un crâne ras
    const k = c.m.tete, enTete = (m) => ({ ...m, pos: m.pos.map((q, i) => q * k + [0, c.m.menton, 0.012][i % 3]) });
    const un = (h, si) => {
      const sur = (lon, y, e) => { const p = poser(CRANE, [sin(rad(lon)) * 0.2, y, -0.028 + cos(rad(lon)) * 0.2], e); return [p[0], y, p[2]]; };
      const bande = coque((u, v) => { const lon = u * 180, y0 = 0.3 + 0.012 * cos(rad(lon)); return sur(lon, y0 + 0.0165 * (1 - 2 * v), h + 0.004 * sin(PI * v)); }, 26, 1, { centre: [0, 0.3, -0.028], e: h + 0.004, ferme: true, b: { v: 0.2, haut: 0.0025, net: false } });
      const pl = assembler([[feuilleSur((x, y) => { const p = sur((x / 0.17) * 57.3, 0.315 + y, h + 0.0085); return p; }, 0.074, { nervure: 0.0035 })]]);
      return [
        { nom: 'bandeau', si, maillage: enTete(bande), aretes: 42, couleur: cuirPeint({ fond: K.cuirFonce, sombre: 0x26150e, clair: K.cuirFonceClair, y0: 1, y1: 1.6 }), nomZone: 'cuir', os1: 'head', ao: false, contour: 0.6, zones: zonesDe(['cuir2', cuirPeint({ y0: 1, y1: 1.6 })]) },
        { nom: 'feuille', si, maillage: enTete(pl), couleur: (s) => mele(laitonPeint(s), K.laitonSombre, 0.6 * doux(abs(s.x), 0.003, 0)), nomZone: 'laiton', os1: 'head', ao: false, contour: 0.5 },
      ];
    };
    return { p: [...un(0.031, 'volume'), ...un(0.008, 'ras')], couvre: [] };
  },
  plaques(c) {   // casque ouvert : timbre à crête, bandeau de laiton, joues, couvre-nuque
    const S = (v) => surCorps(c.genre, v), D = COQUE_CASQUE.deplace((x, y, z) => 0.016 * max(0, 1 - abs(x) / 0.03) ** 1.1 * doux(y, 0.2, 0.34), 0.016, 0.8);
    // ouverture du visage : arrondie en haut, resserrée vers le menton
    const vis = champ((x, y, z) => { const ax = abs(x), w = 0.118 - 0.05 * doux(y, 0.15, 0.03); return z < 0.0 ? 0.05 : max((ax - w) * 0.95, y - (0.283 - 1.6 * x * x)); }, { pente: 1.6 });
    const bas = champ((x, y, z) => (0.035 + 0.05 * doux(z, -0.02, -0.12) + 0.03 * doux(z, 0.02, 0.1) * 0) - y);
    const coq = garder(0.004, creuser(0.004, D, COQUE_CASQUE.gonfle(-0.0125), vis), bas);
    const surD = (lon, y, h) => { const p = poser(COQUE_CASQUE, [sin(rad(lon)) * 0.24, y, -0.028 + cos(rad(lon)) * 0.24], h); return [p[0], y, p[2]]; };
    // bandeau de laiton et crête : maillés directement, sans une dent
    const bandeau = coque((u, v) => surD(u * 180, 0.316 - 0.036 * v - 0.7 * min(0.02, surD(u * 180, 0.298, 0)[0] ** 2), 0.0085 + 0.004 * sin(PI * v)), 34, 2, { centre: [0, 0.29, -0.028], e: 0.011, ferme: true });
    const arc = courbe([[0.182, 0.302], [0.136, 0.39], [0.04, 0.444], [-0.06, 0.452], [-0.16, 0.41], [-0.225, 0.31], [-0.238, 0.21]], 5), crete = coque((u, v) => { const q = max(0, min(0.9999, v)) * (arc.length - 1), i = Math.floor(q), [z, y] = arc[i].map((n, k) => n + (arc[i + 1][k] - n) * (q - i)), p = poser(COQUE_CASQUE, [u * 0.0175, y, z], 0.009 + (0.004 + 0.03 * sin(PI * min(1, v * 0.92 + 0.04)) ** 0.7) * (1 - abs(u) ** 1.5)); return [u * 0.0175 * (1 - 0.0 * v), p[1], p[2]]; }, 4, 15, { centre: [0, 0.27, -0.03], e: 0.012 });
    const nuque = garder(0.004, creuser(0.004, ellipsoide([0, 0.085, -0.075], [0.198, 0.1, 0.2]), ellipsoide([0, 0.06, -0.06], [0.178, 0.11, 0.172])), plan([0, 0, 1], -0.03), champ((x, y) => 0.028 - y));
    const N = [1, -1].flatMap((k) => [-1, 0, 1].map((i) => poser(D, [0.2 * k, 0.29 - abs(i) * 0.004, -0.02 + i * 0.09], 0.006)));
    const A = S(union(coq, nuque)), O = S(union(...N.map((p) => boule(p, 0.0085)))), k = c.m.tete, enTete = (m) => ({ ...m, pos: m.pos.map((q, i) => q * k + [0, c.m.menton, 0.012][i % 3]) });
    return { p: [
      { nom: 'casque', champ: A, maille: 0.0058, triangles: 960, symetrie: true, couleur: metal(A, { y0: c.m.menton, y1: c.m.menton + 0.42 }), nomZone: 'acier', os1: 'head' },
      { nom: 'ornement', maillage: enTete(enUn(bandeau, crete)), aretes: 42, couleur: laitonPeint, nomZone: 'laiton', os1: 'head', ao: false },
      { nom: 'rivets', champ: O, maille: 0.004, triangles: 96, couleur: K.laitonClair, nomZone: 'laiton', os1: 'head', ao: false, contour: 0.4 },
    ], couvre: [S(garder(0, union(COQUE_CASQUE.gonfle(0.09), ellipsoide([0, 0.07, -0.08], [0.2, 0.08, 0.19])), plan([0, -1, 0], -0.045)))] };
  },
};

// ───────── Arme et bouclier (repère de l'os : la lame file vers +z, le bouclier regarde +z) ─────────
function epee({ l = 0.72, w = 0.034, garde, manche: mz, pommeau, tMetal: [f, b, cl], tGarde, tManche, metalGarde = 'laiton' }) {
  const long = (s) => doux(s.z, 0, l * 0.8);
  return [
    { nom: 'lame', maillage: assembler(lameEpee({ l, w })), aretes: 12, couleur: (s) => mele(mele(b, f, long(s)), cl, 0.12), nomZone: 'lame', ao: false, zones: zonesDe(['lame2', (s) => mele(f, cl, 0.55 + 0.45 * long(s))], ['lame3', () => mele(b, f, 0.2)]) },
    { nom: 'garde', champ: union(garde, pommeau), maille: 0.0045, triangles: 170, couleur: tGarde, nomZone: metalGarde, ao: false },
    { nom: 'poignee', champ: mz, maille: 0.0045, triangles: 84, couleur: tManche, nomZone: 'cuir', ao: false },
  ];
}
const poigneeV = (r = 0.0155, l0 = -0.095, l1 = 0.042) => capsule([0, 0, l0], [0, 0, l1], r * 0.92, r).deplace((x, y, z) => 0.0022 * abs(sin((z + 0.3 * y) * 190)), 0.0025, 0.6);
const ARME = {
  linge: () => ({ p: [], couvre: [] }),
  depart() {
    const g = fondre(0.004, boite([0, 0, 0.05], [0.0105, 0.066, 0.0105], 0.006), boite([0, 0, 0.05], [0.014, 0.022, 0.014], 0.007)), p = ellipsoide([0, 0, -0.112], [0.019, 0.021, 0.02]), m = poigneeV();
    return { p: epee({ l: 0.64, w: 0.031, garde: g, pommeau: p, manche: m, metalGarde: 'acier2', tMetal: [0x8b9194, 0x5f5c58, 0xc9cdcb], tGarde: matiere(union(g, p), 0x5b5f66, 0x33363c, 0x9aa2aa, { y0: -1, y1: -0.5, h: 0.005 }), tManche: matiere(m, K.cuir, K.cuirSombre, K.cuirClair, { y0: -1, y1: -0.5, h: 0.003 }) }), couvre: [] };
  },
  cuir() {
    const g = fondre(0.005, tube([[0, -0.098, 0.074], [0, -0.05, 0.051], [0, 0, 0.047], [0, 0.05, 0.051], [0, 0.098, 0.074]], [0.0135, 0.0105, 0.0135, 0.0105, 0.0135], { aplat: 0.9 }), ellipsoide([0, 0, 0.05], [0.0175, 0.025, 0.0175])), p = fondre(0.004, revolution([[0, -0.0105], [0.022, -0.0105], [0.026, 0], [0.022, 0.0105], [0, 0.0105]], 0.002).tourne(0, 0, 90, [0, 0, 0]).bouge(0, 0, -0.118), boule([0, 0, -0.118], 0.0155)), m = poigneeV(0.0155, -0.1);
    return { p: epee({ l: 0.72, w: 0.0365, garde: g, pommeau: p, manche: m, tMetal: [0x9fadba, 0x66737f, 0xe9f0f4], tGarde: matiere(union(g, p), K.laiton, K.laitonSombre, K.laitonClair, { y0: -1, y1: -0.5, h: 0.005, force: 0.8 }), tManche: matiere(m, K.cuirFonce, 0x26150e, K.cuirFonceClair, { y0: -1, y1: -0.5, h: 0.003 }) }), couvre: [] };
  },
  plaques() {
    const g = fondre(0.004, boite([0, 0, 0.052], [0.0125, 0.052, 0.0125], 0.006), ...[1, -1].map((k) => ellipsoide([0, 0.094 * k, 0.062], [0.0125, 0.046, 0.019], [24 * k, 0, 0])), ellipsoide([0, 0, 0.056], [0.02, 0.027, 0.024])), p = fondre(0.003, boule([0, 0, -0.128], 0.0225), tore([0, 0, -0.109], 0.0135, 0.005, { axe: 'z' })), m = poigneeV(0.016, -0.105);
    return { p: epee({ l: 0.8, w: 0.041, garde: g, pommeau: p, manche: m, tMetal: [0xaab9c7, 0x6b7a8a, 0xf6fafc], tGarde: matiere(union(g, p), K.laiton, K.laitonSombre, K.laitonClair, { y0: -1, y1: -0.5, h: 0.005, force: 0.8 }), tManche: matiere(m, K.nuit, K.nuitSombre, K.nuitClair, { y0: -1, y1: -0.5, h: 0.003 }) }), couvre: [] };
  },
};
/** Hauteur d'un bouclier rond : bombé de b mètres au centre, en avant de la main. */
const dome = (R, b, z0 = 0.05) => (r) => z0 + b * (1 - (r / R) ** 2);
const prise = union(capsule([0, -0.07, 0.0], [0, 0.07, 0.0], 0.0145), ...[1, -1].map((k) => tube([[0, 0.07 * k, 0], [0, 0.085 * k, 0.022], [0, 0.09 * k, 0.05]], 0.011)));
const PRISE = { nom: 'prise', champ: prise, maille: 0.0052, triangles: 80, couleur: K.cuirSombre, nomZone: 'cuir', ao: false, contour: 0.4 };
/** Section du cercle de métal : arrondie dehors, plate dedans. */
const CERCLE = [[-0.012, 0.014], [0.007, 0.019], [0.018, 0.004], [0.011, -0.017], [-0.012, -0.013]];
const cercle = (R, z, n = 28) => tour(CERCLE.map(([e, h]) => [R + e, z + h]), n, { ferme: true });
/** Peinture usée : éclats de bois sur les bords, ombre en bas. */
const peintBouclier = (a, sombre, clair, R = 0.25) => (s) => { const v = bruit(s.x * 20, s.y * 20, 1), r = hypot(s.x, s.y); return mele(mele(a, clair, 0.08 + 0.22 * max(v, 0) + 0.2 * doux(s.y, -0.1, 0.22)), sombre, 0.35 * max(-v, 0) + 0.3 * doux(r, R * 0.7, R) + 0.25 * doux(s.y, 0, -0.3)); };
const boisDos = (s) => mele(K.bois, K.boisSombre, 0.45 + 0.35 * bruit(s.x * 50, s.y * 4, 2));
const tCercle = (fond, sombre, clair) => (s) => mele(mele(sombre, fond, doux(s.y, -0.3, 0.15)), clair, 0.55 * doux(s.nz, 0.35, 0.95) + 0.3 * doux(s.ny, 0.3, 1));
const BOUCLIER = {
  linge: () => ({ p: [], couvre: [] }),
  depart() {   // planches cerclées de cuir, bosse de fer
    const R = 0.225, h = dome(R, 0.032), X = [-0.215, -0.133, -0.045, 0.04, 0.125, 0.215], parties = [], bout = (x) => sqrt(max(0, 0.218 ** 2 - x * x));
    for (let i = 0; i < 5; i++) {   // chaque planche : quatre colonnes, une rainure de chaque côté
      const x0 = X[i], x1 = X[i + 1], g = 0.0035, C = [[x0, -0.008], [x0 + g, 0], [x1 - g, 0], [x1, -0.008]], pos = [], tri = [], n = 4;
      for (let j = 0; j <= n; j++) for (const [x, d] of C) { const y = bout(x) * (-1 + (2 * j) / n); pos.push([x, y, h(hypot(x, y)) + d + 0.003 * (i % 2)]); }
      for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { const a = j * 4 + k; tri.push(a, a + 1, a + 5, a, a + 5, a + 4); }
      parties.push([{ pos, tri }, 0]);
    }
    parties.push([tour([[0, h(0) - 0.02], [R * 0.55, h(R * 0.55) - 0.02], [R, h(R) - 0.012]], 20, { envers: true }), 1]);
    const bois = (s) => { let q = 0; while (q < 4 && s.x > X[q + 1]) q++; const b = bruit(q * 7.3, 2, 1), v = bruit(s.x * 60, s.y * 5 + q * 9, 3), bord = min(abs(s.x - X[q]), abs(s.x - X[q + 1])); return mele(mele(mele(K.bois, K.boisClair, 0.25 + 0.4 * b + 0.2 * v), K.boisSombre, 0.35 * doux(s.y, 0.05, -0.25)), K.boisSombre, 0.85 * doux(bord, 0.003, 0.0)); };
    const fer = tCercle(0x5f646c, 0x33363d, 0xa3abb3), rc = 0.19;
    return { p: [
      { nom: 'ecu', maillage: assembler(parties), aretes: 30, couleur: bois, nomZone: 'bois', ao: false, contour: 0, zones: zonesDe(['bois2', boisDos]) },
      { nom: 'cerclage', maillage: assembler([[cercle(R, h(R), 24)]]), couleur: tCercle(K.cuir, K.cuirSombre, K.cuirClair), nomZone: 'cuir', ao: false },
      { nom: 'bosse', maillage: assembler([[tour([[0, 0.118], [0.026, 0.113], [0.045, 0.1], [0.052, 0.088], [0.072, 0.0865], [0.074, 0.078]], 12)], [clous([[rc, 0.02], [-rc, -0.02], [0.03, rc], [-0.03, -rc], [0.14, 0.13], [-0.14, 0.13], [0.14, -0.13], [-0.14, -0.13]].map(([x, y]) => [x, y, h(hypot(x, y)) + 0.001])), 0]]), couleur: fer, nomZone: 'acier2', ao: false, contour: 0.4 },
      PRISE,
    ], couvre: [] };
  },
  cuir() {   // rond, peint rouge et crème, cerclé de fer, feuille de chêne
    const R = 0.245, h = dome(R, 0.047), P = (l, d = 0) => l.map((r) => [r, h(r) + d]), rouge = peintBouclier(K.brique, K.briqueSombre, K.briqueClair), creme = peintBouclier(K.lin, K.linSombre, K.linClair), rc = 0.208;
    return { p: [
      { nom: 'ecu', maillage: assembler([[tour(P([0, 0.09, 0.174]), 26), 1], [tour(P([0.174, 0.24]), 26), 0], [tour(P([0, 0.13, R], -0.02), 20, { envers: true }), 2]]), couleur: rouge, nomZone: 'peinture', ao: false, contour: 0, zones: zonesDe(['creme', creme], ['bois2', boisDos]) },
      { nom: 'embleme', maillage: assembler([[feuilleSur((x, y) => [x, y, h(hypot(x, y)) + 0.0035], 0.285, { nervure: 0.004 })]]), couleur: (s) => mele(rouge(s), K.briqueSombre, 0.5 * doux(abs(s.x), 0.006, 0)), nomZone: 'peinture', ao: false, contour: 0 },
      { nom: 'cerclage', maillage: assembler([[cercle(R, h(R))], [tour([[0.168, h(0.168)], [0.1725, h(0.172) + 0.0055], [0.177, h(0.177)]], 26)], [clous(Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * 2 * PI; return [cos(a) * rc, sin(a) * rc, h(rc) + 0.001]; }), 0.01, 0.0085)]]), couleur: tCercle(K.acier, K.acierSombre, K.acierClair), nomZone: 'acier', ao: false },
      PRISE,
    ], couvre: [] };
  },
  plaques() {   // écu long, acier et bleu nuit, arête au milieu
    const cont = courbe([[0, 0.27], [-0.12, 0.262], [-0.205, 0.232], [-0.216, 0.05], [-0.16, -0.16], [0, -0.335], [0.16, -0.16], [0.216, 0.05], [0.205, 0.232], [0.12, 0.262]], 3, true).map((p) => [p[0], p[1]]);
    const b = (x, y) => 0.108 - 1.15 * x * x - 0.18 * y * y + 0.016 * max(0, 1 - abs(x) / 0.05), bleu = peintBouclier(K.nuit, K.nuitSombre, K.nuitClair, 0.36), creme = peintBouclier(K.lin, K.linSombre, K.linClair, 0.36);
    return { p: [
      { nom: 'ecu', maillage: assembler([[voile(cont, [0, 0.42, 0.775], b), 0], [voile(cont, [0.775, 0.835], b), 1], [voile(cont, [0.835, 1], b), 0], [voile(cont, [0, 0.6, 1], (x, y) => b(x, y) - 0.022, true), 2]]), couleur: bleu, nomZone: 'peinture', ao: false, contour: 0, zones: zonesDe(['creme', creme], ['bois2', boisDos]) },
      { nom: 'embleme', maillage: assembler([[feuilleSur((x, y) => [x, y + 0.008, b(x, y + 0.008) + 0.0045], 0.3, { nervure: 0.002 })]]), couleur: (s) => mele(creme(s), K.linSombre, 0.5 * doux(abs(s.x), 0.006, 0)), nomZone: 'peinture', ao: false, contour: 0 },
      { nom: 'cerclage', maillage: assembler([[boudin(cont.map(([x, y]) => [x, y, b(x, y)]), CERCLE)]]), couleur: tCercle(K.acier, K.acierSombre, K.acierClair), nomZone: 'acier', ao: false },
      PRISE,
    ], couvre: [] };
  },
};

export const EMPLACEMENTS = { tete: TETE, cou: COU, epaules: EPAULES, dos: DOS, torse: TORSE, mains: MAINS, taille: TAILLE, jambes: JAMBES, pieds: PIEDS, arme: ARME, bouclier: BOUCLIER };
export const TENUES = ['linge', 'depart', 'cuir', 'plaques'];
/** Un morceau d'équipement (volumes seulement, rien n'est encore maillé). Pour les mains : cote (1 gauche, −1 droite) et pose. */
export const morceau = (emplacement, tenue, genre, cote_ = 1, pose = 'ouverte') => une([emplacement, tenue, genre, cote_, pose].join('/'), () => {
  const f = EMPLACEMENTS[emplacement][tenue];
  if (!f) throw new Error(`${emplacement} : pas de tenue « ${tenue} »`);
  return f(corpsDe(genre), cote_, pose);
});
export { versTete, volumeMain, pres, rad };
