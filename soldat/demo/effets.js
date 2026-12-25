// Les planches d'effets, un moment par case, dans le vrai jeu.
//   node scripts/shot.mjs demo/effets.js --out test-output/effets --size 1600x1000
// Pour n'en refaire qu'une : demo/effets-une.js.
import { ouvre, neuve, pret, DT } from './effets-scene.js';

const COLS = window.__cols || 4, W = Math.floor(innerWidth / COLS);
// d'où l'on regarde : de trois quarts, de près, de loin
const Z = { ang: 0.62, dist: 8.6, vers: 3.2, haut: 0.34 }, PRES = { ang: 0.6, dist: 5.4, vers: 0.7, haut: 0.3 }, LARGE = { ang: 0.4, dist: 13, vers: 4, haut: 0.55 };
const MOI = { ang: 0.12, dist: 8, vers: 0.9, haut: 0.3, y: 1.5 };
const sur = (vers, dist = 6, plus = {}) => ({ ang: 0.6, dist, vers, haut: 0.34, y: 0.8, ...plus });
/** Une case : [titre, comment ouvrir, ce qui se passe, cadrage]. */
function planche(name, cases) {
  return { name, run() {
    neuve(); let pire = 0; const H = Math.floor(innerHeight / Math.ceil(cases.length / COLS));
    cases.forEach(([titre, o, joue, cadre = Z], i) => {
      const M = ouvre({ ...o, w: W, h: H, grand: 1.8 });
      try { joue(M); } catch (e) { console.error(`${name} / ${titre} : ${e.stack || e.message}`); }
      if (cadre) M.oeil(cadre);
      M.dessine((i % COLS) * W, Math.floor(i / COLS) * H, titre);
      pire = Math.max(pire, M.appels()); console.info(`${name} / ${titre} : ${M.appels()} appels, ${(M.fxMs / Math.max(1, M.fxN)).toFixed(3)} ms par image`);
      M.ferme();
    });
    console.info(`${name} : ${pire} appels d’effets au plus`);
  } };
}
const R = { classe: 'rodeur', spe: 'traqueur' }, RT = { classe: 'rodeur', spe: 'trappeur' }, MB = { classe: 'mage', spe: 'braise' }, MG = { classe: 'mage', spe: 'givre' }, SR = { classe: 'soldat', spe: 'rempart' }, SL = { classe: 'soldat', spe: 'lame' };
/** Un groupe de trois bêtes fixes devant soi ; la première est la cible. */
const trois = (M, d = 7, espece = 'loup') => { const l = [M.monstre(espece, d, 0, { fixe: true }), M.monstre(espece, d + 1.6, 2.3, { fixe: true }), M.monstre(espece, d + 1.4, -2.4, { fixe: true })]; M.vise(l[0]).avance(0.6); return l; };
const un = (M, d = 7, espece = 'loup', o = {}) => { const m = M.monstre(espece, d, 0, { fixe: true, ...o }); M.vise(m).avance(0.5); return m; };
const annonce = (espece, id, d, part, o = {}) => (M) => { const m = M.monstre(espece, d, o.cote || 0, { fixe: !o.libre }); M.vise(m).avance(0.4); if (o.decale) { M.h.x += o.decale; } M.technique(m, id).jusqua('technique'); const a = M.state.annonces[0]; if (part >= 0) M.avance(a.delai * part); else M.jusqua('technique_fin', -part); };

