// L'interface du monde avec les vraies règles : combat à six sorts, dialogue, journal, carte, talents, annonces, rideau.
// Le décor est peint : la vraie image 3D est dans demo/interface-3d.js.
import * as coeur from '../src/core/index.js';
import * as quetes from '../src/core/quetes.js';
import { createUi } from '../src/ui/ui.js';
import { peint } from './interface-decor.js';

const { createGame, update, selectTarget, basculeAttaque, castSpell, ZONES } = coeur;
const VUES = [['proche', 'Proche'], ['haute', 'Haute'], ['tres_haute', 'Très haute'], ['ciel', 'Du ciel']].map(([id, nom]) => ({ id, nom }));     // les mêmes que render/camera.js, sans charger la 3D
let vue = 'haute';
const canvas = document.getElementById('c'), root = document.getElementById('ui');
if (/encoche/.test(location.hash)) { root.style.cssText = innerWidth > innerHeight ? '--sg:47px;--sd:47px;--sb:21px' : '--sh:47px;--sb:34px'; }
const H = innerHeight, W = innerWidth, debout = H >= W, suffixe = debout ? '-portrait' : '-paysage';
const attends = (ms) => new Promise((r) => { setTimeout(r, ms); });
const HISTOIRE = quetes.ORDRE_QUETES, jusqua = (id) => HISTOIRE.slice(0, HISTOIRE.indexOf(id));
const perso = { nom: 'Maël' };
const neutre = { x: 0, y: 0 };

