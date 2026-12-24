// Toutes les pièces à fabriquer pour la race humaine : { 'homme/tete/franc': () => pièce, … }. Une pièce n'est calculée que si on la demande.
import { fabriquer, fondre, champ } from '../../src/render/sculpt.js';
import { corpsDe, squeletteDe, aLaTete } from './corps.js';
import { COIFFURES, BARBES, pieceCheveux, pieceBarbe, basBarbe } from './cheveux.js';
import { VISAGES, piecesVisage, piecesYeux, tete, codePeau } from './visage.js';
import { TENUES, BUDGETS } from './tenues.js';
import { EPEES, BOUCLIERS, COIFFES } from './armes.js';
import { coudre, couvrant, reperes, manchon, joindre } from './couture.js';
import { mailleMain, poidsMain } from './mains.js';

const garde = new Map();
export const une = (cle, f) => { if (!garde.has(cle)) garde.set(cle, f()); return garde.get(cle); };
/** Corps, squelette et pièce de référence (celle qui donne les poids d'os à tous les habits). */
export const base = (g) => une(`base ${g}`, () => {
  const c = corpsDe(g), s = squeletteDe(g);
  const b = { ...c, ...s, genre: g };
  Object.defineProperty(b, 'ref', { get: () => une(`ref ${g}`, () => fabriquer({ nom: 'ref', champ: fondre(0.03, c.habillable, aLaTete(c.M, tete('franc', g).masse)), maille: 0.01, triangles: 7000, symetrie: true, ao: false, poids: { os: s.os } })) });
  b.visages = new Proxy({}, { get: (_, nom) => une(`visage ${g} ${nom}`, () => piecesVisage(nom, g, b, { masques: { ...masques(g, ['torse', 'cou']), ...(g === 'homme' && Object.fromEntries(BARBES.map((n) => [`barbe/${n}`, aLaTete(c.M, basBarbe(n, tete(nom, g)))]))) } })) });
  return b;
});
const parties = (g, id) => une(`def ${g} ${id}`, () => TENUES[id](base(g)));
/** Volumes des habits de ces emplacements : { 'torse/cuir': [volumes], … }. */
function masques(g, places) {
  const r = {};
  for (const id in TENUES) if (places.includes(id.split('/')[0])) { const v = parties(g, id).map(couvrant).filter(Boolean); if (v.length) r[id] = v; }
  return r;
}
const budget = (id) => { const [p, t] = id.split('/'); return BUDGETS[t][p]; };
/** Qui peut cacher quoi, d'un emplacement à l'autre. */
const DESSUS = { torse: ['mains', 'cou', 'dos'], jambes: ['pieds', 'torse'], mains: [], pieds: [], cou: [], taille: [], epaules: [], dos: [] };

