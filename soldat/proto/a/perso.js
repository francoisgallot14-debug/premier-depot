// Création d'un personnage humain, style « Conte » : createPerso({...}) choisit les pièces, les teint et les monte sur un squelette.
// Les pièces sont longues à sculpter (≈ 1 s chacune) : proto/a/cuire.mjs les prépare dans pieces.json, et chargerPieces() les lit.
// Une pièce absente de ce fichier est sculptée sur place : tout marche aussi sans préparation, en plus lent.
import * as THREE from 'three';
import { fabriquer, union, creerPersonnage, serialiser, lire, porter, champ, garder, plan, fondre, enTexte, depuisTexte, compresser, decompresser } from '../../src/render/sculpt.js';
import { corpsDe, referenceDe, osDe, PIVOT_TETE } from './corps.js';
import { pieceTete, pieceYeux, pieceSourcils, versTete, surCorps, VISAGES, FORMES_YEUX } from './visage.js';
import { pieceCheveux, pieceBarbe, volumeBarbe, sousCheveux, NOMS_COIFFURES } from './cheveux.js';
import { morceau, sousJupe, sousManchette, brasEntier, poidsCape, osCape, EMPLACEMENTS, TENUES } from './tenues.js';
import { dansOs, placerSurOs, poidsFonction, versOs } from './outils.js';
import { teindre, PEAUX, CHEVEUX, YEUX } from './teintes.js';
import { habiller } from './matiere.js';
import { POSES, appliquerPose } from './poses.js';

/** Tout ce que le joueur peut choisir. */
export const CHOIX = {
  genre: ['homme', 'femme'], peau: Object.keys(PEAUX), visage: Object.keys(VISAGES), cheveux: NOMS_COIFFURES, couleurCheveux: Object.keys(CHEVEUX),
  barbe: [null, 'courte', 'longue'], yeux: Object.keys(FORMES_YEUX), couleurYeux: Object.keys(YEUX), tenue: TENUES, pose: Object.keys(POSES),
};