let state;
const ui = createUi(root, { onSpell: (id) => castSpell(state, id), onAttaque: () => basculeAttaque(state), vues: VUES, vue: () => vue, onVue: (id) => { vue = id; }, portraitPnj: () => window.__image,
  onNextTarget: () => coeur.cycleTarget(state), onReleaseTarget: () => selectTarget(state, null), onZone: (id) => { window.__zones.push([id, root.dataset.ecran]); },
  vignette: () => window.__image, aides: (/#aides=([\w,]+)/.exec(location.hash)?.[1] || '').split(',').filter(Boolean), onAides: (l) => { window.__aides = l; } });
// #aides : comme sur un téléphone neuf ; #aides=marcher,sort : celles-là sont déjà vues. Sinon, aucune ne vient.
if (!/#aides/.test(location.hash)) for (const a of ['marcher', 'tourner', 'loup', 'attaque', 'approche', 'sort', 'face', 'cible', 'butin', 'mieux', 'talent', 'fiche', 'quetes']) ui.helpDone(a);

/** Une partie à ce moment de l'histoire. */
function partie(opts, encours = []) {
  state = createGame({ seed: 7, perso, ...opts });
  for (const id of encours) quetes.prendQuete(state, id);
  ui.annonces.vide();
  if (root.querySelector('.tiroir.ouvert')) root.querySelector('.btn-menu').click();
  ui.play();
  peint(canvas);
  avance(0.3);
  return state;
}
function avance(s, muet = true) {
  for (let t = 0; t < s; t += 1 / 60) { for (const e of update(state, {}, 1 / 60)) if (!muet) ui.onEvent(e, state); ui.update(state, { move: neutre, look: neutre, yaw: state.hero.yaw }); }
}
async function fige(ms = 450) { for (let i = 0; i < 4; i++) ui.update(state, { move: neutre, look: neutre, yaw: state.hero.yaw }); await attends(ms); }
/** Pose un monstre devant le personnage, qui le vise. */
function devant(espece, d, plus = {}) {
  const h = state.hero, m = state.mobs.find((w) => w.espece === espece) || state.mobs[0];
  Object.assign(m, { x: h.x + Math.sin(h.yaw) * d, z: h.z + Math.cos(h.yaw) * d, mode: 'chase' }, plus);
  m.homeX = m.x; m.homeZ = m.z;
  selectTarget(state, m.id); basculeAttaque(state, true);
  return m;
}
const piece = (base, rarete) => (coeur.OBJETS[base] ? coeur.nouvelObjet(state, base, 40, rarete) : null);
const pose = (id, dx = 1.2, dz = 1.2) => { const p = state.pnj.find((o) => o.id === id) || ZONES[state.zone].tableau; state.hero.x = p.x + dx; state.hero.z = p.z + dz; };
function parle(id) { pose(id); avance(0.4); ui.interact(); }
/** Se tenir devant un relais et toucher le bouton d'action. */
function relais(id) { const r = ZONES.foret.relais.find((o) => o.id === id); Object.assign(state.hero, { x: r.x + 1, z: r.z + 1 }); avance(0.4); ui.interact(); avance(0.1, false); }
/** Ouvrir la conversation jusqu'à l'écran où cette personne vend et achète. */
function vend(id) { pose(id); ui.talk({ ...coeur.dialogue(state, id), proposees: [], encours: [], pretes: [] }); }
const milieu = { classe: 'soldat', niveau: 9, spe: 'rempart', xp: 1500, zone: 'marais', veilleuses: ['foret'], decouvertes: ['tour_chenebrume', 'reserve', 'camp_six_doigts', 'taniere', 'cabane', 'bac', 'cimetiere', 'arbre_rubans', 'abbaye'],
  talents: { cuir_tanne: 2, main_ferme: 1, epaule_en_avant: 1, bois_double: 2 }, quetes: { faites: jusqua('m5'), pages: [1, 3, 4, 5, 6, 7] } };

// pour tests/interface.test.mjs
Object.assign(window, { __ui: ui, __etat: () => state, __avance: avance, __partie: partie, __pose: pose, __devant: devant, __coeur: { ...coeur, ...quetes }, __zones: [] });
const shots = [
  { name: 'hud', run: async () => {
    partie({ ...milieu, niveau: 11, spe: 'rempart', xp: 1300 }, ['m5', 'm6']);
    const h = state.hero, m = devant('noye', 2);
    m.maxHp = 900; m.hp = 560; m.niveau = 9; h.hp = h.maxHp * 0.72;
    castSpell(state, 'entaille'); avance(1.2); castSpell(state, 'bolas'); avance(1.3); castSpell(state, 'bouclier'); avance(0.6);
    ui.onEvent({ type: 'xp', amount: 35 }, state);
    await fige();
  } },
  { name: 'calme', run: async () => { partie(milieu, ['m5', 'm6']); pose('hermance'); avance(0.5); await fige(); } },
  { name: 'ami', run: async () => { partie(milieu, ['m5', 'm6']); pose('hermance'); selectTarget(state, 'hermance'); avance(0.5); await fige(); } },
  { name: 'ami-loin', run: async () => { partie({ niveau: 6 }); pose('tancrede', 9, 4); selectTarget(state, 'tancrede'); avance(0.5); await fige(); } },
  { name: 'tiroir', run: async () => { root.querySelector('.btn-menu').click(); await fige(300); } },
  { name: 'chef', run: async () => { partie({ ...milieu, classe: 'mage', spe: 'givre', niveau: 10, talents: {}, zone: 'marais' }, ['m8']); const m = devant('roi_vesse', 9); m.hp = m.maxHp * 0.64; avance(0.4); castSpell(state, 'boule_braise'); avance(0.75); await fige(); } },
  { name: 'dialogue', run: async () => { partie({ classe: 'rodeur', niveau: 1 }); parle('tancrede'); await fige(600); } },
  { name: 'dialogue-proposer', run: async () => { root.querySelector('.parole footer .papier-btn').click(); root.querySelector('.parole footer .papier-btn').click(); root.querySelector('.parole footer .papier-btn').click(); await fige(400); } },
  { name: 'dialogue-rendre', run: async () => {
    partie({ classe: 'soldat', niveau: 5, quetes: { faites: jusqua('f8') } }, ['f8']);
    const e = state.quetes.encours.f8, q = quetes.QUETES.f8;
    e.compte = q.buts.map((b) => b.n || 1); e.choix = [piece('casque_cuir', 'soigne'), piece('coiffe_mailles', 'rare'), piece('epee_guet', 'soigne')].filter(Boolean);
    parle(q.rend); await attends(60); for (let i = 0; i < 6 && !root.querySelector('.lot'); i++) root.querySelector('.parole footer .papier-btn')?.click();
    root.querySelectorAll('.lot')[1]?.click(); await fige(500); } },
  { name: 'dialogue-tableau', run: async () => { partie({ ...milieu, quetes: { faites: jusqua('m5') } }); parle('tableau_marais'); await fige(500); } },
  { name: 'dialogue-page', run: async () => { partie(milieu); ui.onEvent({ type: 'lecture', titre: 'Carnet, page 6', texte: 'Le conseil a écrit le nom de la prochaine gardienne. J’ai lu trois fois. Ils n’ont même pas fait de faute à “Vaur”.', page: 6 }, state); await fige(500); } },
  { name: 'journal', run: async () => { partie(milieu, ['m5', 'm6']); ui.openPage('journal'); await fige(500); } },
  { name: 'journal-histoire', run: async () => { [...root.querySelectorAll('.journal .bascule button')][2].click(); await fige(300); } },
  // le Guet : la page du journal à trois grades, le brevet, un relais, et la cuisine à moitié prix
  { name: 'guet-recrue', run: async () => { partie({ niveau: 2, quetes: { faites: jusqua('g1') }, camp: {} }); ui.openPage('journal', 'guet'); await fige(500); } },
  { name: 'guet-vigie', run: async () => { partie({ niveau: 3, quetes: { faites: jusqua('g3') }, camp: { grade: 2, relais: { relais_coupes: 'lanterne' } } }); ui.openPage('journal', 'guet'); await fige(500); } },
  { name: 'guet-bras-droit', run: async () => { partie({ niveau: 5, quetes: { faites: jusqua('f8') }, camp: { grade: 4, couleur: 'bleu', rempart: 'pierre', relais: { relais_coupes: 'odon', relais_mare: 'petit_luc', relais_nord: 'lanterne' } } }); ui.openPage('journal', 'guet'); await fige(500); } },
  { name: 'guet-bas', run: async () => { const l = root.querySelector('.journal-liste'); l.scrollTop = 1e4; await fige(300); } },
  { name: 'promotion-parole', run: async () => { partie({ niveau: 2, quetes: { faites: jusqua('f4') }, camp: {} }); parle('brune'); await fige(600); } },
  { name: 'promotion', run: async () => { for (let i = 0; i < 9 && !root.querySelector('.brevet'); i++) root.querySelector('.parole footer .papier-btn').click(); await fige(900); } },
  { name: 'relais', run: async () => { partie({ niveau: 3, quetes: { faites: jusqua('g3') }, camp: { grade: 2 } }); relais('relais_coupes'); await fige(500); } },
  { name: 'relais-poster', run: async () => { partie({ niveau: 4, quetes: { faites: jusqua('f5') }, camp: { grade: 4, relais: { relais_coupes: 'odon', relais_mare: 'lanterne' } } }); relais('relais_coupes'); await fige(500); } },
  { name: 'cuisine-guet', run: async () => { partie({ niveau: 3, pieces: 64, repas: 4, quetes: { faites: jusqua('g2') }, camp: { grade: 1 } }); vend('perrine'); [...root.querySelectorAll('.choix-quete.vendre')][1].click(); await fige(500); } },
  { name: 'carte', run: async () => { partie(milieu, ['m5', 'm6']); ui.openPage('carte'); await fige(600); } },
  { name: 'royaume', run: async () => { [...root.querySelectorAll('.carte .bascule button')][1].click(); await fige(400); } },
  { name: 'carte-foret', run: async () => { partie({ niveau: 3, xp: 200, decouvertes: ['reserve', 'mare', 'cabane'], quetes: { faites: jusqua('f4') } }, ['f4']); ui.openPage('carte'); await fige(600); } },
  { name: 'carte-cols', run: async () => { partie({ ...milieu, niveau: 13, zone: 'cols', veilleuses: ['foret', 'marais'], decouvertes: ['arche_vent', 'tombes_guet', 'lac_gele', 'nid', 'fort'], quetes: { faites: jusqua('c6') } }, ['c6']); ui.openPage('carte'); await fige(600); } },
  { name: 'talents', run: async () => { partie(milieu); ui.openPage('talents'); await attends(60); root.querySelector('[data-id="pied_ferme"]').click(); root.querySelector('.papier-btn.or').click(); root.querySelector('.papier-btn.or')?.click(); await fige(500); } },
  { name: 'talents-debut', run: async () => { partie({ classe: 'mage', niveau: 3 }); ui.openPage('talents'); await fige(500); } },
  { name: 'specialisation', run: async () => { partie({ classe: 'rodeur', niveau: 5, talents: { oeil_vif: 2, jambes_legeres: 1 } }); ui.openPage('talents'); await attends(60); root.querySelector('.voie').click(); await fige(500); } },
  { name: 'niveau', run: async () => { partie({ classe: 'soldat', niveau: 3, xp: 40, quetes: { faites: jusqua('f4') } }, ['f4']); ui.onEvent({ type: 'niveau', n: 3, sorts: ['charge'], points: 1 }, state); await attends(1100); } },
  { name: 'decouverte', run: async () => { partie(milieu, ['m5']); await attends(500); ui.onEvent({ type: 'decouverte', nom: 'L’Arbre aux rubans' }, state); await attends(900); } },
  { name: 'coffre', run: async () => { partie(milieu, ['m5']); await attends(500); const o = [piece('coiffe_mailles', 'rare'), piece('casque_cuir', 'soigne')]; ui.onEvent({ type: 'coffre_ouvert', rare: true, objets: o }, state); await attends(900); } },
  { name: 'prete', run: async () => { partie(milieu, ['m5']); await attends(500); ui.onEvent({ type: 'quete_prete', id: 'm5' }, state); await attends(900); } },
  { name: 'veilleuse', run: async () => { partie({ ...milieu, veilleuses: ['foret', 'marais'] }, []); await attends(500); ui.onEvent({ type: 'veilleuse', zone: 'marais' }, state); await attends(1000); } },
  { name: 'zone', run: async () => { partie(milieu); ui.changeZone({ ...ZONES.cols, allumee: false }, () => attends(6000)); await attends(1500); } },
  { name: 'zone-marais', run: async () => { location.hash; partie(milieu); ui.changeZone({ ...ZONES.marais, allumee: true }, () => attends(6000)); await attends(1500); } },
  { name: 'zone-foret', run: async () => { partie(milieu); ui.changeZone({ ...ZONES.foret, allumee: true }, () => attends(6000)); await attends(1500); } },
  { name: 'fin', run: async () => { partie(milieu); ui.onEvent({ type: 'chapitre', n: 1 }, state); await attends(200); root.querySelector('.fin').classList.add('vite'); await attends(700); } },
  { name: 'pause', run: async () => { partie(milieu); ui.openMenu(); await fige(500); } },
];
const seules = new URLSearchParams(location.search).get('seules')?.split(',');
window.__shots = shots.filter((s) => !seules || seules.includes(s.name)).map((s) => ({ name: s.name + suffixe, run: s.run }));
