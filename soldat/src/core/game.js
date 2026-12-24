// Les règles du jeu : déplacement, ciblage, attaque automatique, 5 sorts, loups.
// Aucune 3D ici. L'affichage lit `state` et réagit aux événements renvoyés par update().
import { SOLDAT, SORTS, ORDRE_SORTS, LOUP, FORET, RAISONS } from './data.js';
import { createRng } from './rng.js';
import { createMap, collide, steer } from './map.js';
import { rangeEquipement, laisseButin, stepButins } from './objets.js';
import { valide } from './perso.js';

const PAS_MAX = 1 / 60;
const MEMOIRE_TOUCHE = 0.3; // un sort demandé juste avant d'être prêt part dès qu'il l'est

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Écart entre deux angles, dans [-π, π]. */
export const angleDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const turn = (yaw, goal, maxStep) => yaw + clamp(angleDiff(yaw, goal), -maxStep, maxStep);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Crée une partie. Angles : yaw = 0 regarde vers +z ; avant = (sin yaw, cos yaw).
 * Reprendre une sauvegarde : createGame({ seed, map, ...charge(texte) }). Sans rien, on reçoit le personnage et la tenue de départ.
 * @param {{seed?: number, map?: object, perso?: object, equipement?: object, sac?: object[], prochainUid?: number, graineButin?: number}} [opts]
 */
export function createGame(opts = {}) {
  const seed = opts.seed ?? 7;
  const map = opts.map || createMap(seed);
  const state = {
    time: 0,
    seed,
    map,
    rng: createRng(seed * 7919 + 13),
    hero: createHero(),
    wolves: [],
    tirs: [],                 // bolas en vol : {targetId, x, z (départ), t, dur}
    perso: valide(opts.perso),   // l'apparence choisie par le joueur (voir perso.js)
    ...rangeEquipement(opts),    // equipement {tete, cou…}, sac [objets], prochainUid (voir objets.js)
    butins: [],               // au sol : {id, x, z, objets, t (temps écoulé)}
    prochainButin: 1,
    // Tirages du butin, à part : ils ne changent pas les combats. Le jeu donne une graineButin neuve à chaque ouverture,
    // sinon les premiers loups laisseraient toujours les mêmes objets.
    rngButin: createRng(opts.graineButin ?? seed * 104729 + 71),
    kills: 0,
    events: [],
  };
  let id = 1;
  FORET.meutes.forEach((camp, campIndex) => {
    for (let i = 0; i < camp.n; i++) {
      const w = { id: id++, camp: campIndex };
      state.wolves.push(w);
      spawnWolf(state, w, i);
    }
  });
  return state;
}

function createHero() {
  const { x, z, yaw } = FORET.depart;
  return {
    x, z, yaw, vx: 0, vz: 0, speed: 0, tourneV: 0,
    hp: SOLDAT.pv, maxHp: SOLDAT.pv,
    alive: true, deadT: 0,
    targetId: null,
    inCombat: false, lastFight: -99,
    swingCd: 0,
    rappelT: -99,             // dernière fois qu'on lui a dit « Tu ne lui fais pas face »
    vus: { ids: [], t: -99 }, // loups déjà proposés par le bouton « cible suivante »
    blow: null,               // geste en cours : {kind:'auto'|'entaille', variant, t, hitAt, dur, targetId, landed}
    variant: 0,
    shield: null,             // {amount, max, t (temps restant)}
    whirl: null,              // {t (temps écoulé), nextTick, ticks}
    charge: null,             // {t, targetId, dx, dz}
    cds: Object.fromEntries(ORDRE_SORTS.map((s) => [s, 0])),
    queued: null,             // {id, t}
  };
}

