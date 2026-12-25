// Le repas dans le vrai jeu, vue « Du ciel » (celle de départ) puis de près : vraies règles, vrai décor, vraie caméra.
//   node scripts/shot.mjs demo/repas-jeu.js --out test-output/repas-jeu --size 390x844      (puis --size 844x390)
import { ouvre, neuve, pret, DT } from './effets-scene.js';
import { mange, REPAS } from '../src/core/index.js';
import { BOUCHEES } from '../src/render/animation/repas.js';

const sens = innerWidth > innerHeight ? 'paysage' : 'portrait', D = REPAS.duree, QUI = [['soldat', 'rempart', 'foret'], ['rodeur', 'traqueur', 'marais'], ['mage', 'givre', 'cols']];
/** Il est blessé, il mange pendant `t` secondes ; `vue` : la caméra ('ciel', ou une place près de lui). */
const scene = (nom, [classe, spe, zone], t, vue = 'ciel', plus) => ({ name: `${nom}-${classe}-${sens}`, run() {
  neuve(); const M = ouvre({ zone, classe, spe, niveau: 8 }), h = M.h, haut = { a: 0, t: 0 };
  M.rig.choisitVue(vue === 'ciel' ? 'ciel' : 'proche'); M.rig.snap(M.state); M.avance(0.5);
  h.hp = h.maxHp * 0.1; const r = mange(M.state); if (!r.ok) throw new Error(r.reason);
  for (let i = Math.round(t / DT); i > 0; i--) { M.pas(); haut.a = Math.max(haut.a, M.appels()); } plus?.(M);
  if (vue !== 'ciel') M.oeil(vue); M.dessine();
  const i = M.stage.renderer.info.render; console.info(`${nom} ${classe} : ${haut.a} appels d’effets au plus, image entière ${i.calls} appels, ${i.triangles} triangles, ${M.log.filter((e) => /repas/.test(e)).join(' ')}`); M.ferme();
} });
const PRES = { ang: 2.4, dist: 4.4, haut: 0.24, vers: 0, y: 0.75, champ: 34 };
/** Un loup tombe : il avait de quoi manger. */
const trouve = (vue) => ({ name: `trouve-${vue}-${sens}`, run() {
  neuve(); const M = ouvre({ zone: 'foret', classe: 'soldat', spe: 'rempart', niveau: 8 }), w = M.monstre('loup', 2.2, 0.4, { pv: 1 }); M.rig.choisitVue(vue); M.rig.snap(M.state); M.state.rngRepas = { next: () => 0, getState: () => 0 }; M.avance(0.4); w.hp = 1; M.vise(w); M.h.attaque = true; M.jusqua('repas_trouve', 0.95); M.dessine(); M.ferme();
} });
pret.then(() => { window.__shots = [
  ...QUI.flatMap((q) => [scene('ciel', q, BOUCHEES[1] + 0.05), scene('pres', q, BOUCHEES[1], PRES)]), scene('debut', QUI[0], 0.3), scene('fin', QUI[0], D + 0.2), trouve('ciel'), trouve('proche'),
].filter((s) => !window.__que || window.__que.some((q) => s.name.startsWith(q))); });
