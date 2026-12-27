// Les monstres. Un seul programme pour toutes les espèces : ce qui les distingue est dans leur fiche (bestiaire.js).
// Les grosses attaques annoncées au sol sont dans techniques.js.
import { GROS, POURSUITE, RANGS, SORTS } from './data.js';
import { BESTIAIRE, DESEQUILIBRE } from './bestiaire.js';
import { ZONES } from './zones.js';
import { collide, steer, facteurSol } from './map.js';
import { angleDiff, dist, emit, entre, turn, yawTo } from './outils.js';
import { enleveEffets, poseEffet, sansEffet, stepEffets, vitesseDe } from './effets.js';
import { fight, hurtHero, nextTarget } from './heros.js';
import { gagneXp, MONSTRES, xpMonstre } from './niveaux.js';
import { laisseButin } from './objets.js';
import { laisseRepas } from './repas.js';
import { lieuSur } from './monde.js';
import { CAMP, existe } from './camp.js';
import { vrai } from './conditions.js';
import { monstreTue, zone } from './sorts.js';
import { annule, choisitTechnique, stepTechnique } from './techniques.js';
import { gestesDonnes, oublieGestes } from './gestes.js';

const RENFORT = { pv: 0.4, degats: 0.6 };   // un renfort appelé par un chef est moins solide et frappe moins fort
const DISTRAIT = 0.55;            // pendant que le personnage se bat, les groupes voisins le remarquent de bien moins loin : on recule sans voir derrière soi
const SOMMEIL = 60;               // au-delà, un monstre tranquille ne bouge plus : personne ne le voit
const COURT = 1.7, CERCLE = 1.45; // distances de combat d'un monstre de la taille d'un loup

// ───────────────────────── Naissance ─────────────────────────

/** Un monstre. `bleed` et `slow` sont les anciens noms de ses effets saigne et ralenti. */
class Mob {
  constructor(id, espece) { this.id = id; this.espece = espece; this.effets = sansEffet(); }
  get fiche() { return BESTIAIRE[this.espece]; }
  get bleed() { return this.effets.saigne; }
  set bleed(v) { this.effets.saigne = v && { parSeconde: SORTS.entaille.saignement, intervalle: 1, k: 1, ...v }; }
  get slow() { return this.effets.ralenti; }
  set slow(v) { this.effets.ralenti = v && { parSeconde: 0, k: SORTS.bolas.vitesseCible, ...v }; }
}

/** Peuple state.mobs d'après les meutes de la zone. Efface tout ce qui volait ou traînait au sol. */
export function creeMobs(state, zoneId) {
  state.mobs = [];
  state.tirs = []; state.zonesSol = []; state.annonces = [];
  state.prochainMob = 1;
  state.hero.targetId = null;
  ZONES[zoneId].meutes.forEach((meute) => { if (existe(state, zoneId, meute)) peuple(state, meute); });
}
/** Fait naître une meute. Celles du même `groupe` s'entraident : elles partagent le même numéro de camp. */
function peuple(state, meute) {
  const { meutes } = ZONES[state.zone], camp = meutes.findIndex((m) => m === meute || (meute.groupe && m.groupe === meute.groupe));
  for (let n = 0; n < meute.n; n++) nouveau(state, meute, camp, n);
}

const NAIT = 24;                  // m : une meute ne s'installe jamais sous nos yeux
/**
 * L'histoire a bougé : de nouvelles meutes s'installent, d'autres s'en vont, toujours loin du personnage.
 * Renvoie true s'il reste quelque chose à faire quand il sera plus loin.
 */
export function accordeMobs(state) {
  const h = state.hero;
  let reste = false;
  for (const meute of ZONES[state.zone].meutes) {
    const veut = existe(state, state.zone, meute);
    let la = false;
    for (const w of state.mobs) {
      if (w.meute !== meute || w.renfort) continue;
      la = true;
      if (veut) break;
      if (w.mode === 'dead' ? w.deadT > w.fiche.cadavre : (w.mode === 'idle' || w.mode === 'wander') && dist(w, h) > CAMP.loin) w.parti = true; else reste = true;
    }
    if (!veut || la) continue;
    if (Math.hypot(h.x - meute.x, h.z - meute.z) < NAIT) reste = true; else peuple(state, meute);
  }
  return reste;
}

function nouveau(state, meute, camp, n) {
  const m = new Mob(state.prochainMob++, meute.espece);
  Object.assign(m, { meute, camp, homeX: meute.x, homeZ: meute.z, renfort: false, maitre: null });
  state.mobs.push(m);
  naissance(state, m, n);
  return m;
}

/**
 * Pose un monstre à un endroit précis (histoire, essais, renforts).
 * @param {{niveau?:number, rang?:string, nom?:string, renfort?:boolean, maitre?:number, camp?:number, r?:number}} [o]
 */