function spawnWolf(state, w, i = 0) {
  const { rng } = state;
  const camp = FORET.meutes[w.camp];
  const a = i * 2.2 + rng.range(0, 1.2), d = camp.n === 1 ? rng.range(0, 1) : rng.range(1.6, 3);
  const p = collide(state.map, { x: camp.x + Math.cos(a) * d, z: camp.z + Math.sin(a) * d }, LOUP.rayon);
  const k = rng.next();
  Object.assign(w, {
    x: p.x, z: p.z, homeX: camp.x, homeZ: camp.z,
    yaw: rng.range(-Math.PI, Math.PI), speed: 0,
    size: 0.92 + k * 0.2, coat: rng.int(0, 2),
    maxHp: Math.round(LOUP.pv[0] + k * (LOUP.pv[1] - LOUP.pv[0])),
    mode: 'idle',             // idle | wander | alert | chase | return | dead
    modeT: rng.range(1, 5),   // temps restant dans ce mode
    goal: null,
    biteCd: rng.range(0.2, 0.8),
    bite: null,               // {t, hitAt, dur, landed, elan (vitesse du bond)}
    bleed: null,              // {t (restant), nextTick}
    slow: null,               // {t (restant)} : pattes entravées par les bolas
    souffle: LOUP.souffle,    // secondes de sprint qui lui restent
    semeT: 0,                 // temps passé loin du soldat pendant la poursuite
    hurtT: 9,                 // temps depuis le dernier coup reçu
    deadT: 0,
  });
  w.hp = w.maxHp;
}

export const getWolf = (state, id) => state.wolves.find((w) => w.id === id) || null;
/** La cible du soldat, seulement si elle est vivante. */
export function getTarget(state) {
  const w = state.hero.targetId == null ? null : getWolf(state, state.hero.targetId);
  return w && w.mode !== 'dead' ? w : null;
}
export const targetDistance = (state) => {
  const t = getTarget(state);
  return t ? dist(state.hero, t) : Infinity;
};
/** Le soldat regarde-t-il sa cible ? Il ne se tourne jamais tout seul : c'est le joueur qui l'oriente. */
export function faitFace(state, marge = 0) {
  const h = state.hero, t = getTarget(state);
  return !!t && Math.abs(angleDiff(h.yaw, yawTo(h, t))) <= SOLDAT.face + marge;
}
const emit = (state, type, data) => state.events.push({ type, ...data });

/** Choisit un loup comme cible (null = plus de cible). Renvoie true si ça a marché. */
export function selectTarget(state, id, auto = false) {
  const h = state.hero;
  if (id == null) {
    if (h.targetId != null) { h.targetId = null; emit(state, 'target', { id: null, auto }); }
    return true;
  }
  const w = getWolf(state, id);
  if (!h.alive || !w || w.mode === 'dead') return false;
  if (h.targetId !== id) { h.targetId = id; emit(state, 'target', { id, auto }); }
  return true;
}

/**
 * Bouton « cible suivante » : passe d'un loup à l'autre, du plus proche au plus loin, sans revenir tout de suite
 * sur les mêmes. Au milieu d'une meute, il ne propose que les loups qui attaquent.
 * @param {number} [regard] direction de la caméra : hors combat, les loups derrière elle passent après
 * @returns {boolean} false s'il n'y a personne d'autre
 */
export function cycleTarget(state, regard = state.hero.yaw) {
  const h = state.hero;
  if (!h.alive) return false;
  const proches = state.wolves.filter((w) => w.mode !== 'dead' && dist(h, w) <= SOLDAT.porteeCible);
  const attaquent = proches.filter((w) => w.mode === 'chase' || w.mode === 'alert');
  const choix = attaquent.length > 1 || (attaquent.length && attaquent[0].id !== h.targetId) ? attaquent : proches;
  if (state.time - h.vus.t > SOLDAT.oubliCible) h.vus.ids.length = 0;
  h.vus.t = state.time;
  if (h.targetId != null && !h.vus.ids.includes(h.targetId)) h.vus.ids.push(h.targetId);
  const cout = (w) => dist(h, w) + (attaquent.length || Math.abs(angleDiff(regard, yawTo(h, w))) < 1.2 ? 0 : 100);
  const autres = choix.filter((w) => w.id !== h.targetId).sort((a, b) => cout(a) - cout(b));
  if (!autres.length) return false;
  let w = autres.find((o) => !h.vus.ids.includes(o.id));
  if (!w) { h.vus.ids = []; w = autres[0]; }   // tour complet : on recommence
  h.vus.ids.push(w.id);
  return selectTarget(state, w.id);
}