// ───────── Sculpture d'une pièce, d'après son nom ─────────
const POSITION = { arme: { seul: 'sword' }, bouclier: { seul: 'shield' }, tete: { seul: 'head' } };
/** Ce qui peut cacher une pièce, par emplacement : { 'torse/cuir': volume… }. */
function masquesDe(emplacements, genre, extra = [], jambes = false) {
  const m = {};
  for (const e of emplacements) for (const t of TENUES) { const M = morceau(e, t, genre), v = jambes && M.jupe ? [...M.couvre.map((h) => h.couvre?.(0.018) ?? h), sousJupe(corpsDe(genre), M.jupe)] : M.couvre; if (v.length) m[`${e}/${t}`] = v.length > 1 ? union(...v) : v[0]; }
  for (const [n, v] of extra) if (v.length) m[n] = union(...v);
  return m;
}
/** Retire l'influence des bras : entière sous la hauteur y0, intacte au-dessus de y1. Les manches ne sont pas touchées. */
function sansBras(p, y0, y1) {
  const { pos, sw, si } = p, bras = p.os.map((n) => /^(arm|fore|hand)/.test(n)), dos = p.os.indexOf('spine');
  for (let v = 0; v < pos.length / 3; v++) {
    const y = pos[v * 3 + 1], h = Math.hypot(pos[v * 3], pos[v * 3 + 2]), garde = Math.max(0, Math.min(1, Math.max((y - y0) / (y1 - y0), (h - 0.235) / 0.03)));
    if (garde >= 1) continue;
    let ote = 0, reste = 0;
    for (let k = v * 4; k < v * 4 + 4; k++) if (bras[si[k]]) { ote += sw[k] * (1 - garde); sw[k] *= garde; } else reste += sw[k];
    if (!ote) continue;
    if (reste > 1e-3) { const f = (reste + ote) / reste; for (let k = v * 4; k < v * 4 + 4; k++) if (!bras[si[k]]) sw[k] *= f; }
    else for (let k = v * 4; k < v * 4 + 4; k++) if (!sw[k]) { si[k] = dos; sw[k] = ote; break; }
  }
}
/** Une pièce d'équipement : ses réglages (tenues.js) complétés par ses poids d'os, ses ombres et ses masques. */
function pieceEquipement(o, e, t, genre) {
  if (o.prete) { const p = o.prete(); if (o.cape) poidsFonction(p, ['chest', ...osCape], poidsCape(corpsDe(genre))); return p; }   // mèches et rouleaux déjà maillés
  const c = corpsDe(genre), { cape, epaule, os1, os: _os, cache, lisse, si, ...r } = o, q = { contour: null, finesse: { tissu: 0.012, cuir: 0.008, cuir2: 0.008, acier: 0.0055 }[r.nomZone], ...r };
  void _os; void cache;
  if (q.caches) q.caches = q.caches.map((v) => (v.couvre ? v : v.gonfle(-0.006)));   // un tissu simplifié peut frôler la peau : on ne le troue pas
  q.poids = os1 ? { seul: os1 } : POSITION[e] || { de: referenceDe(genre), lisse: lisse ?? 0.008 };
  if (e === 'torse' || e === 'jambes') q.masques = e === 'jambes' ? masquesDe(['torse', 'pieds'], genre, [], true) : masquesDe(['cou'], genre, ['cuir', 'plaques'].map((g) => [`mains/${g}`, [sousManchette(c)]]));
  if (o.nom === 'sangle') q.masques = masquesDe(['dos'], genre);
  if (q.ao !== false) { const volumes = e === 'tete' ? [o.champ] : [c.sansMains, o.champ]; q.ao = union(...volumes); q.portee = q.portee ?? 0.07; }
  const p = fabriquer({ ombre: 0.42, teinteOmbre: 0x6e5560, ...q });
  if (si) p.masques = { ...p.masques, [si === 'ras' ? 'volume' : 'ras']: new Uint8Array(p.tri.length / 3).fill(1) };   // deux tailles d'un même objet : une seule se montre
  // en pose de repos, les bras passent tout près de la taille : ce qui tient au bassin ne doit pas les suivre
  if (e === 'taille' || e === 'jambes') sansBras(p, 9, 10);
  if (e === 'torse') sansBras(p, c.m.colonne + 0.03, c.m.colonne + 0.13);
  if (cape) poidsFonction(p, ['chest', ...osCape], poidsCape(c));
  if (epaule) {   // suit surtout le bras, un peu le buste
    poidsFonction(p, ['chest', 'armL', 'armR'], (x, y, z) => { const s = c.S.armL, l = versOs(s, [Math.abs(x), y, z]), k = Math.max(0, Math.min(1, 0.42 - l[1] * 5)); return { chest: 1 - k * 0.8, [x > 0 ? 'armL' : 'armR']: k * 0.8 }; });
  }
  return p;
}
/** Sculpte la ou les pièces d'un nom : 'tete/franc/homme/vifs', 'cheveux/courte/femme', 'torse/cuir/homme', 'mains/cuir/femme/G/poing'… */
export function sculpter(cle) {
  const [e, a, b, d, f] = cle.split('/');
  if (e === 'visage') return [pieceTete(a, b, { yeux: d, masques: { ...masquesDe(['torse', 'cou'], b), cheveux: sousCheveux(b), ...(b === 'homme' ? { 'barbe/courte': surCorps(b, volumeBarbe('courte', a).barbe), 'barbe/longue': surCorps(b, volumeBarbe('longue', a).barbe) } : {}) } }), ...pieceYeux(a, b, { yeux: d }), pieceSourcils(a, b)];
  if (e === 'cheveux') return pieceCheveux(a, b, { casque: union(...morceau('tete', 'plaques', b).couvre), calotte: union(...morceau('tete', 'depart', b).couvre) });
  if (e === 'barbe') return pieceBarbe(a, b);
  if (e === 'bras') {   // peau du bras : bras/genre/G|D/pose
    const c = corpsDe(a), k = b === 'G' ? 1 : -1, V = brasEntier(c, k, d), g = (v) => (k > 0 ? v : v.reflet());
    const extra = ['depart', 'cuir', 'plaques'].map((t) => [`mains/${t}`, morceau('mains', t, a, k, d).couvre]);
    return [fabriquer({ nom: 'bras', champ: garder(0, V, g(dansOs(c.S.armL, plan([0, 1, 0], -0.06)))), maille: 0.0045, triangles: 830, finesse: 0.0022, ao: union(V, c.torse), portee: 0.035, ombre: 0, nomZone: 'peau', importance: (x, y, z) => (versOs(c.S.handL, [Math.abs(x), y, z])[1] < 0.01 ? 3 : 0.5),
      couleur: (s) => { const q = versOs(c.S.handL, [s.x * k, s.y, s.z])[1]; return [Math.min(1, 0.14 + 0.3 * (1 - s.ao) + 0.22 * Math.max(0, -q * 9)), 0.75 * (1 - s.ao), 0.16 * Math.max(0, s.ny)]; }, poids: { de: referenceDe(a) }, masques: { ...masquesDe(['torse'], a), ...Object.fromEntries(extra.map(([n, v]) => [n, union(...v)])) } })];
  }
  if (e === 'jambe') {   // peau des jambes et pieds nus
    const c = corpsDe(a), V = c.sansMains, h = c.m.hanches - 0.12;
    return [fabriquer({ nom: 'jambesNues', champ: garder(0, V, plan([0, 1, 0], h)), maille: 0.006, triangles: 1300, symetrie: true, portee: 0.04, ombre: 0, nomZone: 'peau', importance: (x, y) => (y < 0.09 ? 3 : 1), couleur: (s) => [Math.min(1, 0.12 + 0.3 * (1 - s.ao) + 0.3 * Math.max(0, 1 - s.y / 0.1)), 0.75 * (1 - s.ao) + 0.1, 0.15 * Math.max(0, s.ny)], poids: { de: referenceDe(a) }, masques: masquesDe(['jambes', 'pieds'], a) })];
  }
  const m = e === 'mains' ? morceau(e, a, b, d === 'G' ? 1 : -1, f) : morceau(e, a, b || 'homme');
  return m.p.map((o) => pieceEquipement(o, e, a, b || 'homme'));
}