export function poseMob(state, espece, x, z, o = {}) {
  const f = BESTIAIRE[espece], n = o.niveau ?? f.niveaux[0];
  const m = nouveau(state, { x, z, r: o.r ?? 5, n: 1, espece, niveaux: [n, n], rang: o.rang, nom: o.nom }, o.camp ?? -state.prochainMob, 0);
  Object.assign(m, { x, z, renfort: !!o.renfort, maitre: o.maitre ?? null });
  if (m.renfort) { m.hp = m.maxHp = Math.round(m.maxHp * RENFORT.pv); m.force *= RENFORT.degats; m.forceT *= RENFORT.degats; }
  return m;
}

function naissance(state, w, i = 0) {
  const { rng } = state, f = w.fiche, meute = w.meute;
  const a = i * 2.2 + rng.range(0, 1.2), d = meute.n === 1 ? rng.range(0, 1) : rng.range(1.6, 3);
  const p = collide(state.map, { x: meute.x + Math.cos(a) * d, z: meute.z + Math.sin(a) * d }, f.rayon);
  const k = rng.next(), rang = meute.rang || f.rang, rare = rang === 'elite' && f.rang === 'normal';   // un élite d'une espèce ordinaire est plus grand
  const niveau = rng.int(meute.niveaux[0], meute.niveaux[1]);
  Object.assign(w, {
    x: p.x, z: p.z,
    yaw: rng.range(-Math.PI, Math.PI), speed: 0,
    niveau, rang, nom: meute.nom || f.nom,
    trace: rang === 'normal' ? f : GROS,                      // jusqu'où il poursuit : laisse, semeA, semeEn
    size: (f.taille[0] + k * (f.taille[1] - f.taille[0])) * (rare ? 1.3 : 1), rayon: f.rayon * (rare ? 1.2 : 1), coat: rng.int(0, 2),
    maxHp: Math.round((f.pv[0] + k * (f.pv[1] - f.pv[0])) * MONSTRES.pv[niveau] * RANGS[rang].pv),
    // par quoi ses dégâts sont multipliés : coups ordinaires, attaques annoncées
    force: MONSTRES.degats[niveau] * RANGS[rang].degats, forceT: MONSTRES.degats[niveau] * RANGS[rang].technique,
    mode: 'idle',             // idle | wander | alert | chase | return | dead
    modeT: rng.range(1, 5),   // temps restant dans ce mode
    goal: null,
    biteCd: rng.range(0.2, 0.8),
    bite: null,               // l'attaque en cours : {t, hitAt, dur, landed, elan (vitesse du bond), tir (true : il tire)}
    souffle: f.souffle,       // secondes de sprint qui lui restent
    semeT: 0,                 // temps passé loin du personnage pendant la poursuite
    hurtT: 9,                 // temps depuis le dernier coup reçu
    lien: 99,                 // temps depuis le dernier coup échangé, dans un sens ou dans l'autre (voir POURSUITE)
    vain: 0,                  // temps passé à poursuivre quelqu'un qui ne le frappe pas
    promene: 0, allant: 1,    // temps passé à courir après le personnage sans le toucher ; ce que ça lui donne de vitesse en plus (chefs)
    buteT: 0, buteD: 0, buteX: 0, buteZ: 0, renonce: 0, boude: false,       // il n'arrive pas jusqu'au personnage : depuis combien de temps, d'aussi près que quand, et où est le personnage ; puis il renonce
    trajet: [], rentre: 0,    // les endroits par où il est passé en poursuivant : il rentre par le même chemin, sans buter contre une falaise
    deadT: 0,
    haut: f.hauteur,          // hauteur au-dessus du sol (vol, bond)
    sens: rng.next() < 0.5 ? -1 : 1,
    technique: null,          // l'attaque annoncée en cours (voir techniques.js)
    recup: 0, recupMax: 0,    // après une grosse attaque : planté là
    desequilibre: 0,          // elle a manqué : il reçoit plus de dégâts pendant ce temps
    repos: entre(state, f.repos),
    attente: f.liste.map((t) => (t.premiere ? entre(state, t.premiere) : 0)),   // temps avant chaque technique
    phase: 0, entree: null,
    ecartT: 0, ecartCd: 0, ecartX: 0, ecartZ: 0,                                // le pas de côté de la chauve-souris
    pare: 0, pareCd: f.pare ? entre(state, f.pare.premiere) : 0,                // la garde levée
    dissipeCd: 0,
    releve: false, seReleve: 0,                                                 // le noyé se relève une fois
    saut: null,               // {t, dur, x0, z0, x1, z1, h}
  });
  w.effets = sansEffet();
  w.hp = w.maxHp;
}

// Le bestiaire prêt à l'emploi : les techniques en liste, et pour chaque phase les numéros de celles qu'on peut lancer.
for (const f of Object.values(BESTIAIRE)) {
  f.liste = Object.values(f.techniques);
  f.tours = (f.phases || [{ techniques: Object.keys(f.techniques) }]).map((p) => p.techniques.map((id) => f.liste.findIndex((t) => t.id === id)));
}

export function getWolf(state, id) {
  for (const w of state.mobs || state.wolves) if (w.id === id) return w;
  return null;
}
/** L'étape où en est un chef : ce qui change dans cette phase (voir `phases` dans sa fiche). */
const phaseDe = (w) => w.fiche.phases?.[w.phase] || null;