/** État d'un sort pour la barre : prêt ou non, pourquoi, temps de recharge, effet en cours. */
export function spellStatus(state, id) {
  const h = state.hero, s = SORTS[id];
  const d = targetDistance(state);
  let code = null;
  if (!h.alive) code = 'mort';
  else if (id !== 'bouclier' && h.whirl) code = 'canalise';
  else if (id !== 'bouclier' && h.charge) code = 'charge';
  else if (h.cds[id] > 0) code = 'recharge';
  else if (id === 'charge') {
    code = d === Infinity ? 'sans_cible' : d < s.porteeMin ? 'trop_pres' : d > s.porteeMax ? 'trop_loin' : faitFace(state) ? null : 'pas_en_face';
  } else if (id === 'entaille' || id === 'bolas') {
    code = d === Infinity ? 'sans_cible' : d > (id === 'bolas' ? s.portee : SOLDAT.portee) ? 'trop_loin' : id === 'bolas' || faitFace(state) ? null : 'pas_en_face';
  }
  const pris = id === 'bolas' ? getTarget(state)?.slow : null;
  const active = pris ? pris.t : id === 'tourbillon' && h.whirl ? s.duree - h.whirl.t
    : id === 'bouclier' && h.shield ? h.shield.t
      : id === 'charge' && h.charge ? 1 : 0;
  return {
    id, usable: !code, code, reason: code ? RAISONS[code] : '',
    cd: h.cds[id], cdMax: s.recharge, active, activeMax: s.duree || 0,
  };
}

/** Lance un sort. Renvoie {ok:true} ou {ok:false, code, reason}. */
export function castSpell(state, id) {
  const h = state.hero, s = SORTS[id];
  if (!s) return { ok: false, code: 'inconnu', reason: '' };
  const st = spellStatus(state, id);
  if (!st.usable) {
    const wait = st.code === 'recharge' ? h.cds[id] : st.code === 'canalise' ? SORTS.tourbillon.duree - h.whirl.t : Infinity;
    if (wait <= MEMOIRE_TOUCHE) {
      h.queued = { id, t: MEMOIRE_TOUCHE + 0.05 };
      return { ok: true, queued: true };
    }
    // demandé pendant la Charge : le sort part à l'arrivée
    if (st.code === 'charge' && h.cds[id] <= MEMOIRE_TOUCHE) {
      h.queued = { id, t: SORTS.charge.dureeMax - h.charge.t + MEMOIRE_TOUCHE };
      return { ok: true, queued: true };
    }
    return { ok: false, code: st.code, reason: st.reason };
  }
  h.cds[id] = s.recharge;
  h.queued = null;
  if (id === 'tourbillon') {
    landBlow(state);
    h.blow = null;
    h.whirl = { t: 0, nextTick: s.premierCoup, ticks: 0 };
    emit(state, 'whirl_start', { x: h.x, z: h.z });
  } else if (id === 'bouclier') {
    h.shield = { amount: s.absorption, max: s.absorption, t: s.duree };
    emit(state, 'shield_start', { x: h.x, z: h.z });
  } else if (id === 'charge') {
    const t = getTarget(state), d = dist(h, t);
    h.blow = null;
    h.charge = { t: 0, targetId: t.id, dx: (t.x - h.x) / d, dz: (t.z - h.z) / d };
    fight(state);
    emit(state, 'charge_start', { x: h.x, z: h.z, targetId: t.id });
  } else {
    landBlow(state); // un coup normal déjà parti touche avant
    startBlow(state, id);
  }
  return { ok: true };
}

/** Le soldat se relève au départ, en pleine forme. */
export function revive(state) {
  if (state.hero.alive) return false;
  Object.assign(state.hero, createHero());
  for (const w of state.wolves) {
    if (w.mode !== 'dead') goHome(state, w);
  }
  emit(state, 'hero_revive', { x: state.hero.x, z: state.hero.z });
  return true;
}

/**
 * Avance le jeu de dt secondes.
 * @param {object} state
 * @param {{avance?: number, cote?: number, tourne?: number}} input de −1 à 1. avance : 1 devant, −1 derrière ;
 *   cote : pas de côté, 1 à droite ; tourne : il pivote, 1 à droite
 * @param {number} dt
 * @returns {Array<object>} événements survenus (voir docs/SPEC.md)
 */
export function update(state, input, dt) {
  const n = Math.max(1, Math.ceil(dt / PAS_MAX - 1e-6));
  for (let i = 0; i < n; i++) step(state, input, dt / n);
  const out = state.events;
  state.events = [];
  return out;
}

