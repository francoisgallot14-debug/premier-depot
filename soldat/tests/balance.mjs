// Fait jouer des robots pour mesurer la difficulté : « npm run balance ».
// Un robot joue comme un joueur moyen : il se tourne à la main, laisse 0,7 s entre deux sorts, garde ses distances s'il tire de loin,
// et ne sort que 3 fois sur 4 des attaques annoncées, une demi-seconde après les avoir vues.
//   node tests/balance.mjs            tout (moins d'une minute)
//   node tests/balance.mjs mage 10    une classe ou une spécialisation, un niveau, espèce par espèce
import {
  createGame, createMap, update, selectTarget, castSpell, spellStatus, getTarget, targetDistance, poseMob, creeMobs, recalcule, prendTalent,
  BESTIAIRE, CLASSES, SPECIALISATIONS, SORTS, SOLDAT, RANGS, scoreNormal, EMPLACEMENTS, equiper, createRng,
} from '../src/core/index.js';
import { dansForme } from '../src/core/techniques.js';

const DT = 1 / 60;
export const JOUEUR = { reaction: 0.5, adresse: 0.75, entreSorts: 0.7 };

/** Les talents qu'il prend, dans l'ordre. */
const TALENTS_ROBOT = {
  rempart: 'main_ferme main_ferme cuir_tanne bois_double bois_double bois_double riposte riposte eclats tourbillon_de_fer tourbillon_de_fer second_souffle forteresse epaule_en_avant',
  lame: 'main_ferme main_ferme cuir_tanne fil_aiguise fil_aiguise fil_aiguise plaie_ouverte plaie_ouverte sang_chaud sang_chaud elan_rouge soif_de_fer danse_des_lames soif_de_fer',
  traqueur: 'jambes_legeres jambes_legeres tir_en_marchant pointe_lourde pointe_lourde pointe_lourde au_defaut au_defaut fleche_traversante proie_marquee dernier_souffle dernier_souffle fleche_suivante patience',
  trappeur: 'jambes_legeres jambes_legeres tir_en_marchant machoires machoires machoires fioles venin_lent deux_pieges cadeau_de_depart pluie_epaisse pluie_epaisse contagion fioles',
  braise: 'esprit_clair esprit_clair voile_epais braises_vives braises_vives braises_vives mots_presses mots_presses cendres_volantes flammeche sol_brulant coeur_de_forge brasier coeur_de_forge',
  givre: 'esprit_clair esprit_clair voile_epais froid_mordant froid_mordant froid_mordant gel_tenace eclats_de_givre cuirasse_de_glace briser main_froide main_froide grand_hiver gel_tenace',
};
for (const k in TALENTS_ROBOT) TALENTS_ROBOT[k] = TALENTS_ROBOT[k].split(' ');

const PRE = { ...createMap('foret', 7), forNear: () => {}, estRefuge: () => false, profondeur: () => 0, radius: 200 };

/** Un personnage de ce niveau, avec un équipement normal pour ce niveau (au niveau 1 : la tenue de départ), au milieu d'un pré. */
export function personnage({ classe, spe = null, niveau, seed = 1, score = scoreNormal(niveau) }) {
  const s = createGame({ seed, map: PRE, classe, spe: niveau >= 5 ? spe : null, niveau });
  s.mobs = []; s.pnj = []; s.coffres = [];
  if (niveau > 1) for (const e of EMPLACEMENTS) s.equipement[e] = e === 'bouclier' && !CLASSES[classe].bouclier ? null : { ...(s.equipement[e] || { base: 'cape_nuit', rarete: 'commun' }), score };
  const suite = TALENTS_ROBOT[spe || CLASSES[classe].specialisations[0]];
  for (let encore = true; encore;) { encore = false; for (const id of suite) if ((s.hero.talents[id] || 0) < suite.filter((k) => k === id).length && prendTalent(s, id).ok) encore = true; }
  recalcule(s);
  Object.assign(s.hero, { x: 0, z: 0, yaw: 0 });
  s.hero.hp = s.hero.maxHp;
  s.rng = createRng(seed * 31 + 7);
  return s;
}

// ───────────────────────── Le robot ─────────────────────────

export function creeRobot(seed, joueur = JOUEUR) { return { des: createRng(seed * 97 + 5), vu: new Map(), attente: 0, cote: 1, coteT: 0, perdu: 0, fuite: -1, fuiteT: 0, formes: [], garde: [], gardeT: 0, joueur }; }

