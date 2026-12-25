// Forêt de Chênebrume : renard et cerf blêmis. (Le loup et Croc-Gris sont dessinés par src/render/wolf.js.)
import { V, C, mix, doux, clamp, hasard, bruit, tube, pointe, meche, ruban, champi, yeux, decalque } from '../formes.mjs';

const PIEDS = ['FFL', 'FFR', 'FFBL', 'FFBR'];
/** La Blême vide les couleurs par les extrémités : pattes, museau, bout de queue deviennent crayeux. */
export const CRAIE = 0xb9c6cc;

/**
 * Fourrure : des mèches couchées sur la peau, de la couleur du corps à la racine, éclairées comme lui.
 * liste : { o: [x, y, z] d'où part le rayon, d: vers la peau, v: sens de la mèche, l: longueur, w: largeur, h: écart de la pointe, c: couleur de la pointe, n: copies le long de `pas` }
 */
export function pelage(m, liste, { cotes = [1, -1], epais = 0.12, doux: k = 0.8, trait = 0 } = {}) {
  const r = hasard(liste.length);
  for (const q of liste) for (let i = 0; i < (q.n || 1); i++) for (const s of cotes) {
    const o = q.o.map((x, a) => x + (q.pas ? q.pas[a] * i : 0)), axe = Math.abs(o[0]) < 1e-4 && Math.abs(q.v[0]) < 1e-4; if (s < 0 && axe) continue;
    const t = m.touche(V(o[0] * s, o[1], o[2]), V(q.d[0] * s, q.d[1], q.d[2])); if (!t) continue;
    const l = q.l * r(0.88, 1.12), w = q.w * r(0.9, 1.1), f = meche(t.p, t.n, V((q.v[0] + r(-0.08, 0.08)) * s, q.v[1], q.v[2]), l, w, w * epais, q.h), racine = q.r !== undefined ? C(q.r) : m.teinteDe(t);
    m.ajoute(f, { poids: t.poids, couleur: (p, j) => mix(racine, q.c, doux(0.25, 1, f.t[j]) * (q.k ?? 0.85)), pli: 60, trait: q.trait ?? trait, doux: q.doux ?? k, normale: t.n });
  }
}

const ROUX = { dos: 0x35231f, flanc: 0x623c2d, ventre: 0xa9a9a3, patte: 0x231f24, craie: CRAIE, bout: 0xc4d2d8, truffe: 0x15131a };