function step(state, input, dt) {
  state.time += dt;
  stepHero(state, input, dt);
  stepTirs(state, dt);
  for (const w of state.wolves) stepWolf(state, w, dt);
  stepButins(state, dt);
  separateWolves(state);
  const h = state.hero;
  const chased = state.wolves.some((w) => w.mode === 'chase' || w.mode === 'alert');
  const on = h.alive && (chased || state.time - h.lastFight < SOLDAT.finDeCombat);
  if (on !== h.inCombat) { h.inCombat = on; emit(state, 'combat', { on }); }
}

// ───────────────────────── Soldat ─────────────────────────

const fight = (state) => { state.hero.lastFight = state.time; };

function stepHero(state, input, dt) {
  const h = state.hero;
  if (!h.alive) { h.deadT += dt; h.vx = h.vz = h.speed = 0; return; }
  for (const s of ORDRE_SORTS) h.cds[s] = Math.max(0, h.cds[s] - dt);
  h.swingCd = Math.max(0, h.swingCd - dt);

  if (h.shield) {
    h.shield.t -= dt;
    if (h.shield.t <= 0) { h.shield = null; emit(state, 'shield_end', { reason: 'fini' }); }
  }
  if (!h.inCombat && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * SOLDAT.regen * dt);

  const target = getTarget(state);
  if (h.targetId != null && !target) nextTarget(state);
  if (h.charge) stepCharge(state, dt);
  else moveHero(state, input, dt);
  // après le déplacement : un sort gardé pendant la Charge part à l'instant même de l'arrivée
  if (h.queued) {
    h.queued.t -= dt;
    const { id, t } = h.queued;
    if (spellStatus(state, id).usable) castSpell(state, id);
    else if (t <= 0) h.queued = null;
  }
  if (h.whirl) stepWhirl(state, dt);
  else if (!h.charge) stepBlow(state, dt);
}

/** Un pouce n'est jamais parfaitement droit : près d'un axe, le petit écart `a` ne compte pas. */
const redresse = (a, longueur, marge) => (Math.abs(a) <= marge * longueur ? 0 : (a - Math.sign(a) * marge * longueur) / (1 - marge));

/**
 * Les deux joysticks → commandes. À gauche on se déplace sans se tourner : devant, derrière, pas de côté.
 * À droite on regarde : le soldat pivote avec la caméra (tourne) et on lève ou baisse les yeux (incline, 1 = vers le ciel).
 * @param {{x:number, y:number}} gauche @param {{x:number, y:number}} droite x vers la droite, y vers le haut, longueur 0 à 1
 */
export function commandes(gauche, droite, out = {}) {
  const l = Math.hypot(gauche.x, gauche.y), c = redresse(gauche.x, l, 0.16), a = redresse(gauche.y, l, 0.16);
  const k = l ? Math.min(1, l / 0.8) / Math.hypot(a, c) : 0;   // plein élan un peu avant le bord
  out.avance = a * k; out.cote = c * k;
  const m = Math.hypot(droite.x, droite.y);
  const t = redresse(droite.x, m, 0.12);
  out.tourne = t && Math.sign(t) * Math.min(1, Math.abs(t) / 0.95) ** 1.3;
  const i = redresse(droite.y, m, 0.4);   // plus de marge : en tournant, le regard ne monte ni ne descend tout seul
  out.incline = i && Math.sign(i) * Math.min(1, Math.abs(i) / 0.9) ** 1.15;
  return out;
}