/** Ce qu'il lance, du plus urgent au moins urgent. d : distance de la cible ; n : monstres au contact ; vie : de 0 à 1 ; gros : élite ou chef. */
const PRIORITES = {
  soldat: ({ h, w, d, n, vie, gros }) => [
    vie < 0.55 && n && 'mur_acier', (vie < 0.75 || gros) && n && 'bouclier', d > 6 && 'charge', !w.effets.saigne && 'entaille',
    (w.hp < w.maxHp * 0.35 || (gros && w.hp > w.maxHp * 0.5)) && 'coup_de_grace', n && 'tourbillon', 'entaille',
  ],
  rodeur: ({ h, w, d, n, tous, gele, gros }) => [
    d > 9 && 'perce_coeur', !w.effets.poison && h.spe === 'trappeur' && 'nasse', d > 6 && d < 12 && 'piege', (h.spe === 'trappeur' ? !w.effets.poison : d < 9 && d > 3 && !gele) && 'fleche_plombee', d < 3.5 && !gele && 'derobade', d < 3.5 && 'piege',
    (tous > 1 || gros || gele) && 'pluie_fleches', d > 3 && 'tir_appuye', 'tir_appuye',
  ],
  mage: ({ h, w, d, n, vie, gele, tous, gros }) => [
    n && (vie < 0.9 || gros) && 'voile', d < 4.6 && !gele && 'onde_froide', w.effets.etourdi?.glace && 'boule_braise', (gele || gros || tous > 1) && 'colonne_feu', d < 9 && !gele && 'eclat_givre',
    d < 3.2 && 'saut_brume', d > 5 && 'tombeau_glace', d > 3 && 'boule_braise', !gele && 'eclat_givre', 'boule_braise',
  ],
};

/** Par où sortir le plus vite ? Il compare huit directions : de côté on court presque aussi vite que devant, en arrière non. */
let _mur = false, _px = 0, _pz = 0;
const touche = (o) => { if (Math.hypot(o.x - _px, o.z - _pz) < o.r + 0.5) _mur = true; };
function parOu(map, h, formes, contact) {
  let best = 0, bt = 1e9;
  for (let k = 0; k < 8; k++) {
    if (contact && (k < 2 || k > 6)) continue;          // au contact, on ne traverse pas le monstre
    const a = k * Math.PI / 4, v = Math.cos(a) < -0.5 ? 3.3 : 5, sx = Math.sin(h.yaw) * Math.cos(a) - Math.cos(h.yaw) * Math.sin(a), sz = Math.cos(h.yaw) * Math.cos(a) + Math.sin(h.yaw) * Math.sin(a);
    let l = 0.25;
    while (l < 8 && formes.some((f) => dansForme(f, { x: h.x + sx * l, z: h.z + sz * l }))) l += 0.25;
    // un rocher ou un arbre en travers : il le voit, et choisit un autre côté
    _mur = false;
    for (let q = 0.75; q <= l + 0.75; q += 0.75) { _px = h.x + sx * q; _pz = h.z + sz * q; map.forNear(_px, _pz, 3, touche); }
    if (_mur) l += 4;
    if (l / v < bt - 0.01) { bt = l / v; best = a; }
  }
  return best;
}