export const renard = {
  source: 'fox', hauteur: 0.86, repos: ['Idle', 0], pieds: PIEDS, ancre: ['Torso', 'Torso2'], fige: /^Ear[34]|Tail[8]|BackShoulder/, pli: 55, creux: 0x2c2a40,
  clips: {
    repos: { src: 'Idle', boucle: true }, flaire: { src: 'Eating', boucle: true }, marche: { src: 'Walk', boucle: true }, course: { src: 'Gallop', boucle: true },
    bond: { src: 'Gallop_Jump', arme: 0.28, frappe: 0.8 }, attaque: { src: 'Attack', arme: 0.17, frappe: 0.5 }, mort: { src: 'Death' },
  },
  peins(m, s, p) {
    const bas = doux(0.36, 0.1, p.y), dos = doux(0.56, 0.7, p.y + 0.02 * bruit(p, 14)), K = ROUX;
    if (s === 'Black') return C(K.truffe);
    if (s === 'Grey') return mix(K.patte, K.craie, p.z > 0.4 ? 0.12 : doux(0.16, 0.02, p.y) * 0.85);   // pattes : noires, puis crayeuses
    if (s === 'Main_Light') return p.z < -0.6 ? mix(K.bout, 0xe6f2f6, 0.4) : mix(K.ventre, K.craie, 0.5);
    return mix(mix(K.flanc, K.dos, dos), K.patte, bas).lerp(C(K.craie), doux(0.62, 0.86, p.z) * 0.35 + doux(-0.5, -0.8, p.z) * 0.2);
  },
  fabrique(m) {
    // plus maigre et plus long de museau ; la queue enfle : c'est elle qu'on voit de loin
    m.deforme((p, part) => { const q = part(/^Tail[3-7]/); if (q > 0) { const c = V(0, p.y, p.z); p.x += (p.x) * 0.55 * q; p.y += (p.y - (0.40 - 0.05 * doux(-0.4, -0.8, p.z))) * 0.45 * q; } const t = part(/^(Back|Torso)$/); p.x *= 1 - 0.14 * t; if (part(/^Head/) > 0.5) { p.x *= 1 - 0.22 * doux(0.68, 0.86, p.z); } if (part(/^Ear/) > 0.3) p.y += 0.05 * doux(0.68, 0.8, p.y); });
    m.retire((c, s) => s === 'Black' && c.z < 0.8);
    const K = ROUX, D = [0, -1, 0], G = [-1, 0, 0], nuit = 0x1d171a;
    yeux(m, { c: [0.1, 0.705, 0.775], d: [0.62, 0.34, 0.7], l: 0.034, h: 0.027, pente: 0.5, coupe: 0.45, peau: 0x2c1c1b, avant: 0.03 });
    pelage(m, [
      // joues et poitrail
      { o: [0.3, 0.615, 0.685], d: G, v: [0.45, -0.2, -1], l: 0.12, w: 0.06, h: 0.03, c: K.craie }, { o: [0.3, 0.585, 0.67], d: G, v: [0.4, -0.55, -1], l: 0.12, w: 0.06, h: 0.028, c: K.craie }, { o: [0.05, 0.3, 0.6], d: [0, 1, 0], v: [0.3, -0.7, -1], l: 0.1, w: 0.055, h: 0.03, c: K.craie },
      { o: [0.035, 0.3, 0.5], d: [0, 1, 0], v: [0.1, -1, -0.6], l: 0.12, w: 0.07, h: 0.04, c: K.craie, n: 3, pas: [0.006, 0, -0.05] },
      // échine : couchée, un peu hérissée au garrot
      { o: [0, 1, 0.45], d: D, v: [0, 0, -1], l: 0.15, w: 0.075, h: 0.035, c: nuit, n: 6, pas: [0, 0, -0.095], trait: 0.45 }, { o: [0.045, 1, 0.41], d: D, v: [0.25, 0, -1], l: 0.15, w: 0.075, h: 0.025, c: nuit, n: 6, pas: [0, 0, -0.095] },
      // flancs, ventre
      { o: [0.3, 0.46, 0.2], d: G, v: [0, -0.35, -1], l: 0.13, w: 0.075, h: 0.012, c: K.ventre, k: 0.5, n: 3, pas: [0, 0.012, -0.1] },
      // queue touffue
      { o: [0.03, 0.9, -0.42], d: D, v: [0.1, 0, -1], l: 0.17, w: 0.085, h: 0.05, c: nuit, n: 4, pas: [0.002, 0, -0.09], trait: 0.45 }, { o: [0.4, 0.44, -0.47], d: G, v: [0.35, -0.15, -1], l: 0.17, w: 0.09, h: 0.05, c: K.dos, n: 4, pas: [0, -0.012, -0.09] },
      { o: [0.04, 0.1, -0.5], d: [0, 1, 0], v: [0.15, -0.3, -1], l: 0.15, w: 0.085, h: 0.045, c: K.ventre, n: 4, pas: [0, 0, -0.085], trait: 0.45 },
    ]);
  },
};

const CERF = { dos: 0x26211f, flanc: 0x4c3f36, ventre: 0x7d786e, col: 0x2f2826, patte: 0x2c2625, craie: CRAIE, bois: 0x2a2321, boisBout: 0xc9d6da, sabot: 0x16151a };

const ANIMS_CERF = {
  repos: { src: 'Idle', boucle: true }, menace: { src: 'Idle_Headlow', boucle: true }, marche: { src: 'Walk', boucle: true }, course: { src: 'Gallop', boucle: true },
  attaque: { src: 'Attack_Headbutt', arme: 0.33, frappe: 0.62 }, mort: { src: 'Death' },
};
const corpsCerf = {
  source: 'stag', hauteur: 2.35, repos: ['Idle', 0], pieds: PIEDS, ancre: ['Torso', 'Torso2'], fige: /^Tail3|BackShoulder/, pli: { 'Material.001': 50, autre: 60 }, creux: 0x2a2a42,
  oublie: ['Material.011'],
};
/** Repères du cerf : la tête, le garrot, la croupe. */
function cerfCommun(m, K) {
  // encolure forte, corps creusé, bois plus larges : la silhouette d'un vieux mâle
  m.deforme((p, part) => {
    const c = part(/^Neck[12]|Torso3/); if (c > 0) p.x *= 1 + 0.16 * c;
    p.x *= 1 - 0.12 * part(/^(Back|Torso)$/);
  });
  const h = m.P('Head');
  yeux(m, { c: [0.16, h.y + 0.055, h.z + 0.145], d: [0.86, 0.22, 0.46], l: 0.062, h: 0.05, pente: 0.3, coupe: 0.35, peau: K.col, avant: 0.06, ecart: 0.009 });
}