function moveHero(state, input, dt) {
  const h = state.hero, t = getTarget(state), k = 1 - Math.exp(-dt * 14);
  let av = clamp(input?.avance || 0, -1, 1), co = clamp(input?.cote || 0, -1, 1);
  const to = clamp(input?.tourne || 0, -1, 1), force = Math.hypot(av, co);
  h.tourneV += (-to * SOLDAT.rotation - h.tourneV) * k;
  h.yaw += h.tourneV * dt;
  if (force > 1) { av /= force; co /= force; }
  // en diagonale, la vitesse passe en douceur de celle d'un sens à celle de l'autre
  const part = force ? Math.abs(co) / Math.hypot(av, co) : 0;
  const v = SOLDAT.vitesse * (part * part * SOLDAT.vitesseCote + (1 - part * part) * (av < 0 ? SOLDAT.vitesseRecul : 1));
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  let ix = (s * av - c * co) * v, iz = (c * av + s * co) * v;   // sa droite est (−cos, sin)
  if (t && !h.whirl) {
    // Au contact, s'il avance à peu près vers la cible, il s'arrête contre elle sans la pousser ni glisser à côté.
    // Au-delà d'environ 60° d'écart il veut passer : seule la part qui pousserait le loup est retirée.
    const d = dist(h, t) || 1, ux = (t.x - h.x) / d, uz = (t.z - h.z) / d, droit = ix * ux + iz * uz;
    const arret = clamp((SOLDAT.contact + 0.55 - d) / 0.4, 0, 1);
    if (droit > 0 && arret > 0) {
      const vise = clamp((droit / Math.hypot(ix, iz) - 0.35) / 0.2, 0, 1);
      ix = (ix - ux * droit * arret) * (1 - vise * arret); iz = (iz - uz * droit * arret) * (1 - vise * arret);
    }
  }
  h.vx += (ix - h.vx) * k;
  h.vz += (iz - h.vz) * k;
  const from = { x: h.x, z: h.z };
  h.x += h.vx * dt;
  h.z += h.vz * dt;
  collide(state.map, h, SOLDAT.rayon);
  h.speed = Math.hypot(h.x - from.x, h.z - from.z) / dt;
}

function stepCharge(state, dt) {
  const h = state.hero, s = SORTS.charge, c = h.charge;
  const t = getWolf(state, c.targetId);
  c.t += dt;
  const alive = t && t.mode !== 'dead';
  const d = alive ? dist(h, t) : 0;
  if (!alive || d <= s.arret || c.t >= s.dureeMax) {
    h.charge = null;
    h.vx = h.vz = 0;
    const reached = !!alive && d <= SOLDAT.portee;
    if (reached) h.swingCd = 0; // l'épée part dès l'arrivée
    emit(state, 'charge_end', { x: h.x, z: h.z, reached, targetId: c.targetId });
    return;
  }
  const dir = steer(state.map, h.x, h.z, (t.x - h.x) / d, (t.z - h.z) / d, SOLDAT.rayon, 4.5, d);
  c.dx = dir.x; c.dz = dir.z;
  const v = Math.min(s.vitesse * dt, d - s.arret + 0.01);
  h.x += dir.x * v;
  h.z += dir.z * v;
  collide(state.map, h, SOLDAT.rayon);
  h.speed = s.vitesse;
  h.yaw = turn(h.yaw, Math.atan2(dir.x, dir.z), 25 * dt);
  h.tourneV = 0;
  fight(state);
}

function stepWhirl(state, dt) {
  const h = state.hero, s = SORTS.tourbillon, w = h.whirl;
  w.t += dt;
  while (w.nextTick <= w.t && w.nextTick < s.duree) {
    w.nextTick += s.intervalle;
    w.ticks++;
    let hits = 0;
    for (const wolf of state.wolves) {
      if (wolf.mode === 'dead' || dist(h, wolf) > s.rayon) continue;
      hits++;
      hurtWolf(state, wolf, Math.round(state.rng.range(...s.degats)), 'tourbillon');
    }
    emit(state, 'whirl_tick', { x: h.x, z: h.z, hits });
  }
  if (w.t >= s.duree) {
    h.whirl = null;
    h.swingCd = Math.min(h.swingCd, 0.25);
    emit(state, 'whirl_end', {});
  }
}

function startBlow(state, kind) {
  const h = state.hero, d = SORTS[kind] || SOLDAT;
  h.variant = (h.variant + 1) % 3;
  h.blow = { kind, variant: h.variant, t: 0, hitAt: d.impact, dur: d.dureeGeste, targetId: h.targetId, landed: false };
  // Une Entaille ou des bolas ne font pas perdre l'attaque automatique, elles la décalent un peu
  h.swingCd = kind === 'auto' ? SOLDAT.cadence : Math.max(h.swingCd, d.dureeGeste);
  fight(state);
  emit(state, 'swing', { kind, variant: h.variant, targetId: h.targetId });
}

function stepBlow(state, dt) {
  const h = state.hero;
  if (h.blow) {
    h.blow.t += dt;
    if (h.blow.t >= h.blow.hitAt) landBlow(state);
    if (h.blow && h.blow.t >= h.blow.dur) h.blow = null;
  }
  if (h.blow || h.swingCd > 0 || targetDistance(state) > SOLDAT.portee) return;
  if (faitFace(state)) startBlow(state, 'auto');
  else if (state.time - h.rappelT >= SOLDAT.rappelFace) { h.rappelT = state.time; emit(state, 'pas_en_face', { targetId: h.targetId }); }
}

