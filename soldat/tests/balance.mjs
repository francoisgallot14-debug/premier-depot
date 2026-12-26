// Fait jouer des robots pour mesurer la difficulté : « npm run balance ».
// Un robot joue comme un joueur moyen : il se tourne à la main, laisse 0,7 s entre deux sorts, garde ses distances s'il tire de loin,
// et ne sort que 3 fois sur 4 des attaques annoncées, une demi-seconde après les avoir vues.
// Deux robots : l'HABITUÉ (JOUEUR), et le MALADROIT, plus lent, qui se trompe une fois sur deux et recule sans regarder derrière lui.
// Les chefs et les groupes sont réglés sur le maladroit : c'est lui, le joueur moyen, à son premier essai.
//   node tests/balance.mjs            tout, joué par le maladroit, dans un pré (moins d'une minute)
//   node tests/balance.mjs mage 10    une classe ou une spécialisation, un niveau, espèce par espèce
//   node tests/balance.mjs terrain marais   le maladroit attaque chaque groupe de la zone là où il vit, sur la vraie carte (une à deux minutes)
//                                            ensuite, au choix : une spécialisation (ou « toutes »), et le nombre d'essais (4)
import {
  createGame, createMap, update, selectTarget, basculeAttaque, castSpell, spellStatus, getTarget, targetDistance, poseMob, creeMobs, recalcule, prendTalent,
  BESTIAIRE, CLASSES, SPECIALISATIONS, SORTS, ZONES, QUETES, ORDRE_QUETES, existe, scoreAttendu, EMPLACEMENTS, equiper, createRng,
} from '../src/core/index.js';
import { dansForme } from '../src/core/techniques.js';

const DT = 1 / 60;
/** reaction : secondes avant de réagir. adresse : part des annonces qu'il comprend. regarde : chance de remarquer un groupe tranquille derrière lui. */
export const JOUEUR = { reaction: 0.5, adresse: 0.75, entreSorts: 0.7, regarde: 0.7 };
export const MALADROIT = { reaction: 0.8, adresse: 0.5, entreSorts: 1.2, regarde: 0.3 };
/** Il ne sort jamais des attaques annoncées, et cherche ses boutons : la première demi-heure de quelqu'un qui n'a jamais joué. */
export const DEBUTANT = { reaction: 1.2, adresse: 0, entreSorts: 1.8, regarde: 0 };

/** Les talents qu'il prend, dans l'ordre. */
export const TALENTS_ROBOT = {
  rempart: 'main_ferme main_ferme cuir_tanne bois_double bois_double bois_double riposte riposte eclats tourbillon_de_fer tourbillon_de_fer second_souffle forteresse epaule_en_avant',
  lame: 'main_ferme main_ferme cuir_tanne fil_aiguise fil_aiguise fil_aiguise plaie_ouverte plaie_ouverte sang_chaud sang_chaud elan_rouge soif_de_fer danse_des_lames soif_de_fer',
  traqueur: 'jambes_legeres jambes_legeres tir_en_marchant pointe_lourde pointe_lourde pointe_lourde au_defaut au_defaut fleche_traversante proie_marquee dernier_souffle dernier_souffle fleche_suivante patience',
  trappeur: 'jambes_legeres jambes_legeres tir_en_marchant machoires machoires machoires fioles venin_lent deux_pieges cadeau_de_depart pluie_epaisse pluie_epaisse contagion fioles',
  braise: 'esprit_clair esprit_clair voile_epais braises_vives braises_vives braises_vives mots_presses mots_presses cendres_volantes flammeche sol_brulant coeur_de_forge brasier coeur_de_forge',
  givre: 'esprit_clair esprit_clair voile_epais froid_mordant froid_mordant froid_mordant gel_tenace eclats_de_givre cuirasse_de_glace briser main_froide main_froide grand_hiver gel_tenace',
};
for (const k in TALENTS_ROBOT) TALENTS_ROBOT[k] = TALENTS_ROBOT[k].split(' ');

/** Un pré : cette carte sans un arbre, sans eau, et le refuge à dix kilomètres (la partie le range d'après zone.refuge : voir vivante, map.js). */
export const pre = (map) => ({ ...map, zone: { ...map.zone, refuge: { ...map.zone.refuge, x: 1e4, z: 1e4 } }, forNear: () => {}, estRefuge: () => false, profondeur: () => 0 });
const PRE = { ...pre(createMap('foret', 7)), radius: 200 };