// ───────────────────────── Blessé, tué ─────────────────────────

/**
 * Un monstre reçoit des dégâts déjà calculés.
 * @param {string} source 'auto', l'id d'un sort, 'saignement', 'brulure', 'poison', 'renvoi', 'eclats', 'brasier'…
 */
export function hurtMob(state, w, amount, source, decisif = false) {
  if (w.mode === 'dead') return;
  const f = w.fiche, h = state.hero, lent = source === 'saignement' || source === 'brulure' || source === 'poison';
  fight(state);
  if (w.renonce > 0) { if (!lent) emit(state, 'esquive', { id: w.id, x: w.x, z: w.z }); return; }      // on le tirait d'un endroit où il ne peut pas venir : il s'en va, et rien ne le touche
  if (w.haut > 2 && w.technique?.def.envol) { w.lien = w.vain = 0; emit(state, 'esquive', { id: w.id, x: w.x, z: w.z }); return; }   // en plein vol : hors d'atteinte
  let k = (w.effets.marque ? w.effets.marque.k : 1) * gestesDonnes(state, w);
  if (!lent) {
    if (w.desequilibre > 0) k *= DESEQUILIBRE;
    if (w.pare > 0 && Math.abs(angleDiff(w.yaw, yawTo(w, h))) < f.pare.angle) { k *= 1 - f.pare.reduit; emit(state, 'pare', { id: w.id, x: w.x, z: w.z }); }
  }
  const fragile = phaseDe(w)?.fragile;
  if (fragile) k *= fragile;
  if (k !== 1) amount = Math.max(1, Math.round(amount * k));
  w.hp = Math.max(0, w.hp - amount);
  w.hurtT = w.semeT = 0;
  if (!lent) w.lien = w.vain = 0;
  const kill = w.hp <= 0;
  if (kill && f.releve && !w.releve && !w.effets.brule) { tombe(state, w, amount, source); return; }
  emit(state, 'hit', decisif ? { source, target: w.id, amount, x: w.x, z: w.z, kill, decisif } : { source, target: w.id, amount, x: w.x, z: w.z, kill });
  if (kill) { meurt(state, w, source); return; }
  const suite = f.phases?.[w.phase + 1];
  if (suite && w.hp < w.maxHp * suite.sous) {
    w.phase++;
    w.entree = suite.entree ? f.techniques[suite.entree] : null;
    emit(state, 'phase', { id: w.id, n: w.phase + 1, espece: w.espece });
  }
  if (f.ecarte && !lent && w.ecartCd <= 0 && w.mode === 'chase' && !w.technique && !w.bite) {
    const a = yawTo(h, w) + w.sens * 1.7;
    w.sens = -w.sens; w.ecartT = 0.32; w.ecartCd = f.ecarte; w.ecartX = Math.sin(a) * 9; w.ecartZ = Math.cos(a) * 9;
  }
  const free = w.mode === 'idle' || w.mode === 'wander' || w.mode === 'alert'
    || (w.mode === 'return' && !w.renfort && !lieuSur(state, h.x, h.z));                       // il rentrait : un coup, et il revient
  if (free && !lent) wake(state, w, 0);
}

function couche(state, w) {
  annule(state, w);
  enleveEffets(state, w);
  w.mode = 'dead'; w.deadT = 0; w.bite = null; w.saut = null; w.speed = 0; w.pare = 0; w.haut = 0;
}

function meurt(state, w, source) {
  const f = w.fiche;
  w.mode = 'dead';                       // d'abord : son explosion ne doit pas le toucher lui-même
  monstreTue(state, w, source);
  oublieGestes(state, w);
  couche(state, w);
  state.kills++;
  emit(state, 'wolf_death', { id: w.id, x: w.x, z: w.z });
  emit(state, 'mob_mort', { id: w.id, espece: w.espece, niveau: w.niveau, rang: w.rang, renfort: w.renfort, x: w.x, z: w.z });
  if (f.mort) zone(state, { ...f.mort, degats: f.mort.degats.map((v) => v * w.forceT), de: w.id, x: w.x, z: w.z });
  if (w.renfort) return;
  gagneXp(state, xpMonstre(w, state.hero.niveau), 'monstre');
  laisseButin(state, w, f.butin);
  laisseRepas(state, w);
  for (const o of state.mobs) if (o.maitre === w.id && o.mode !== 'dead') goHome(state, o);
}

/** Le noyé tombe, mais il va se relever. */
function tombe(state, w, amount, source) {
  emit(state, 'hit', { source, target: w.id, amount, x: w.x, z: w.z, kill: false });
  couche(state, w);
  w.releve = true;
  w.seReleve = w.fiche.releve.delai;
  emit(state, 'mob_tombe', { id: w.id, espece: w.espece, x: w.x, z: w.z, delai: w.seReleve });
}

// ───────────────────────── Humeurs ─────────────────────────