const PLANCHES = [
  planche('rodeur', [
    ['Flèche', R, (M) => { un(M, 6.5); M.jusqua('tir', 0.13); }],
    ['Tir appuyé : la visée', R, (M) => { un(M, 6.5); M.sort('tir_appuye').avance(0.75); }],
    ['Tir appuyé : prêt', R, (M) => { un(M, 6.5); M.sort('tir_appuye').avance(1.03); }],
    ['Tir appuyé : il part', R, (M) => { un(M, 7); M.sort('tir_appuye').jusqua((e) => e.type === 'tir' && e.genre === 'tir_appuye', 0.13); }],
    ['Flèche plombée', R, (M) => { un(M, 6.5); M.sort('fleche_plombee').jusqua((e) => e.type === 'tir_touche' && e.genre === 'fleche_plombee', 0.1); }],
    ['Dérobade', R, (M) => { un(M, 2.4); M.sort('derobade').avance(0.2); }, { ang: 0.95, dist: 9.5, vers: 1.5, haut: 0.34, y: 0.8 }],
    ['Piège posé', RT, (M) => { un(M, 6.5); M.sort('piege').avance(1.1); M.input.avance = -1; M.avance(0.55); M.input.avance = 0; M.avance(0.2); }, PRES],
    ['Piège refermé', RT, (M) => { M.sort('piege').avance(1); M.input.avance = -1; M.avance(1); M.input.avance = 0; const m = M.monstre('loup', 9, 0); M.vise(m).jusqua('piege_ferme', 0.12); }, sur(4.5)],
    ['Pluie de flèches', R, (M) => { trois(M, 6); M.sort('pluie_fleches').avance(1.7); }],
    ['Perce-cœur : la visée', R, (M) => { un(M, 6.5); M.sort('perce_coeur').avance(1.15); }],
    ['Perce-cœur : l’impact', R, (M) => { un(M, 6.5); M.sort('perce_coeur').jusqua((e) => e.type === 'tir_touche' && e.genre === 'perce_coeur', 0.07); }],
    ['Nasse', RT, (M) => { trois(M, 6); M.sort('nasse').jusqua((e) => e.type === 'explosion' && e.genre === 'nasse', 0.5); }],
  ]),
  planche('mage', [
    ['Étincelle', MB, (M) => { un(M, 6.5); M.jusqua('tir', 0.15); }],
    ['Boule de braise : elle grossit', MB, (M) => { un(M, 6.5); M.sort('boule_braise').avance(1.0); }, PRES],
    ['Boule de braise : le vol', MB, (M) => { un(M, 7); M.sort('boule_braise').jusqua((e) => e.type === 'tir' && e.genre === 'boule_braise', 0.22); }],
    ['Boule de braise : l’impact', MB, (M) => { un(M, 7); M.sort('boule_braise').jusqua((e) => e.type === 'tir_touche' && e.genre === 'boule_braise', 0.09); }],
    ['Brûlure', MB, (M) => { un(M, 5.5); M.sort('boule_braise').jusqua((e) => e.type === 'tir_touche' && e.genre === 'boule_braise', 1.5); }, PRES],
    ['Éclat de givre', MG, (M) => { un(M, 7); M.sort('eclat_givre').jusqua((e) => e.type === 'tir_touche' && e.genre === 'eclat_givre', 0.08); }],
    ['Voile', MG, (M) => { un(M, 7); M.sort('voile').avance(1); }, PRES],
    ['Onde froide', MG, (M) => { trois(M, 3); M.sort('onde_froide').jusqua('onde', 0.2); }],
    ['Onde froide, un instant après', MG, (M) => { trois(M, 3); M.sort('onde_froide').jusqua('onde', 0.85); }],
    ['Saut de brume', MG, (M) => { un(M, 6); M.input.avance = -1; M.avance(0.1); M.sort('saut_brume').avance(0.16); }, { ang: 0.9, dist: 13, vers: 3, haut: 0.42, y: 0.8 }],
    ['Colonne de feu', MB, (M) => { trois(M, 6); M.sort('colonne_feu').jusqua((e) => e.type === 'zone_tick', 0.24); }, { ang: 0.62, dist: 11, vers: 4, haut: 0.3, y: 1.8 }],
    ['Tombeau de glace', MG, (M) => { un(M, 6); M.sort('tombeau_glace').jusqua((e) => e.type === 'tir_touche' && e.genre === 'tombeau_glace', 0.6); }],
    ['Colonne : la terre chauffe', MB, (M) => { trois(M, 6); M.sort('colonne_feu').avance(0.95); }],
    ['Le Tombeau se brise', MG, (M) => { un(M, 5.5); M.sort('tombeau_glace').jusqua('brise', 0.1); }],
    ['Le Voile se déchire', MG, (M) => { un(M, 6); M.sort('voile').avance(0.8); M.h.shield.amount = 1; M.fais([]); M.h.shield = null; M.fais([{ type: 'shield_end', reason: 'brise' }]); M.avance(0.16); }, PRES],
    ['Flammèche', MB, (M) => { un(M, 6); M.h.flammeche = true; M.fais([{ type: 'flammeche' }]); M.avance(0.3); }, PRES],
  ]),
  planche('soldat', [
    ['Épée', SL, (M) => { un(M, 1.9); M.jusqua('hit', 0.02); }],
    ['Entaille', SL, (M) => { un(M, 1.9); M.sort('entaille').jusqua('hit', 0.06); }],
    ['Coup de grâce', SL, (M) => { un(M, 1.9); M.sort('coup_de_grace').jusqua((e) => e.type === 'hit' && e.source === 'coup_de_grace', 0.08); }],
    ['Coup décisif', SL, (M) => { const m = un(M, 1.9); M.fais([{ type: 'hit', source: 'auto', target: m.id, amount: 61, x: m.x, z: m.z, kill: false, decisif: true }]); M.avance(0.1); }],
    ['Mur d’acier', SR, (M) => { un(M, 3); M.sort('mur_acier').avance(0.9); }, PRES],
    ['Mur d’acier : un coup renvoyé', SR, (M) => { const m = M.monstre('loup', 2, 0, { attend: false }); M.vise(m); M.sort('mur_acier').jusqua((e) => e.type === 'hit' && e.source === 'renvoi', 0.07); }, PRES],
    ['Bouclier', SR, (M) => { un(M, 3); M.sort('bouclier').avance(1); }, PRES],
    ['Tourbillon', SL, (M) => { trois(M, 2.2); M.sort('tourbillon').avance(0.8); }],
    ['Charge', SL, (M) => { un(M, 14); M.sort('charge').avance(0.35); }],
    ['Bolas', SL, (M) => { un(M, 6); M.sort('bolas').jusqua('tir_touche', 0.4); }],
    ['Bolas en vol', SL, (M) => { un(M, 6.5); M.sort('bolas').jusqua('bolas_throw', 0.14); }],
    ['Fin de Charge', SL, (M) => { un(M, 7); M.sort('charge').jusqua('charge_end', 0.08); }],
  ]),
  planche('annonces', [
    ['Grand bond (cercle), à moitié', { zone: 'foret' }, annonce('croc_gris', 'grand_bond', 8, 0.5), LARGE],
    ['Grand bond, il retombe', { zone: 'foret' }, annonce('croc_gris', 'grand_bond', 8, -0.09, { libre: true }), LARGE],
    ['Griffes (cône)', { zone: 'foret' }, annonce('croc_gris', 'griffes', 3, 0.7), LARGE],
    ['Ruade (ligne)', { zone: 'foret' }, annonce('cerf', 'ruade', 10, 0.6), LARGE],
    ['Étreinte, sur la vase', { zone: 'marais' }, annonce('noye', 'etreinte', 3, 0.65), LARGE],
    ['Champ de spores', { zone: 'marais' }, annonce('roi_vesse', 'champ', 9, 0.6), LARGE],
    ['Les spores restent', { zone: 'marais' }, annonce('roi_vesse', 'champ', 9, -0.9), LARGE],
    ['Souffle noir (ligne)', { zone: 'marais' }, annonce('spectre', 'souffle_noir', 9, -0.13), LARGE],
    ['Frappe du sol, sur la neige', { zone: 'cols' }, annonce('yeti', 'frappe_sol', 4, 0.6), LARGE],
    ['Frappe du sol : l’impact', { zone: 'cols' }, annonce('yeti', 'frappe_sol', 4, -0.12), LARGE],
    ['Souffle glacé (cône)', { zone: 'cols' }, annonce('vouivre', 'souffle', 10, 0.6), LARGE],
    ['Souffle glacé : il part', { zone: 'cols' }, annonce('vouivre', 'souffle', 10, -0.2), LARGE],
    ['Trois crânes', { zone: 'cols' }, annonce('crane_errant', 'trois_cranes', 10, 0.75), LARGE],
    ['Les crânes volent', { zone: 'cols' }, annonce('crane_errant', 'trois_cranes', 10, -0.4, { decale: 1.6 }), LARGE],
    ['Moulinet : les lames', { zone: 'cols' }, annonce('squelette_guerrier', 'moulinet', 4, -0.8), LARGE],
    ['Boule de neige', { zone: 'cols' }, annonce('yeti', 'boule_neige', 11, 0.72), LARGE],
  ]),
  planche('etats', [
    ...[['Brûle', 'brule', { parSeconde: 1, duree: 9 }], ['Empoisonné', 'poison', { parSeconde: 1, duree: 9 }], ['Ralenti par le givre', 'ralenti', { k: 0.5, duree: 9, sort: 'eclat_givre' }], ['Pieds gelés', 'racine', { duree: 9, sort: 'onde_froide' }],
      ['Tombeau de glace', 'etourdi', { duree: 9, glace: 50, sort: 'tombeau_glace' }], ['Pris au piège', 'racine', { duree: 9, sort: 'piege' }], ['Étourdi', 'etourdi', { duree: 9 }], ['Marqué', 'marque', { k: 1.15, duree: 9 }]]
      .map(([titre, type, e]) => [titre, {}, (M) => { const m = un(M, 5); pose(M, m, type, e); M.avance(0.8); }, sur(4.6, 4.2)]),
    ['Déséquilibré', {}, (M) => { const m = un(M, 5); m.desequilibre = 3; M.fais([{ type: 'desequilibre', id: m.id, duree: 3, x: m.x, z: m.z }]); M.avance(0.4); }, sur(4.6, 4.2)],
    ['Flèche plombée', {}, (M) => { const m = un(M, 5); pose(M, m, 'ralenti', { k: 0.5, duree: 9, sort: 'fleche_plombee' }); M.avance(0.8); }, PRES],
    ['Yéti gelé', { zone: 'cols' }, (M) => { const m = un(M, 7, 'yeti'); pose(M, m, 'etourdi', { duree: 9, glace: 50, sort: 'tombeau_glace' }); M.avance(0.8); }, Z],
    ['Toi : poison et étreinte', { zone: 'marais' }, (M) => { un(M, 5, 'noye'); pose(M, M.h, 'poison', { parSeconde: 1, duree: 9 }); pose(M, M.h, 'racine', { duree: 9 }); M.avance(0.8); }, PRES],
    ['Changement de phase', { zone: 'marais' }, (M) => { const m = un(M, 8, 'roi_vesse'); M.fais([{ type: 'phase', id: m.id, n: 2, espece: m.espece }]); M.avance(0.3); }, LARGE],
    ['Un renfort est appelé', {}, (M) => { const m = un(M, 7, 'croc_gris'); M.fais([{ type: 'appel', id: m.id, x: m.x, z: m.z, delai: 1.3 }]); M.avance(0.55); }, Z],
    ['Le Blême quitte la bête', {}, (M) => { const m = un(M, 1.8); m.hp = 1; M.jusqua('wolf_death', 1.0); }, sur(1.6, 5)],
    ['Des tirs ennemis', { zone: 'marais' }, (M) => { const m = M.monstre('spectre', 10, 0, { attend: false }); M.vise(m); M.jusqua('tir', 0.6); }, Z],
  ]),
  planche('moments', [
    ['Niveau gagné', {}, (M) => { M.avance(0.4); M.fais([{ type: 'niveau', n: 7, sorts: [], points: 1 }]); M.avance(0.32); }, MOI],
    ['Niveau gagné, juste après', {}, (M) => { M.avance(0.4); M.fais([{ type: 'niveau', n: 7, sorts: [], points: 1 }]); M.avance(0.75); }, MOI],
    ['Quête rendue', {}, (M) => { M.avance(0.4); M.fais([{ type: 'quete_rendue', id: 'x', xp: 220 }, { type: 'xp', amount: 220 }]); M.avance(0.3); }, MOI],
    ['Soin', {}, (M) => { M.avance(0.4); M.fais([{ type: 'soin', target: 'hero', amount: 34 }]); M.avance(0.25); }, PRES],
    ['Coffre', {}, (M) => { M.avance(0.4); const x = M.h.x + Math.sin(M.h.yaw) * 2, z = M.h.z + Math.cos(M.h.yaw) * 2; M.fais([{ type: 'coffre_ouvert', id: 'c', rare: false, x, z, objets: [] }]); M.avance(0.25); }, MOI],
    ['Coffre rare', {}, (M) => { M.avance(0.4); const x = M.h.x + Math.sin(M.h.yaw) * 2, z = M.h.z + Math.cos(M.h.yaw) * 2; M.fais([{ type: 'coffre_ouvert', id: 'c', rare: true, x, z, objets: [] }]); M.avance(0.35); }, MOI],
    ['Objet ramassé', {}, (M) => { M.avance(0.4); const x = M.h.x + Math.sin(M.h.yaw) * 1.8, z = M.h.z + Math.cos(M.h.yaw) * 1.8; M.fais([{ type: 'ramasse', objet: 'buche', x, z }]); M.avance(0.18); }, PRES],
    ['Lieu activé', {}, (M) => { M.avance(0.4); const x = M.h.x + Math.sin(M.h.yaw) * 2, z = M.h.z + Math.cos(M.h.yaw) * 2; M.fais([{ type: 'active', lieu: 'lanterne_1', nom: '', x, z }]); M.avance(0.25); }, MOI],
    ...[0.6, 1.15, 1.9, 3.2].map((t) => [`La Veilleuse, ${String(t).replace('.', ',')} s`, { zone: 'foret', veilleuse: true }, (M) => { const v = M.map.zone.veilleuse; placeVeilleuse(M, v); M.decor.setVeilleuse?.(false); M.avance(0.5); M.decor.setVeilleuse?.(true, true); M.fais([{ type: 'veilleuse', zone: 'foret', nom: '', x: v.x, z: v.z }]); M.avance(t); }, { ang: 0, dist: 25, vers: 14, haut: -0.2, y: 8, champ: 56 }]),
  ]),
];
function pose(M, c, type, e) { c.effets[type] = { t: e.duree, k: e.k ?? 1, parSeconde: 0, intervalle: 99, nextTick: 99, sort: e.sort || null, glace: e.glace || null }; }
/** Face à la tour, assez loin pour voir son sommet. */
function placeVeilleuse(M, v) {
  // le côté d'où aucun arbre ne cache la tour : l'œil est à 26 m, le personnage à 15 m
  let mieux = 0, note = -9;
  for (let a = 0; a < 6.28; a += 0.05) {
    let libre = 9; const s = Math.sin(a), k = Math.cos(a);
    for (const t of M.map.trees) for (let d = 5; d < 29; d += 1.5) libre = Math.min(libre, Math.hypot(t.x - v.x - s * d, t.z - v.z - k * d));
    if (libre > note) { note = libre; mieux = a; }
  }
  Object.assign(M.h, { x: v.x + Math.sin(mieux) * 15, z: v.z + Math.cos(mieux) * 15, yaw: mieux + Math.PI });
}
void DT;
pret.then(() => { const que = window.__que; window.__shots = PLANCHES.filter((p) => !que || que.includes(p.name)); });