export const PIECES = {};
for (const g of ['homme', 'femme']) {
  // peau visible : avant-bras et mains, mollets et pieds
  const peau = (nom, region, o) => () => {
    const c = base(g), M = c.M, p = fabriquer({ nom, champ: c.corps, symetrie: true, ao: c.corps, portee: 0.03, ombre: 0, nomZone: 'peau', couleur: codePeau(c.corps, (s) => o.rose(s, M)), poids: { de: c.ref }, maille: o.maille, triangles: o.triangles, importance: o.importance && o.importance(M), marge: 0, caches: [region(c)], masques: masques(g, o.places) });
    if (!o.main) return p;
    // la main : dessinée à part, cachée d'un bloc par les gants
    const m = mailleMain(c, { fin: g === 'homme' ? 1 : 0.92 }), L = M.bras + M.avant, q = fabriquer({ nom, maillage: m, symetrie: true, ao: c.corps, portee: 0.03, ombre: 0, nomZone: 'peau', contour: (s) => (((Math.abs(s.x) - M.epaule[0]) - (s.y - M.epaule[1])) * Math.SQRT1_2 > L ? 1 : 0.1), couleur: codePeau(c.corps, (s) => o.rose(s, M)), poids: { de: c.ref } });
    poidsMain(q, m); q.masques = {}; for (const id of ['mains/cuir', 'mains/plaques']) q.masques[id] = new Uint8Array(q.tri.length / 3).fill(1);
    return joindre(nom, [p, q]);
  };
  const horsDe = (v) => champ((x, y, z) => -v.d(x, y, z));
  PIECES[`${g}/bras`] = peau('bras', (c) => { const r = reperes(c); return horsDe(manchon(c.M, r.T * 0.62, r.L - 0.004)); }, { maille: 0.0046, triangles: 340, main: true, places: ['torse', 'mains'], rose: (s, M) => { const t = ((Math.abs(s.x) - M.epaule[0]) - (s.y - M.epaule[1])) * Math.SQRT1_2 - M.bras - M.avant; return [t > 0.07 ? 0.35 : t > -0.02 ? 0.12 : 0, 0.1]; } });
  PIECES[`${g}/jambes`] = peau('jambes', (c) => { const r = reperes(c); return champ((x, y) => r.yG + 0.02 - y); }, { maille: 0.0046, triangles: 900, places: ['jambes', 'pieds'], rose: (s) => [s.y < 0.03 ? 0.4 : 0.05, 0.08] });
  for (const v in VISAGES) {
    const yeux = () => une(`yeux ${g} ${v}`, () => piecesYeux(v, g, base(g)));
    PIECES[`${g}/tete/${v}`] = () => base(g).visages[v].tete;
    for (const q of ['yeux', 'cils', 'sourcils']) PIECES[`${g}/${q}/${v}`] = () => yeux()[q];
    if (g === 'homme') for (const b of BARBES) PIECES[`${g}/barbe/${b}/${v}`] = () => pieceBarbe(b, v, base(g));
  }
  for (const c in COIFFURES) PIECES[`${g}/cheveux/${c}`] = () => pieceCheveux(c, g);
  for (const id in TENUES) PIECES[`${g}/${id}`] = () => coudre(id, parties(g, id), base(g), { masques: masques(g, DESSUS[id.split('/')[0]]), budget: budget(id) });
  // objets tenus : dessinés à l'origine, puis placés sur leur os (dans la main au repos) ; coiffes sur la tête
  const pose = (os, angle, liste, b) => () => { const c = base(g), o = c.place(os), k = g === 'homme' ? 1 : 0.94, pl = (v) => v.echelle(k, [0, 0, 0]).tourne(0, 0, angle, [0, 0, 0]).bouge(...o); return coudre(os, liste().map((p) => placer(p, pl, o, angle, k, os)), c, { budget: b }); };
  for (const n in EPEES) PIECES[`${g}/arme/${n}`] = pose('sword', -45, EPEES[n], BUDGETS[n].arme);
  for (const n in BOUCLIERS) PIECES[`${g}/bouclier/${n}`] = pose('shield', 45, BOUCLIERS[n], BUDGETS[n].bouclier);
  for (const n in COIFFES) PIECES[`${g}/coiffe/${n}`] = () => { const c = base(g), M = c.M; return coudre('coiffe', COIFFES[n]().map((p) => placer(p, (v) => aLaTete(M, v), [0, M.yeux, M.zTete], 0, M.tete, 'head')), c, { budget: BUDGETS[n].tete }); };
}
/** Déplace une partie : son volume, ses zones, ses couleurs (qui lisent la position d'origine) et son maillage. */
function placer(p, pl, o, angle, k, os) {
  const a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), local = (q) => { const x = (q.x - o[0]) / k, y = (q.y - o[1]) / k, z = (q.z - o[2]) / k; return Object.assign(Object.create(q), { x: x * c + y * s, y: -x * s + y * c, z }); };
  const coul = (f) => (typeof f === 'function' ? (q) => f(local(q)) : f), r = { ...p, seul: os, couleur: coul(p.couleur), symetrie: os === 'head' && p.symetrie };   // un objet tenu n'est plus au milieu : pas de miroir
  if (p.champ) r.champ = pl(p.champ);
  if (p.maille) r.maille = p.maille * k;
  if (p.maillage) { const m = p.maillage, pos = new Float32Array(m.pos.length), nor = new Float32Array(m.pos.length); for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [m.pos[i] * k, m.pos[i + 1] * k, m.pos[i + 2] * k]; pos[i] = x * c - y * s + o[0]; pos[i + 1] = x * s + y * c + o[1]; pos[i + 2] = z + o[2]; nor[i] = m.nor[i] * c - m.nor[i + 1] * s; nor[i + 1] = m.nor[i] * s + m.nor[i + 1] * c; nor[i + 2] = m.nor[i + 2]; } r.maillage = { ...m, pos, nor }; }
  if (p.zones) r.zones = p.zones.map((z) => ({ ...z, champ: pl(z.champ), couleur: coul(z.couleur) }));
  return r;
}