/** Réveille un monstre et ceux de son groupe. */
function wake(state, w, delay) {
  const calm = (o) => o.mode === 'idle' || o.mode === 'wander';
  const debout = (o, t) => { o.mode = t > 0 ? 'alert' : 'chase'; o.modeT = t; o.goal = null; o.souffle = o.fiche.souffle; o.semeT = o.promene = o.vain = o.buteT = 0; o.boude = false; emit(state, 'aggro', { id: o.id, x: o.x, z: o.z, espece: o.espece }); };
  debout(w, delay);
  for (const o of state.mobs) {
    if (o !== w && o.camp === w.camp && calm(o) && dist(o, w) < w.fiche.aideMeute) debout(o, state.rng.range(0.25, 0.8));
  }
}

export function goHome(state, w) {
  annule(state, w);
  w.mode = 'return'; w.bite = null; w.goal = null; w.saut = null;
  w.recup = w.desequilibre = w.pare = w.ecartT = 0;
  // il ne saigne plus : sinon il garderait le personnage en combat, de loin, jusqu'à la fin de l'Entaille
  enleveEffets(state, w);
  if (state.hero.targetId === w.id) nextTarget(state, true);             // il reste choisi : un coup le ferait revenir
  if (w.renfort) w.modeT = 1.6;                                        // un renfort s'en va pour de bon
  for (const o of state.mobs) if (o.maitre === w.id && (o.mode === 'chase' || o.mode === 'alert')) goHome(state, o);
}

const CHEZ_LUI = { x: 0, z: 0 };                               // réutilisé : rien à créer à chaque image
/** Il reprend sa vie. Guéri, un chef redevient ce qu'il était au début du combat. */
function soigne(w, f, dt) {
  w.hp = Math.min(w.maxHp, w.hp + w.maxHp * f.regenRetour * dt);
  if (w.hp >= w.maxHp) { w.phase = 0; w.entree = null; }
}

export function stepMob(state, w, dt) {
  const h = state.hero, { rng } = state, f = w.fiche;
  w.hurtT += dt; w.lien += dt; w.renonce = Math.max(0, w.renonce - dt);
  if (w.mode === 'dead') { stepMort(state, w, dt); return; }
  const d = dist(w, h);
  if (w.hp < w.maxHp && !w.bleed && (w.mode === 'idle' || w.mode === 'wander')) soigne(w, f, dt);
  if ((w.mode === 'idle' || w.mode === 'wander') && d > SOMMEIL) { w.speed = 0; return; }
  if (!stepEffets(state, w, dt)) return;
  if (w.mode === 'idle' || w.mode === 'wander') {
    // un monstre bien plus faible ne cherche plus la bagarre ; et pendant qu'un chef se bat, les autres se tiennent à l'écart
    const vision = state.duel && f.rang !== 'chef' ? Math.min(3, f.vision) : h.niveau - w.niveau >= 5 ? f.vision * 0.4 : h.inCombat ? f.vision * DISTRAIT : f.vision;
    if (!h.immobile) w.boude = false;                                  // il s'est lassé : tant qu'on ne bouge pas, il ne revient pas
    if (!w.boude && h.alive && d < vision && !lieuSur(state, h.x, h.z)) wake(state, w, f.alerte);
  }

  w.modeT -= dt;
  switch (w.mode) {
    case 'idle':
      w.speed = 0;
      if (w.modeT <= 0) {
        const a = rng.range(0, 6.28), r = rng.range(1, Math.max(1.2, w.meute.r - 1.2));
        w.goal = { x: w.homeX + Math.cos(a) * r, z: w.homeZ + Math.sin(a) * r };
        w.mode = 'wander'; w.modeT = 9;
      }
      break;
    case 'wander':
      if (walk(state, w, w.goal, f.vitesseMarche, 2.5, dt) < 0.4 || w.modeT <= 0) {
        w.mode = 'idle'; w.modeT = rng.range(2, 7); w.speed = 0;
      }
      break;
    case 'alert':
      w.speed = 0;
      w.yaw = turn(w.yaw, yawTo(w, h), 7 * dt);
      if (w.modeT <= 0) { w.mode = 'chase'; emit(state, 'chase', { id: w.id }); }
      break;
    case 'chase':
      chase(state, w, d, dt);
      break;
    case 'return':
      w.haut = f.hauteur;
      soigne(w, f, lieuSur(state, h.x, h.z) || !h.alive || w.renonce > 0 ? dt : dt * POURSUITE.retour);     // il guérit en chemin, et bien plus vite si on le tire depuis le refuge
      if (w.renfort && w.modeT <= 0) { part(state, w); break; }
      if (w.trajet.length) {
        if (walk(state, w, w.trajet[w.trajet.length - 1], f.vitesseRetour, 8, dt) < 1.6) { w.trajet.pop(); w.rentre = 0; }
        break;
      }
      CHEZ_LUI.x = w.homeX; CHEZ_LUI.z = w.homeZ;
      if (walk(state, w, CHEZ_LUI, f.vitesseRetour, 8, dt) < 2.2 && !w.renfort) {          // un renfort ne s'installe jamais chez son chef : il s'en va
        w.mode = 'idle'; w.modeT = 2; w.speed = 0; w.releve = false;
      }
      break;
  }
}