/** Crinière d'encolure et échine du cerf. */
const criniere = (sombre, clair) => {
  const L = [], G = [-1, 0, 0];
  for (let i = 0; i < 6; i++) { const y = 1.56 - i * 0.082, z = 0.68 - i * 0.05 + (i < 2 ? 0 : 0.02), l = 0.24 + 0.03 * Math.min(i, 4); L.push({ o: [i % 2 ? 0.045 : 0, y, z + 0.6], d: [0, 0, -1], v: [i % 2 ? 0.1 : 0, -1, -0.05], l, w: 0.13, h: 0.05, c: clair, k: 0.7, trait: i > 3 ? 0.5 : 0 }, { o: [0.09, y + 0.03, z + 0.55], d: [-0.12, 0, -1], v: [0.12, -1, -0.12], l, w: 0.13, h: 0.045, c: clair, k: 0.55 }, { o: [0.6, y + 0.03, z - 0.1], d: G, v: [0.05, -1, -0.3], l: l * 0.95, w: 0.13, h: 0.04, c: clair, k: 0.35 }); if (i < 3) L.push({ o: [0.6, y, z - 0.22], d: G, v: [0.05, -1, -0.45], l: l * 0.95, w: 0.13, h: 0.035, c: clair, k: 0.2 }); }
  L.push({ o: [0, 2, 0.46], d: [0, -1, 0], v: [0, 0.05, -1], l: 0.2, w: 0.1, h: 0.05, c: sombre, n: 7, pas: [0, 0, -0.12], trait: 0.5 }, { o: [0.06, 2, 0.4], d: [0, -1, 0], v: [0.3, 0, -1], l: 0.2, w: 0.11, h: 0.03, c: sombre, n: 6, pas: [0, 0, -0.12] });
  return L;
};

export const cerf = {
  ...corpsCerf, clips: ANIMS_CERF,
  peins(m, s, p, n) {
    const K = CERF, h = m.P('Head');
    if (s === 'Material.001') { if (p.y < 0.3) return C(K.sabot); if (p.z > h.z + 0.24 && p.y < h.y + 0.2) return C(0x17171d); return mix(K.bois, K.boisBout, doux(0.35, 0.72, Math.abs(p.x)) * 0.5 + doux(h.y + 0.35, h.y + 0.75, p.y) * 0.7); }
    if (s === 'Material.010') return C(0x191519);
    let c = mix(K.flanc, K.dos, doux(1.12, 1.32, p.y + 0.05 * bruit(p, 6)));
    c = c.lerp(C(K.ventre), doux(0.95, 0.8, p.y) * doux(0.62, 0.75, p.y) * doux(0.2, -0.3, n.y));
    if (p.z > h.z - 0.5) c = mix(K.col, c, 0.25).lerp(C(K.craie), doux(h.z + 0.16, h.z + 0.36, p.z) * 0.75);
    return c.lerp(C(K.patte), doux(0.72, 0.5, p.y)).lerp(C(K.craie), doux(0.42, 0.12, p.y) * 0.75);
  },
  fabrique(m) {
    m.allege(860, /Material.001/, 0.03); m.allege(1560, /^(?!Material.001)/, 0.05); const K = CERF, h = m.P('Head'); cerfCommun(m, K);
    // crinière de l'encolure : longues mèches sombres
    pelage(m, criniere(K.dos, 0x6d6156));
    // lichen et lianes pendus aux bois, trois petits champignons sur l'encolure : il dort debout depuis trop longtemps
    const r = hasard(4);
    for (let i = 0, k = 0; i < 90 && k < 13; i++) {
      const q = m.touche(V(r(0.2, 0.62) * (i % 2 ? 1 : -1), 1.8, r(0.2, 0.85)), V(0, 1, 0)); if (!q || q.sorte !== 'Material.001') continue; k++;
      const l = r(0.12, 0.36), pts = [0, 0.33, 0.66, 1].map((t) => q.p.clone().add(V(r(-0.03, 0.03) * t, 0.012 - l * t, r(-0.05, 0.02) * t))), f = ruban(pts, [0.02, 0.034, 0.03, 0.01], V(r(-0.6, 0.6), 0, 1).normalize(), 0.005);
      m.ajoute(f, { poids: q.poids, couleur: (p, j) => mix(0x3d4a3a, 0x8b9d88, f.t[j]), pli: 40, trait: 0.5 });
    }
  },
};