/** Le coup en cours touche (une seule fois). */
function landBlow(state) {
  const h = state.hero, b = h.blow;
  if (!b || b.landed) return;
  b.landed = true;
  const w = getWolf(state, b.targetId);
  if (b.kind === 'bolas') {
    if (!w || w.mode === 'dead') return;
    const dur = Math.max(0.12, dist(h, w) / SORTS.bolas.vitesseVol);
    state.tirs.push({ targetId: w.id, x: h.x, z: h.z, t: 0, dur });
    emit(state, 'bolas_throw', { targetId: w.id, x: h.x, z: h.z, dur });
    return;
  }
  if (!w || w.mode === 'dead' || dist(h, w) > SOLDAT.portee + 0.8 || Math.abs(angleDiff(h.yaw, yawTo(h, w))) > SOLDAT.face + 0.5) return;
  const special = b.kind === 'entaille';
  const range = special ? SORTS.entaille.degats : SOLDAT.degats;
  hurtWolf(state, w, Math.round(state.rng.range(...range)), b.kind);
  if (special && w.mode !== 'dead') {
    const fresh = !w.bleed;
    w.bleed = { t: SORTS.entaille.dureeSaignement, nextTick: SORTS.entaille.intervalle };
    emit(state, 'bleed_start', { targetId: w.id, refreshed: !fresh });
  }
}

/** Les bolas en vol suivent leur cible, puis s'enroulent autour de ses pattes. */
function stepTirs(state, dt) {
  for (const t of state.tirs) {
    t.t += dt;
    const w = getWolf(state, t.targetId);
    if (!w || w.mode === 'dead') { t.t = Infinity; continue; }
    if (t.t < t.dur) continue;
    hurtWolf(state, w, state.rng.int(...SORTS.bolas.degats), 'bolas');
    if (w.mode === 'dead') continue;
    const deja = !!w.slow;
    w.slow = { t: SORTS.bolas.duree };
    emit(state, 'slow_start', { targetId: w.id, refreshed: deja, x: w.x, z: w.z });
  }
  state.tirs = state.tirs.filter((t) => t.t < t.dur);
}
function finRalenti(state, w) {
  if (w.slow) { w.slow = null; emit(state, 'slow_end', { targetId: w.id }); }
}

function hurtHero(state, amount, wolf) {
  const h = state.hero;
  if (!h.alive) return;
  fight(state);
  let left = amount;
  if (h.shield) {
    const a = Math.min(h.shield.amount, left);
    h.shield.amount -= a;
    left -= a;
    emit(state, 'absorb', { amount: a, x: h.x, z: h.z, fromId: wolf.id });
    if (h.shield.amount <= 0) { h.shield = null; emit(state, 'shield_end', { reason: 'brise' }); }
  }
  if (left > 0) {
    h.hp = Math.max(0, h.hp - left);
    emit(state, 'hit', { source: 'morsure', target: 'hero', amount: left, x: h.x, z: h.z, fromId: wolf.id });
  }
  if (h.hp <= 0) {
    h.alive = false; h.deadT = 0;
    h.blow = h.whirl = h.charge = h.shield = h.queued = null;
    h.targetId = null;
    emit(state, 'hero_death', { x: h.x, z: h.z });
    for (const w of state.wolves) if (w.mode === 'chase' || w.mode === 'alert') goHome(state, w);
  } else if (!getTarget(state)) selectTarget(state, wolf.id, true);
}

/** Cible morte : on enchaîne sur le loup le plus proche qui nous attaque, sinon plus de cible. */
function nextTarget(state) {
  let best = null, bd = 9;
  for (const w of state.wolves) {
    if (w.mode !== 'chase' && w.mode !== 'alert') continue;
    const d = dist(state.hero, w);
    if (d < bd) { bd = d; best = w; }
  }
  selectTarget(state, best ? best.id : null, true);
}

// ───────────────────────── Loups ─────────────────────────