/** Plus un monstre, et aucun ne revient s'installer (tant qu'aucune quête ne bouge : voir accordeMobs). Pour poser les siens avec poseMob. */
export function vide(s) { s.mobs = []; s.monde.attend = false; return s; }
/** Un monde où aucun monstre ne vit, quoi qu'il arrive à l'histoire : pour jouer les quêtes sans se faire mordre. */
export const desert = (s) => Object.defineProperty(s, 'mobs', { get: () => [], set() {} });

/** Un personnage de ce niveau, avec un équipement normal pour ce niveau (au niveau 1 : la tenue de départ), au milieu d'un pré. */
export function personnage({ classe, spe = null, niveau, seed = 1, score = scoreAttendu(niveau) }) {
  const s = createGame({ seed, map: PRE, classe, spe: niveau >= 5 ? spe : null, niveau });
  vide(s); s.pnj = []; s.coffres = [];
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

export function creeRobot(seed, joueur = JOUEUR) { return { des: createRng(seed * 97 + 5), vu: new Map(), attente: 0, cote: 1, coteT: 0, perdu: 0, fuite: -1, fuiteT: 0, recul: Math.PI, reculT: 0, formes: [], garde: [], gardeT: 0, joueur }; }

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

/** De quel côté prendre ses distances ? Droit en arrière, ou en biais s'il y a derrière un tronc, de l'eau ou un groupe tranquille qu'il a remarqué. */
const ARRIERE = [Math.PI, 2.3, -2.3], AUTOUR = [1.72, -1.72, 1.2, -1.2];
function choisitRecul(s, r, w, cotes) {
  const h = s.hero;
  let best = cotes[0], bp = 1e9;
  for (const a of cotes) {
    const sx = Math.sin(h.yaw) * Math.cos(a) - Math.cos(h.yaw) * Math.sin(a), sz = Math.cos(h.yaw) * Math.cos(a) + Math.sin(h.yaw) * Math.sin(a), x = h.x + sx * 6, z = h.z + sz * 6;
    let p = (a === cotes[0] ? 0 : 0.6) + (a === r.recul ? 0 : 0.5) + (s.map.profondeur(x, z) > 0.1 ? 1.5 : 0) + Math.max(0, Math.hypot(x, z) + 3 - s.map.radius);
    _mur = false;
    for (let q = 0.75; q <= 3; q += 0.75) { _px = h.x + sx * q; _pz = h.z + sz * q; s.map.forNear(_px, _pz, 3, touche); }
    if (_mur) p += 3;
    for (const m of s.mobs) {
      if (m === w || m.mode === 'dead') continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (m.mode === 'chase') { if (d < 4) p += 0.5; continue; }
      if (d > 14 || (m.mode !== 'idle' && m.mode !== 'wander')) continue;
      const cle = `m${m.id}`;
      let v = r.vu.get(cle);
      if (v === undefined) r.vu.set(cle, v = r.des.next() < (r.joueur.regarde ?? 1));
      if (v) p += Math.max(0, m.fiche.vision + 3 - d);
    }
    if (p < bp) { bp = p; best = a; }
  }
  r.recul = best; r.reculP = bp;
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
  if (!h.attaque) basculeAttaque(s, true);                                             // le bouton Attaque reste allumé tant qu'il se bat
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
    if (_i.avance < 0) {
      if ((r.reculT -= DT) <= 0) { r.reculT = 0.4; choisitRecul(s, r, w, Math.hypot(w.homeX - h.x, w.homeZ - h.z) > w.trace.laisse * 0.5 ? AUTOUR : ARRIERE); }
      _i.avance = Math.cos(r.recul); _i.cote = Math.sin(r.recul);
    }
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

/** Un combat contre `n` monstres. score : celui de tout son équipement (sinon, le score normal de son niveau). Renvoie { gagne, vie (0 à 1), t (depuis son premier geste), touches, evites }. */
export function combat({ classe, spe, niveau, espece, n = 1, seed = 1, max = 150, joueur = JOUEUR, niveauMob = niveau, rang, score }) {
  const s = personnage({ classe, spe, niveau, seed, score }), r = creeRobot(seed, joueur), h = s.hero;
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
      const un = normaux(niveau).map((espece) => mesure({ ...q, niveau, espece, joueur: MALADROIT }, 5)), trois = normaux(niveau).map((espece) => mesure({ ...q, niveau, espece, n: 3, joueur: MALADROIT }, 2));
      const m = (t, f) => t.reduce((a, x) => a + f(x), 0) / t.length;
      lignes.push({ niveau, qui: q.spe || q.classe, 'un contre un': pc(m(un, (x) => x.gagne)), durée: sec(m(un, (x) => x.t)), 'vie restante': pc(m(un, (x) => x.vie)), 'contre trois': pc(m(trois, (x) => x.gagne)), 'durée ': sec(m(trois, (x) => x.t)) });
    }
  }
  console.table(lignes);
  const chefs = [];
  for (const [espece, niveau, rang] of [['chef_brigand', 4], ['loup', 5, 'elite'], ['croc_gris', 5], ['noye', 9, 'elite'], ['roi_vesse', 10], ['yeti', 13, 'elite'], ['vouivre', 14], ['capitaine', 15]]) {
    const ligne = { chef: BESTIAIRE[espece].nom, rang: rang || BESTIAIRE[espece].rang, niveau };
    const qui = niveau < 5 ? Object.keys(CLASSES).map((classe) => ({ classe })) : Object.values(SPECIALISATIONS).map((s) => ({ classe: s.classe, spe: s.id }));
    for (const q of qui) { const r = mesure({ ...q, niveau, espece, rang, joueur: MALADROIT }, 16); ligne[q.spe || q.classe] = `${pc(r.gagne)} · ${sec(r.t)}`; }
    chefs.push(ligne);
  }
  console.table(chefs);
  console.log(`${((performance.now() - debut) / 1000).toFixed(0)} s de calcul`);
}
/** Le premier moment de l'histoire où ce groupe vit là : de quoi le donner à createGame. En forêt, la Blême en cache beaucoup, et certains ne viennent que pour une quête. */
const MOMENTS = new Map();
export function moment(zone, m) {
  if (!MOMENTS.has(m)) {
    const avant = (id) => [...new Set(QUETES[id].requiert.flatMap((k) => [...avant(k), k]))];
    const ids = ORDRE_QUETES.filter((id) => QUETES[id].zone === zone);
    let quetes = null;
    for (let i = 0; i < ids.length && !quetes; i++) for (const encours of [{}, { [ids[i]]: { compte: [] } }]) {
      const o = { faites: avant(ids[i]), encours };
      if (!quetes && existe(createGame({ seed: 1, zone, quetes: o }), zone, m)) quetes = o;
    }
    if (!quetes) throw new Error(`${zone} : ${m.n} ${m.espece} en ${m.x}, ${m.z} ne vit là à aucun moment de l’histoire`);
    MOMENTS.set(m, quetes);
  }
  return MOMENTS.get(m);
}
/**
 * Sur le vrai terrain, au moment de l'histoire où le groupe y vit, avec ses arbres, son eau et ses voisins : le robot arrive par le chemin, à 17 m du groupe, et se bat.
 * Les groupes qu'il aurait dû vaincre avant d'arriver là sont déjà couchés. Un combat qui n'en finit pas (il recule jusqu'au refuge) ne compte pas comme perdu.
 */