const GIVRE = { dos: 0xc3d6e4, flanc: 0x748ca8, ventre: 0x4f6480, col: 0x5f7793, patte: 0x3c4c64, craie: 0xe6f3fa, glace: 0x5fb2dc, glaceBout: 0xe4fbff, sabot: 0x25303f };
export const cerf_givre = {
  ...corpsCerf, hauteur: 2.35, clipsDe: 'cerf', clips: ANIMS_CERF, creux: 0x2b3f63,
  peins(m, s, p, n) {
    const K = GIVRE, h = m.P('Head');
    if (s === 'Material.001') { if (p.y < 0.3) return C(K.sabot); if (p.z > h.z + 0.24 && p.y < h.y + 0.2) return C(0x17171d); return mix(K.glace, K.glaceBout, doux(h.y + 0.1, h.y + 0.7, p.y) * 0.8 + doux(0.2, 0.7, Math.abs(p.x)) * 0.3); }
    if (s === 'Material.010') return C(0x1c2633);
    let c = mix(K.flanc, K.dos, doux(0.1, 0.75, n.y + 0.15 * bruit(p, 7)) * doux(0.7, 0.95, p.y));
    c = c.lerp(C(K.ventre), doux(0.95, 0.8, p.y) * doux(0.62, 0.75, p.y));
    if (p.z > h.z - 0.5) c = c.lerp(C(K.col), 0.45).lerp(C(K.craie), doux(h.z + 0.14, h.z + 0.34, p.z) * 0.9);
    return c.lerp(C(K.patte), doux(0.75, 0.45, p.y)).lerp(C(K.craie), doux(0.32, 0.1, p.y) * 0.8);
  },
  lueur: { 'Material.001': (p) => (p.y > 1.6 ? 0.28 : 0) },   // bois de glace : un peu de lumière dedans
  fabrique(m) {
    m.allege(700, /Material.001/, 0.05); m.allege(1280, /^(?!Material.001)/, 0.08); const K = GIVRE, h = m.P('Head'); cerfCommun(m, K);
    pelage(m, criniere(K.flanc, 0xf2fbff));
    // aiguilles de glace : sur les bois, l'échine, sous le ventre et le menton
    const r = hasard(9), glace = (p) => mix(K.glace, K.glaceBout, 0.35 + 0.5 * bruit(p, 9));
    for (let i = 0; i < 12; i++) { const x = r(0.15, 0.85) * (i % 2 ? 1 : -1), z = r(0.2, 0.9), q = m.touche(V(x, 3.2, z), V(0, -1, 0)); if (q && q.p.y > 1.85) m.ajoute(pointe(q.p, V(x * 0.3, 1, r(-0.3, 0.3)), r(0.12, 0.26), 0.028, { seg: 4 }), { poids: q.poids, couleur: glace, lueur: 0.4, pli: 5, trait: 0.5 }); }
    for (const [z, l] of [[0.34, 0.3], [0.2, 0.38], [0.04, 0.34], [-0.14, 0.3], [-0.34, 0.24], [-0.56, 0.18]]) for (const x of [-0.06, 0.07]) { const q = m.touche(V(x, 2.4, z + x), V(0, -1, 0)); if (q) m.ajoute(pointe(q.p, V(x * 3, 1, -0.75), l * r(0.7, 1), 0.05, { seg: 4 }), { poids: q.poids, couleur: glace, lueur: 0.25, pli: 5, trait: 0.7 }); }
    for (let i = 0; i < 9; i++) { const z = -0.62 + i * 0.13, x = r(-0.12, 0.12), q = m.touche(V(x, 0.2, z), V(0, 1, 0)); if (q && q.p.y < 1.2) m.ajoute(pointe(q.p.addScaledVector(V(0, 1, 0), 0.02), V(0, -1, 0), r(0.1, 0.24), 0.026, { seg: 4 }), { poids: q.poids, couleur: glace, lueur: 0.25, pli: 5, trait: 0.5 }); }
    for (const [x, z, l] of [[0, 0.2, 0.2], [0.03, 0.13, 0.15], [-0.035, 0.1, 0.17]]) { const q = m.touche(V(x, h.y - 0.6, h.z + z), V(0, 1, 0)); if (q) m.ajoute(pointe(q.p, V(0, -1, 0), l, 0.022, { seg: 4 }), { poids: q.poids, couleur: glace, lueur: 0.25, pli: 5, trait: 0.5 }); }
  },
};
