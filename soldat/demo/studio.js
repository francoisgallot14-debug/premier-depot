// Le studio, les vignettes et le butin (npm run shot -- demo/studio.js --out test-output/studio --size 390x844, puis 844x390).
import style from '../src/ui/style.css';
import stylePerso from '../src/ui/personnage.css';
import { createStage } from '../src/render/scene.js';
import { createCreation } from '../src/ui/creation.js';
import { createFiche } from '../src/ui/fiche.js';
import { CLASSES } from '../src/core/classes.js';
import { OBJETS } from '../src/core/objets.js';
import { valide } from '../src/core/perso.js';
import { chargeHumains, createHumain, pose } from '../src/render/humains/index.js';
import { createStudio } from '../src/render/studio.js';
import { createVignettes } from '../src/render/vignettes.js';
import { createButins } from '../src/render/butin.js';
import { createDecor } from '../src/render/decor/index.js';
import { createMap } from '../src/core/map.js';
import { shared } from '../src/render/materials.js';
import { RARETES } from '../src/core/data.js';

document.head.append(Object.assign(document.createElement('style'), { textContent: style + stylePerso }));
const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
const root = document.getElementById('ui'), portrait = innerHeight > innerWidth, attends = (ms) => new Promise((r) => setTimeout(r, ms));
/** Ce que porte un personnage : la tenue de départ de sa classe, ou tout un ensemble. */
const depart = (classe) => Object.fromEntries(CLASSES[classe].depart.map((id) => [OBJETS[id].emplacement, { base: id, score: 5, rarete: 'commun' }]));
export const ensemble = (nom, famille = 'epee', rarete = 'commun', sans = []) => { const e = {}; for (const o of Object.values(OBJETS)) if (o.ensemble === nom && !sans.includes(o.emplacement) && !e[o.emplacement] && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 10, rarete }; return e; };
const HEROS = {
  a: valide({ genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux', peau: 'porcelaine', detail: 'taches', couleurYeux: 'vert', nom: 'Garance' }),
  b: valide({ genre: 'homme', cheveux: 'raie', couleurCheveux: 'brun', barbe: 'courte', couleurYeux: 'bleu', peau: 'peche', nom: 'Aubert' }),
};
let studio, creation, fiche = null, vignettes = null;
Math.random = () => 0.5;                      // des captures toujours pareilles
const avance = (s) => { for (let t = 0; t < s; t += 1 / 30) studio.update(1 / 30); studio.rend(); };

lance();
async function lance() {
  await chargeHumains();
  studio = createStudio(stage);
  creation = createCreation(root, { surChange: (p, c) => { const o = { perso: p, equipement: depart(c) }; if (studio.ouvert) studio.change(o); else studio.ouvre(o); }, surCadre: studio.cadre, surTourne: studio.tourne, surZoom: studio.zoom, surZone: studio.zone, surFini() {}, surAnnule() {} });
  const touche = (sel, mot) => [...root.querySelectorAll(sel)].find((b) => b.offsetParent && (!mot || b.textContent.includes(mot))).click();
  const nu = async (o, cadre, tour = 0) => { creation.ferme(); fiche?.ferme(); studio.zone({ x: 0, y: 0, w: innerWidth, h: innerHeight }); studio.ouvre(o); studio.cadre(cadre); await attends(50); studio.tourne(tour); avance(1.3); };
  const tout = [
    { name: `creation-${portrait ? 'portrait' : 'paysage'}`, run: async () => { studio.ferme(); creation.ouvre({ perso: HEROS.a }); await attends(300); touche('.p-classe', portrait ? 'Rôdeur' : 'Soldat'); await attends(100); avance(2); await attends(500); } },
    { name: portrait ? 'visage' : 'visage-paysage', run: async () => { touche('.p-gros'); await attends(200); touche('.p-onglet', 'Cheveux'); await attends(300); avance(2.2); await attends(400); } },
    { name: 'corps', run: () => nu({ perso: HEROS.b, equipement: ensemble('plaques', 'epee', 'rare') }, 'corps') },
    { name: 'buste', run: () => nu({ perso: HEROS.a, equipement: ensemble('nuit', 'arc', 'commun', ['tete']) }, 'buste') },
    { name: 'dos', run: () => nu({ perso: HEROS.b, equipement: ensemble('encre', 'baton') }, 'dos') },
  ];
  tout.push({ name: 'fiche', run: async () => {
    creation.ferme(); studio.ferme(); vignettes ||= createVignettes(stage);
    const e = ensemble('mailles', 'epee', 'soigne', ['cou']), sac = ['cape_nuit', 'arc_affut', 'baton_givrelune', 'derniere_veille', 'robe_encre', 'heaume_acier', 'gants_laine', 'bouclier_bois', 'bottes_cuir', 'pendentif_givre', 'plastron_cuir', 'capuchon_nuit'].filter((b) => OBJETS[b]).map((base, i) => ({ uid: 50 + i, base, score: 8 + 3 * i, rarete: Object.keys(RARETES)[i % 4] }));
    fiche ||= createFiche(root, { lis: () => ({ perso: HEROS.b, classe: 'soldat', niveau: 7, xp: 640, xpMax: 1100, equipement: e, sac }), image: vignettes.objet, surEquipe: () => ({ ok: true }), surRetire: () => ({ ok: true }), surJette: () => ({ ok: true }), surTourne: studio.tourne, surZoom: studio.zoom, surZone: studio.zone, surFerme() {} });
    studio.ouvre({ perso: HEROS.b, equipement: e }); fiche.ouvre(); await attends(300); avance(1.3); await Promise.all([...Object.values(e), ...sac].map(vignettes.objet)); await attends(500);
  } });
  tout.push({ name: 'vignettes', run: planche });
  tout.push({ name: 'butin', run: () => scene() }, { name: 'butin-pres', run: () => scene(true) }, { name: 'butin-pris', run: () => { jeu.state.butins.splice(0, 2); for (let i = 0; i < 6; i++) jeu.butins.update(1 / 30, jeu.state); stage.render(); } });
  const voulu = location.hash.slice(1); Object.assign(window, { studio, creation, __avance: avance });
  const seul = document.documentElement.dataset.prise || voulu;
  window.__shots = seul ? tout.filter((s) => seul.split(',').includes(s.name)) : tout;
}

/** Tout le catalogue, comme dans le sac : cases de 56 px, bord de la couleur de la rareté, puis quelques portraits. */
async function planche() {
  creation.ferme(); fiche?.ferme(); studio.ferme(); stage.renderer.clear();
  const v = vignettes ||= createVignettes(stage), objets = Object.values(OBJETS), t0 = performance.now(), feuille = Object.assign(document.createElement('div'), { id: 'feuille', style: 'position:fixed;inset:0;overflow:auto;background:#3a2417;padding:10px;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;z-index:9' });
  root.append(feuille);
  const image = async (promesse, cote, bord) => { const i = Object.assign(new Image(), { style: `width:${cote}px;height:${cote}px;box-sizing:border-box;padding:2px;border-radius:9px;border:2px solid ${bord};background:radial-gradient(circle at 50% 40%, #5c4435, #21140d)` }); feuille.append(i); i.src = await promesse; await i.decode(); };
  await Promise.all([
    ...objets.map((o) => image(v.objet({ base: o.id }), 56, RARETES[o.ensemble === 'legende' ? 'legendaire' : 'commun'].couleur)),
    ...[[HEROS.a, ensemble('cuir', 'epee', 'commun', ['tete'])], [HEROS.b, ensemble('plaques')], [HEROS.b, depart('mage')], [HEROS.a, ensemble('affut', 'arc')], [valide({ genre: 'homme', cheveux: 'boucles', couleurCheveux: 'noir', peau: 'ebene', barbe: 'bouc' }), ensemble('encre', 'baton')], [valide({ genre: 'femme', cheveux: 'macarons', couleurCheveux: 'blanc', peau: 'dore' }), ensemble('givrelune', 'baton')]].map(([p, e]) => image(v.portrait(p, e), 88, '#8a6a45')),
  ]);
  console.info(objets.length, 'objets en', (performance.now() - t0).toFixed(0), 'ms');
}

/** Le butin dans la vraie forêt, avec l'œil placé comme la caméra du jeu. */
let jeu = null;
function scene(pres = false) {
  creation.ferme(); fiche?.ferme(); studio.ferme(); document.getElementById('feuille')?.remove();
  if (!jeu) {
    const map = createMap('foret', 7), decor = createDecor(map, { quality: 'belle', stage }); stage.scene.add(decor.group);
    const g = map.glades[1] || map.glades[0], hero = { x: g.x, z: g.z }, a = Math.atan2(-g.x, -g.z), la = (av, co) => ({ x: g.x + Math.sin(a) * av + Math.cos(a) * co, z: g.z + Math.cos(a) * av - Math.sin(a) * co });
    const met = (id, av, co, ...o) => ({ id, ...la(av, co), t: 0, objets: o.map(([base, rarete]) => ({ uid: id, base, score: 12, rarete })) });
    const state = { hero, butins: [met(1, 1.7, -1.3, ['casque_cuir', 'commun']), met(2, 2.4, 1.5, ['arc_affut', 'soigne']), met(3, 3.8, -2.2, ['cotte_mailles', 'rare']), met(4, 4.6, 2.7, ['bottes_cuir', 'commun'], ['cape_laine', 'commun']), met(5, 5, 0.2, ['epee_chasse', 'soigne']), met(6, 13, 3.2, ['derniere_veille', 'legendaire']), met(7, 9.5, -4.4, ['bonnet_laine', 'rare'], ['col_cuir', 'commun'])].filter((b) => b.objets.every((o) => OBJETS[o.base])) };
    const corps = createHumain({ perso: HEROS.b, equipement: ensemble('cuir', 'epee', 'commun', ['tete']) }); pose(corps, 'repos'); corps.group.position.set(g.x, map.height(g.x, g.z), g.z); corps.group.rotation.y = a; stage.scene.add(corps.group);
    jeu = { map, decor, state, a, la, butins: createButins(stage.scene, map) };
    console.info(state.butins.length, 'butins');
  }
  const { map, decor, state, a, la, butins } = jeu, h = state.hero, y = map.height(h.x, h.z), o = pres ? la(-1.4, 0) : la(-6.6, 0), v = pres ? la(3.4, 0) : la(2.2, 0), c = stage.camera; stage.resize();
  c.position.set(o.x, y + (pres ? 1.9 : 3.3), o.z); c.lookAt(v.x, y + (pres ? 0.3 : 0.9), v.z); if (pres) stage.scene.getObjectByName('humain').visible = false; c.updateMatrixWorld();
  for (let i = 0; i < 45; i++) { shared.uTime.value += 1 / 30; butins.update(1 / 30, state); }
  shared.uHero.value.set(h.x, y + 1, h.z); shared.uEye.value.copy(c.position); stage.follow(h.x, y, h.z); for (let i = 0; i < 30; i++) decor.update(1 / 30, h.x, h.z, c); stage.render();
}