function part(state, w) {
  w.parti = true;
  emit(state, 'mob_part', { id: w.id, x: w.x, z: w.z });
}

/**
 * Une quête réclame ce monstre (monde.js met alors son `deadT` à un million), et on l'attend chez lui, là où mène le repère :
 * sans ceci il ne reviendrait jamais, puisqu'un monstre ne réapparaît que loin des yeux. Il revient donc à pied, d'une vingtaine de mètres.
 */
const RECLAME = 1e6;
function arrive(state, w) {
  const { map, hero: h, rng } = state, a0 = rng.range(0, 6.28);
  for (let k = 0; k < 24; k++) {
    const a = a0 + k * 2.4, d = 21 - (k >> 3) * 3, x = w.homeX + Math.sin(a) * d, z = w.homeZ + Math.cos(a) * d;
    if (Math.hypot(x, z) > map.radius - 2 || map.profondeur(x, z) > 0.1 || map.estRefuge(x, z) || Math.hypot(x - h.x, z - h.z) < 12) continue;
    collide(map, Object.assign(w, { x, z }), w.rayon);
    w.mode = 'return';
    return;
  }
}

function stepMort(state, w, dt) {
  const h = state.hero, f = w.fiche;
  w.deadT += dt;
  if (w.seReleve > 0) {
    w.seReleve -= dt;
    if (w.seReleve > 0) return;
    w.seReleve = 0;
    w.hp = Math.round(w.maxHp * f.releve.part);
    w.mode = h.alive && dist(w, h) < w.trace.laisse ? 'chase' : 'return';
    w.semeT = 0; w.deadT = 0; w.biteCd = 0.6;
    emit(state, 'mob_releve', { id: w.id, espece: w.espece, x: w.x, z: w.z });
    return;
  }
  if (w.renfort) { if (w.deadT > f.cadavre) w.parti = true; return; }
  const far = Math.hypot(h.x - w.homeX, h.z - w.homeZ) > f.distanceReapparition, { revient } = w.meute;
  if (revient && w.deadT < RECLAME && !vrai(state, revient)) return;      // vaincue une fois pour toutes, tant que l'histoire n'en est pas là
  if (w.deadT > f.reapparition && (far || (h.alive && w.deadT > RECLAME + 8))) {
    naissance(state, w, w.id);
    if (!far) arrive(state, w);
    emit(state, 'wolf_respawn', { id: w.id });
  }
}

/** Retire les renforts partis ou disparus. */
export function retirePartis(state) {
  for (let i = state.mobs.length - 1; i >= 0; i--) if (state.mobs[i].parti) state.mobs.splice(i, 1);
}

// ───────────────────────── Se déplacer ─────────────────────────

/** Avance vers un point en contournant les obstacles. Renvoie la distance restante. */
export function walk(state, w, goal, speed, turnRate, dt) {
  const d = Math.hypot(goal.x - w.x, goal.z - w.z), f = w.fiche;
  if (d < 0.05) { w.speed = 0; return d; }
  const ux = (goal.x - w.x) / d, uz = (goal.z - w.z) / d;
  const dir = f.traverse ? null : steer(state.map, w.x, w.z, ux, uz, w.rayon, 3, d), dx = dir ? dir.x : ux, dz = dir ? dir.z : uz;
  const x0 = w.x, z0 = w.z;
  // l'eau ralentit tout le monde, sauf ce qui vole et ce qui y vit
  const v = Math.min(speed * vitesseDe(w) * (f.hauteur || f.zone === 'marais' ? 1 : facteurSol(state.map, w.x, w.z)) * dt, d);
  w.x += dx * v;
  w.z += dz * v;
  range(state, w);
  w.speed = Math.hypot(w.x - x0, w.z - z0) / dt;
  w.yaw = turn(w.yaw, Math.atan2(dx, dz), turnRate * dt);
  return d;
}
/** Reste hors des arbres et dans la zone. Un esprit passe à travers les arbres. */
function range(state, w) {
  if (!w.fiche.traverse) { collide(state.map, w, w.rayon); return; }
  const d = Math.hypot(w.x, w.z), lim = state.map.radius - w.rayon;
  if (d > lim) { w.x *= lim / d; w.z *= lim / d; }
}
/** Se déplace à une vitesse donnée sans se tourner (reculer, faire un écart). */
function glisse(state, w, vx, vz, dt) {
  const k = vitesseDe(w), x0 = w.x, z0 = w.z;
  w.x += vx * k * dt; w.z += vz * k * dt;
  range(state, w);
  w.speed = Math.hypot(w.x - x0, w.z - z0) / dt;
}

// ───────────────────────── Se battre ─────────────────────────