const _i = { avance: 0, cote: 0, tourne: 0 };
export function joue(s, r) {
  const h = s.hero, tir = !!CLASSES[h.classe].projectile;
  _i.avance = _i.cote = _i.tourne = 0;
  let w = getTarget(s), tous = 0, n = 0, pres = null, dp = 1e9, renfort = null;
  for (const m of s.mobs) {
    if (m.mode === 'dead') continue;
    const dd = Math.hypot(m.x - h.x, m.z - h.z) - m.rayon + 0.5;
    if (m.mode === 'chase') { tous++; if (dd < 3.2) n++; }
    if (dd < dp) { dp = dd; pres = m; }
    if (m.renfort && m.mode === 'chase' && (!renfort || m.hp < renfort.hp)) renfort = m;
  }
  if (!w || (w.mode === 'return' && pres)) { if (!pres) return _i; selectTarget(s, pres.id); w = pres; }
  if (renfort && !w.renfort) { selectTarget(s, renfort.id); w = renfort; }       // d'abord les renforts : ils tombent vite
  const d = targetDistance(s), dyaw = Math.atan2(w.x - h.x, w.z - h.z) - h.yaw, ecart = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));

  // se tourner, avec un petit retard
  if (Math.abs(ecart) > (tir ? 0.35 : 0.5)) r.perdu += DT; else if (Math.abs(ecart) < 0.12) r.perdu = 0;
  if (r.perdu > 0.2) _i.tourne = -Math.max(-1, Math.min(1, ecart * 3));

  // sortir de ce qui est annoncé, ou de ce qui brûle au sol
  if ((r.fuiteT -= DT) <= 0) {
    r.fuite = -1;
    r.formes.length = 0;
    for (const a of s.annonces) {
      let v = r.vu.get(a.uid);
      if (v === undefined) r.vu.set(a.uid, v = r.des.next() < r.joueur.adresse ? r.joueur.reaction * r.des.range(0.75, 1.3) : 99);
      if (a.t >= v) r.formes.push({ ...a, rayon: a.rayon + 0.35, largeur: a.largeur + 0.7 });
    }
    for (const z of s.zonesSol) {
      if (z.de === 'hero') continue;
      let v = r.vu.get(z.uid);
      if (v === undefined) r.vu.set(z.uid, v = r.joueur.reaction * r.des.range(0.75, 1.3) + z.delai);
      if (z.t >= v) r.formes.push({ forme: 'cercle', x: z.x, z: z.z, rayon: z.rayon + 0.35 });
    }
    if (r.formes.some((f) => dansForme(f, h))) { r.fuite = parOu(s.map, h, r.formes, d < 3); r.fuiteT = 0.15; }
  }
  if (r.fuite >= 0) {
    _i.avance = Math.cos(r.fuite); _i.cote = Math.sin(r.fuite);
  } else if (tir) {
    // il garde ses distances : recule si la cible est ralentie ou approche, avance si elle est loin, et ne reste pas planté devant un tireur
    const gele = w.effets.ralenti || w.effets.racine || w.effets.etourdi, tireur = BESTIAIRE[w.espece].allure === 'tire';
    if (d > 13) _i.avance = 1; else if (d < 10 && w.mode === 'chase' && (gele || d < 5) && !tireur) _i.avance = -1;
    if (tireur) { if ((r.coteT -= DT) < 0) { r.coteT = r.des.range(0.8, 1.8); r.cote = -r.cote; } _i.cote = r.cote; }
    // il ne recule pas jusqu'à perdre son adversaire : loin de chez le monstre, il tourne autour de lui au lieu de reculer
    if (_i.avance < 0 && Math.hypot(w.homeX - h.x, w.homeZ - h.z) > w.trace.laisse * 0.5) { _i.avance = -0.15; _i.cote = 1; }
  } else {
    if (Math.abs(ecart) < 0.8 && d > 2) _i.avance = 1;
  }

  // il ne rentre pas de lui-même dans ce qu'il voit au sol, ni dans la trajectoire d'une flèche qui vient de partir
  if (r.formes.length) { r.garde = r.formes.slice(); r.gardeT = 0.45; } else if ((r.gardeT -= DT) < 0) r.garde.length = 0;
  if (r.fuite < 0 && r.garde.length && (_i.avance || _i.cote)) {
    const l = 0.8 / Math.hypot(_i.avance, _i.cote), x = h.x + (Math.sin(h.yaw) * _i.avance - Math.cos(h.yaw) * _i.cote) * l, z = h.z + (Math.cos(h.yaw) * _i.avance + Math.sin(h.yaw) * _i.cote) * l;
    if (r.garde.some((f) => dansForme(f, { x, z }))) _i.avance = _i.cote = 0;
  }

  // les sorts
  if ((r.attente -= DT) <= 0 && h.alive) {
    const c = { h, w, d, n, tous, vie: h.hp / h.maxHp, gele: !!(w.effets.ralenti || w.effets.racine || w.effets.etourdi), gros: w.rang !== 'normal' };
    for (const id of PRIORITES[h.classe](c)) {
      if (!id || !h.sorts.includes(id) || (r.fuite >= 0 && SORTS[id].incantation) || !spellStatus(s, id).usable) continue;
      castSpell(s, id);
      r.attente = r.joueur.entreSorts;
      break;
    }
  }
  return _i;
}