// ───────── Réserve de pièces ─────────
const reserve = new Map();
/** Lit un fichier préparé par cuire.mjs : { nom: [texte, …] }. À attendre une fois avant createPerso (facultatif). */
export async function chargerPieces(json) {
  await Promise.all(Object.entries(json).map(async ([n, l]) => { reserve.set(n, await Promise.all(l.map(async (t) => lire(await decompresser(depuisTexte(t)))))); }));
}
export const versTextes = (pieces) => Promise.all(pieces.map(async (p) => enTexte(await compresser(serialiser(p)))));
/** Pièces d'un nom, prêtes ou sculptées sur place. */
export function pieces(cle) { if (!reserve.has(cle)) reserve.set(cle, sculpter(cle).map((p) => lire(serialiser(p)))); return reserve.get(cle); }

// ───────── Le personnage ─────────
/** Complète les choix : tenue peut être un nom, ou un objet { base: 'cuir', tete: null, dos: 'plaques'… }. */
export function completer(o = {}) {
  const t = typeof o.tenue === 'object' && o.tenue ? o.tenue : { base: o.tenue }, base = t.base || 'depart', equipement = {};
  for (const e in EMPLACEMENTS) equipement[e] = t[e] === undefined ? base : t[e] || 'linge';
  const r = { genre: 'homme', peau: 'claire', visage: 'franc', cheveux: 'courte', couleurCheveux: 'brun', barbe: null, yeux: 'vifs', couleurYeux: 'brun', expression: {}, ...o, equipement };
  if (r.genre === 'femme') r.barbe = null;
  return r;
}
/** Noms des pièces nécessaires, avec le numéro d'emplacement de chacune. */
export function nomsPieces(o) {
  const { genre: g, equipement: E } = o, tenant = { D: E.arme !== 'linge' ? 'poing' : o.mainD || 'ouverte', G: E.bouclier !== 'linge' ? 'poing' : o.mainG || 'ouverte' };
  const L = [`visage/${o.visage}/${g}/${o.yeux}`];
  if (o.cheveux) L.push(`cheveux/${o.cheveux}/${g}`);
  if (o.barbe) L.push(`barbe/${o.barbe}/${o.visage}`);
  for (const c of ['G', 'D']) {
    if (!['cuir', 'plaques'].includes(E.mains) || ['linge', 'depart'].includes(E.torse)) L.push(`bras/${g}/${c}/${tenant[c]}`);
    if (E.mains !== 'linge') L.push(`mains/${E.mains}/${g}/${c}/${tenant[c]}`);
  }
  if (E.pieds === 'linge') L.push(`jambe/${g}`);
  for (const e of ['torse', 'jambes', 'pieds', 'taille', 'cou', 'epaules', 'dos', 'tete']) if (E[e] !== 'linge' || morceau(e, 'linge', g).p.length) L.push(`${e}/${E[e]}/${g}`);
  if (E.arme !== 'linge') L.push(`arme/${E.arme}`);
  if (E.bouclier !== 'linge') L.push(`bouclier/${E.bouclier}`);
  return L;
}

