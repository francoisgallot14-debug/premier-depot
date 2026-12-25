// Les effets à l'écran du téléphone : le robot joue une vraie partie, avec la vraie caméra, et on garde les instants qui comptent.
//   node scripts/shot.mjs demo/effets-jeu.js --out test-output/effets --size 390x844      (puis --size 844x390)
import './effets-node.js';
import { ouvre, neuve, pret, DT } from './effets-scene.js';
import { creeRobot, joue } from '../tests/balance.mjs';

const sens = innerWidth > innerHeight ? 'paysage' : 'portrait';
/** [classe, spécialisation, zone, monstres, l'instant à garder, secondes en plus, nom, mètres en avant] */
const SCENES = [
  ['rodeur', 'traqueur', 'foret', [['loup', 9, 0], ['loup', 10, 2.5], ['loup', 11, -2.5]], 'pluie_fleches', 1.05, '', 2],
  ['mage', 'givre', 'cols', [['loup_blanc', 7, 0], ['loup_blanc', 8, 2], ['loup_blanc', 9, -2]], 'onde_froide', 0.45],
  ['mage', 'braise', 'marais', [['noye', 8, 0], ['noye', 9, 2.4]], 'colonne_feu', 1.42, 'mage-marais'],
  ['rodeur', 'trappeur', 'cols', [['yeti', 9, 0]], (M) => M.state.annonces.some((a) => a.t > a.delai * 0.55), 0, 'annonce-neige'],
  ['soldat', 'rempart', 'foret', [['croc_gris', 7, 0]], (M) => M.state.annonces.some((a) => a.t > a.delai * 0.6), 0, 'annonce-foret'],
  ['mage', 'braise', 'marais', [['roi_vesse', 9, 0]], (M) => M.state.annonces.length > 2 && M.state.annonces[0].t > M.state.annonces[0].delai * 0.6, 0, 'annonce-marais'],
];
const shot = ([classe, spe, zone, monstres, quand, encore, nom, avance = 0]) => ({ name: `${nom || `${classe}-jeu`}-${sens}`, run() {
  neuve();
  const M = ouvre({ zone, classe, spe, niveau: 12, avance }), r = creeRobot(3); let pire = 0, vu = -1;
  for (const [e, d, c] of monstres) M.monstre(e, d, c, { pv: 3, attend: false });
  M.joue = (s) => joue(s, r);
  for (let t = 0; t < 25; t += DT) {
    const ev = M.pas(); pire = Math.max(pire, M.appels());
    if (vu < 0 && t > 0.5 && (typeof quand === 'string' ? ev.some((e) => e.type === 'sort' && e.id === quand) : quand(M))) vu = t + encore;
    if (vu >= 0 && t >= vu) break;
  }
  if (vu < 0) console.warn(`${nom || classe} : ${quand} n’est pas arrivé`);
  M.dessine(0, 0, window.__quality === 'economie' ? 'économie' : '');
  const i = M.stage.renderer.info.render;
  console.info(`${classe} : ${pire} appels d’effets au plus, ${(M.fxMs / M.fxN).toFixed(3)} ms par image, image entière ${i.calls} appels, ${i.triangles} triangles`);
  M.ferme();
} });
pret.then(() => { window.__shots = SCENES.map(shot).filter((s) => !window.__que || window.__que.some((q) => s.name.startsWith(q))); });