/** Un combat contre `n` monstres. Renvoie { gagne, vie (0 à 1), t (depuis son premier geste), touches, evites }. */
export function combat({ classe, spe, niveau, espece, n = 1, seed = 1, max = 150, joueur = JOUEUR, niveauMob = niveau, rang }) {
  const s = personnage({ classe, spe, niveau, seed }), r = creeRobot(seed, joueur), h = s.hero;
  for (let i = 0; i < n; i++) { const m = poseMob(s, espece, (i - (n - 1) / 2) * 2.6, 15 + (i % 2), { niveau: niveauMob, rang, camp: 1 }); }
  let debut = null, touches = 0, evites = 0;
  for (let t = 0; t < max; t += DT) {
    for (const e of update(s, joue(s, r), DT)) {
      if (debut === null && (e.type === 'incante' || e.type === 'sort' || e.type === 'swing' || (e.type === 'hit' && e.target === 'hero'))) debut = t;
      if (e.type === 'technique_touche') { if (e.touche) touches++; else evites++; }
    }
    if (!h.alive) return { gagne: false, vie: 0, t: t - (debut || 0), touches, evites };
    if (s.mobs.every((m) => m.mode === 'dead' && !(m.seReleve > 0))) return { gagne: true, vie: h.hp / h.maxHp, t: t - debut, touches, evites };
  }
  return { gagne: false, vie: h.hp / h.maxHp, t: max, touches, evites };
}

export function mesure(o, N) {
  const l = Array.from({ length: N }, (_, i) => combat({ ...o, seed: i + 1 })), gagnes = l.filter((x) => x.gagne), moy = (t, f) => (t.length ? t.reduce((a, x) => a + f(x), 0) / t.length : 0);
  return { gagne: gagnes.length / N, t: moy(gagnes, (x) => x.t), vie: moy(l, (x) => x.vie) };
}
const pc = (v) => `${Math.round(v * 100)} %`, sec = (v) => (v ? `${v.toFixed(1)} s` : '-');
export const normaux = (niveau) => Object.values(BESTIAIRE).filter((f) => f.rang === 'normal' && f.niveaux[0] <= niveau && f.niveaux[1] >= niveau).map((f) => f.id);

// ───────────────────────── Le tableau ─────────────────────────

function tout() {
  const debut = performance.now(), lignes = [];
  for (const niveau of [1, 3, 5, 8, 10, 12, 14]) {
    const qui = niveau < 5 ? Object.keys(CLASSES).map((classe) => ({ classe })) : Object.values(SPECIALISATIONS).map((s) => ({ classe: s.classe, spe: s.id }));
    for (const q of qui) {
      const un = normaux(niveau).map((espece) => mesure({ ...q, niveau, espece }, 5)), trois = normaux(niveau).map((espece) => mesure({ ...q, niveau, espece, n: 3 }, 2));
      const m = (t, f) => t.reduce((a, x) => a + f(x), 0) / t.length;
      lignes.push({ niveau, qui: q.spe || q.classe, 'un contre un': pc(m(un, (x) => x.gagne)), durée: sec(m(un, (x) => x.t)), 'vie restante': pc(m(un, (x) => x.vie)), 'contre trois': pc(m(trois, (x) => x.gagne)), 'durée ': sec(m(trois, (x) => x.t)) });
    }
  }
  console.table(lignes);
  const chefs = [];
  for (const [espece, niveau, rang] of [['chef_brigand', 4], ['loup', 5, 'elite'], ['croc_gris', 5], ['noye', 9, 'elite'], ['roi_vesse', 10], ['yeti', 13, 'elite'], ['vouivre', 14], ['capitaine', 15]]) {
    const ligne = { chef: BESTIAIRE[espece].nom, rang: rang || BESTIAIRE[espece].rang, niveau };
    const qui = niveau < 5 ? Object.keys(CLASSES).map((classe) => ({ classe })) : Object.values(SPECIALISATIONS).map((s) => ({ classe: s.classe, spe: s.id }));
    for (const q of qui) { const r = mesure({ ...q, niveau, espece, rang }, 16); ligne[q.spe || q.classe] = `${pc(r.gagne)} · ${sec(r.t)}`; }
    chefs.push(ligne);
  }
  console.table(chefs);
  console.log(`${((performance.now() - debut) / 1000).toFixed(0)} s de calcul`);
}
function detail(qui, niveau) {
  const spe = SPECIALISATIONS[qui], classe = spe ? spe.classe : qui, lignes = [];
  const especes = Object.values(BESTIAIRE).filter((f) => f.niveaux[0] <= niveau && f.niveaux[1] >= niveau).map((f) => f.id);
  for (const espece of especes) for (const n of BESTIAIRE[espece].rang === 'normal' ? [1, 3] : [1]) {
    const r = mesure({ classe, spe: spe?.id, niveau, espece, n }, 12);
    lignes.push({ espece, n, gagne: pc(r.gagne), durée: sec(r.t), 'vie restante': pc(r.vie) });
  }
  console.table(lignes);
}
if (process.argv[1]?.endsWith('balance.mjs')) { if (process.argv[2]) detail(process.argv[2], +process.argv[3] || 1); else tout(); }