/** Expression : petits déplacements des sommets du visage. sourire −1…1, sourcils [hauteur, pli] en mètres et en part. */
function exprimer(p, o, genre) {
  const { sourire = 0, coin = 0, gauche = [0, 0], droit = [0, 0], joues = 0 } = o, L = VISAGES[o.visage].bouche;
  if (!['tete', 'sourcils', 'barbe'].includes(p.nom)) return p;
  const pos = Float32Array.from(p.pos), k = corpsDe(genre).m.tete;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = versTete(genre, pos[i], pos[i + 1], pos[i + 2]), s = x > 0 ? 1 : -1, ax = Math.abs(x);
    if (p.nom === 'sourcils') {
      const [lv, pl] = x > 0 ? gauche : droit;
      pos[i + 1] += k * (lv + pl * (ax - 0.062));
    } else if (z > 0.03) {
      const w = Math.exp(-(((ax - L) / 0.026) ** 2) - ((y - 0.0725) / 0.024) ** 2), v = sourire + coin * s, c = Math.exp(-(((ax - 0.072) / 0.03) ** 2) - ((y - 0.108) / 0.022) ** 2);
      pos[i + 1] += k * (0.0125 * v * w + 0.007 * Math.max(v, 0) * c); pos[i] += k * s * 0.005 * v * w; pos[i + 2] += k * (0.006 * (Math.max(v, 0) + joues) * c - 0.003 * v * w);
      const [lv, pl] = x > 0 ? gauche : droit, a = Math.exp(-(((y - 0.24) / 0.022) ** 2)) * Math.min(1, ax / 0.02) * (ax < 0.13 ? 1 : 0);
      pos[i + 1] += k * 0.45 * a * (lv + pl * (ax - 0.062));
    }
  }
  return { ...p, pos };
}

/**
 * Crée un personnage.
 *   genre 'homme'|'femme' · peau, visage, cheveux, couleurCheveux, barbe, yeux (forme), couleurYeux : voir CHOIX
 *   tenue : 'linge'|'depart'|'cuir'|'plaques', ou { base, tete, cou, epaules, dos, torse, mains, taille, jambes, pieds, arme, bouclier }
 *           (un emplacement à null = rien) · expression { sourire, coin, gauche, droit, joues }
 * Rend { group, rig, triangles, poser(nom) }.
 */
export function createPerso(options = {}) {
  const o = completer(options), { genre } = o, porte = Object.entries(o.equipement).map(([e, t]) => `${e}/${t}`), liste = [];
  if (o.cheveux) porte.push('cheveux');
  porte.push(o.cheveux && o.cheveux !== 'rasee' ? 'volume' : 'ras');
  if (o.barbe) porte.push(`barbe/${o.barbe}`);
  for (const cle of nomsPieces(o)) {
    for (let p of pieces(cle)) {
      if (p.masques) p = porter(p, porte);
      if (!p.tri.length) continue;
      const support = cle.startsWith('arme') ? 'sword' : cle.startsWith('bouclier') ? 'shield' : null;
      if (support) p = placerSurOs(p, corpsDe(genre).S[support]);
      if (cle.startsWith('visage') || cle.startsWith('barbe')) p = exprimer(p, { ...o.expression, visage: o.visage }, genre);
      liste.push(teindre(p, { peau: o.peau, cheveux: o.couleurCheveux, yeux: o.couleurYeux }));
    }
  }
  const rig = habiller(creerPersonnage(osDe(genre), liste, { outline: options.trait ?? 0.0085, material: { rim: 0.24 } }));
  rig.group.name = `perso-${genre}`;
  const perso = { group: rig.group, rig, options: o, triangles: rig.piece.tri.length / 3, detail: liste.map((p) => [p.nom, p.tri.length / 3]), mesures: corpsDe(genre).m, poser(nom) { appliquerPose(perso, typeof nom === 'string' ? POSES[nom] : nom); return perso; }, dispose: () => rig.dispose() };
  return perso.poser(options.pose || 'repos');
}
export { PIVOT_TETE, THREE, champ, fondre };