const _but = { x: 0, z: 0 };
/** Retient par où il passe, un point tous les 3 m. Une boucle s'efface : il ne la refera pas en rentrant. */
function note(w) {
  const t = w.trajet, d = t[t.length - 1];
  if (Math.hypot(w.x - (d ? d.x : w.homeX), w.z - (d ? d.z : w.homeZ)) < 3) return;
  if (Math.hypot(w.x - w.homeX, w.z - w.homeZ) < 3) { t.length = 0; return; }
  for (let i = 0; i < t.length; i++) if (Math.hypot(w.x - t[i].x, w.z - t[i].z) < 2.5) { t.length = i + 1; return; }
  t.push({ x: w.x, z: w.z });
}
/** Quelqu'un de son groupe se bat encore : il ne le laisse pas seul, et une meute suit entière. */
const campTient = (state, w) => state.mobs.some((o) => o.camp === w.camp && o.mode === 'chase' && accroche(o));
const accroche = (w) => w.lien < POURSUITE.tient && w.vain < POURSUITE.vain;

/** On ne bouge pas, et il n'arrive pas à se rapprocher : un rocher ou une falaise est entre nous. Celui qui tire reste volontiers à distance. */
function bute(w, h, d, dt) {
  if (w.fiche.allure === 'tire' || d < w.fiche.portee + 2.5 || d < w.buteD - 0.5 || Math.hypot(h.x - w.buteX, h.z - w.buteZ) > 3) {
    w.buteT = 0; w.buteD = d; w.buteX = h.x; w.buteZ = h.z;
    return false;
  }
  if (!w.technique && !w.bite && !(w.recup > 0) && !w.effets.racine && !w.effets.etourdi && !w.effets.ralenti) w.buteT += dt;
  return w.buteT > POURSUITE.bute;
}

/** On ne bouge plus, et ni lui ni ceux de son groupe n'échangent un coup avec nous : quelque chose nous sépare, tout près. */
const lasse = (state, w) => Math.min(state.hero.immobile, w.vain) > POURSUITE.lasse && !state.mobs.some((o) => o.camp === w.camp && o.mode === 'chase' && o.lien < POURSUITE.lasse);

function chase(state, w, d, dt) {
  const h = state.hero, f = w.fiche;
  w.vain += dt;
  const tient = accroche(w) || campTient(state, w);
  w.semeT = !tient && d > w.trace.semeA && !w.effets.ralenti && !w.effets.racine && !w.technique ? w.semeT + dt : 0;
  if (bute(w, h, d, dt) || lasse(state, w)) { w.renonce = POURSUITE.renonce; w.boude = true; }
  if (w.renonce > 0 || (!tient && Math.hypot(w.x - w.homeX, w.z - w.homeZ) > w.trace.laisse) || w.semeT > w.trace.semeEn || lieuSur(state, h.x, h.z) || lieuSur(state, w.x, w.z)) {
    goHome(state, w);
    emit(state, 'wolf_return', { id: w.id });
    return;
  }
  note(w);
  w.souffle = Math.max(0, w.souffle - dt);
  // on le promène en le tirant de loin : il finit par retrouver son souffle
  const promene = (w.promene += dt) - POURSUITE.reprend[w.rang];
  if (promene > 0 && w.hurtT < 3) {
    if (w.souffle <= 0) emit(state, 'sprint', { id: w.id, x: w.x, z: w.z });
    if (w.rang === 'normal') { w.promene = 0; w.souffle = f.souffle; } else w.souffle = 0.5;       // un chef ne s'essouffle plus tant qu'il n'a pas touché
  }
  w.allant = w.rang !== 'normal' && w.souffle > 0 ? 1 + Math.min(POURSUITE.gros, Math.max(0, promene) * POURSUITE.parSeconde) : 1;
  w.biteCd -= dt * (phaseDe(w)?.hate || 1);
  w.ecartCd -= dt; w.pareCd -= dt; w.dissipeCd -= dt;
  w.desequilibre = Math.max(0, w.desequilibre - dt);
  for (let i = 0; i < w.attente.length; i++) w.attente[i] -= dt * w.allant;

  if (w.effets.etourdi) {                                   // étourdi : tout s'arrête, même une attaque annoncée
    if (w.technique && w.rang !== 'chef') annule(state, w);
    if (!w.technique) { w.bite = null; w.speed = 0; w.pare = 0; return; }
  }
  if (w.technique) { stepTechnique(state, w, dt); return; }
  if (w.recup > 0) { w.recup -= dt; w.speed = 0; return; }
  if (w.bite) { stepAttaque(state, w, d, dt); return; }
  if (w.ecartT > 0) {
    w.ecartT -= dt;
    glisse(state, w, w.ecartX, w.ecartZ, dt);
    w.yaw = turn(w.yaw, yawTo(w, h), 9 * dt);
    return;
  }
  if (f.pare && garde(state, w, d, dt)) return;
  if (choisitTechnique(state, w, d, dt)) return;
  if (f.dissipe && d < f.dissipe.pres && w.dissipeCd <= 0) { dissipe(state, w); return; }

  const visee = f.portee + (w.rayon > f.rayon ? w.rayon - f.rayon : 0);
  if (d <= visee && w.biteCd <= 0 && Math.abs(angleDiff(w.yaw, yawTo(w, h))) < 0.7) {
    w.bite = { t: 0, hitAt: f.impact, dur: f.dureeGeste, landed: false, elan: entre(state, f.elan), tir: !!f.tir };
    w.biteCd = entre(state, f.cadence);
    emit(state, 'bite_start', { id: w.id });
    return;
  }
  ALLURES[f.allure](state, w, d, dt, f);
}