export function surPlace({ zone, k, spe, seed, joueur = MALADROIT, nav }) {
  const z = ZONES[zone], m = z.meutes[k], classe = SPECIALISATIONS[spe].classe, niveau = m.niveaux[0], modele = personnage({ classe, spe, niveau, seed });
  const s = createGame({ seed, zone, classe, niveau, spe: niveau >= 5 ? spe : null, quetes: moment(zone, m) }), h = s.hero, n = nav(s.map), R = s.map.refuge, champ = n.vers(R.x, R.z, 5);      // le refuge du moment : il a pu grandir, et ses murs avec lui
  h.talents = { ...modele.hero.talents }; s.equipement = modele.equipement;
  recalcule(s);
  h.hp = h.maxHp;
  const largeur = Math.sqrt(champ.length), loin = (c, o) => Math.hypot(n.x(c) - o.x, n.z(c) - o.z);
  let c = n.pres(m.x, m.z, 6);
  for (let i = 0; i < 400 && loin(c, m) < 17 && loin(c, R) > R.r + 2; i++) {
    let b = c;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (champ[c + dj * largeur + di] < champ[b]) b = c + dj * largeur + di;
    if (b === c) break;
    c = b;
  }
  Object.assign(h, { x: n.x(c), z: n.z(c) });
  h.yaw = Math.atan2(m.x - h.x, m.z - h.z);
  const camp = s.mobs.find((w) => w.meute === m).camp, siens = s.mobs.filter((w) => w.camp === camp), r = creeRobot(seed, joueur), voisins = new Set();
  for (const o of s.mobs) if (o.camp !== camp && Math.hypot(o.homeX - h.x, o.homeZ - h.z) < 14) { o.mode = 'dead'; o.hp = 0; }
  let debut = null, t = 0;
  for (; t < 150 && h.alive; t += DT) {
    let w = null, d = 18;
    for (const o of s.mobs) {
      if (o.mode !== 'chase' && o.mode !== 'alert') continue;
      if (o.camp !== camp && !o.renfort) voisins.add(o.camp);
      const e = Math.hypot(o.x - h.x, o.z - h.z);
      if (e < d) { d = e; w = o; }
    }
    w ||= siens.filter((o) => o.mode !== 'dead' || o.seReleve > 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    if (!w) break;
    if (h.targetId !== w.id) selectTarget(s, w.id);
    const i = joue(s, r);
    if (s.map.estRefuge(h.x, h.z)) { i.avance = 1; i.cote = 0; }           // rentré au refuge : il en ressort
    update(s, i, DT);
    if (debut === null && h.inCombat) debut = t;
  }
  return { gagne: h.alive, long: t >= 150, t: t - (debut || 0), vie: h.hp / h.maxHp, voisins: voisins.size };
}
/** Tous les groupes d'une zone : { groupe, taille, chef, [spé]: [combats] }. */
export async function mesureTerrain(zone, spes, essais = 4, joueur = MALADROIT) {
  const histoire = './histoire.mjs', { navDe } = await import(histoire), vus = new Set(), lignes = [];      // une variable : demo/effets-jeu.js embarque ce robot dans une page, sans Node
  ZONES[zone].meutes.forEach((m, k) => {
    const cle = m.groupe || k;
    if (vus.has(cle)) return;
    vus.add(cle);
    const camp = m.groupe ? ZONES[zone].meutes.filter((o) => o.groupe === m.groupe) : [m];
    const l = { groupe: `${camp.map((o) => `${o.n} ${o.espece}`).join(' + ')}, niveau ${m.niveaux[0]}`, taille: camp.reduce((a, o) => a + o.n, 0), chef: m.rang === 'chef' };
    for (const spe of spes) l[spe] = Array.from({ length: essais }, (_, i) => surPlace({ zone, k, spe, seed: i + 1, joueur, nav: navDe }));
    lignes.push(l);
  });
  return lignes;
}
async function terrain(zone, qui, essais) {
  const spes = SPECIALISATIONS[qui] ? [qui] : Object.keys(SPECIALISATIONS), l = await mesureTerrain(zone, spes, essais), moy = (t, f) => t.reduce((a, x) => a + f(x), 0) / (t.length || 1);
  const dit = (c) => `${pc(moy(c, (x) => +x.gagne))} · ${sec(moy(c.filter((x) => x.gagne && !x.long), (x) => x.t))} · vie ${pc(moy(c, (x) => x.vie))}`;
  console.table(l.map((o) => Object.fromEntries([['groupe', o.groupe], ...spes.map((s) => [s, dit(o[s])])])));
  const genre = (o) => (o.chef ? 'un chef' : ['', 'contre un', 'contre deux'][o.taille] || 'contre trois');
  console.table(spes.map((s) => Object.fromEntries([['qui', s], ...['contre un', 'contre deux', 'contre trois', 'un chef'].map((g) => [g, dit(l.filter((o) => genre(o) === g).flatMap((o) => o[s]))]), ['groupes attirés', l.flatMap((o) => o[s]).reduce((a, x) => a + x.voisins, 0)]])));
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
if (process.argv[1]?.endsWith('balance.mjs')) { const [, , quoi, a, b, n] = process.argv; if (quoi === 'terrain') terrain(a || 'foret', b, +n || 4); else if (quoi) detail(quoi, +a || 1); else tout(); }