function hurtWolf(state, w, amount, source) {
  if (w.mode === 'dead') return;
  fight(state);
  w.hp = Math.max(0, w.hp - amount);
  w.hurtT = w.semeT = 0;
  const kill = w.hp <= 0;
  emit(state, 'hit', { source, target: w.id, amount, x: w.x, z: w.z, kill });
  if (kill) {
    if (w.bleed) { w.bleed = null; emit(state, 'bleed_end', { targetId: w.id }); }
    finRalenti(state, w);
    w.mode = 'dead'; w.deadT = 0; w.bite = null; w.speed = 0;
    state.kills++;
    emit(state, 'wolf_death', { id: w.id, x: w.x, z: w.z });
    laisseButin(state, w, LOUP.butin);
    return;
  }
  const free = w.mode === 'idle' || w.mode === 'wander' || w.mode === 'alert'
    || (w.mode === 'return' && Math.hypot(state.hero.x - w.homeX, state.hero.z - w.homeZ) < LOUP.laisse - 4);
  if (free && source !== 'saignement') wake(state, w, 0);
}

/** Réveille un loup et sa meute. */
function wake(state, w, delay) {
  const calm = (o) => o.mode === 'idle' || o.mode === 'wander';
  const debout = (o, t) => { o.mode = t > 0 ? 'alert' : 'chase'; o.modeT = t; o.goal = null; o.souffle = LOUP.souffle; o.semeT = 0; emit(state, 'aggro', { id: o.id, x: o.x, z: o.z }); };
  debout(w, delay);
  for (const o of state.wolves) {
    if (o !== w && o.camp === w.camp && calm(o) && dist(o, w) < LOUP.aideMeute) debout(o, state.rng.range(0.25, 0.8));
  }
}

function goHome(state, w) {
  w.mode = 'return'; w.bite = null; w.goal = null;
  // il ne saigne plus : sinon il garderait le soldat en combat, de loin, jusqu'à la fin de l'Entaille
  if (w.bleed) { w.bleed = null; emit(state, 'bleed_end', { targetId: w.id }); }
  finRalenti(state, w);
  if (state.hero.targetId === w.id) selectTarget(state, null, true);
}