/** L'attaque ordinaire : morsure, coup de lame ou tir. */
function stepAttaque(state, w, d, dt) {
  const h = state.hero, b = w.bite, f = w.fiche;
  b.t += dt;
  w.speed = 0;
  if (!b.landed) {
    // il se jette en avant, plus ou moins fort : reculer évite des morsures, pas toutes
    if (!b.tir && d > f.arretElan) walk(state, w, h, Math.min(b.elan, (d - f.arretElan) / dt), 6, dt);
    w.yaw = turn(w.yaw, yawTo(w, h), 6 * dt);
    if (b.t >= b.hitAt) {
      b.landed = true;
      if (b.tir) tire(state, w, f);
      else if (h.alive && !h.bond && d <= f.portee + f.margeMorsure + w.rayon - f.rayon) mord(state, w, f);
      else emit(state, 'bite_miss', { id: w.id });
    }
  }
  if (b.t >= b.dur) { w.bite = null; if (f.allure === 'tourne') { w.sens = state.rng.next() < 0.5 ? -1 : 1; w.souffle = f.souffle; } }
}

function mord(state, w, f) {
  const h = state.hero, pris = hurtHero(state, Math.round(state.rng.int(...f.degats) * w.force), w);
  if (f.touche && h.alive) for (const type in f.touche) poseEffet(state, h, type, f.touche[type]);
  if (f.draine && pris && w.mode !== 'dead') w.hp = Math.min(w.maxHp, w.hp + Math.round(pris * f.draine));
}

/** Un projectile tout droit (ou qui cherche). Il vise parfois là où tu vas : changer de direction suffit. */
function tire(state, w, f) {
  const h = state.hero, t = f.tir, d = dist(w, h);
  let x = h.x, z = h.z;
  if (t.anticipe && state.rng.next() < t.anticipe) { const vol = d / t.vitesse; x += h.vx * vol; z += h.vz * vol; }
  lancePar(state, w, Math.atan2(x - w.x, z - w.z), { genre: t.genre, vitesse: t.vitesse, cherche: t.cherche, portee: f.portee + 5, rayon: 0.55, degats: state.rng.int(...f.degats) * w.force, draine: f.draine });
}
/** Fait partir un tir d'un monstre dans une direction. */
export function lancePar(state, w, yaw, { genre, vitesse, cherche = 0, portee, rayon, degats, effets = null, draine = 0, technique = null }) {
  const h = state.hero, uid = state.prochainUidTir++, dur = cherche || portee / vitesse;
  const x1 = w.x + Math.sin(yaw) * portee, z1 = w.z + Math.cos(yaw) * portee;
  state.tirs.push({ uid, genre, de: w.id, targetId: cherche ? 'hero' : null, x: w.x, z: w.z, t: 0, dur, px: w.x, pz: w.z, x1, z1, yaw, vitesse, cherche: !!cherche, rayon: rayon + 0.25, degats: Math.max(1, Math.round(degats)), effets, draine, technique });
  emit(state, 'tir', { uid, genre, de: w.id, x: w.x, z: w.z, targetId: cherche ? h.id ?? 'hero' : null, x1, z1, dur });
}

// Les allures : comment il se place entre deux attaques.
const ALLURES = {
  /** Fonce, puis encercle : chacun vise un côté différent du personnage. */
  poursuit(state, w, d, dt, f) {
    const h = state.hero, gros = w.rayon - 0.5;
    if (d > COURT + gros) {
      const a = Math.atan2(w.x - h.x, w.z - h.z) + (d < 6 ? ((w.id % 3) - 1) * 0.5 : 0);
      const v = (f.vitesseCourse + (f.vitesseSprint - f.vitesseCourse) * Math.min(1, w.souffle / 0.4)) * w.allant;   // il ralentit en douceur
      _but.x = h.x + Math.sin(a) * (CERCLE + gros); _but.z = h.z + Math.cos(a) * (CERCLE + gros);
      walk(state, w, _but, v, 9, dt);
      if (d < 3 + gros) w.yaw = turn(w.yaw, yawTo(w, h), 9 * dt);
    } else {
      w.speed = 0;
      w.yaw = turn(w.yaw, yawTo(w, h), 7 * dt);
    }
  },
  /** Rôde autour à quelques mètres, puis fonce mordre quand il est prêt. */
  tourne(state, w, d, dt, f) {
    const h = state.hero;
    if (w.biteCd <= 0) { walk(state, w, h, f.vitesseSprint, 10, dt); return; }
    if (w.biteCd < 0.35) { w.speed = 0; w.yaw = turn(w.yaw, yawTo(w, h), 12 * dt); return; }       // il se ramasse avant de bondir
    const a = Math.atan2(w.x - h.x, w.z - h.z) + w.sens * 0.55;
    _but.x = h.x + Math.sin(a) * f.orbite; _but.z = h.z + Math.cos(a) * f.orbite;
    const reste = walk(state, w, _but, d > f.orbite + 3 ? f.vitesseSprint : f.vitesseCourse, 9, dt);
    if (w.speed < 0.8 && reste > 1 && !w.effets.racine) w.sens = -w.sens;                             // un arbre : il repart dans l'autre sens
  },
  /** Garde ses distances : approche, recule en te regardant, glisse sur le côté. */
  tire(state, w, d, dt, f) {
    const h = state.hero, [pres, loin] = f.distance;
    if (d > loin) { walk(state, w, h, f.vitesseCourse + (w.souffle > 0 ? f.vitesseSprint - f.vitesseCourse : 0), 8, dt); return; }
    const ux = (w.x - h.x) / (d || 1), uz = (w.z - h.z) / (d || 1), recule = d < pres ? f.vitesseRecul : 0, cote = w.sens * 1.1;
    glisse(state, w, ux * recule + uz * cote, uz * recule - ux * cote, dt);
    if (w.speed < 0.4 && !w.effets.racine) w.sens = -w.sens;
    w.yaw = turn(w.yaw, yawTo(w, h), 8 * dt);
  },
  /** Vol nerveux tout près, jamais deux instants au même endroit. */
  volette(state, w, d, dt, f) {
    const h = state.hero, t = state.time + w.id * 1.7;
    w.haut = f.hauteur + Math.sin(t * 5.3) * 0.18;
    if (w.biteCd <= 0) { walk(state, w, h, f.vitesseSprint, 11, dt); return; }
    const a = Math.atan2(w.x - h.x, w.z - h.z) + w.sens * 0.7 + Math.sin(t * 2.9) * 0.5, r = 2.7 + Math.sin(t * 1.9) * 0.9;
    _but.x = h.x + Math.sin(a) * r; _but.z = h.z + Math.cos(a) * r;
    walk(state, w, _but, d > 5 ? f.vitesseSprint : f.vitesseCourse, 8, dt);
    if (d < 5) w.yaw = turn(w.yaw, yawTo(w, h), 10 * dt);
  },
  /** Avance par petits bonds. */
  sautille(state, w, d, dt, f) {
    const h = state.hero;
    w.hop = ((w.hop || 0) + dt) % 1;
    const u = w.hop / 0.42;
    if (u < 1 && d > COURT) { walk(state, w, h, f.vitesseCourse, 9, dt); w.haut = Math.sin(u * Math.PI) * 0.7; } else { w.speed = 0; w.haut = 0; w.yaw = turn(w.yaw, yawTo(w, h), 6 * dt); }
  },
};

/** Le garde déchu lève son bouclier : de face, il ne sent presque rien, mais il tourne lentement. */
function garde(state, w, d, dt) {
  const h = state.hero, p = w.fiche.pare;
  if (w.pare <= 0) {
    if (w.pareCd > 0 || d > 7) return false;
    w.pare = p.duree; w.pareCd = p.duree + entre(state, p.recharge);
    emit(state, 'garde', { id: w.id, duree: p.duree });
  }
  w.pare -= dt;
  w.yaw = turn(w.yaw, yawTo(w, h), p.tourne * dt);
  if (d > 2.2) glisse(state, w, Math.sin(w.yaw) * 1.6, Math.cos(w.yaw) * 1.6, dt); else w.speed = 0;
  if (w.pare <= 0) w.biteCd = Math.min(w.biteCd, 0.3);
  return true;
}

/** Le feu follet se dissipe et reparaît plus loin. */
function dissipe(state, w) {
  const h = state.hero, { loin, recharge } = w.fiche.dissipe, a = state.rng.range(0, Math.PI * 2), x0 = w.x, z0 = w.z;
  w.dissipeCd = recharge;
  w.x = h.x + Math.sin(a) * loin; w.z = h.z + Math.cos(a) * loin;
  range(state, w);
  w.yaw = yawTo(w, h);
  w.biteCd = Math.max(w.biteCd, 0.8);
  emit(state, 'dissipe', { id: w.id, x0, z0, x: w.x, z: w.z });
}

/** Les monstres ne se marchent pas dessus, ni sur le personnage. */
export function separateMobs(state) {
  const l = state.mobs, h = state.hero;
  for (let i = 0; i < l.length; i++) {
    const a = l[i];
    if (a.mode === 'dead' || a.saut || a.haut > 2) continue;
    let moved = false;
    for (let j = i + 1; j < l.length; j++) {
      const b = l[j];
      if (b.mode === 'dead' || b.saut || b.haut > 2) continue;
      const min = a.rayon + b.rayon + 0.25, dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01, push = (min - d) * 0.25;
      const ux = d2 ? dx / d : 1, uz = d2 ? dz / d : 0;
      a.x -= ux * push; a.z -= uz * push;
      b.x += ux * push; b.z += uz * push;
      moved = true;
    }
    if (h.alive) {
      const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) || 0.01, min = a.rayon + 0.65;
      if (d < min) {
        a.x = h.x + (dx / d) * min;
        a.z = h.z + (dz / d) * min;
        moved = true;
      }
    }
    if (moved) range(state, a);
  }
}