function stepWolf(state, w, dt) {
  const h = state.hero, { rng } = state;
  w.hurtT += dt;
  if (w.mode === 'dead') {
    w.deadT += dt;
    const far = Math.hypot(h.x - w.homeX, h.z - w.homeZ) > LOUP.distanceReapparition;
    if (w.deadT > LOUP.reapparition && far) {
      spawnWolf(state, w, w.id);
      emit(state, 'wolf_respawn', { id: w.id });
    }
    return;
  }
  if (w.bleed) {
    w.bleed.t -= dt;
    w.bleed.nextTick -= dt;
    if (w.bleed.nextTick <= 1e-6) {
      w.bleed.nextTick += SORTS.entaille.intervalle;
      hurtWolf(state, w, SORTS.entaille.saignement, 'saignement');
      if (w.mode === 'dead') return;
    }
    if (w.bleed.t <= 1e-6) { w.bleed = null; emit(state, 'bleed_end', { targetId: w.id }); }
  }
  if (w.slow && (w.slow.t -= dt) <= 1e-6) finRalenti(state, w);
  const d = dist(w, h);
  if ((w.mode === 'idle' || w.mode === 'wander') && h.alive && d < LOUP.vision) wake(state, w, LOUP.alerte);

  w.modeT -= dt;
  switch (w.mode) {
    case 'idle':
      w.speed = 0;
      if (w.modeT <= 0) {
        const camp = FORET.meutes[w.camp], a = rng.range(0, 6.28), r = rng.range(1, camp.r - 1.2);
        w.goal = { x: camp.x + Math.cos(a) * r, z: camp.z + Math.sin(a) * r };
        w.mode = 'wander'; w.modeT = 9;
      }
      break;
    case 'wander':
      if (walk(state, w, w.goal, LOUP.vitesseMarche, 2.5, dt) < 0.4 || w.modeT <= 0) {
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
      w.hp = Math.min(w.maxHp, w.hp + w.maxHp * LOUP.regenRetour * dt);
      if (walk(state, w, { x: w.homeX, z: w.homeZ }, LOUP.vitesseRetour, 8, dt) < 2.2) {
        w.mode = 'idle'; w.modeT = 2; w.speed = 0; w.hp = w.maxHp;
      }
      break;
  }
}

/** Avance vers un point en contournant les obstacles. Renvoie la distance restante. */
function walk(state, w, goal, speed, turnRate, dt) {
  const d = Math.hypot(goal.x - w.x, goal.z - w.z);
  if (d < 0.05) { w.speed = 0; return d; }
  const dir = steer(state.map, w.x, w.z, (goal.x - w.x) / d, (goal.z - w.z) / d, LOUP.rayon, 3, d);
  const from = { x: w.x, z: w.z };
  const v = Math.min(speed * (w.slow ? SORTS.bolas.vitesseCible : 1) * dt, d);
  w.x += dir.x * v;
  w.z += dir.z * v;
  collide(state.map, w, LOUP.rayon);
  w.speed = Math.hypot(w.x - from.x, w.z - from.z) / dt;
  w.yaw = turn(w.yaw, Math.atan2(dir.x, dir.z), turnRate * dt);
  return d;
}

function chase(state, w, d, dt) {
  const h = state.hero, { rng } = state;
  w.semeT = d > LOUP.semeA && !w.slow ? w.semeT + dt : 0;
  if (Math.hypot(w.x - w.homeX, w.z - w.homeZ) > LOUP.laisse || w.semeT > LOUP.semeEn) {
    goHome(state, w);
    emit(state, 'wolf_return', { id: w.id });
    return;
  }
  w.souffle = Math.max(0, w.souffle - dt);
  w.biteCd -= dt;
  if (w.bite) {
    const b = w.bite;
    b.t += dt;
    w.speed = 0;
    if (!b.landed) {
      // il se jette en avant, plus ou moins fort : reculer évite des morsures, pas toutes
      if (d > LOUP.arretElan) walk(state, w, h, Math.min(b.elan, (d - LOUP.arretElan) / dt), 6, dt);
      w.yaw = turn(w.yaw, yawTo(w, h), 6 * dt);
      if (b.t >= b.hitAt) {
        b.landed = true;
        if (h.alive && d <= LOUP.portee + LOUP.margeMorsure) hurtHero(state, rng.int(...LOUP.degats), w);
        else emit(state, 'bite_miss', { id: w.id });
      }
    }
    if (b.t >= b.dur) w.bite = null;
    return;
  }
  if (d <= LOUP.portee && w.biteCd <= 0 && Math.abs(angleDiff(w.yaw, yawTo(w, h))) < 0.7) {
    w.bite = { t: 0, hitAt: LOUP.impact, dur: LOUP.dureeGeste, landed: false, elan: rng.range(...LOUP.elan) };
    w.biteCd = rng.range(...LOUP.cadence);
    emit(state, 'bite_start', { id: w.id });
    return;
  }
  if (d > 1.7) {
    // chaque loup vise un côté différent du soldat : la meute l'encercle
    const a = Math.atan2(w.x - h.x, w.z - h.z) + (d < 6 ? ((w.id % 3) - 1) * 0.5 : 0);
    const v = LOUP.vitesseCourse + (LOUP.vitesseSprint - LOUP.vitesseCourse) * Math.min(1, w.souffle / 0.4);   // il ralentit en douceur
    walk(state, w, { x: h.x + Math.sin(a) * 1.45, z: h.z + Math.cos(a) * 1.45 }, v, 9, dt);
    if (d < 3) w.yaw = turn(w.yaw, yawTo(w, h), 9 * dt);
  } else {
    w.speed = 0;
    w.yaw = turn(w.yaw, yawTo(w, h), 7 * dt);
  }
}

/** Les loups ne se marchent pas dessus, ni sur le soldat. */
function separateWolves(state) {
  const live = state.wolves.filter((w) => w.mode !== 'dead');
  const h = state.hero;
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    let moved = false;
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j];
      const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, min = 1.25;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01, push = (min - d) * 0.25;
      const ux = d2 ? dx / d : 1, uz = d2 ? dz / d : 0;
      a.x -= ux * push; a.z -= uz * push;
      b.x += ux * push; b.z += uz * push;
      moved = true;
    }
    if (h.alive) {
      const dx = a.x - h.x, dz = a.z - h.z, d = Math.hypot(dx, dz) || 0.01, min = 1.15;
      if (d < min) {
        a.x = h.x + (dx / d) * min;
        a.z = h.z + (dz / d) * min;
        moved = true;
      }
    }
    if (moved) collide(state.map, a, LOUP.rayon);
  }
}
